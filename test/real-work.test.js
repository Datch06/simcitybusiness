// From the demonstration to the player's own key: what happens when real work meets a wall, and what it costs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { answerQuestion, createMission, decideDelivery, resumeWork, retryMission, stopMission } from '../src/core/commands-missions.js';
import { addRound, changeSettings } from '../src/core/commands-world.js';
import { heldUsd } from '../src/core/budget.js';
import { quote } from '../src/core/quote.js';
import { writeKey } from '../src/engines/api/key.js';
import { guessCost, SEARCH_USD } from '../src/engines/api/pricing.js';
import { apiGame, call, deliver, delivered, failure, FAKE_KEY, passOn, reply, sendBack, write } from '../scripts/fake-api.js';
import { tempDir, until } from '../scripts/testing.js';

const bodies = (game) => game.api.requests.map((r) => r.body);
const appendOnly = (requests) => requests.slice(1).every((body, i) =>
  JSON.stringify(body.messages.slice(0, requests[i].messages.length)) === JSON.stringify(requests[i].messages));

// A copy of the folder as it is on disk at this instant: what a killed game leaves behind.
function killed(t, from) {
  const dir = path.join(tempDir(t), 'copy');
  fs.cpSync(from, dir, { recursive: true, filter: (file) => path.basename(file) !== 'lock' });
  return dir;
}

function clock(start = '2026-03-10T10:00:00') {
  let shift = 0;
  const base = new Date(start).getTime() - Date.now();
  const now = () => new Date(Date.now() + base + shift);
  now.forward = (ms) => { shift += ms; };
  return now;
}

test('what began in the demonstration is never paid, and real work waits while it is on', async (t) => {
  const game = await apiGame(t, [reply([write('w1')]), 'hang'], { settings: { engine: 'demo', concurrency: 1 } });
  const { company } = game;
  addRound(company, { title: 'Every day', brief: '', employeeId: 'e4', days: ['mon'], at: '09:00' });
  const free = game.start('Free', 'e6');
  assert.equal(free.engine, 'demo');
  // Real work begins while this one may still be on its way: it stays simulated to the end.
  changeSettings(company, { engine: 'api' });
  await until(() => company.state.missions[0].status === 'review', { label: 'simulated piece' });
  assert.equal(game.api.requests.length, 0);
  assert.deepEqual([company.state.rounds[0].active, company.state.rounds[0].paused], [false, 'real_work']);

  const paid = game.start('Paid', 'e3');
  assert.equal(paid.engine, 'api');
  await until(() => game.api.requests.length === 2, { label: 'second request' });
  changeSettings(company, { engine: 'demo' });
  await until(() => game.api.closed === 1 && game.mission().status === 'queued', { label: 'stopped at once' });
  assert.equal(heldUsd(company.state), 0);
  // The same person can still be shown at work for free meanwhile.
  createMission(company, { title: 'Free again', employeeId: 'e3' });
  await game.settled('review');
  stopMission(company, game.mission().id);
  assert.equal(game.api.requests.length, 2, 'nothing is sent while the demonstration is on');

  game.api.script.push(reply([deliver('d1')]));
  changeSettings(company, { engine: 'api', missionBudgetUsd: 1 });
  await until(() => company.state.missions[1].status === 'review', { label: 'the paid piece' });
  assert.ok(appendOnly(bodies(game)));
});

test('a refused key stops everything once, keeps the jobs, and a new key is enough to go on', async (t) => {
  const refused = failure(401, 'authentication_error', `bad ${FAKE_KEY}`);
  const game = await apiGame(t, [refused, refused], { settings: { concurrency: 2 } });
  const { company } = game;
  game.start('One', 'e3');
  game.start('Two', 'e4');
  game.start('Three', 'e6');
  await game.paused('key_refused');
  await until(() => company.state.missions.every((m) => m.status === 'queued'), { label: 'all wait' });
  assert.ok(game.api.requests.length <= 2);
  assert.equal(company.state.spend.todayUsd, 0);
  assert.equal(company.state.journal.filter((j) => j.kind === 'work.paused').length, 1);
  const energy = company.state.energy.used;

  game.api.script.push(delivered(), delivered(), delivered());
  await new Promise((r) => setTimeout(r, 15));
  writeKey(game.dir, 'another-fake-key-for-tests-0000');
  await until(() => company.state.missions.filter((m) => m.status === 'review').length === 3, { label: 'all done' });
  assert.equal(company.state.pause, null);
  assert.equal(company.state.energy.used, energy + (3 - energy), 'a job that waited is not counted twice');
});

