// The relay of the phone link (relay/): two sides, a pass, limits, and nothing kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { Link } from '../relay/worker.js';
import { createRoom, LIMITS } from '../relay/room.js';
import { startRelay } from '../scripts/fake-relay.js';
import { cleanup } from '../scripts/testing.js';

const PASS = `Bearer ${'a'.repeat(43)}`;
const OTHER = `Bearer ${'b'.repeat(43)}`;
const CHANNEL = '0'.repeat(32);
const room = (limits, now) => createRoom({ limits: { ...LIMITS, waitMs: 20, ...limits }, ...(now && { now }) });

test('a message goes to the other side only, once', async () => {
  const r = room();
  assert.equal(r.post('phone', PASS, 'hello'), 204);
  assert.deepEqual((await r.take('phone', PASS)).messages, []);
  assert.deepEqual((await r.take('computer', PASS)).messages, ['hello']);
  assert.deepEqual((await r.take('computer', PASS)).messages, []);
});

test('a held request gets what comes, and a newer one takes its place', async () => {
  const r = room({ waitMs: 5000 });
  const first = r.take('computer', PASS);
  const second = r.take('computer', PASS);
  assert.deepEqual((await first).messages, []);
  r.post('phone', PASS, 'now');
  assert.deepEqual((await second).messages, ['now']);
});

test('a request given up takes nothing away', async () => {
  const r = room({ waitMs: 5000 });
  const gone = new AbortController();
  const asked = r.take('computer', PASS, gone.signal);
  gone.abort();
  assert.deepEqual((await asked).messages, []);
  r.post('phone', PASS, 'kept');
  assert.deepEqual((await r.take('computer', PASS)).messages, ['kept']);
});

test('another pass, no pass, too big, too many and too fast are refused', async () => {
  const r = room({ bytes: 10, queued: 2, perMinute: 6 });
  assert.equal(r.post('phone', undefined, 'x'), 403);
  assert.equal(r.post('phone', PASS, 'x'), 204);
  assert.equal(r.post('phone', OTHER, 'x'), 403);
  assert.equal((await r.take('computer', OTHER)).status, 403);
  assert.equal(r.post('phone', PASS, 'x'.repeat(11)), 413);
  assert.equal(r.post('phone', PASS, 'x'), 204);
  assert.equal(r.post('phone', PASS, 'x'), 429, 'the queue is full');
  r.post('phone', PASS, 'x');
  r.post('phone', PASS, 'x');
  assert.equal(r.post('phone', PASS, 'x'), 429, 'too fast');
});

test('messages and links expire', async () => {
  let time = 1000;
  const r = room({}, () => time);
  r.post('phone', PASS, 'old');
  time += LIMITS.keepMs + 1;
  assert.deepEqual((await r.take('computer', PASS)).messages, []);
  time += LIMITS.idleMs + 1;
  assert.equal(r.post('phone', OTHER, 'x'), 204, 'an idle link is forgotten, with its pass');
});

// The Worker runs on Cloudflare. Here it is only called with the same requests, without their runtime.
test('the Worker answers like the local relay', async () => {
  const links = new Map();
  const env = { LINKS: { idFromName: (n) => n, get: (id) => links.get(id) ?? links.set(id, new Link()).get(id) } };
  const call = (path, { method = 'GET', body, pass = PASS } = {}) =>
    worker.fetch(new Request(`https://relay.invalid${path}`, { method, body, headers: { authorization: pass } }), env);
  assert.equal((await call('/')).status, 404);
  assert.equal((await call(`/v1/${CHANNEL}/third`)).status, 404);
  assert.equal((await call(`/v1/${CHANNEL}/phone`, { method: 'PUT' })).status, 405);
  const before = await call(`/v1/${CHANNEL}/phone`, { method: 'OPTIONS' });
  assert.equal(before.headers.get('access-control-allow-origin'), '*');
  assert.equal((await call(`/v1/${CHANNEL}/phone`, { method: 'POST', body: 'sealed' })).status, 204);
  assert.equal((await call(`/v1/${CHANNEL}/phone`, { method: 'POST', body: 'x'.repeat(LIMITS.bytes + 1) })).status, 413);
  assert.deepEqual(await (await call(`/v1/${CHANNEL}/computer`)).json(), { messages: ['sealed'] });
  assert.equal((await call(`/v1/${CHANNEL}/computer`, { pass: OTHER })).status, 403);
});

test('the local relay passes messages over HTTP', async (t) => {
  const relay = await startRelay();
  cleanup(t, () => relay.close());
  const at = (side) => `${relay.url}/v1/${CHANNEL}/${side}`;
  const headers = { authorization: PASS };
  assert.equal((await fetch(at('phone'), { method: 'POST', headers, body: 'sealed' })).status, 204);
  assert.deepEqual(await (await fetch(at('computer'), { headers })).json(), { messages: ['sealed'] });
});
