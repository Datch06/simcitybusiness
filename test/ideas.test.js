// The jobs written in advance for the demo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createDemoEngine } from '../src/engines/demo.js';
import { buildPiece, findPiece, ideas, starters } from '../src/engines/demo/pieces.js';
import { prepareDemo } from '../src/demo-setup.js';
import { changeSettings } from '../src/core/commands-world.js';
import { jobIdeas } from '../src/core/options.js';
import { roles } from '../src/templates/index.js';
import { lastVisit, pickIdeas, whoFor } from '../web/hud/model.js';
import { setup, tempDir } from '../scripts/testing.js';

const all = (locale) => [...starters(locale), ...ideas(locale)].map((i) => findPiece(i.title));
const shape = (p) => [p.id, p.roleId, Boolean(p.flaw), p.ask?.options.length ?? 0, p.ask?.picks?.length ?? 0, Object.keys(p.files).length];

test('both languages have the same jobs, in the same order', () => {
  assert.deepEqual(all('fr').map(shape), all('en').map(shape));
  assert.ok(ideas('en').length >= 12);
  assert.ok(ideas('en').every((i) => !('flaw' in i) && !('mistakes' in i)), 'an idea does not tell which one hides a mistake');
  const hidden = ideas('en').filter((i) => findPiece(i.title).flaw).length / ideas('en').length;
  assert.ok(hidden > 0.25 && hidden < 0.4, `about one in three hides a mistake, not ${hidden}`);
});

for (const locale of ['en', 'fr']) {
  test(`every piece says it is a sample, has no hole and no long dash (${locale})`, () => {
    for (const piece of all(locale)) {
      const build = (fix) => buildPiece(piece, { answer: piece.ask?.options.at(-1), fix, author: 'Mateo' });
      const [first, second] = [build(''), build('Read it again')];
      const text = Object.values(first).join('\n');
      assert.match(text, /Sample produced by the demo engine|Exemple produit par le moteur/, piece.id);
      assert.doesNotMatch(`${text}${piece.title}${piece.brief}${piece.summary}${piece.flaw ?? ''}`, /\{(\w+)\}|[—–]|undefined/, piece.id);
      // A mistake is really there the first time, and really gone the second.
      for (const { file, right, wrong } of piece.mistakes ?? []) {
        assert.ok(first[file].includes(wrong), `${piece.id}: ${wrong}`);
        assert.ok(second[file].includes(right) && !second[file].includes(wrong), `${piece.id}: ${right}`);
      }
      assert.equal(Boolean(piece.flaw), Boolean(piece.mistakes), piece.id);
    }
  });
}

test('the figures of the sound pieces add up', () => {
  for (const locale of ['en', 'fr']) {
    for (const piece of all(locale)) {
      for (const [name, body] of Object.entries(buildPiece(piece, { fix: 'x', author: 'A' }))) {
        if (piece.id === 'may-sales' && name.endsWith('.csv')) {
          const values = body.trim().split('\n').slice(1).map((l) => Number(l.split(',')[1]));
          assert.equal(values.slice(0, 3).reduce((a, b) => a + b), values[3]);
        }
        const totals = { 'picnic-budget': 4, 'glass-cost': 3 };
        if (totals[piece.id] && name.endsWith('.csv')) {
          const values = body.trim().split('\n').slice(1).map((l) => Number(l.split(',')[1]));
          assert.equal(values.slice(0, totals[piece.id]).reduce((a, b) => a + b), values.at(-1), piece.id);
        }
        // A comma too many would shift a column of the table shown to the player.
        if (name.endsWith('.csv')) {
          const widths = new Set(body.trim().split('\n').map((l) => l.split(',').length));
          assert.equal(widths.size, 1, `${piece.id} ${name}`);
        }
        if (piece.id === 'lemon-suppliers' && name.endsWith('.csv')) {
          for (const line of body.trim().split('\n').slice(1)) {
            const [, lemons, delivery, total] = line.split(',').map(Number);
            assert.equal(lemons + delivery, total);
          }
        }
      }
    }
  }
});

