// The key pasted in the page, over the real address of the game: it goes in once, and comes out nowhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { TOKEN_HEADER } from '../src/config.js';
import { startGame } from '../src/game.js';
import { keyFile, writeKey } from '../src/engines/api/key.js';
import { keyCommand } from '../src/key-command.js';
import { privacyCommand } from '../src/open-browser.js';
import { cleanup, request, tempDir, until } from '../scripts/testing.js';

delete process.env.ANTHROPIC_API_KEY;
// The shape of a real one: that is how a key pasted twice is known.
const FAKE_KEY = `sk-ant-${'fake'.repeat(8)}`;

const filesOf = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile()).map((e) => path.join(e.parentPath ?? e.path, e.name));

async function running(t, options = {}) {
  const dir = tempDir(t);
  const game = await startGame({ dir, port: 0, home: tempDir(t), ...options });
  cleanup(t, () => game.close());
  const headers = { host: `127.0.0.1:${game.port}`, [TOKEN_HEADER]: game.token };
  const send = (method, target, body, more = {}) => request(game.port, {
    method, path: target, body: body === undefined || typeof body === 'string' ? body : JSON.stringify(body),
    headers: { ...headers, 'content-type': 'application/json', origin: `http://127.0.0.1:${game.port}`, [TOKEN_HEADER]: game.token, ...more },
  });
  await send('POST', '/api/company', { name: 'Test', locale: 'en', template: 'starter' });
  return { game, dir, headers, send };
}

test('a key sent by the page is written in its private file, and found nowhere else', async (t) => {
  const said = [];
  const real = { log: console.log, warn: console.warn, error: console.error };
  for (const name of Object.keys(real)) console[name] = (...all) => said.push(all.map((a) => a?.stack ?? String(a)).join(' '));
  cleanup(t, () => Object.assign(console, real));
  const { game, dir, headers, send } = await running(t);
  let live = '';
  await new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port: game.port, path: '/api/live', headers }, (res) => { res.on('data', (c) => { live += c; }); res.on('error', () => {}); resolve(); });
  });
  const answers = [];
  const ask = async (...call) => {
    const answer = await send(...call);
    answers.push(answer.text);
    return { status: answer.status, ...JSON.parse(answer.text) };
  };

  assert.equal((await ask('POST', '/api/key', { key: FAKE_KEY }, { [TOKEN_HEADER]: 'wrong' })).status, 401);
  assert.equal((await ask('POST', '/api/key', { key: FAKE_KEY }, { origin: 'http://evil.example' })).status, 403);
  assert.equal((await ask('POST', '/api/key', `{"key":"${FAKE_KEY}"`)).error, 'bad_json');
  assert.equal((await ask('POST', '/api/key', FAKE_KEY, { 'content-type': 'text/plain' })).error, 'bad_type');
  assert.equal((await ask('POST', '/api/key', { key: `${FAKE_KEY} x` })).error, 'key_invalid');
  assert.equal((await ask('POST', '/api/key', { key: FAKE_KEY + FAKE_KEY })).error, 'key_twice');
  assert.equal((await ask('POST', '/api/key', { key: [FAKE_KEY] })).error, 'key_invalid');
  assert.equal((await ask('POST', '/api/key', { key: FAKE_KEY.repeat(200) })).status, 413);
  assert.equal(fs.existsSync(keyFile(dir)), false);

  // A disk that refuses: a folder stands where the file goes.
  fs.mkdirSync(path.join(keyFile(dir), 'in-the-way'), { recursive: true });
  assert.ok(['key_unsaved', 'disk_error'].includes((await ask('POST', '/api/key', { key: FAKE_KEY })).error));
  fs.rmSync(keyFile(dir), { recursive: true });
  assert.deepEqual(filesOf(dir).filter((f) => fs.readFileSync(f, 'utf8').includes(FAKE_KEY)), [], 'nothing left behind');

  const saved = await ask('POST', '/api/key', { key: FAKE_KEY });
  assert.deepEqual(saved, { status: 200, ok: true });
  assert.equal(fs.readFileSync(keyFile(dir), 'utf8'), `${FAKE_KEY}\n`);
  if (process.platform !== 'win32') assert.equal(fs.statSync(keyFile(dir)).mode & 0o777, 0o600);

  await ask('PATCH', '/api/settings', { engine: 'api' });
  for (const target of ['/api/state', '/api/options', '/api/ideas', '/api/shop', '/api/key', '/key', '/', '/api/save']) {
    answers.push((await send('GET', target)).text);
  }
  assert.equal((await send('GET', '/api/key')).status, 404, 'nothing reads it back');
  await until(() => live.includes('settings.changed'), { label: 'live stream' });
  for (const [where, texts] of [['answers', answers], ['live', [live]], ['terminal', said]]) {
    assert.ok(!texts.join('\n').includes(FAKE_KEY), where);
  }
  for (const file of filesOf(dir)) {
    if (file !== keyFile(dir)) assert.ok(!fs.readFileSync(file, 'utf8').includes(FAKE_KEY), file);
  }

  assert.equal((await ask('DELETE', '/api/key', undefined, { [TOKEN_HEADER]: 'wrong' })).status, 401);
  assert.deepEqual(await ask('DELETE', '/api/key'), { status: 200, ok: true });
  assert.equal(fs.existsSync(keyFile(dir)), false);
  const state = await ask('GET', '/api/state');
  assert.deepEqual([state.settings.engine, state.apiKeyPresent], ['demo', false]);
});

