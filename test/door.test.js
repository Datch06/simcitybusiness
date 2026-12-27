// Only its owner opens the page, even on a computer with several accounts. No browser here: what one would send.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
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
// What the page of the way in keeps in the storage of its browser. -> the name it keeps it under, and the key
const keptBy = (page) => /localStorage\.setItem\("([^"]+)","([0-9a-f]{64})"\)/.exec(page.text)?.slice(1);
const signed = (game) => ({ [TOKEN_HEADER]: game.token });
const API = ['/api/state', '/api/options', '/api/save', '/api/live', '/api/deliveries/d1/file?path=result.md', '/api/nothing'];

test('without the key of the page, nothing of the company is given', async (t) => {
  const { game, writing, get, send, secret } = await play(t);
  await send('POST', '/api/company', { name: 'Lemon Studio' }, writing);
  for (const target of API) {
    const answer = await get(target);
    assert.equal(answer.status, 401, target);
    assert.ok(!answer.text.includes(game.token) && !answer.text.includes('Lemon Studio'), target);
  }
  // The files of the page are the same for everybody: nothing of this computer is in them.
  for (const target of ['/', '/index.html', '/app.js', '/hud/api.js']) {
    const answer = await get(target);
    assert.equal(answer.status, 200, target);
    for (const hidden of [game.token, secret(), 'Lemon Studio']) assert.ok(!answer.text.includes(hidden), target);
    assert.equal(answer.headers['set-cookie'], undefined, target);
  }
  assert.equal(await live(game.port), 401);
  assert.equal(await live(game.port, signed(game)), 200);
});

// A browser sends a cookie to every port of 127.0.0.1, and so to a program of another account of the computer.
test('nothing the browser sends by itself lets anybody in', async (t) => {
  const { game, get, secret } = await play(t);
  const way = await get(pathOf(game.link));
  assert.equal(way.status, 200);
  for (const cookie of way.headers['set-cookie'] ?? []) assert.match(cookie, /^[^=]+=; /, 'no cookie carries anything');
  for (const value of [game.token, secret()]) {
    assert.equal((await get('/api/state', { cookie: `${SLUG}-${game.port}=${value}` })).status, 401);
    assert.equal((await get(`/api/state?key=${value}`)).status, 401);
  }
  // What an earlier version left in the browser opens nothing, and is taken out on the way in.
  const old = crypto.createHmac('sha256', secret()).update(`session ${game.port}`).digest('hex');
  assert.notEqual(game.token, old);
  assert.equal((await get('/api/state', { [TOKEN_HEADER]: old })).status, 401);
  assert.deepEqual(way.headers['set-cookie'], [`${SLUG}-${game.port}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict`]);
});

test('the address with the secret keeps the key in the storage of its own port, then leaves', async (t) => {
  const { game, get, secret } = await play(t);
  assert.equal(game.url, `http://127.0.0.1:${game.port}/`);
  assert.equal(game.link, `${game.url}enter/${secret()}`);
  const way = await get(pathOf(game.link));
  assert.equal(way.headers['referrer-policy'], 'no-referrer');
  assert.equal(way.headers['cache-control'], 'no-store');
  assert.deepEqual(keptBy(way), [TOKEN_HEADER, game.token]);
  assert.ok(!way.text.includes(secret()));
  assert.match(way.text, /location\.replace\('\/'\)/);
  // Its one script is named by its print: no other may run there.
  const script = /<script>([\s\S]*?)<\/script>/.exec(way.text)[1];
  const print = crypto.createHash('sha256').update(script).digest('base64');
  assert.ok(way.headers['content-security-policy'].includes(`script-src 'sha256-${print}'`));
  assert.match(way.headers['content-security-policy'], /default-src 'none'/);
  assert.equal((await get('/api/state', signed(game))).status, 200);
});

test('a wrong secret opens nothing', async (t) => {
  const { game, get, secret } = await play(t);
  const s = secret();
  for (const wrong of ['0'.repeat(64), s.slice(0, -1), `${s}0`, s.toUpperCase(), '', `${s}/`]) {
    const answer = await get(`/enter/${wrong}`);
    assert.equal(answer.status, 401, wrong);
    assert.ok(!answer.text.includes(game.token) && !answer.text.includes(s), wrong);
  }
  for (const key of [s, '', game.token.slice(0, -1), `${game.token}0`]) {
    assert.equal((await get('/api/state', { [TOKEN_HEADER]: key })).status, 401, key);
  }
});

test('a key is good for its own port, and two copies open at once have theirs', async (t) => {
  const doorDir = tempDir(t);
  const one = await play(t, { doorDir, dir: path.join(doorDir, 'demo') });
  const two = await play(t, { doorDir, dir: doorDir });
  assert.notEqual(one.game.token, two.game.token);
  assert.equal((await two.get('/api/state', signed(one.game))).status, 401);
  assert.equal((await one.get('/api/state', signed(one.game))).status, 200);
  assert.equal((await two.get('/api/state', signed(two.game))).status, 200);
});