test('without a network nothing is lost nor paid, and the team tries again by itself', async (t) => {
  const now = clock();
  const game = await apiGame(t, [reply([write('w1')]), ...Array.from({ length: 4 }, () => failure(529, 'overloaded_error'))], { now });
  game.start();
  await game.paused('overloaded');
  const cost = game.mission().costUsd;
  assert.ok(Date.parse(game.company.state.pause.retryAt) > now().getTime());
  game.api.script.push(reply([deliver('d1')]));
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(game.api.requests.length, 5, 'not before the time said');
  now.forward(31_000);
  await game.settled('review');
  assert.ok(appendOnly(bodies(game)), 'the same conversation goes on');
  assert.equal(bodies(game).at(-1).messages.length, 3);
  assert.equal(game.mission().costUsd, cost * 2, 'only the two answers are paid');

  // Nobody at the other end: no connection, so nothing can be billed.
  const far = await apiGame(t, [], { baseUrl: 'http://127.0.0.1:9' });
  far.start();
  await far.paused('network');
  assert.deepEqual([far.mission().costUsd, far.waits.length], [0, 3]);
  resumeWork(far.company);
  assert.equal(far.company.state.pause, null);
});

test('a line cut after sending is counted at its worst, told, and asked again only by the player', async (t) => {
  const game = await apiGame(t, [reply([write('w1')]), 'drop'], { settings: { missionBudgetUsd: 1 } });
  game.start();
  await game.settled('failed');
  const mission = game.mission();
  assert.deepEqual([mission.error, mission.needsYou], ['no_answer', true]);
  assert.equal(game.api.requests.length, 2);
  assert.ok(mission.unsureUsd > 0.3 && mission.costUsd <= 1, String(mission.costUsd));
  game.api.script.push(reply([deliver('d1')]));
  retryMission(game.company, mission.id);
  await game.settled('review');
  assert.ok(appendOnly(bodies(game)));
  assert.equal(game.company.state.energy.used, 1);
});

test('a job that reaches its limit goes on where it was once the player adds money', async (t) => {
  const costly = reply([write('w1')], 'tool_use', { input_tokens: 60_000, output_tokens: 8000 });
  const game = await apiGame(t, [costly, reply([deliver('d1')], 'tool_use', { input_tokens: 61_000, output_tokens: 100 })]);
  game.start();
  await game.settled('failed');
  const { error, costUsd, needUsd, id } = game.mission();
  assert.equal(error, 'budget_mission');
  assert.ok(costUsd <= 0.5 && needUsd > 0.5 - costUsd);
  assert.throws(() => retryMission(game.company, id, { moreUsd: -1 }), { code: 'invalid' });
  retryMission(game.company, id, { moreUsd: 0.5 });
  await game.settled('review');
  assert.ok(appendOnly(bodies(game)));
  assert.ok(game.mission().costUsd <= 1);
  assert.throws(() => retryMission(game.company, id), { code: 'closed' });
});

test('near the end of its budget, the employee is told to hand in what is there', async (t) => {
  const big = reply([write('w1')], 'tool_use', { input_tokens: 20_000, output_tokens: 8000 });
  const game = await apiGame(t, [big, reply([deliver('d1', ['The last part is missing.'])])]);
  game.start();
  await game.settled('review');
  const last = bodies(game)[1].messages.at(-1).content;
  assert.equal(last[0].type, 'tool_result');
  assert.match(last.at(-1).text, /almost used up/);
  assert.deepEqual(game.company.state.deliveries[0].checks, ['The last part is missing.']);
});

test('two jobs at once never pass the limit of the day, even when the game is killed in between', async (t) => {
  const now = clock();
  const settings = { dailyBudgetUsd: 0.6, missionBudgetUsd: 0.5, concurrency: 2 };
  const game = await apiGame(t, ['hang', 'hang'], { settings, now });
  game.start('One', 'e3');
  game.start('Two', 'e4');
  await until(() => game.api.requests.length === 2, { label: 'two requests' });
  const { state } = game.company;
  assert.ok(heldUsd(state) > 0.4 && heldUsd(state) <= 0.6, String(heldUsd(state)));
  // The most both answers can cost, from the requests that really left.
  const [a, b] = bodies(game);
  assert.ok((a.max_tokens + b.max_tokens) * 20e-6 < 0.6);

  const dir = killed(t, game.dir);
  const after = await apiGame(t, [], { dir, now, key: null, settings });
  const spent = after.company.state.spend.todayUsd;
  assert.ok(Math.abs(spent - heldUsd(state)) < 1e-6, 'what was on its way counts as spent');
  assert.equal(heldUsd(after.company.state), 0);
  await after.paused('budget_day');
  assert.equal(after.api.requests.length, 0);
  assert.ok(after.company.state.missions.every((m) => m.status === 'queued' && m.costUsd + 1e-9 >= m.unsureUsd));

  // Raising the limit is enough, and so is the next day.
  after.api.script.push(delivered(), delivered());
  changeSettings(after.company, { dailyBudgetUsd: 2, missionBudgetUsd: 1 });
  await until(() => after.company.state.missions.every((m) => m.status === 'review'), { label: 'both done' });

  const tomorrow = await apiGame(t, [], { dir: killed(t, game.dir), now, key: null, settings: { ...settings, missionBudgetUsd: 2 } });
  await tomorrow.paused('budget_day');
  tomorrow.api.script.push(delivered(), delivered());
  now.forward(24 * 3600_000);
  await until(() => tomorrow.company.state.missions.every((m) => m.status === 'review'), { label: 'the day after' });
  assert.equal(tomorrow.company.view().spend.todayUsd, 0.016);
});