test('the settings of a Mac are opened by their fixed address, only when the page asks, and only there', async (t) => {
  const started = [];
  const env = { ANTHROPIC_API_KEY: FAKE_KEY, PATH: '/usr/bin' };
  const command = privacyCommand({ platform: 'darwin', env });
  assert.deepEqual([command.command, command.args], ['open', ['x-apple.systempreferences:com.apple.preference.security?Privacy_FilesAndFolders']]);
  assert.deepEqual(command.env, { PATH: '/usr/bin' }, 'never with the key');
  assert.equal(privacyCommand({ platform: 'linux' }), null);
  assert.equal(privacyCommand({ platform: 'win32' }), null);

  const mac = await running(t, { platform: 'darwin', launch: (c) => started.push(c) });
  assert.equal(started.length, 0);
  assert.equal((await mac.send('POST', '/api/privacy', {}, { [TOKEN_HEADER]: 'wrong' })).status, 401);
  assert.equal((await mac.send('POST', '/api/privacy', { url: 'https://evil.example' })).status, 200);
  assert.deepEqual(started.map((c) => c.args), [command.args], 'whatever the request says');
  const other = await running(t, { platform: 'linux', launch: (c) => started.push(c) });
  assert.equal((await other.send('POST', '/api/privacy', {})).status, 404);
  assert.equal(started.length, 1);
});

test('the name of the company is changed over the same address', async (t) => {
  const { send } = await running(t);
  assert.equal(JSON.parse((await send('PATCH', '/api/company', { name: 'Bread & Co' })).text).company.name, 'Bread & Co');
  assert.equal((await send('PATCH', '/api/company', { name: 'x'.repeat(61) })).status, 400);
});

test('the key is taken back even when the disk refuses to write that real work stops', async (t) => {
  const { game, dir, send } = await running(t);
  await send('POST', '/api/key', { key: FAKE_KEY });
  await send('PATCH', '/api/settings', { engine: 'api' });
  const full = t.mock.method(game.company, 'emit', () => { throw Object.assign(new Error('full'), { code: 'ENOSPC' }); });
  const answer = await send('DELETE', '/api/key');
  full.mock.restore();
  assert.equal(fs.existsSync(keyFile(dir)), false);
  assert.equal(JSON.parse(answer.text).error, 'disk_full');
});

test('"key --forget" leaves no key behind: not the one pasted in the game of a start file, nor a half written one', async (t) => {
  const dir = tempDir(t);
  // The start files run "--demo", whose page writes its key in a folder of its own.
  const demo = path.join(dir, 'demo');
  const forget = () => keyCommand({ dir, forget: true, locale: 'en', output: { write() {} }, env: {} });
  writeKey(demo, FAKE_KEY);
  await forget();
  assert.equal(fs.existsSync(keyFile(demo)), false);
  // Cut between the writing and the renaming.
  fs.writeFileSync(`${keyFile(dir)}.tmp`, FAKE_KEY);
  await forget();
  assert.deepEqual(filesOf(dir), []);
});
