// Every wall real work can meet: it stops, nothing more leaves, the boss is told, what was spent stays, and it goes on.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TOKEN_HEADER } from '../src/config.js';
import { resumeWork, retryMission } from '../src/core/commands-missions.js';
import { changeSettings } from '../src/core/commands-world.js';
import { gameOptions } from '../src/core/options.js';
import { createApiEngine } from '../src/engines/api/index.js';
import { writeKey } from '../src/engines/api/key.js';
import { startGame } from '../src/game.js';
import { apiGame, call, deliver, delivered, FAKE_KEY, failure, fakeApi, later, passOn, reply, write } from '../scripts/fake-api.js';
import { cleanup, request, scriptedEngine, setup, tempDir, until } from '../scripts/testing.js';

const OTHER_KEY = 'another-fake-key-for-tests-0000';
const french = JSON.parse(fs.readFileSync(new URL('../web/i18n/fr.json', import.meta.url), 'utf8'));
const settle = () => new Promise((resolve) => { setTimeout(resolve, 100); });
const unauthorized = () => failure(401, 'authentication_error', 'invalid x-api-key');
const noCredit = () => failure(400, 'invalid_request_error', 'Your credit balance is too low to access the Claude API.');
const tooMany = () => failure(429, 'rate_limit_error', 'Too many requests');
const cents = (usd) => Math.round(usd * 1e6) / 1e6;

// The game as the player runs it, spoken to by its page only.
async function play(t) {
  const api = await fakeApi(t);
  const dir = tempDir(t);
  writeKey(dir, FAKE_KEY);
  const engine = createApiEngine({ baseUrl: api.url, env: {}, sleep: async () => {} });
  const game = await startGame({
    dir, port: 0, runner: { engines: (id) => (id === 'api' ? engine : scriptedEngine()), tickMs: 20, chiefDelayMs: 1 },
  });
  cleanup(t, () => game.close());
  const host = `127.0.0.1:${game.port}`;
  const send = async (method, path, body) => {
    const headers = { host, [TOKEN_HEADER]: game.token, origin: `http://${host}`, [TOKEN_HEADER]: game.token, 'content-type': 'application/json' };
    const answer = await request(game.port, { method, path, headers, body: body && JSON.stringify(body) });
    assert.equal(answer.status, 200, `${method} ${path}: ${answer.text}`);
    return JSON.parse(answer.text);
  };
  const state = () => send('GET', '/api/state');
  const reach = async (check, label) => {
    const end = Date.now() + 10_000;
    for (;;) {
      const now = await state();
      if (check(now)) return now;
      assert.ok(Date.now() < end, `Timed out waiting for ${label}`);
      await new Promise((resolve) => { setTimeout(resolve, 5); });
    }
  };
  return { api, dir, send, state, reach };
}

