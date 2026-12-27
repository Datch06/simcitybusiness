import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TOKEN_HEADER } from '../src/config.js';
import { retryMission } from '../src/core/commands-missions.js';
import { openCompany } from '../src/core/company.js';
import { DEFAULT_SETTINGS } from '../src/core/state.js';
import { changeSettings, foundCompany } from '../src/core/commands-world.js';
import { createServer } from '../src/server/http.js';
import { createClient } from '../src/engines/api/client.js';
import { hasKey, keyFile, readKey } from '../src/engines/api/key.js';
import { costOf } from '../src/engines/api/pricing.js';
import { paidRequest } from '../src/engines/api/request.js';
import { apiGame, call, delivered, failure, FAKE_KEY, reply } from '../scripts/fake-api.js';
import { cleanup, request, tempDir, until } from '../scripts/testing.js';

const fails = async (game, reason) => {
  game.start();
  await game.settled('failed');
  assert.equal(game.mission().error, reason);
};

// What stops all real work leaves the job in the queue.
const stops = async (game, reason) => {
  game.start();
  await game.paused(reason);
  assert.equal(game.mission().status, 'queued');
  assert.equal(game.mission().costUsd, 0);
};

test('the mission and day budgets stop before a request that could exceed them', async (t) => {
  const poor = await apiGame(t, [delivered()], { settings: { missionBudgetUsd: 0.01 } });
  await fails(poor, 'budget_mission');
  assert.equal(poor.api.requests.length, 0);
  assert.ok(poor.mission().needUsd > 0.01, 'the page can say how much is missing');
  // More than a whole day allows: no other day would do, so the job stops by itself instead of holding the team.
  const shut = await apiGame(t, [delivered()], { settings: { dailyBudgetUsd: 0.01 } });
  await fails(shut, 'over_day');
  assert.equal(shut.api.requests.length, 0);
  assert.equal(shut.company.state.pause, null);
  assert.ok(shut.mission().needUsd > 0.01);
  retryMission(shut.company, shut.mission().id);
  await shut.settled('failed');
  assert.equal(shut.api.requests.length, 0, 'going on without a higher limit sends nothing');
  // Spending counts: a costly first answer leaves no room for the second request.
  const costly = reply([call('l1', 'list_files')], 'tool_use', { input_tokens: 90_000, output_tokens: 3000 });
  const game = await apiGame(t, [costly, delivered()]);
  await fails(game, 'budget_mission');
  assert.equal(game.api.requests.length, 1);
  assert.equal(game.mission().costUsd, 0.42);

  const day = await apiGame(t, [delivered(), delivered()], { settings: { dailyBudgetUsd: 0.25 } });
  day.start();
  await day.settled('review');
  const first = day.api.requests[0].body.max_tokens;
  day.start('Second', 'e4');
  await until(() => day.mission().status === 'review' || day.company.state.pause, { label: 'second' });
  assert.ok(day.api.requests.length < 2 || day.api.requests[1].body.max_tokens < first, 'the day is shared');
});

test('errors of the API become short reasons, with retries where they help', async (t) => {
  const refused = await apiGame(t, [failure(401, 'authentication_error', `bad key ${FAKE_KEY}`)]);
  await stops(refused, 'key_refused');
  assert.equal(refused.api.requests.length, 1);

  const slow = await apiGame(t, [failure(429, 'rate_limit_error', 'slow down', { 'retry-after': '7' }), delivered()]);
  slow.start();
  await slow.settled('review');
  assert.deepEqual(slow.waits, [7000]);

  const busy = await apiGame(t, Array.from({ length: 4 }, () => failure(529, 'overloaded_error')));
  await stops(busy, 'overloaded');
  assert.equal(busy.api.requests.length, 4);
  assert.deepEqual(busy.waits, [1000, 2000, 4000]);

  const capped = await apiGame(t, [failure(429, 'rate_limit_error', 'cap', {}, { error_code: 'enforced_spend_limit_reached' })]);
  await stops(capped, 'no_credit');
  assert.equal(capped.api.requests.length, 1);

  await stops(await apiGame(t, [failure(402, 'billing_error')]), 'no_credit');
  await fails(await apiGame(t, Array.from({ length: 4 }, () => failure(500, 'api_error'))), 'api_error');
  // A redirect would carry the key elsewhere: it is not followed.
  const moved = { status: 307, headers: { location: 'http://127.0.0.1:1/' }, body: {} };
  const captive = await apiGame(t, [moved]);
  await stops(captive, 'network');
  assert.equal(captive.api.requests.length, 1);
});

test('without a usable key nothing is sent', async (t) => {
  const none = await apiGame(t, [], { key: null });
  await stops(none, 'key_missing');
  assert.equal(none.api.requests.length, 0);
  assert.equal(none.company.view().apiKeyPresent, hasKey(none.dir));

  const broken = await apiGame(t, [], { key: null, env: { ANTHROPIC_API_KEY: `${FAKE_KEY}\nsecond line` } });
  await stops(broken, 'key_invalid');
  assert.ok(!JSON.stringify(broken.company.state).includes(FAKE_KEY));

  if (process.platform === 'win32') return;
  const open = await apiGame(t, []);
  fs.chmodSync(keyFile(open.dir), 0o644);
  await stops(open, 'key_unsafe');
  assert.throws(() => readKey(open.dir, {}), { code: 'key_unsafe' });
});

