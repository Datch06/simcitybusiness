// The key of the player, looked for everywhere it must not be, while everything goes wrong.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOKEN_HEADER } from '../src/config.js';
import { changeSettings } from '../src/core/commands-world.js';
import { stopMission } from '../src/core/commands-missions.js';
import { createServer } from '../src/server/http.js';
import { keyFile } from '../src/engines/api/key.js';
import { apiGame, call, delivered, failure, FAKE_KEY, passOn, reply } from '../scripts/fake-api.js';
import { cleanup, request, tempDir, until } from '../scripts/testing.js';

const filesOf = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile()).map((e) => path.join(e.parentPath ?? e.path, e.name));

// Every answer of the service that ends or pauses a job, each one quoting the key it received.
const echo = `the key was ${FAKE_KEY}`;
const quoting = (status, type, details) => failure(status, type, echo, { 'x-echo': FAKE_KEY, 'x-should-retry': 'false' }, details);
const WALLS = [
  [quoting(400, 'invalid_request_error'), 'bad_request'],
  [quoting(401, 'authentication_error'), 'key_refused'],
  [quoting(402, 'billing_error'), 'no_credit'],
  [quoting(403, 'permission_error'), 'key_refused'],
  [quoting(404, 'not_found_error'), 'model_unavailable'],
  [quoting(413, 'request_too_large'), 'too_long'],
  [quoting(429, 'rate_limit_error'), 'rate_limited'],
  [quoting(500, 'api_error'), 'api_error'],
  [quoting(529, 'overloaded_error'), 'overloaded'],
  [{ status: 302, headers: { location: `http://127.0.0.1:1/?k=${FAKE_KEY}` }, body: { echo } }, 'network'],
  [{ status: 200, body: { echo } }, 'api_error'],
  [reply([{ type: 'text', text: 'no' }], 'refusal'), 'refused'],
  ['drop', 'no_answer'],
];

test('the key is in no file, no page, no live message and no line of the terminal, whatever goes wrong', async (t) => {
  const game = await apiGame(t, [], { settings: { missionBudgetUsd: 1, dailyBudgetUsd: 100 } });
  const { company } = game;
  const said = [];
  const server = createServer(company, { log: (...all) => said.push(all.map((a) => a?.stack ?? String(a)).join(' ')) });
  const real = { log: console.log, warn: console.warn, error: console.error };
  for (const name of Object.keys(real)) console[name] = (...all) => said.push(all.map(String).join(' '));
  cleanup(t, () => Object.assign(console, real));
  const port = await server.listen(0);
  cleanup(t, () => server.close());
  const headers = { host: `127.0.0.1:${port}`, [TOKEN_HEADER]: server.token };
  let live = '';
  await new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port, path: '/api/live', headers }, (res) => { res.on('data', (c) => { live += c; }); res.on('error', () => {}); resolve(); });
  });

  for (const [wall, reason] of WALLS) {
    game.api.script.push(wall);
    const { id } = game.start('Job', 'e3');
    await until(() => company.state.pause?.reason === reason || game.mission().error === reason, { label: reason });
    // Back to a clean desk, without waiting for a retry.
    stopMission(company, id);
    changeSettings(company, { engine: 'demo' });
    changeSettings(company, { engine: 'api' });
  }
  // And when all goes well, with the chief reading and a file that asks for the key.
  changeSettings(company, { chiefReviews: true });
  game.api.script.push(reply([call('r1', 'read_file', { path: '../../key' })]), delivered(), passOn());
  game.start();
  await game.settled('review');

  const pages = ['/api/state', '/api/options', '/api/ideas', '/api/shop', '/key', '/api/key', '/', `/api/deliveries/${company.state.deliveries[0].id}/file?path=..%2F..%2Fkey`];
  for (const target of pages) {
    assert.ok(!(await request(port, { path: target, headers })).text.includes(FAKE_KEY), target);
  }
  await until(() => live.includes('"status":"review"'), { label: 'live stream' });
  assert.ok(live.includes('work.paused') && live.includes('mission.failed'));
  assert.ok(!live.includes(FAKE_KEY));
  assert.ok(!said.join('\n').includes(FAKE_KEY));
  for (const file of filesOf(game.dir)) {
    if (file !== keyFile(game.dir)) assert.ok(!fs.readFileSync(file, 'utf8').includes(FAKE_KEY), file);
  }
  for (const { body, headers: sent } of game.api.requests) {
    assert.ok(!JSON.stringify(body).includes(FAKE_KEY));
    assert.equal(sent['x-api-key'], FAKE_KEY, 'only here');
    assert.ok(!Object.entries(sent).some(([name, value]) => name !== 'x-api-key' && String(value).includes(FAKE_KEY)));
  }
});

test('even a careless search in the page cannot find the key', () => {
  const web = new URL('../web/', import.meta.url);
  const masked = [];
  for (const name of fs.readdirSync(web, { recursive: true }).filter((f) => f.endsWith('.js') && !f.startsWith('vendor'))) {
    const file = name.replaceAll('\\', '/');
    const source = fs.readFileSync(new URL(file, web), 'utf8');
    assert.doesNotMatch(source, /x-api-key|ANTHROPIC_API_KEY/, file);
    if (/password/.test(source.replaceAll('data-1p-ignore', ''))) masked.push(file);
  }
  // One field takes the key, and that file keeps nothing and shows nothing of it.
  assert.deepEqual(masked, ['hud/keyfield.js']);
  assert.doesNotMatch(fs.readFileSync(new URL('hud/keyfield.js', web), 'utf8'),
    /localStorage|sessionStorage|indexedDB|cookie|console\.|textContent|innerHTML|drafts|text: (key|input)/);
});

test('the program that opens the browser never receives the key', { skip: process.platform === 'win32' }, async (t) => {
  const bin = tempDir(t);
  const seen = path.join(bin, 'seen');
  for (const name of ['open', 'xdg-open']) {
    fs.writeFileSync(path.join(bin, name), `#!/bin/sh\nenv > "${seen}.tmp" && mv "${seen}.tmp" "${seen}"\n`, { mode: 0o755 });
  }
  const game = spawn(process.execPath, [fileURLToPath(new URL('../bin/cli.js', import.meta.url)), '--port', '0', '--data', tempDir(t)], {
    stdio: 'ignore', env: { ...process.env, PATH: `${bin}:/usr/bin:/bin`, ANTHROPIC_API_KEY: FAKE_KEY, STAYS: 'yes' },
  });
  cleanup(t, () => new Promise((resolve) => { game.on('exit', resolve); game.kill(); }));
  await until(() => fs.existsSync(seen), { label: 'the browser' });
  const env = fs.readFileSync(seen, 'utf8');
  assert.match(env, /^STAYS=yes$/m);
  assert.ok(!env.includes(FAKE_KEY));
  assert.doesNotMatch(env, /ANTHROPIC_API_KEY/);
});
