// Only the player opens the page, even on a computer with several accounts. No browser here: what one would send.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_NAME, SLUG, TOKEN_HEADER } from '../src/config.js';
import { startGame } from '../src/game.js';
import { browserTarget } from '../src/open-browser.js';
import { CODES } from '../web/languages.js';
import { cleanup, request, tempDir } from '../scripts/testing.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const unix = { skip: process.platform === 'win32' && 'file rights of Unix' };

async function play(t, options = {}) {
  const dir = options.dir ?? tempDir(t);
  const game = await startGame({ port: 0, home: tempDir(t), ...options, dir });
  cleanup(t, () => game.close());
  const origin = `http://127.0.0.1:${game.port}`;
  const writing = { origin, [TOKEN_HEADER]: game.token, 'content-type': 'application/json' };
  const get = (target, headers) => request(game.port, { path: target, headers });
  const send = (method, target, body, headers) => request(game.port, { method, path: target, headers, body: body && JSON.stringify(body) });
  const secret = () => fs.readFileSync(path.join(options.doorDir ?? dir, 'page-secret'), 'utf8').trim();
  return { game, dir, origin, writing, get, send, secret };
}

// The first answer to a live stream: it never ends.
const live = (port, headers) => new Promise((resolve) => {
  const asked = http.get({ host: '127.0.0.1', port, path: '/api/live', headers }, (res) => { resolve(res.statusCode); asked.destroy(); });
});

const pathOf = (link) => new URL(link).pathname;
const cookieOf = (answer) => answer.headers['set-cookie']?.[0].split(';')[0];

test('without the session cookie, nothing of the game is given', async (t) => {
  const { game, writing, get, send } = await play(t);
  await send('POST', '/api/company', { name: 'Lemon Studio' }, { ...writing, cookie: game.cookie });
  for (const target of ['/', '/index.html', '/app.js', '/hud/api.js', '/api/state', '/api/options', '/api/save',
    '/api/live', '/api/deliveries/d1/file?path=result.md', '/api/nothing']) {
    const answer = await get(target);
    assert.equal(answer.status, 401, target);
    assert.ok(!answer.text.includes(game.token) && !answer.text.includes('Lemon Studio'), target);
    assert.equal(answer.headers['set-cookie'], undefined, target);
  }
  assert.equal(await live(game.port), 401);
  assert.equal(await live(game.port, { cookie: game.cookie }), 200);
});

test('without the session cookie, nothing is written, even with the token of the page', async (t) => {
  const { game, writing, send } = await play(t);
  const writes = [['POST', '/api/company', { name: 'Theirs' }], ['PATCH', '/api/settings', { sound: false }],
    ['POST', '/api/folders', { path: '/' }], ['POST', '/api/key', { key: 'sk-ant-not-a-real-key' }], ['DELETE', '/api/key'], ['POST', '/api/save', {}]];
  for (const [method, target, body] of writes) {
    const answer = await send(method, target, body, writing);
    assert.equal(answer.status, 401, target);
  }
  assert.equal(game.company.state.company, null);
  assert.ok(!fs.existsSync(path.join(game.company.dir, 'key')));
});

test('the address with the secret gives a cookie and leads to the bare address', async (t) => {
  const { game, get, secret } = await play(t);
  assert.equal(game.url, `http://127.0.0.1:${game.port}/`);
  assert.equal(game.link, `${game.url}enter/${secret()}`);
  const first = await get(pathOf(game.link));
  assert.equal(first.status, 303);
  assert.equal(first.headers.location, '/enter');
  assert.equal(first.headers['referrer-policy'], 'no-referrer');
  assert.equal(first.headers['cache-control'], 'no-store');
  const [cookie] = first.headers['set-cookie'];
  for (const part of ['; Path=/', '; HttpOnly', '; SameSite=Strict', '; Max-Age=34560000']) assert.ok(cookie.includes(part), part);
  assert.ok(cookie.startsWith(`${SLUG}-${game.port}=`) && !cookie.includes(secret()));
  assert.equal(cookieOf(first), game.cookie);
  // A page of the game itself goes on to the bare address: a Strict cookie is then sent, however the link was opened.
  const step = await get('/enter');
  assert.equal(step.status, 200);
  assert.match(step.text, /<meta http-equiv="refresh" content="0;url=\/">/);
  assert.ok(!step.text.includes(secret()) && !step.text.includes(game.token));
  const page = await get('/', { cookie: `other=1; ${cookieOf(first)}` });
  assert.equal(page.status, 200);
  assert.ok(page.text.includes(game.token));
  // Each opening of the page keeps the cookie for as long again.
  assert.equal(cookieOf(page), game.cookie);
});

