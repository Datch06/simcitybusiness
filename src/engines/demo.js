import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { buildFiles } from './demo/files.js';
import { buildPiece, findPiece, samplePieces } from './demo/pieces.js';

const load = (locale) => JSON.parse(fs.readFileSync(new URL(`./demo/${locale}.json`, import.meta.url), 'utf8'));
const CONTENT = { en: load('en'), fr: load('fr') };

const hash = (value) => [...value].reduce((h, c) => Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0, 2166136261);

// mulberry32: small, seeded, good enough to look alive and to replay identically.
function random(key) {
  let a = hash(key);
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let v = Math.imul(a ^ (a >>> 15), a | 1);
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (min, max) => min + Math.floor(next() * (max - min + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

export function createDemoEngine({ seed = 1, speed = 1 } = {}) {
  const options = { seed, speed };

  async function work(ctx, lines, milliseconds) {
    for (const [line, tool] of lines) {
      ctx.onActivity(line.replace('{title}', ctx.mission.title), tool);
      await sleep(milliseconds / lines.length / options.speed, undefined, { signal: ctx.signal });
    }
  }

  return {
    id: 'demo',
    configure(patch) {
      Object.assign(options, patch);
    },
    async probe() {
      return { ok: true, label: 'Demo', detail: 'Simulated company: no AI, no key, sample content only.' };
    },

    async run(ctx) {
      const content = CONTENT[ctx.locale] ?? CONTENT.en;
      const { mission } = ctx;
      const rng = random(`${options.seed}:${mission.id}:${mission.title}`);
      const session = { ...ctx.session };
      const piece = findPiece(mission.title) ?? findPiece(mission.title, samplePieces(ctx.dataDir, ctx.packs));
      const seconds = rng.int(14, 30);
      const duration = (piece?.seconds ?? seconds) * 1000;
      const asks = piece ? Boolean(piece.ask) : rng.int(1, 3) === 1;
      const steps = [...content.activities.start,
        ...(piece?.doing?.map((line) => [line, 'write']) ?? content.activities[ctx.role?.output ?? 'document'])];

      if (asks && !session.asked) {
        await work(ctx, steps.slice(0, 2), duration * 0.35);
        const question = piece?.ask ?? rng.pick(content.questions);
        return {
          kind: 'question', text: question.text, options: question.options,
          suggestion: question.options[0], session: { asked: true },
        };
      }
      if (ctx.input?.kind === 'answer') session.decision = ctx.input.text;
      if (ctx.input?.kind === 'fix') session.fix = ctx.input.note || content.noNote;

      await work(ctx, [...steps, ...content.activities.end], duration * (session.asked || session.fix ? 0.65 : 1));
      const write = (files) => {
        for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(ctx.dir, name), body);
      };
      // Sample work is made without reading them: it only says that they are there.
      const names = (mission.attached ?? []).map((f) => path.basename(f.path)).join(', ');
      const told = (summary) => (names ? `${summary} ${content.received.replace('{files}', () => names)}` : summary);
      if (piece) {
        write(buildPiece(piece, { answer: session.decision, fix: session.fix, author: ctx.employee.name }));
        const flaw = session.fix ? undefined : piece.flaw;
        return { kind: 'delivery', title: mission.title, summary: told(piece.summary), session, flaw };
      }
      const values = {
        title: mission.title,
        brief: mission.brief || content.noBrief,
        sample: content.sample,
        author: ctx.employee.name,
        decision: session.decision ?? content.noDecision,
        fix: session.fix ?? content.noFix,
      };
      write(buildFiles(ctx.role?.output, content, values));
      return { kind: 'delivery', title: mission.title, summary: told(content.summary), session };
    },

    async judge({ question, locale }) {
      const content = CONTENT[locale] ?? CONTENT.en;
      const rng = random(`${options.seed}:judge:${question.id}:${question.text}`);
      return question.suggestion && rng() < 0.5
        ? { answer: question.suggestion }
        : { escalate: rng.pick(content.chiefNotes) };
    },
  };
}

export default createDemoEngine();