test('the answer of the player shapes the piece, and stays text', async (t) => {
  const engine = createDemoEngine({ speed: 5000 });
  const mission = { id: 'm1', title: starters('en')[0].title, brief: '' };
  const ctx = {
    mission, employee: { name: 'Luca' }, role: { output: 'page' }, locale: 'en', session: null, input: null,
    signal: new AbortController().signal, onActivity() {}, dir: tempDir(t),
  };
  const question = await engine.run(ctx);
  assert.equal(question.kind, 'question');
  const end = await engine.run({ ...ctx, session: question.session, input: { kind: 'answer', text: '<img src=x> & Co' } });
  assert.equal(end.kind, 'delivery');
  const page = fs.readFileSync(path.join(ctx.dir, 'index.html'), 'utf8');
  assert.ok(page.includes('&#60;img src=x&#62; &#38; Co') && !page.includes('<img src=x>'));
});

test('ideas are for the simulated team only: real work costs money', (t) => {
  const { company } = setup(t);
  assert.deepEqual(jobIdeas(company), []);
  prepareDemo(company, 'fr');
  assert.deepEqual(jobIdeas(company), ideas('fr'));
  const every = ideas('fr');
  const mine = every.filter((idea) => whoFor(company.state, idea.roleId));
  assert.ok(starters('fr').length + mine.length >= 36, 'thirty-five jobs without one repeated, and without hiring anybody');
  const later = new Set(every.filter((idea) => !mine.includes(idea)).map((idea) => idea.roleId));
  const known = new Map(roles(null, { company: { locale: 'fr' }, packs: [] }).map((r) => [r.id, r.minLevel]));
  for (const id of later) assert.ok(known.get(id) > 0, `${id} is a role that opens later`);
  changeSettings(company, { engine: 'api' });
  assert.deepEqual(jobIdeas(company), []);
});

test('ideas not used yet come first, and change from one day to the next', () => {
  const list = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, title: id }));
  const ids = (missions, day) => pickIdeas(list, missions, day).map((i) => i.id);
  assert.deepEqual(ids([], 1), ['a', 'b', 'c']);
  assert.deepEqual(ids([{ title: 'a' }], 1), ['b', 'c', 'd']);
  assert.deepEqual(ids([], 2), ['d', 'e', 'a']);
  assert.deepEqual(ids(list, 1), ['a', 'b', 'c'], 'once all are used, they come round again');
  assert.deepEqual(pickIdeas([], [], 3), []);
  const people = [['a', 'x'], ['b', 'x'], ['c', 'y'], ['d', 'z'], ['e', 'x']].map(([id, roleId]) => ({ id, title: id, roleId }));
  assert.deepEqual(pickIdeas(people, [], 1).map((i) => i.id), ['a', 'c', 'd'], 'three people rather than one');
  assert.deepEqual(pickIdeas(people, [{ title: 'c' }, { title: 'd' }], 1).map((i) => i.id), ['a', 'b', 'e'], 'never one already used while others wait');
  assert.deepEqual(pickIdeas(people, [], 1, { isNew: (i) => i.roleId === 'z' }).map((i) => i.id), ['d', 'a', 'c'], 'whoever has not worked yet comes first');
});

test('the morning after, the desk says what was done the last time', () => {
  const now = new Date(2026, 5, 2, 9);
  const at = (day, hour) => new Date(2026, 5, day, hour).toISOString();
  const missions = [
    { status: 'approved', createdAt: at(1, 9), closedAt: at(1, 10) },
    { status: 'dropped', createdAt: at(1, 9), closedAt: at(1, 11) },
  ];
  assert.deepEqual(lastVisit({ missions }, now), { approved: 1 });
  assert.equal(lastVisit({ missions: [...missions, { status: 'queued', createdAt: at(2, 8) }] }, now), null);
  assert.equal(lastVisit({ missions: [] }, now), null);
});
