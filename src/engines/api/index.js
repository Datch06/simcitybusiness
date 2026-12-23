// Real work through the player's own API key. Interface: docs/ARCHITECTURE.md, contract: docs/ENGINES.md.
import fs from 'node:fs';
import { t } from '../../i18n/index.js';
import { API_URL, createClient } from './client.js';
import { judgeQuestion } from './judge.js';
import { hasKey, readKey } from './key.js';
import { converse } from './loop.js';
import { DEFAULT_MODEL, MODELS } from './pricing.js';
import { missionMessage, replyText, rulesFor, systemPrompt } from './prompt.js';
import { loadSession, newSession, saveSession } from './session.js';
import { toolsFor } from './tools.js';

const ACTIVITIES = ['thinking', 'list_files', 'read_file', 'write_file', 'ask_boss', 'deliver', 'web_search'];
const EFFORT = 'medium';

// `baseUrl`, `env` and `sleep` exist for the tests only: no setting, pack or variable reaches them.
export function createApiEngine({ baseUrl = API_URL, env = process.env, sleep, retryBaseMs } = {}) {
  const send = createClient({ baseUrl, sleep, retryBaseMs });

  function resume({ session, input, rules, room }) {
    const known = new Set(session.ruleIds);
    const added = rulesFor(rules, room?.id).filter((r) => !known.has(r.id));
    session.ruleIds.push(...added.map((r) => r.id));
    const content = replyText(input, added);
    if (!session.pending) session.messages.push({ role: 'user', content });
    else {
      const { id, results } = session.pending;
      session.messages.push({ role: 'user', content: [...results, { type: 'tool_result', tool_use_id: id, content }] });
      session.pending = null;
    }
  }

  function open(ctx) {
    const saved = ctx.session ? loadSession(ctx.dataDir, ctx.mission.id, ctx.session) : null;
    if (saved) {
      resume({ ...ctx, session: saved });
      return saved;
    }
    return newSession({
      model: ctx.model ?? DEFAULT_MODEL,
      effort: EFFORT,
      system: systemPrompt(ctx),
      tools: toolsFor(ctx.role),
      ruleIds: rulesFor(ctx.rules, ctx.room?.id).map((r) => r.id),
      messages: [{ role: 'user', content: missionMessage(ctx.mission, ctx.input) }],
    });
  }

  return {
    id: 'api',

    async probe({ dataDir } = {}) {
      const ok = hasKey(dataDir, env);
      return { ok, label: 'API', detail: ok ? 'An API key is present. Usage is billed to you.' : 'No API key.' };
    },

    async run(ctx) {
      try {
        const key = readKey(ctx.dataDir, env);
        fs.mkdirSync(ctx.dir, { recursive: true });
        const session = open(ctx);
        if (!MODELS.includes(session.model)) return { kind: 'failed', reason: 'model_unavailable' };
        const onStep = (step, file) => {
          if (ACTIVITIES.includes(step)) ctx.onActivity(t(ctx.locale, `api.${step}`, { file }), step);
        };
        const result = await converse({ session, send, key, meter: ctx.meter, dir: ctx.dir, signal: ctx.signal, onStep });
        if (result.kind === 'failed') return result;
        return { ...result, session: saveSession(ctx.dataDir, ctx.mission.id, session) };
      } catch (error) {
        // Only a code goes further: an error message could quote what was sent.
        return { kind: 'failed', reason: /^[a-z_]{2,40}$/.test(error.code ?? '') ? error.code : 'engine_error' };
      }
    },

    async judge(ctx) {
      try {
        const key = readKey(ctx.dataDir, env);
        return await judgeQuestion({ ...ctx, send, key, model: ctx.model ?? DEFAULT_MODEL });
      } catch {
        return { escalate: null };
      }
    },
  };
}

export default createApiEngine();
