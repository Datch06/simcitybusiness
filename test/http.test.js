import { TOKEN_HEADER } from '../src/config.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startGame } from '../src/game.js';
import demo from '../src/engines/demo.js';
import { dataDir } from '../src/config.js';
import { keyCommandLine, officeSlots } from '../src/core/options.js';
import { FIRST_HIRE_COST } from '../src/core/progress.js';
import { MODELS } from '../src/engines/api/pricing.js';
import { missionDir } from '../src/core/delivery.js';
import { cleanup, request, tempDir, until } from '../scripts/testing.js';

demo.configure({ speed: 2000 });

async function serve(t) {
  const webRoot = tempDir(t);
  fs.writeFileSync(path.join(webRoot, 'index.html'), '<html><head></head><body>hi</body></html>');
  fs.writeFileSync(path.join(webRoot, 'big.js'), '// x\n'.repeat(1000));
  const dir = tempDir(t);
  const game = await startGame({ dir, port: 0, webRoot, runner: { chiefDelayMs: 1 } });
  cleanup(t, () => game.close());
  const origin = `http://127.0.0.1:${game.port}`;
  const good = { origin, [TOKEN_HEADER]: game.token, 'content-type': 'application/json' };
  const get = (target, headers) => request(game.port, { path: target, headers: { [TOKEN_HEADER]: game.token, ...headers } });
  const post = (target, body, headers = good, method = 'POST') =>
    request(game.port, { method, path: target, headers: { [TOKEN_HEADER]: game.token, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { game, dir, webRoot, good, get, post };
}

test('only local host names are answered', async (t) => {
  const { game, get } = await serve(t);
  assert.equal((await get('/api/state')).status, 200);
  assert.equal((await get('/api/state', { host: `localhost:${game.port}` })).status, 200);
  for (const host of ['evil.invalid', `evil.invalid:${game.port}`, '127.0.0.1:1', `127.0.0.1.evil.invalid:${game.port}`]) {
    for (const target of ['/api/state', '/', '/api/live']) assert.equal((await get(target, { host })).status, 403, host);
  }
  assert.equal(game.url, `http://127.0.0.1:${game.port}/`);
});

test('writes need the token and a same origin', async (t) => {
  const { post, good, game } = await serve(t);
  const body = { name: 'Test' };
  const cases = {
    bad_origin: [{ ...good, origin: 'http://evil.invalid' }, { ...good, origin: 'null' }, { [TOKEN_HEADER]: game.token },
      { ...good, origin: `http://localhost:${game.port}` }],
    bad_token: [{ ...good, [TOKEN_HEADER]: 'x'.repeat(64) }, { origin: good.origin, 'content-type': 'application/json', [TOKEN_HEADER]: '' }],
  };
  for (const [code, list] of Object.entries(cases)) {
    for (const headers of list) {
      const res = await post('/api/company', body, headers);
      assert.deepEqual([res.status, JSON.parse(res.text).error], [code === 'bad_token' ? 401 : 403, code]);
    }
  }
  assert.equal((await post('/api/company', body, { ...good, 'content-type': 'text/plain' })).status, 415);
  assert.equal((await post('/api/company', body)).status, 200);
});

test('huge and broken bodies are refused', async (t) => {
  const { post, good } = await serve(t);
  const huge = JSON.stringify({ name: 'a'.repeat(300 * 1024) });
  assert.equal((await post('/api/company', huge, { ...good, 'content-length': String(Buffer.byteLength(huge)) })).status, 413);
  const chunked = await post('/api/company', huge, { ...good, 'transfer-encoding': 'chunked' });
  assert.equal(chunked.status, 413);
  for (const body of ['{', '[1]', 'null']) assert.equal((await post('/api/company', body)).status, 400);
});

test('the page carries the header of its key and never the key, a policy, an etag and gzip', async (t) => {
  const { game, get } = await serve(t);
  const page = await get('/');
  assert.ok(page.text.includes(`<meta name="app-token-header" content="${TOKEN_HEADER}">`) && !page.text.includes(game.token));
  assert.match(page.headers['content-security-policy'], /default-src 'self'/);
  assert.equal(page.headers['content-type'], 'text/html; charset=utf-8');
  const script = await get('/big.js', { 'accept-encoding': 'gzip' });
  assert.equal(script.headers['content-encoding'], 'gzip');
  assert.equal(script.headers['content-type'], 'text/javascript; charset=utf-8');
  assert.equal((await get('/big.js', { 'if-none-match': script.headers.etag })).status, 304);
});

const ESCAPES = ['../secret.txt', '..%2fsecret.txt', '%2e%2e/secret.txt', '%2e%2e%2fsecret.txt', '..%5csecret.txt',
  '%252e%252e%252fsecret.txt', '/etc/hosts', '%2fetc%2fhosts', 'C:%5cwindows', 'result.md%00.png', '.hidden', 'link.txt', '%'];

test('files cannot be read outside their folder', async (t) => {
  const { dir, webRoot, get, post, game } = await serve(t);
  fs.writeFileSync(path.join(dir, 'missions-secret.txt'), 'SECRET');
  await post('/api/company', { name: 'Test' });
  await post('/api/missions', { title: 'Write a text', employeeId: 'e2' });
  // The demo may ask first: answer until it delivers.
  const answered = new Set();
  const delivery = await until(() => {
    const q = game.company.state.questions.find((x) => !x.answer && x.level === 'boss' && !answered.has(x.id));
    if (q) {
      answered.add(q.id);
      post(`/api/questions/${q.id}/answer`, { text: 'yes' });
    }
    return game.company.state.deliveries[0];
  }, { label: 'delivery' });
  const folder = missionDir(dir, delivery.missionId);
  const outside = path.join(folder, '..', 'secret.txt');
  fs.writeFileSync(outside, 'SECRET');
  fs.writeFileSync(path.join(webRoot, '.hidden'), 'SECRET');
  if (process.platform !== 'win32') {
    fs.symlinkSync(outside, path.join(folder, 'link.txt'));
    fs.symlinkSync(outside, path.join(webRoot, 'link.txt'));
  }
  const base = `/api/deliveries/${delivery.id}/file?path=`;
  const file = await get(`${base}${delivery.files[0].path}`);
  assert.equal(file.status, 200);
  assert.match(file.headers['content-security-policy'], /^sandbox/);
  for (const attempt of ESCAPES) {
    for (const target of [`${base}${attempt}`, `/${attempt}`]) {
      const res = await get(target);
      assert.ok(!res.text.includes('SECRET'), target);
      assert.ok(res.status === 404 || res.text.includes('<body>hi'), `${target} ${res.status}`);
    }
  }
  if (process.platform !== 'win32') {
    fs.rmSync(path.join(folder, delivery.files[0].path));
    fs.symlinkSync(outside, path.join(folder, delivery.files[0].path));
    assert.equal((await get(`${base}${delivery.files[0].path}`)).status, 404);
  }
});

test('live stream, shop, quests and unknown routes', async (t) => {
  const { game, get, post, good } = await serve(t);
  const seen = new Promise((resolve) => {
    import('node:http').then(({ default: http }) => {
      const req = http.get(`${game.url}api/live`, { headers: { [TOKEN_HEADER]: game.token } }, (res) => {
        let buffer = '';
        res.on('data', (chunk) => {
          buffer += chunk;
          if (buffer.includes('event: change')) { req.destroy(); resolve(buffer); }
        });
        post('/api/company', { name: 'Test', locale: 'fr' });
      });
    });
  });
  assert.match(await seen, /"type":"company.created"/);
  assert.equal(JSON.parse((await get('/api/shop')).text).items.find((i) => i.itemId === 'poster_suns').name, 'Affiche soleils');
  assert.equal((await post('/api/shop/buy', { itemId: 'cactus', roomId: 'studio' })).status, 409);
  assert.equal((await post('/api/quests/approve-3/claim', {})).status, 409);
  assert.equal((await post('/api/settings', { engine: 'other' }, good, 'PATCH')).status, 400);
  assert.equal((await post('/api/settings', { sound: false }, good, 'PATCH')).status, 200);
  assert.equal((await get('/api/nothing')).status, 404);
  assert.equal(JSON.parse((await get('/api/state')).text).private, undefined);
});

test('the options list the models and the key command, and nothing secret', async (t) => {
  const { get, dir } = await serve(t);
  const options = JSON.parse((await get('/api/options')).text);
  assert.deepEqual(options.models, MODELS);
  assert.equal(options.keyCommand, keyCommandLine(dir));
  assert.match(options.keyCommand, /^node bin\/cli\.js key --data /);
  assert.equal(keyCommandLine(dataDir(undefined, {})), 'node bin/cli.js key');
});

test('the options give roles, price and office slots, and the shipped packs can be looked into', async (t) => {
  const { get, post } = await serve(t);
  await post('/api/company', { name: 'Test' });
  const options = JSON.parse((await get('/api/options')).text);
  assert.equal(options.hireCost, FIRST_HIRE_COST);
  assert.equal(options.roles.find((r) => r.id === 'editor').minLevel, 2);
  assert.deepEqual(options.slots, { free: 0, nextLevel: 2 });
  assert.deepEqual(officeSlots(0, [{ slot: 0 }]), { free: 4, nextLevel: null });
  const { packs } = JSON.parse((await get('/api/packs/shipped')).text);
  assert.deepEqual(packs.map((p) => p.id).sort(), ['building-trades', 'content-studio', 'small-restaurant', 'small-shop']);
  assert.ok(packs.every((p) => p.team.length === 3 && p.samples.length === 3 && p.about));
  const report = JSON.parse((await post('/api/packs/check', { path: packs[0].path })).text);
  assert.equal(report.ok, true);
});
