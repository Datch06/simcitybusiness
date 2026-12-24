import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { openCompany, replay, apply } from '../src/core/company.js';
import { initialState } from '../src/core/state.js';
import * as world from '../src/core/commands-world.js';
import { answerQuestion, createMission, decideDelivery, stopMission } from '../src/core/commands-missions.js';
import { levelForXp, rewards, xpForLevel } from '../src/core/progress.js';
import * as progress from '../src/core/progress.js';
import { scriptedEngine, setup, tempDir, until } from '../scripts/testing.js';

const asksOnce = () => scriptedEngine({
  run(ctx) {
    if (!ctx.session) return { kind: 'question', text: 'Which colour for the cover page?', options: ['Blue'], suggestion: 'Blue', session: { n: 1 } };
    fs.writeFileSync(path.join(ctx.dir, 'result.md'), 'ok');
    return { kind: 'delivery', title: 'Done', summary: '', session: ctx.session };
  },
});

test('replaying the log from zero gives the same state', async (t) => {
  const { company, runner, dir } = setup(t, { engine: asksOnce() });
  world.foundCompany(company, { name: 'Test', locale: 'en' });
  runner.start();
  createMission(company, { title: 'Cover', employeeId: 'e3' });
  const question = await until(() => company.state.questions.find((q) => q.level === 'boss'), { label: 'question' });
  answerQuestion(company, question.id, { text: 'Blue', remember: true });
  const delivery = await until(() => company.state.deliveries[0], { label: 'delivery' });
  decideDelivery(company, delivery.id, { version: 1, seal: delivery.seal, decision: 'approve' });
  const other = createMission(company, { title: 'Stopped', employeeId: 'e6' });
  stopMission(company, other.id);
  world.addRound(company, { title: 'Weekly', employeeId: 'e3', active: false });
  world.changeSettings(company, { concurrency: 3, locale: 'fr' });
  runner.stop();

  const lines = fs.readFileSync(path.join(dir, 'events.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(replay(lines), company.state);
  assert.deepEqual(lines.reduce(apply, initialState()), company.state);
  lines.forEach((event, i) => assert.equal(event.seq, i + 1));

  company.close();
  const again = openCompany({ dir });
  assert.deepEqual(again.state, company.state);
  again.close();
});

test('apply does not change the state it is given', () => {
  const before = initialState();
  apply(before, { seq: 1, at: '2030-01-01T10:00:00.000Z', type: 'company.created', data: { name: 'A', locale: 'en', rooms: [], employees: [], settings: {} } });
  assert.deepEqual(before, initialState());
});

test('a truncated last line is cut off and the game keeps writing', (t) => {
  const dir = tempDir(t);
  const first = openCompany({ dir });
  world.foundCompany(first, { name: 'Test' });
  first.close();
  const log = path.join(dir, 'events.jsonl');
  fs.appendFileSync(log, '{"seq":2,"at":"2030-01-01T00:00:00.000Z","ty');
  fs.rmSync(path.join(dir, 'snapshot.json'));

  const second = openCompany({ dir });
  assert.equal(second.state.seq, 1);
  createMission(second, { title: 'After the crash' });
  second.close();
  assert.equal(fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse).length, 2);
});

test('a journal with nothing left to read stops with a helpful error, and is not touched', (t) => {
  const dir = tempDir(t);
  fs.writeFileSync(path.join(dir, 'events.jsonl'), 'nonsense\n{"seq":2}\n');
  assert.throws(() => openCompany({ dir }), /cannot be read\. Restore a backup/);
  assert.deepEqual([fs.readdirSync(dir), fs.readFileSync(path.join(dir, 'events.jsonl'), 'utf8')], [['events.jsonl'], 'nonsense\n{"seq":2}\n']);
});

test('levels and rewards follow the contract', () => {
  assert.deepEqual([1, 2, 3].map(xpForLevel), [50, 120, 210]);
  assert.deepEqual([0, 49, 50, 119, 120].map(levelForXp), [0, 0, 1, 1, 2]);
  assert.deepEqual(rewards({ firstTry: false }), { xp: 20, companyXp: 10, coins: 15 });
  assert.deepEqual(rewards({ firstTry: true }), { xp: 30, companyXp: 15, coins: 23 });
});

test('an early hire never gets the id of someone already there', (t) => {
  const { company } = setup(t);
  world.foundCompany(company, { name: 'Test' });
  // Enough coins before the event numbers pass the fixed ids of the starting team.
  for (let i = 0; i < 3; i += 1) company.emit('quest.claimed', { id: 'first-try-5' });
  const who = world.hire(company, { roleId: 'writer', roomId: 'studio' });
  const mission = createMission(company, { title: 'First', employeeId: who.id });
  const ids = [company.state.rooms, company.state.employees, company.state.missions].flat().map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length, ids.join(' '));
  assert.ok(who.id && mission.id);
});

test('the first hire is within reach after three approved jobs, the next ones cost more', () => {
  assert.equal(progress.hireCost({ private: { stats: { hires: 0 } } }), 75);
  assert.equal(progress.hireCost({ private: { stats: { hires: 1 } } }), 150);
  const quest = progress.QUESTS.find((q) => q.id === 'approve-3');
  assert.ok(3 * progress.BASE_REWARD.coins + quest.coins >= progress.FIRST_HIRE_COST);
});