test('a whole game through the server meets every wall, and goes on after each one', async (t) => {
  const { api, dir, send, state, reach } = await play(t);
  await send('POST', '/api/company', { name: 'Atelier', locale: 'fr' });
  await send('PATCH', '/api/settings', { engine: 'api', chiefAnswers: false, dailyBudgetUsd: 20, missionBudgetUsd: 0.5 });
  let asked = 0;
  // Ticks go by: the number of requests must not move.
  const nothingMore = async (more) => {
    asked += more;
    await settle();
    assert.equal(api.requests.length, asked);
  };
  const give = (title) => send('POST', '/api/missions', { title, employeeId: 'e3' });
  const missionIn = (now, id) => now.missions.find((m) => m.id === id);
  const paused = (reason) => reach((now) => now.pause?.reason === reason && now.missions.every((m) => m.status !== 'working'), reason);
  const spentIsKept = (now) => assert.equal(now.spend.todayUsd, cents(now.missions.reduce((sum, m) => sum + m.costUsd, 0)));
  // The job ends well, the chief reads it, the boss approves: the desk is free for the next case.
  const finish = async (id) => {
    const now = await reach((s) => missionIn(s, id).status === 'review', 'the piece');
    const piece = now.deliveries.find((d) => d.id === missionIn(now, id).deliveryId);
    assert.equal(now.pause, null);
    await send('POST', `/api/deliveries/${piece.id}/decide`, { version: piece.version, seal: piece.seal, decision: 'approve' });
  };
  const handIn = () => [reply([deliver('d1')]), passOn()];
  // The conversation went on: what had been paid for was sent back, not asked for again.
  const wentOn = (at) => assert.equal(api.requests[at].body.messages.length, 3);

  // The limit of the job.
  api.script.push(reply([write('w1')], 'tool_use', { input_tokens: 60_000, output_tokens: 8000 }));
  const big = await give('Trop grosse');
  let now = await reach((s) => missionIn(s, big.id).status === 'failed', 'the limit of the job');
  assert.deepEqual([missionIn(now, big.id).error, missionIn(now, big.id).needsYou, missionIn(now, big.id).costUsd], ['budget_mission', true, 0.4]);
  assert.ok(french['fail.budget_mission']);
  await nothingMore(1);
  // Going on without more money sends nothing.
  await send('POST', `/api/missions/${big.id}/retry`, {});
  await reach((s) => missionIn(s, big.id).status === 'failed', 'the same limit');
  await nothingMore(0);
  api.script.push(...handIn());
  await send('POST', `/api/missions/${big.id}/retry`, { moreUsd: 0.5 });
  await finish(big.id);
  wentOn(asked);
  await nothingMore(2);

  // The limit of the day.
  const spent = (await state()).spend.todayUsd;
  await send('PATCH', '/api/settings', { dailyBudgetUsd: cents(spent + 0.01) });
  const late = await give('Après la limite');
  now = await paused('budget_day');
  assert.ok(french['pause.why.budget_day']);
  assert.equal(now.spend.todayUsd, spent);
  await nothingMore(0);
  api.script.push(reply([write('w1')]), ...handIn());
  await send('PATCH', '/api/settings', { dailyBudgetUsd: 20 });
  await finish(late.id);
  await nothingMore(3);

  // The key is refused, then the credit runs out, then the service asks to slow down: each time after a first answer.
  const walls = [
    { reason: 'key_refused', answers: [unauthorized()], goOn: () => writeKey(dir, OTHER_KEY) },
    { reason: 'no_credit', answers: [noCredit()], goOn: () => send('POST', '/api/work/resume', {}) },
    { reason: 'rate_limited', answers: [tooMany(), tooMany(), tooMany(), tooMany()], goOn: () => send('POST', '/api/work/resume', {}) },
  ];
  for (const { reason, answers, goOn } of walls) {
    const before = (await state()).spend.todayUsd;
    api.script.push(reply([write('w1')]), ...answers);
    const job = await give(reason);
    now = await paused(reason);
    assert.ok(french[`pause.why.${reason}`]);
    assert.equal(missionIn(now, job.id).status, 'queued');
    assert.equal(missionIn(now, job.id).costUsd, 0.008, 'the first answer stays counted, the refused request is not');
    assert.equal(now.spend.todayUsd, cents(before + 0.008));
    await nothingMore(1 + answers.length);
    api.script.push(...handIn());
    await goOn();
    await finish(job.id);
    wentOn(asked);
    await nothingMore(2);
  }

  // The answer is cut in the middle: it may be billed, so it is counted, and only the boss asks again.
  api.script.push(reply([write('w1')]), 'half');
  const cut = await give('Coupée');
  now = await reach((s) => missionIn(s, cut.id).status === 'failed', 'the cut');
  const mission = missionIn(now, cut.id);
  assert.deepEqual([mission.error, mission.needsYou], ['no_answer', true]);
  assert.ok(french['fail.no_answer']);
  assert.ok(mission.unsureUsd > 0.3 && mission.costUsd > mission.unsureUsd, String(mission.costUsd));
  spentIsKept(now);
  await nothingMore(2);
  api.script.push(...handIn());
  await send('POST', `/api/missions/${cut.id}/retry`, {});
  await finish(cut.id);
  wentOn(asked);
  await nothingMore(2);

  now = await state();
  assert.ok(now.missions.every((m) => m.status === 'approved'));
  spentIsKept(now);
});

test('once one job meets a wall, the others send nothing more: what is on its way ends and is kept', async (t) => {
  const onItsWay = later(reply([write('w1')]));
  const game = await apiGame(t, [onItsWay, unauthorized()], { settings: { concurrency: 2 } });
  const { company } = game;
  const first = game.start('One', 'e3');
  await until(() => game.api.requests.length === 1, { label: 'the first request' });
  game.start('Two', 'e4');
  await game.paused('key_refused');
  onItsWay.send();
  await until(() => company.state.missions.every((m) => m.status === 'queued'), { label: 'both wait' });
  await settle();
  assert.equal(game.api.requests.length, 2);
  assert.equal(company.state.pause.reason, 'key_refused');
  assert.equal(company.state.missions.find((m) => m.id === first.id).costUsd, 0.008);

  game.api.script.push(reply([deliver('d1')]), reply([deliver('d1')]), delivered());
  await settle();
  writeKey(game.dir, OTHER_KEY);
  await until(() => company.state.missions.every((m) => m.status === 'review'), { label: 'both done' });
});

test('a job that waits to try again gives up once another has paused the work', async (t) => {
  let wake;
  const asleep = new Promise((resolve) => { wake = resolve; });
  const game = await apiGame(t, [tooMany(), unauthorized()], { settings: { concurrency: 2 }, sleep: () => asleep });
  game.start('One', 'e3');
  await until(() => game.waits.length === 1, { label: 'the wait' });
  game.start('Two', 'e4');
  await game.paused('key_refused');
  wake();
  await until(() => game.company.state.missions.every((m) => m.status === 'queued'), { label: 'both wait' });
  await settle();
  assert.equal(game.api.requests.length, 2);
  assert.equal(game.company.state.pause.reason, 'key_refused');
  assert.equal(game.company.state.spend.todayUsd, 0);
});