const everyFile = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile()).map((e) => path.join(e.parentPath ?? e.path, e.name));

test('the key appears nowhere but in its own file and the request header', async (t) => {
  const game = await apiGame(t, [
    reply([call('r1', 'read_file', { path: '../../key' })]),
    delivered(),
    failure(400, 'invalid_request_error', `echo of ${FAKE_KEY}`),
  ]);
  game.start();
  await game.settled('review');
  game.start('Second', 'e4');
  await game.settled('failed');

  for (const file of everyFile(game.dir)) {
    if (file !== keyFile(game.dir)) assert.ok(!fs.readFileSync(file, 'utf8').includes(FAKE_KEY), file);
  }
  for (const { body } of game.api.requests) assert.ok(!JSON.stringify(body).includes(FAKE_KEY));
  assert.ok(!JSON.stringify([game.company.state, game.company.view()]).includes(FAKE_KEY));

  const server = createServer(game.company, { log: () => {} });
  const port = await server.listen(0);
  cleanup(t, () => server.close());
  const headers = { host: `127.0.0.1:${port}`, [TOKEN_HEADER]: server.token };
  for (const target of ['/api/state', '/', '/key', '/api/key']) {
    assert.ok(!(await request(port, { path: target, headers })).text.includes(FAKE_KEY), target);
  }
});

test('the key command reads without echo, keeps the file private and forgets', (t) => {
  const dir = tempDir(t);
  const cli = fileURLToPath(new URL('../bin/cli.js', import.meta.url));
  const env = { ...process.env, ANTHROPIC_API_KEY: '' };
  const run = (args, input) => execFileSync(process.execPath, [cli, ...args, '--data', dir, '--lang', 'en'], { env, input, encoding: 'utf8' });

  const saved = run(['key'], `${FAKE_KEY}\n`);
  assert.match(saved, /Key saved/);
  assert.ok(!saved.includes(FAKE_KEY));
  assert.equal(readKey(dir, {}), FAKE_KEY);
  if (process.platform !== 'win32') assert.equal(fs.statSync(keyFile(dir)).mode & 0o777, 0o600);
  assert.match(run(['key', '--forget']), /Key removed/);
  assert.ok(!fs.existsSync(keyFile(dir)));
  assert.throws(() => execFileSync(process.execPath, [cli, 'key', FAKE_KEY, '--data', dir], { env, stdio: 'pipe' }));
});

test('new settings are checked and an older journal still reads', (t) => {
  const dir = tempDir(t);
  let company = openCompany({ dir });
  foundCompany(company, { name: 'Old' });
  for (const patch of [{ engine: 'claude' }, { model: 'gpt' }, { dailyBudgetUsd: -1 }, { missionBudgetUsd: '1' }, { missionBudgetUsd: NaN }]) {
    assert.throws(() => changeSettings(company, patch), { code: 'invalid' }, JSON.stringify(patch));
  }
  changeSettings(company, { engine: 'api', model: 'claude-sonnet-5-6', dailyBudgetUsd: 5, missionBudgetUsd: 1 });
  company.close();
  // A snapshot written by the previous format is ignored and the journal replayed.
  fs.writeFileSync(path.join(dir, 'snapshot.json'), JSON.stringify({ format: 1, at: 'x', state: { seq: 1 } }));
  company = openCompany({ dir });
  cleanup(t, () => company.close());
  const view = company.view();
  assert.deepEqual([view.settings.model, view.settings.missionBudgetUsd, view.spend.todayUsd], ['claude-sonnet-5-6', 1, 0]);
});

test('the long-prompt price of the small model applies above its threshold', () => {
  const short = costOf('claude-haiku-5-5', { input_tokens: 100_000 });
  const long = costOf('claude-haiku-5-5', { input_tokens: 100_001 });
  assert.equal(short, 0.01);
  assert.ok(long > 0.05);
  assert.equal(costOf('claude-opus-5-6', { server_tool_use: { web_search_requests: 2 } }), 0.02);
});

test('a job stopped while waiting to try again is not counted, one stopped with its request on its way is', async (t) => {
  const counted = async (handler, stopAt) => {
    const server = http.createServer(handler);
    cleanup(t, () => { server.closeAllConnections(); server.close(); });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const controller = new AbortController();
    const settled = [];
    const meter = { left: () => 2, shortOf: () => 'budget_day', reserve: () => {
      let open = true;
      return { settle(usd) { if (open) settled.push(usd); open = false; } };
    } };
    const send = createClient({ baseUrl: `http://127.0.0.1:${server.address().port}`,
      sleep: async () => { controller.abort(); throw new Error('stopped'); } });
    stopAt(server, controller);
    await assert.rejects(paidRequest({ send, key: FAKE_KEY, meter, signal: controller.signal, body: { model: DEFAULT_SETTINGS.model, messages: [] } }), { code: 'aborted' });
    assert.equal(settled.length, 1);
    return settled[0];
  };
  const busy = (req, res) => { res.writeHead(529); res.end('{}'); };
  assert.equal(await counted(busy, () => {}), 0, 'nothing was on its way');
  const silent = (req) => req.resume();
  assert.ok(await counted(silent, (server, controller) => server.once('request', () => controller.abort())) > 0, 'a request that left stays counted');
});