test('a wrong secret opens nothing', async (t) => {
  const { game, get, secret } = await play(t);
  const s = secret();
  for (const wrong of ['0'.repeat(64), s.slice(0, -1), `${s}0`, s.toUpperCase(), '', `${s}/`]) {
    const answer = await get(`/enter/${wrong}`);
    assert.equal(answer.status, 401, wrong);
    assert.equal(answer.headers['set-cookie'], undefined, wrong);
  }
  for (const cookie of [`${SLUG}-${game.port}=${s}`, `${SLUG}-${game.port}=`, game.cookie.slice(0, -1), `${game.cookie}0`]) {
    assert.equal((await get('/api/state', { cookie })).status, 401, cookie);
  }
});

test('a cookie is good for its own port, and two games open at once keep theirs', async (t) => {
  const doorDir = tempDir(t);
  const one = await play(t, { doorDir, dir: path.join(doorDir, 'demo') });
  const two = await play(t, { doorDir, dir: doorDir });
  const value = (cookie) => cookie.split('=')[1];
  assert.notEqual(value(one.game.cookie), value(two.game.cookie));
  assert.equal((await two.get('/api/state', { cookie: one.game.cookie })).status, 401);
  assert.equal((await two.get('/api/state', { cookie: `${SLUG}-${two.game.port}=${value(one.game.cookie)}` })).status, 401);
  // A browser sends every cookie of 127.0.0.1 to every port of it.
  const both = { cookie: `${one.game.cookie}; ${two.game.cookie}` };
  assert.equal((await one.get('/api/state', both)).status, 200);
  assert.equal((await two.get('/api/state', both)).status, 200);
});

test('after a restart, the bare address opens with the cookie kept by the browser', async (t) => {
  const doorDir = tempDir(t);
  const dir = path.join(doorDir, 'demo');
  const first = await startGame({ dir, doorDir, port: 0 });
  const { port, cookie, link, token } = first;
  await first.close();
  // The demonstration, then the company of the player on the same port: one secret for the two.
  for (const next of [dir, doorDir]) {
    const again = await startGame({ dir: next, doorDir, port });
    try {
      assert.deepEqual([again.port, again.cookie, again.link], [port, cookie, link]);
      assert.notEqual(again.token, token);
      // Not on a connection kept from the game that stopped.
      assert.equal((await request(port, { headers: { cookie, connection: 'close' } })).status, 200);
    } finally {
      await again.close();
    }
  }
});

test('a page of another site gets nothing', async (t) => {
  const { game, writing, get, send, origin } = await play(t);
  const cookie = game.cookie;
  // Its own name pointed at this computer, even with the secret.
  const stolen = await get(pathOf(game.link), { host: `evil.invalid:${game.port}` });
  assert.equal(stolen.status, 403);
  assert.equal(stolen.headers['set-cookie'], undefined);
  // Another port of 127.0.0.1 is the same "site" for a browser, which sends the cookie along.
  for (const from of ['http://evil.invalid', `http://127.0.0.1:${game.port + 1}`, 'null']) {
    const answer = await send('POST', '/api/company', { name: 'Theirs' }, { ...writing, cookie, origin: from });
    assert.equal(answer.status, 403, from);
  }
  assert.equal(game.company.state.company, null);
  // And what it asks for by an address cannot be put to use in its page.
  for (const target of ['/', '/app.js', '/api/state']) {
    assert.equal((await get(target, { cookie, origin })).headers['cross-origin-resource-policy'], 'same-origin', target);
  }
});