test('a game killed after an answer goes on from it, without paying for it twice', async (t) => {
  const game = await apiGame(t, [reply([write('w1')]), 'hang']);
  game.start();
  await until(() => game.api.requests.length === 2, { label: 'second request' });
  const after = await apiGame(t, [reply([deliver('d1')])], { dir: killed(t, game.dir), key: null, settings: { missionBudgetUsd: 2 } });
  await after.settled('review');
  assert.deepEqual(bodies(after)[0].messages, bodies(game)[1].messages);
  assert.ok(after.company.state.journal.some((j) => j.kind === 'mission.requeued'));
});

test('the chief reads the piece first, sends it back once at most, and never blocks it', async (t) => {
  const settings = { chiefReviews: true };
  const good = await apiGame(t, [delivered(), passOn('Solid work.')], { settings });
  good.start();
  await good.settled('review');
  const chief = good.company.state.employees.find((e) => e.id === 'e2').name;
  assert.deepEqual(good.company.state.deliveries[0].review, { by: chief, verdict: 'ok', note: 'Solid work.' });
  const card = bodies(good)[1];
  assert.deepEqual(card.tools.map((tool) => tool.name), ['pass_on', 'send_back']);
  assert.match(card.messages[0].content, /# Done/, 'the chief sees the file itself');
  assert.ok(good.mission().costUsd > 0.015, 'the reading is counted too');

  const back = await apiGame(t, [delivered(), sendBack('The total is wrong.'), reply([write('w2', 'result.md', '# Right\n'), deliver('d2')])], { settings });
  back.start();
  await back.settled('review');
  assert.equal(back.api.requests.length, 3);
  const [delivery] = back.company.state.deliveries;
  assert.deepEqual([delivery.version, delivery.review.verdict, delivery.review.note], [1, 'fixed', 'The total is wrong.']);
  assert.match(JSON.stringify(bodies(back)[2].messages.at(-1)), /The total is wrong/);
  assert.ok(appendOnly([bodies(back)[0], bodies(back)[2]]));

  const told = await apiGame(t, [delivered(), sendBack('- You made up the size.', 'The size was made up.'), delivered()], { settings });
  told.start();
  await told.settled('review');
  assert.equal(told.company.state.deliveries[0].review.note, 'The size was made up.', 'the boss reads what is written for the boss');
  const remarks = JSON.stringify(bodies(told)[2].messages.at(-1));
  assert.ok(remarks.includes('You made up the size') && remarks.includes('never saw this first version'));

  // A new version asked for by the boss is read again.
  back.api.script.push(reply([write('w3'), deliver('d3')]), passOn());
  decideDelivery(back.company, delivery.id, { version: 1, seal: delivery.seal, decision: 'fix', note: 'shorter' });
  await until(() => back.company.state.deliveries.length === 2, { label: 'second version' });
  assert.equal(back.company.state.deliveries[1].review.verdict, 'ok');

  const alone = await apiGame(t, [delivered(), failure(500, 'api_error', 'x', { 'x-should-retry': 'false' })], { settings });
  alone.start();
  await alone.settled('review');
  assert.equal(alone.company.state.deliveries[0].review.verdict, 'skipped');

  // Nobody reads the work of the chief but the boss.
  const lead = await apiGame(t, [delivered()], { settings });
  lead.start('By the chief', 'e2');
  await lead.settled('review');
  assert.equal(lead.company.state.deliveries[0].review, undefined);
});

test('a game killed while the chief reads keeps the piece', async (t) => {
  const settings = { chiefReviews: true };
  const game = await apiGame(t, [delivered(), 'hang'], { settings });
  game.start();
  await until(() => game.api.requests.length === 2, { label: 'the reading' });
  const after = await apiGame(t, [passOn()], { dir: killed(t, game.dir), key: null, settings: { ...settings, missionBudgetUsd: 1 } });
  await after.settled('review');
  assert.equal(after.api.requests.length, 1, 'only the reading is asked again');
  assert.equal(after.company.state.deliveries[0].review.verdict, 'ok');
});

test('one question for a whole job', async (t) => {
  const game = await apiGame(t, [
    reply([call('q1', 'ask_boss', { text: 'Which tone?' })]),
    reply([call('q2', 'ask_boss', { text: 'And which colour?' })]),
    delivered(),
  ]);
  game.start();
  await game.settled('question');
  answerQuestion(game.company, game.company.state.questions[0].id, { text: 'Warm' });
  await game.settled('review');
  assert.equal(game.company.state.questions.length, 1);
  const [result] = bodies(game)[2].messages.at(-1).content;
  assert.equal(result.is_error, true);
  assert.match(result.content, /to_check/);
});

test('links nobody gave are pointed out to the player, the others are not', async (t) => {
  const text = 'See https://made-up.test/report and https://given.test/page. Also https://www.w3.org/2000/svg';
  const game = await apiGame(t, [reply([write('w1', 'result.md', text), call('r1', 'read_file', { path: 'result.md' })]), reply([deliver('d1', ['The date.'])])]);
  createMission(game.company, { title: 'Links', brief: 'Use https://given.test/page', employeeId: 'e3' });
  await game.settled('review');
  const { checks } = game.company.state.deliveries[0];
  assert.equal(checks.length, 2);
  assert.match(checks[1], /https:\/\/made-up\.test\/report/);
  assert.doesNotMatch(checks[1], /given|w3/);
});

test('another model takes over the same conversation', async (t) => {
  const missing = failure(404, 'not_found_error');
  const game = await apiGame(t, [reply([write('w1')]), missing, reply([deliver('d1')])]);
  game.start();
  await game.paused('model_unavailable');
  assert.equal(game.company.state.pause.model, 'claude-opus-5-6');
  changeSettings(game.company, { model: 'claude-sonnet-5-6' });
  await game.settled('review');
  assert.deepEqual(bodies(game).map((b) => b.model), ['claude-opus-5-6', 'claude-opus-5-6', 'claude-sonnet-5-6']);
  assert.deepEqual(bodies(game)[2].messages, bodies(game)[1].messages);
});

test('the price said beforehand is a guess, then what the last jobs cost', async (t) => {
  const game = await apiGame(t, [delivered(), delivered(), delivered()]);
  const before = game.company.view().quote;
  assert.deepEqual([before.from, before.leftTodayUsd], ['guess', 2]);
  assert.ok(before.usualUsd > 0.05 && before.usualUsd < 0.5);
  for (const who of ['e3', 'e4', 'e6']) game.start('Job', who);
  await until(() => game.company.state.missions.every((m) => m.status === 'review'), { label: 'three jobs' });
  assert.deepEqual(quote(game.company.state, new Date()), {
    usualUsd: 0.008, from: 'jobs', web: { usualUsd: 0.39, from: 'guess' }, searchers: [], leftTodayUsd: 1.976,
  });
});

test('a trade that searches the web has a price of its own, first a guess, then its own jobs', async (t) => {
  const searched = () => reply([write('w1'), deliver('d1')], 'tool_use', { input_tokens: 10_000, output_tokens: 2000 });
  const game = await apiGame(t, [searched(), searched(), searched()]);
  const before = game.company.view().quote;
  assert.deepEqual([before.web, before.searchers], [{ usualUsd: 0.39, from: 'guess' }, ['e8', 'e9']]);
  assert.ok(before.usualUsd < before.web.usualUsd);
  const reviewed = () => until(() => game.company.state.missions.every((m) => m.status !== 'queued' && m.status !== 'working'), { label: 'searching jobs' });
  for (const who of ['e8', 'e9']) assert.equal(game.start('Look it up', who).web, true);
  await reviewed();
  // Somebody waiting for a decision takes nothing else: approve one to give a third job.
  const { id, version, seal } = game.company.state.deliveries.find((d) => d.employeeId === 'e9');
  decideDelivery(game.company, id, { version, seal, decision: 'approve' });
  game.start('Look it up again', 'e9');
  await reviewed();
  const after = game.company.view().quote;
  assert.deepEqual(after.web, { usualUsd: 0.08, from: 'jobs' });
  assert.deepEqual([after.usualUsd, after.from], [before.usualUsd, 'guess'], 'they say nothing of the other trades');

  // The job keeps its kind once its person has left; a job written down before that goes by who did it.
  const state = structuredClone(game.company.state);
  assert.equal(quote(state, new Date()).web.from, 'jobs');
  for (const mission of state.missions) delete mission.web;
  assert.deepEqual(quote(state, new Date(), new Set(['e8', 'e9'])).web, after.web);
  assert.equal(quote(state, new Date()).from, 'jobs');

  // Another model has its own first figure, never under the fees of its searches.
  changeSettings(game.company, { model: 'claude-sonnet-5-6' });
  assert.deepEqual(game.company.view().quote.web, { usualUsd: 0.21, from: 'guess' });
  assert.ok(guessCost('claude-haiku-5-5', true) > 3 * SEARCH_USD);
});