test('a key refused at the reading of the chief hands the piece over and stops the rest', async (t) => {
  const game = await apiGame(t, [delivered(), unauthorized()], { settings: { chiefReviews: true } });
  game.start('One', 'e3');
  await game.paused('key_refused');
  const [delivery] = game.company.state.deliveries;
  assert.deepEqual([game.mission().status, delivery.review.verdict, delivery.review.halt], ['review', 'skipped', undefined]);
  assert.equal(game.mission().costUsd, 0.008);
  game.start('Two', 'e4');
  await settle();
  assert.equal(game.api.requests.length, 2);
});

test('a chief who meets a wall keeps the question, and answers it once work goes on', async (t) => {
  const question = reply([call('q1', 'ask_boss', { text: 'Which tone?' })]);
  const game = await apiGame(t, [question, noCredit()], { settings: { chiefAnswers: true } });
  game.start();
  await game.paused('no_credit');
  await settle();
  const asked = () => game.company.state.questions[0];
  assert.deepEqual([game.mission().status, asked().level, asked().answer], ['question', 'chief', null]);
  assert.equal(game.api.requests.length, 2);
  game.api.script.push(reply([call('c1', 'pass_up', { note: 'Your call.' })]));
  resumeWork(game.company);
  await until(() => asked().level === 'boss', { label: 'passed up' });
  assert.equal(asked().chiefNote, 'Your call.');
});

test('a search that meets a wall keeps the answer that asked for it', async (t) => {
  const search = reply([call('s1', 'web_search', { query: 'prices' })]);
  const game = await apiGame(t, [search, unauthorized()]);
  game.start('Look it up', 'e9');
  await game.paused('key_refused');
  await settle();
  assert.equal(game.api.requests.length, 2);
  assert.equal(game.mission().costUsd, 0.008);
  game.api.script.push(delivered());
  await settle();
  writeKey(game.dir, OTHER_KEY);
  await game.settled('review');
  const { messages } = game.api.requests[2].body;
  assert.equal(messages.length, 3);
  assert.match(messages[2].content[0].content, /search was not made/);
});

test('without credit, starting the game again sends nothing: the boss says when to go on', async (t) => {
  const game = await apiGame(t, [noCredit()]);
  game.start();
  await game.paused('no_credit');
  await game.runner.stop();
  game.company.close();
  // The game as it starts again: the journal is read, and nothing is chosen anew.
  const api = await fakeApi(t);
  const engine = createApiEngine({ baseUrl: api.url, env: {} });
  const after = setup(t, { engines: () => engine, dir: game.dir });
  after.runner.start();
  await settle();
  assert.equal(api.requests.length, 0);
  assert.equal(after.company.state.pause.reason, 'no_credit');
  api.script.push(delivered());
  resumeWork(after.company);
  await until(() => after.company.state.missions[0].status === 'review', { label: 'done' });
});

test('the page learns that the key comes from the environment, and nothing of the key', async (t) => {
  const game = await apiGame(t, []);
  const options = gameOptions(game.company, { ANTHROPIC_API_KEY: FAKE_KEY });
  assert.equal(options.keyFromEnv, true);
  assert.ok(!JSON.stringify(options).includes(FAKE_KEY));
  assert.equal(gameOptions(game.company, {}).keyFromEnv, false);
});

test('a step that costs more than a whole day allows stops its own job only, and is not paid again every morning', async (t) => {
  let shift = 0;
  const now = () => new Date(new Date('2026-03-10T10:00:00').getTime() + shift);
  // Cut because the day has no room for a whole answer: paid, and worth nothing.
  const cut = reply([write('w1')], 'max_tokens', { input_tokens: 3000, output_tokens: 8000 });
  const game = await apiGame(t, [cut], { now, settings: { dailyBudgetUsd: 0.25, missionBudgetUsd: 2 } });
  const { company, api } = game;
  const big = game.start('Big', 'e3');
  const job = (id) => company.state.missions.find((m) => m.id === id);
  await until(() => job(big.id).status === 'failed', { label: 'the big job' });
  assert.deepEqual([job(big.id).error, job(big.id).needsYou, company.state.pause], ['over_day', true, null]);
  assert.ok(job(big.id).needUsd > 0.25);

  // The rest of the day is too short for the next one: that wait is a real one, and ends with the day.
  const small = game.start('Small', 'e4');
  await game.paused('budget_day');
  assert.equal(api.requests.length, 1);
  api.script.push(delivered());
  shift = 24 * 3600_000;
  await until(() => job(small.id).status === 'review', { label: 'the small job, the day after' });
  await settle();
  assert.equal(api.requests.length, 2, 'nothing more was sent for the big one');
  assert.equal(job(big.id).status, 'failed');

  // With a higher limit, the job goes on and ends.
  api.script.push(delivered());
  changeSettings(company, { dailyBudgetUsd: 2 });
  retryMission(company, big.id);
  await until(() => job(big.id).status === 'review', { label: 'the big job' });
  assert.equal(api.requests.length, 3);
});
