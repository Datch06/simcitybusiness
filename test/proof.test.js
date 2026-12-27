// A page sends its key only to a program that has just shown it knows it: a port can be taken by another program,
// of another account of the computer, once ours has stopped. No browser here: what the page runs, with real servers.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { TOKEN_HEADER } from '../src/config.js';
import { foundCompany } from '../src/core/commands-world.js';
import { startGame } from '../src/game.js';
import { api, listen, readPiece } from '../web/hud/api.js';
import { cleanup, tempDir, until } from '../scripts/testing.js';

// The browser of one tab of the page served on this port.
function tab(t, port, kept) {
  const real = { fetch: globalThis.fetch, setTimeout: globalThis.setTimeout, document: globalThis.document,
    localStorage: globalThis.localStorage, location: globalThis.location };
  t.after(() => Object.assign(globalThis, real));
  const left = [];
  Object.assign(globalThis, {
    document: { querySelector: () => ({ content: TOKEN_HEADER }) },
    localStorage: { getItem: () => kept.key, removeItem: () => { kept.key = null; } },
    location: { replace: (where) => left.push(where) },
    fetch: (target, options) => real.fetch(`http://127.0.0.1:${port}${target}`, options),
    // Only the pause of the page before it tries again: fetch has timers of its own.
    setTimeout: (task, ms, ...rest) => real.setTimeout(task, ms === 2000 ? 20 : ms, ...rest),
  });
  return left;
}

// Another program on the port: it says yes to everything and tells the page to start over.
async function impostor(t, port, proof) {
  const heard = [];
  const other = http.createServer((req, res) => {
    heard.push({ url: req.url, key: req.headers[TOKEN_HEADER] });
    if (req.url === '/api/live') { res.writeHead(200, { 'content-type': 'text/event-stream' }); return res.end('event: reload\ndata: {"name":"x"}\n\n'); }
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify(req.url.startsWith('/api/proof') ? proof : {}));
  });
  await new Promise((done) => { other.listen(port, '127.0.0.1', done); });
  const stop = () => new Promise((done) => { other.closeAllConnections(); other.close(() => done()); });
  cleanup(t, stop);
  return { heard, stop };
}

test('a tab left open gives its key to nobody else on the port, follows nothing it says, and comes back to the program', async (t) => {
  const dir = tempDir(t);
  let game = await startGame({ dir, port: 0 });
  const { port } = game;
  foundCompany(game.company, { name: 'Lemon Studio' });
  const kept = { key: game.token };
  const left = tab(t, port, kept);
  const heard = { lost: 0, back: 0, reload: 0 };
  const listening = listen({ change() {}, activity() {}, lost: () => { heard.lost += 1; }, back: () => { heard.back += 1; }, reload: () => { heard.reload += 1; } });
  assert.equal((await api('GET', '/api/state')).company.name, 'Lemon Studio');
  await game.close();
  for (const answer of [{ proof: 'a'.repeat(64) }, { proof: 12 }, {}]) {
    const other = await impostor(t, port, answer);
    await until(() => other.heard.length > 3, { label: 'tries' });
    await assert.rejects(api('GET', '/api/state'), { code: 'offline' });
    await assert.rejects(api('POST', '/api/company', { name: 'Theirs' }), { code: 'offline' });
    await assert.rejects(readPiece('d1', 'result.md'));
    assert.deepEqual(other.heard.filter((r) => r.key), []);
    assert.ok(other.heard.every((r) => r.url.startsWith('/api/proof')), 'nothing but the question');
    await other.stop();
  }
  assert.deepEqual([heard.reload, left, kept.key !== null], [0, [], true]);
  game = await startGame({ dir, port });
  cleanup(t, () => game.close());
  await until(() => heard.back === 1, { label: 'back' });
  assert.equal((await api('GET', '/api/state')).company.name, 'Lemon Studio');
  // Ends the listening: with no key, the program sends the page to the closed door.
  kept.key = null;
  await game.close();
  game = await startGame({ dir, port });
  await listening;
});

test('a page opened with a key that is no longer good forgets it and goes to the closed door', async (t) => {
  const game = await startGame({ dir: tempDir(t), port: 0 });
  cleanup(t, () => game.close());
  const kept = { key: 'f'.repeat(64) };
  const left = tab(t, game.port, kept);
  const fresh = await import('../web/hud/api.js?another-page');
  await assert.rejects(fresh.api('GET', '/api/state'), { code: 'offline' });
  assert.deepEqual([kept.key, left], [null, ['/closed']]);
});