test('the closed door says in six languages what to do, without a script', async (t) => {
  const { game, get, secret } = await play(t);
  const door = await get('/');
  assert.equal(door.headers['content-type'], 'text/html; charset=utf-8');
  assert.match(door.headers['content-security-policy'], /default-src 'none'/);
  assert.equal(door.headers['cache-control'], 'no-store');
  for (const code of CODES) {
    const words = JSON.parse(fs.readFileSync(path.join(ROOT, `src/i18n/${code}.json`), 'utf8'));
    for (const key of ['door.title', 'door.text']) {
      const said = words[key].replace('{app}', APP_NAME).replace(/'/g, '&#39;');
      assert.ok(door.text.includes(said), `${code} ${key}`);
    }
    assert.ok(door.text.includes(`lang="${code}"`), code);
  }
  assert.ok(!door.text.includes('<script'));
  assert.ok(!door.text.includes(secret()) && !door.text.includes(game.token));
});

test('the secret is made at the first start, for its owner only, and kept', async (t) => {
  const doorDir = path.join(tempDir(t), 'new');
  const file = path.join(doorDir, 'page-secret');
  const read = async () => {
    const game = await startGame({ dir: path.join(doorDir, 'demo'), doorDir, port: 0 });
    await game.close();
    return fs.readFileSync(file, 'utf8').trim();
  };
  const made = await read();
  assert.match(made, /^[0-9a-f]{64}$/);
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert.equal(await read(), made);
  // Half written by a crash.
  fs.writeFileSync(file, made.slice(0, 10));
  const next = await read();
  assert.match(next, /^[0-9a-f]{64}$/);
  assert.notEqual(next, made);
});

test('a secret that others could read is replaced', unix, async (t) => {
  const dir = tempDir(t);
  const file = path.join(dir, 'page-secret');
  const open = 'a'.repeat(64);
  fs.writeFileSync(file, open);
  fs.chmodSync(file, 0o644);
  const { secret } = await play(t, { dir });
  assert.notEqual(secret(), open);
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
});

test('neither the secret nor the cookie goes into the company, its files or what is said', async (t) => {
  const { game, dir, writing, get, send, secret } = await play(t);
  const cookie = game.cookie;
  const headers = { ...writing, cookie };
  const logged = [];
  t.mock.method(console, 'error', (...all) => logged.push(all.join(' ')));
  let heard = '';
  await new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port: game.port, path: '/api/live', headers: { cookie } }, (res) => {
      res.on('data', (chunk) => { heard += chunk; resolve(); });
      res.on('error', () => {});
    });
  });
  await send('POST', '/api/company', { name: 'Lemon Studio' }, headers);
  const save = await get('/api/save', { cookie });
  assert.equal(save.status, 200);
  // Opening it keeps a copy of the company that was there.
  const opened = await request(game.port, { method: 'POST', path: '/api/save', headers, body: JSON.parse(save.text).text });
  assert.equal(opened.status, 200, opened.text);
  const hidden = [secret(), cookie.split('=')[1]];
  const clean = (text, where) => { for (const value of hidden) assert.ok(!text.includes(value), where); };
  const refused = await send('POST', '/api/missions', {}, headers);
  for (const [where, text] of [['state', (await get('/api/state', { cookie })).text], ['options', (await get('/api/options', { cookie })).text],
    ['save', save.text], ['live', heard], ['error', refused.text], ['log', logged.join('\n')]]) clean(text, where);
  const files = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && e.name !== 'page-secret');
  assert.ok(files.some((e) => (e.parentPath ?? e.path).includes('backups')));
  for (const entry of files) clean(fs.readFileSync(path.join(entry.parentPath ?? entry.path, entry.name), 'utf8'), entry.name);
});

test('the secret is on no command line that another account could read, outside Windows', async (t) => {
  const { game, secret } = await play(t);
  for (const platform of ['darwin', 'linux']) {
    const target = browserTarget(game, { platform, snap: () => false });
    assert.equal(target, game.opener);
    assert.ok(!target.includes(secret()));
    assert.ok(fs.readFileSync(target, 'utf8').includes(`<meta http-equiv="refresh" content="0;url=${game.link}">`));
    if (process.platform !== 'win32') assert.equal(fs.statSync(target).mode & 0o777, 0o600);
  }
  // Windows does not show an account the command lines of another.
  assert.equal(browserTarget(game, { platform: 'win32' }), game.link);
  // A snap browser reads no hidden folder: it gets the bare address, which says what to do.
  assert.equal(browserTarget(game, { platform: 'linux', snap: () => true }), game.url);
  // A file that cannot be written does not stop the game.
  assert.equal(browserTarget({ ...game, opener: path.join(game.opener, 'no', 'where') }, { platform: 'darwin' }), game.url);
});

test('the file that opens the browser leaves with the game', async (t) => {
  const game = await startGame({ dir: tempDir(t), port: 0 });
  const target = browserTarget(game, { platform: 'darwin' });
  assert.ok(fs.existsSync(target));
  await game.close();
  assert.ok(!fs.existsSync(target));
});

test('the terminal shows the address that lets the player in', async (t) => {
  const data = tempDir(t);
  const child = spawn(process.execPath, [path.join(ROOT, 'bin/cli.js'), '--demo', '--no-open', '--port', '0', '--data', data, '--lang', 'en']);
  cleanup(t, () => new Promise((resolve) => { child.once('close', resolve); child.kill(); }));
  let said = '';
  const link = await new Promise((resolve, reject) => {
    child.on('close', () => reject(new Error(said)));
    child.stdout.setEncoding('utf8').on('data', (chunk) => {
      said += chunk;
      const found = /http:\/\/127\.0\.0\.1:(\d+)\/enter\/[0-9a-f]{64}(?=\s)/.exec(said);
      if (found) resolve(found);
    });
  });
  // The demonstration and the company of the player share the secret of the data folder.
  assert.ok(link[0].endsWith(fs.readFileSync(path.join(data, 'page-secret'), 'utf8').trim()));
  assert.equal((await request(Number(link[1]), { path: pathOf(link[0]) })).status, 303);
});

test('a player who copies the data folder by hand is told to leave the secret out', () => {
  for (const code of CODES) {
    const words = JSON.parse(fs.readFileSync(path.join(ROOT, `web/i18n/${code}.json`), 'utf8'));
    assert.match(words['keep.noFile'], /page-secret/, code);
  }
});
