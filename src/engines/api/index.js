// Real work through the player's own API key. Interface: docs/ARCHITECTURE.md, contract: docs/ENGINES.md.
import fs from 'node:fs';
import { earlierAnswer } from '../../core/chain.js';
import { diskReason } from '../../core/disk.js';
import { t } from '../../i18n/index.js';
import { API_URL, createClient } from './client.js';
import { readText } from './files.js';
import { judgeQuestion } from './judge.js';
import { hasKey, readKey } from './key.js';
import { converse } from './loop.js';
import { openedFolders } from './opened.js';
import { DEFAULT_MODEL, MODELS } from './pricing.js';
import { GO_ON, missionMessage, replyText, rulesFor, systemPrompt } from './prompt.js';
import { reviewPiece, unseenLinks } from './review.js';
import { checkpoint, loadSession, newSession, saveSession } from './session.js';
import { toolsFor } from './tools.js';

const ACTIVITIES = ['thinking', 'list_files', 'read_file', 'write_file', 'ask_boss', 'deliver', 'web_search', 'list_folder', 'read_folder_file'];
const EFFORT = 'medium';
// Two models may cut the same text into a different number of tokens.
const OTHER_MODEL = 1.5;

// The addresses written in a file that was given were given too.
const textsOf = (dir, attached = []) => attached.map((file) => {
  try {
    return readText(dir, file.path);
  } catch {
    return '';
  }
}).join('\n');

// `baseUrl`, `env` and `sleep` exist for the tests only: no setting, pack or variable reaches them.
export function createApiEngine({ baseUrl = API_URL, env = process.env, sleep, retryBaseMs } = {}) {
  const send = createClient({ baseUrl, sleep, retryBaseMs });

  // The reply of the boss enters the conversation once, whatever happens to the step afterwards.
  function resume({ session, input, rules, room }) {
    const known = new Set(session.ruleIds);
    const added = rulesFor(rules, room?.id).filter((r) => !known.has(r.id));
    session.ruleIds.push(...added.map((r) => r.id));
    // A new version is read again by the chief.
    session.sentBack = null;
    session.said += `\n${input?.text ?? input?.note ?? ''}`;
    const content = replyText(input, added);
    if (!session.pending) session.messages.push({ role: 'user', content });
    else {
      const { id, results } = session.pending;
      session.messages.push({ role: 'user', content: [...results, { type: 'tool_result', tool_use_id: id, content }] });
      session.pending = null;
    }
  }

  function open(ctx) {
    const model = ctx.model ?? DEFAULT_MODEL;
    const session = loadSession(ctx.dataDir, ctx.mission, ctx.session);
    if (!session) {
      return newSession(ctx.mission, {
        model,
        effort: EFFORT,
        system: systemPrompt(ctx),
        tools: toolsFor(ctx.role, ctx.mission),
        ruleIds: rulesFor(ctx.rules, ctx.room?.id).map((r) => r.id),
        said: ctx.input?.text ?? ctx.input?.note ?? '',
        gave: textsOf(ctx.dir, ctx.mission.attached),
        messages: [{ role: 'user', content: missionMessage(ctx) }],
      });
    }
    // A mission goes on with the model chosen now: that is how the player gets past one that is not available.
    if (session.model !== model) {
      if (session.tokens) session.tokens.used = Math.ceil(session.tokens.used * OTHER_MODEL);
      session.model = model;
    }
    if (!session.live) resume({ ...ctx, session });
    else if (!session.ready && session.messages.at(-1).role === 'assistant') session.messages.push({ role: 'user', content: GO_ON });
    // The player may have added money since.
    session.warned = false;
    return session;
  }

  return {
    id: 'api',

    async probe({ dataDir } = {}) {
      const ok = hasKey(dataDir, env);
      return { ok, label: 'API', detail: ok ? 'An API key is present. Usage is billed to you.' : 'No API key.' };
    },

    async run(ctx) {
      const { chief, dataDir, dir, locale, meter, mission, rules, room, signal } = ctx;
      try {
        const key = readKey(dataDir, env);
        fs.mkdirSync(dir, { recursive: true });
        const session = open(ctx);
        if (!MODELS.includes(session.model)) return { kind: 'failed', reason: 'model_unavailable' };
        const opened = openedFolders({ folders: ctx.folders, mission, session, key });
        const onStep = (step, file) => {
          if (ACTIVITIES.includes(step)) ctx.onActivity(t(locale, `api.${step}`, { file }), step);
        };
        const onWait = (seconds) => ctx.onActivity(t(locale, 'api.waiting', { seconds }), 'waiting');
        const save = () => checkpoint(dataDir, mission.id, session);

        // One reading per version: the second time, the piece goes to the boss as it is.
        const review = async (outcome, stopped) => {
          if (!chief) return null;
          if (session.sentBack) return { by: chief.name, verdict: 'fixed', note: session.sentBack };
          // A search of this step just met a wall: the chief does not send one more request into it.
          if (stopped) return { by: chief.name, verdict: 'skipped', note: '' };
          ctx.onActivity(t(locale, 'api.review', { name: chief.name }), 'review');
          return reviewPiece({
            send, key, meter, signal, onWait, model: session.model, chief, mission, room, rules, locale, dir, outcome, seen: session.seen, read: opened?.read({ open: true }),
          });
        };

        const result = await converse({ session, send, key, meter, dir, attached: mission.attached, opened, signal, onStep, onWait, save, review });
        if (result.kind === 'failed') return result;
        if (result.kind === 'delivery') {
          const known = [mission.title, mission.brief, ...rules.map((r) => earlierAnswer(r.text)?.answer ?? r.text), session.said, session.seen, session.gave].join('\n');
          const links = unseenLinks(dir, known, mission.attached).slice(0, 5);
          if (links.length) result.checks = [...result.checks, t(locale, 'api.unseen_links', { links: links.join(', ') })];
          // Shown to the boss with the piece.
          if (opened) result.read = opened.read();
        }
        return { ...result, session: saveSession(dataDir, mission.id, session) };
      } catch (error) {
        const disk = diskReason(error);
        if (disk) return { kind: 'failed', reason: disk };
        // Only a code goes further: an error message could quote what was sent.
        return { kind: 'failed', reason: /^[a-z_]{2,40}$/.test(error.code ?? '') ? error.code : 'engine_error', waitMs: error.waitMs };
      }
    },

    async judge(ctx) {
      try {
        const key = readKey(ctx.dataDir, env);
        return await judgeQuestion({ ...ctx, send, key, model: ctx.model ?? DEFAULT_MODEL });
      } catch (error) {
        return { escalate: null, stopped: error.code, waitMs: error.waitMs };
      }
    },
  };
}

export default createApiEngine();
