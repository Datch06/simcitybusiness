// Goals, rewards and the mistakes hidden in the work: what the player is playing for.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { TOKEN_HEADER } from '../src/config.js';
import { openCompany, replay } from '../src/core/company.js';
import { createMission, decideDelivery } from '../src/core/commands-missions.js';
import * as world from '../src/core/commands-world.js';
import { QUESTS, nextPlot, roomSlots } from '../src/core/progress.js';
import { prepareDemo } from '../src/demo-setup.js';
import { startGame } from '../src/game.js';
import { currentGoal } from '../web/hud/model.js';
import { cleanup, demoAt, request, scriptedEngine, setup, tempDir, until } from '../scripts/testing.js';

const OLD = new URL('./fixtures/journal-0.1.0.jsonl', import.meta.url);

test('a journal written by 0.1.0 replays to the same company', () => {
  const events = fs.readFileSync(OLD, 'utf8').trim().split('\n').map(JSON.parse);
  assert.ok(events.every((e) => !('day' in e)), 'written before events carried the day');
  const state = replay(events);
  const { level, xp, coins, day } = state.company;
  assert.deepEqual({ level, xp, coins, day }, { level: 1, xp: 115, coins: 131, day: 1 });
  assert.deepEqual(state.employees.map((e) => [e.name, e.xp, e.level, e.trust]), [
    ['Noor', 0, 0, 50], ['Ines', 0, 0, 50], ['Mateo', 110, 1, 71], ['Aiko', 30, 0, 56], ['Jonas', 0, 0, 50],
    ['Priya', 30, 0, 56], ['Luca', 30, 0, 56], ['Amara', 0, 0, 46], ['Elif', 30, 0, 56], ['Sofia', 0, 0, 50],
  ]);
  assert.deepEqual(state.rooms.map((r) => r.level), [1, 1, 2, 1, 1]);
  assert.deepEqual(state.achievements.map((a) => a.id), ['first-delivery', 'first-hire', 'first-decor', 'first-rule', 'five-first-try', 'trusted']);
  assert.equal(state.energy.used, 9);
  // What was collected stays collected, and the new goals are there too.
  const claimed = state.quests.filter((q) => q.claimed).map((q) => q.id);
  assert.deepEqual(claimed.sort(), ['approve-3', 'first-decor']);
  assert.deepEqual(state.quests.map((q) => q.id), QUESTS.map((q) => q.id));
});

test('a snapshot of an older version is dropped, and the game goes on', (t) => {
  const dir = tempDir(t);
  fs.copyFileSync(OLD, path.join(dir, 'events.jsonl'));
  fs.writeFileSync(path.join(dir, 'snapshot.json'), JSON.stringify({ format: 3, seq: 68, state: { seq: 68, company: { coins: 9999 } } }));
  const company = openCompany({ dir });
  cleanup(t, () => company.close());
  assert.equal(company.state.company.coins, 131);
  world.claimQuest(company, 'first-rule');
  assert.equal(company.state.company.coins, 151);
  assert.ok(createMission(company, { title: 'One more' }));
});

// One delivery after another, decided by the test.
async function office(t, options = {}) {
  let time = new Date(2026, 5, 1, 10);
  let flaw;
  const engine = scriptedEngine({
    run(ctx) {
      fs.writeFileSync(path.join(ctx.dir, 'result.md'), `# ${ctx.mission.title} ${Math.random()}\n`);
      return { kind: 'delivery', title: ctx.mission.title, summary: '', session: { n: 1 }, flaw: ctx.input?.fix || ctx.session ? undefined : flaw };
    },
  });
  const game = setup(t, { engine, now: () => new Date(time), ...options });
  const { company, runner } = game;
  world.foundCompany(company, { name: 'Test', locale: 'en' });
  runner.start();
  const waitingFor = (mission) => until(() => company.state.deliveries.find((d) => d.missionId === mission.id && !d.decision), { label: 'delivery' });
  return {
    ...game,
    tomorrow: () => { time = new Date(time.getTime() + 24 * 3600 * 1000); },
    async hand(title, hidden) {
      flaw = hidden;
      const mission = createMission(company, { title, employeeId: 'e3' });
      return waitingFor(mission);
    },
    async decide(delivery, decision) {
      decideDelivery(company, delivery.id, { ...delivery, decision, note: 'Read the request again' });
      if (decision === 'fix') return waitingFor({ id: delivery.missionId });
      return company.state.deliveries.find((d) => d.id === delivery.id);
    },
  };
}

test('seeing a mistake pays as much as good work, missing it pays less', async (t) => {
  const { company, hand, decide } = await office(t);
  const good = await decide(await hand('Good'), 'approve');
  assert.deepEqual([good.reward.coins, good.flaw], [23, undefined]);

  const missed = await decide(await hand('Wrong day', 'Friday, not Monday.'), 'approve');
  assert.deepEqual([missed.reward.coins, missed.flaw], [15, 'Friday, not Monday.']);

  const first = await hand('Wrong price', '3, not 4.');
  assert.equal(company.view().deliveries.find((d) => d.id === first.id).flaw, undefined, 'the page does not know yet');
  const second = await decide(first, 'fix');
  assert.equal(company.state.deliveries.find((d) => d.id === first.id).flaw, '3, not 4.');
  const spotted = await decide(second, 'approve');
  assert.deepEqual([spotted.reward.coins, spotted.flaw], [23, undefined]);

  // A change of mind on sound work is not a mistake found.
  const redone = await decide(await decide(await hand('Fine'), 'fix'), 'approve');
  assert.equal(redone.reward.coins, 15);
  const { stats } = company.state.private;
  assert.deepEqual([stats.approved, stats.firstTry, stats.spotted], [4, 1, 1]);
  assert.ok(company.state.achievements.some((a) => a.id === 'sharp-eye'));
  assert.deepEqual(replay(fs.readFileSync(path.join(company.dir, 'events.jsonl'), 'utf8').trim().split('\n').map(JSON.parse)), company.state);
});

