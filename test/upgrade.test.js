// The folder of a company written by 0.1.0, the first version people installed, with a piece to judge and a question to
// answer, in the middle of real work. Made with its code: what it holds is never edited by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { answerQuestion, createMission, decideDelivery } from '../src/core/commands-missions.js';
import { apiGame, deliver, reply, write } from '../scripts/fake-api.js';
import { tempDir, until } from '../scripts/testing.js';

const { files } = JSON.parse(fs.readFileSync(new URL('./fixtures/company-0.1.0.json', import.meta.url), 'utf8'));

test('a company left by 0.1.0 opens, and its piece and its question are finished', async (t) => {
  const dir = tempDir(t);
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  const piece = (n, file, text) => reply([write(`w${n}`, file, text), deliver(`d${n}`)]);
  const { company } = await apiGame(t, [piece(2, 'quote.md', '# Quote\n\nTwo coats: 580\n'), piece(3, 'sign.md', '# Open\n'), piece(4, 'more.md', '# More\n')],
    { dir, now: () => new Date('2026-12-27T15:00:00Z') });
  const [quote, sign] = company.state.missions.map((m) => m.id);
  const status = (id) => company.state.missions.find((m) => m.id === id).status;
  const last = (id) => company.state.deliveries.filter((d) => d.missionId === id).at(-1);
  const decide = (id, decision, note) => decideDelivery(company, last(id).id, { version: last(id).version, seal: last(id).seal, decision, note });
  assert.deepEqual([company.state.company.name, status(quote), status(sign)], ['Paint & Co', 'review', 'question']);

  const first = last(quote).id;
  decide(quote, 'fix', 'Cheaper');
  await until(() => last(quote).version === 2, { label: 'the fixed quote' });
  assert.match(fs.readFileSync(path.join(dir, 'missions', quote, '.before', first, 'quote.md'), 'utf8'), /610/);
  decide(quote, 'approve');

  answerQuestion(company, company.state.questions.find((q) => q.missionId === sign).id, { text: 'White' });
  await until(() => status(sign) === 'review', { label: 'the sign' });
  decide(sign, 'approve');

  const next = createMission(company, { title: 'One more', employeeId: 'e5' }).id;
  assert.ok(![quote, sign].includes(next));
  await until(() => status(next) === 'review', { label: 'a new job' });
  assert.deepEqual([status(quote), status(sign)], ['approved', 'approved']);
});