test('after a restart, the key kept by the browser still opens', async (t) => {
  const doorDir = tempDir(t);
  const dir = path.join(doorDir, 'demo');
  const first = await startGame({ dir, doorDir, port: 0 });
  const { port, link, token } = first;
  await first.close();
  // The demonstration, then the company of the person on the same port: one secret for the two.
  for (const next of [dir, doorDir]) {
    const again = await startGame({ dir: next, doorDir, port });
    try {
      assert.deepEqual([again.port, again.token, again.link], [port, token, link]);
      // Not on a connection kept from the one that stopped.
      assert.equal((await request(port, { path: '/api/state', headers: { [TOKEN_HEADER]: token, connection: 'close' } })).status, 200);
    } finally {
      await again.close();
    }
  }
});

test('the program proves it knows the key of the page, without being given it', async (t) => {
  const { game, get } = await play(t);
  const nonce = '1'.repeat(64);
  const answer = await get(`/api/proof?n=${nonce}`);
  assert.equal(answer.status, 200);
  assert.deepEqual(JSON.parse(answer.text), { proof: crypto.createHmac('sha256', game.token).update(`proof ${nonce}`).digest('hex') });
  // What it says is good for nothing else.
  assert.equal((await get('/api/state', { [TOKEN_HEADER]: JSON.parse(answer.text).proof })).status, 401);
  for (const bad of ['', 'x'.repeat(64), '1'.repeat(65)]) assert.equal((await get(`/api/proof?n=${bad}`)).status, 400, bad);
  assert.equal((await get(`/api/proof?n=${nonce}`, { host: `evil.invalid:${game.port}` })).status, 403);
});

test('a page of another site gets nothing', async (t) => {
  const { game, writing, get, send, origin } = await play(t);
  // Its own name pointed at this computer, even with the secret.
  const stolen = await get(pathOf(game.link), { host: `evil.invalid:${game.port}` });
  assert.equal(stolen.status, 403);
  assert.ok(!stolen.text.includes(game.token));
  for (const from of ['http://evil.invalid', `http://127.0.0.1:${game.port + 1}`, 'null']) {
    const answer = await send('POST', '/api/company', { name: 'Theirs' }, { ...writing, origin: from });
    assert.equal(answer.status, 403, from);
  }
  assert.equal(game.company.state.company, null);
  // And what it asks for by an address cannot be put to use in its page.
  for (const target of ['/', '/app.js', '/api/state']) {
    assert.equal((await get(target, { ...signed(game), origin })).headers['cross-origin-resource-policy'], 'same-origin', target);
  }
});

test('the closed door says in six languages what to do, without a script', async (t) => {
  const { game, get, secret } = await play(t);
  const door = await get('/closed');
  assert.equal(door.status, 401);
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
  // A tab that ended up here goes back in by itself once the address with the secret was opened.
  assert.equal(door.text.match(/<a href="\/">/g)?.length, CODES.length);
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

test('neither the secret nor the key of the page goes into the company, its files or what is said', async (t) => {
  const { game, dir, writing, get, send, secret } = await play(t);
  const headers = writing;
  const own = signed(game);
  const logged = [];
  t.mock.method(console, 'error', (...all) => logged.push(all.join(' ')));
  let heard = '';
  await new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port: game.port, path: '/api/live', headers: own }, (res) => {
      res.on('data', (chunk) => { heard += chunk; resolve(); });
      res.on('error', () => {});
    });
  });
  await send('POST', '/api/company', { name: 'Lemon Studio' }, headers);
  const save = await get('/api/save', own);
  assert.equal(save.status, 200);
  // Opening it keeps a copy of the company that was there.
  const opened = await request(game.port, { method: 'POST', path: '/api/save', headers, body: JSON.parse(save.text).text });
  assert.equal(opened.status, 200, opened.text);
  const hidden = [secret(), game.token];
  const clean = (text, where) => { for (const value of hidden) assert.ok(!text.includes(value), where); };
  const refused = await send('POST', '/api/missions', {}, headers);
  for (const [where, text] of [['state', (await get('/api/state', own)).text], ['options', (await get('/api/options', own)).text],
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

test('the terminal shows the address that lets the person in', async (t) => {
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
  // The demonstration and the company of the person share the secret of the data folder.
  assert.ok(link[0].endsWith(fs.readFileSync(path.join(data, 'page-secret'), 'utf8').trim()));
  assert.equal((await request(Number(link[1]), { path: pathOf(link[0]) })).status, 200);
});

test('a person who copies the data folder by hand is told to leave the secret out', () => {
  for (const code of CODES) {
    const words = JSON.parse(fs.readFileSync(path.join(ROOT, `web/i18n/${code}.json`), 'utf8'));
    assert.match(words['keep.noFile'], /page-secret/, code);
  }
});