test('the goal of the day is collected once and comes back the next day', async (t) => {
  const { company, hand, decide, tomorrow } = await office(t);
  assert.throws(() => world.claimQuest(company, 'daily'), { code: 'not_claimable' });
  for (const title of ['A', 'B', 'C']) await decide(await hand(title), 'approve');
  assert.deepEqual([company.view().daily.progress, company.view().daily.done], [3, true]);
  const { coins } = company.state.company;
  assert.deepEqual(world.claimQuest(company, 'daily'), { coins: 25 });
  assert.equal(company.state.company.coins, coins + 25);
  assert.throws(() => world.claimQuest(company, 'daily'), { code: 'not_claimable' });

  tomorrow();
  const morning = company.view();
  assert.deepEqual([morning.company.day, morning.daily.progress, morning.daily.done, morning.daily.claimed], [2, 0, false, false]);
  await decide(await hand('D'), 'approve');
  assert.deepEqual([company.view().company.day, company.view().daily.progress], [2, 1]);
});

test('yesterday’s goal cannot be collected this morning', async (t) => {
  const { company, hand, decide, tomorrow } = await office(t);
  for (const title of ['A', 'B', 'C']) await decide(await hand(title), 'approve');
  tomorrow();
  assert.throws(() => world.claimQuest(company, 'daily'), { code: 'not_claimable' });
});

test('there is always one goal to show', () => {
  const quests = (done, claimed = done) => QUESTS.map((q) => ({ ...q, progress: 0, done: done.includes(q.id), claimed: claimed.includes(q.id) }));
  const daily = { progress: 0, goal: 3, coins: 25, done: false, claimed: false };
  const rooms = [1, 2, 3, 4, 5];
  const goal = (list, level = 0, today = daily) => currentGoal({ quests: list, daily: today, rooms, company: { level, slots: roomSlots(level), nextPlot: nextPlot(level) } });
  assert.deepEqual([goal(quests([])).id, goal(quests([])).kind], ['first-approval', 'next']);
  assert.deepEqual([goal(quests(['approve-3'], [])).id, goal(quests(['approve-3'], [])).kind], ['approve-3', 'collect']);
  const all = QUESTS.map((q) => q.id);
  const butOffice = all.filter((id) => id !== 'new-office');
  assert.equal(goal(quests(butOffice)).id, 'daily', 'the office waits for its level');
  assert.equal(goal(quests(butOffice), 2).id, 'new-office');
  assert.equal(goal(quests(butOffice), 0, { ...daily, done: true, claimed: true }).locked, 2);
  const butBreakRoom = all.filter((id) => id !== 'break-room');
  assert.equal(goal(quests(butBreakRoom), 2, { ...daily, done: true, claimed: true }).locked, 4, 'a free plot is not enough');
  assert.equal(goal(quests(all), 3, { ...daily, done: true, claimed: true }).kind, 'rest');
});

test('the starting jobs do not count as jobs given by the player', (t) => {
  const { company } = setup(t);
  prepareDemo(company, 'en');
  const given = () => company.state.quests.find((q) => q.id === 'first-job').done;
  assert.equal(given(), false);
  createMission(company, { title: 'Mine' });
  assert.equal(given(), true);
});

test('a mistake the engine knows about never reaches the page before the decision', async (t) => {
  const game = await startGame({ dir: tempDir(t), port: 0, runner: { engines: () => demoAt(4000), chiefDelayMs: 1, tickMs: 20 } });
  cleanup(t, () => game.close());
  const { company, port } = game;
  let live = '';
  const stream = http.get({ host: '127.0.0.1', port, path: '/api/live', headers: { [TOKEN_HEADER]: game.token } }, (res) => res.on('data', (c) => { live += c; }));
  stream.on('error', () => {});
  cleanup(t, () => stream.destroy());
  await until(() => live, { label: 'live page' });
  prepareDemo(company, 'en');
  createMission(company, { title: 'Add up this month’s expenses', employeeId: 'e3' });
  const delivery = await until(() => company.state.deliveries.find((d) => /expenses/.test(d.title)), { label: 'delivery' });
  await until(() => live.includes(delivery.seal), { label: 'the page to hear about it' });
  assert.match(fs.readFileSync(path.join(company.dir, 'events.jsonl'), 'utf8'), /total said 265/);
  const { text } = await request(port, { path: '/api/state', headers: { [TOKEN_HEADER]: game.token } });
  assert.ok(text.includes(delivery.seal));
  for (const seen of [live, text]) assert.doesNotMatch(seen, /total said 265|"flaw"/);

  decideDelivery(company, delivery.id, { ...delivery, decision: 'approve', note: '' });
  await until(() => live.includes('total said 265'), { label: 'the mistake to be told' });
});
