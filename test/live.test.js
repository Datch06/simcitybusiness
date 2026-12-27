// What the page hears from its server, read with fetch: the key goes in a header. No browser, no server here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { listen } from '../web/hud/api.js';

const stream = (...parts) => ({ ok: true, status: 200, body: new ReadableStream({
  start(out) {
    for (const part of parts) out.enqueue(new TextEncoder().encode(part));
    out.close();
  },
}) });

test('messages cut anywhere are read, a broken stream is taken up again, and a page shut out leaves', async (t) => {
  // In turn: a stream that ends, a server that is away, a stream again, then no key any more.
  const answers = [() => stream('retry: 2000\n\nevent: cha', 'nge\ndata: {"state":1}\n', '\n: beat\n\nevent: activity\ndata: {"tool":"é"}\n\n'),
    () => { throw new TypeError('away'); }, () => stream('event: reload\ndata: {"name":"x"}\n\n'), () => ({ ok: false, status: 401 })];
  const real = { fetch: globalThis.fetch, setTimeout: globalThis.setTimeout, location: globalThis.location, document: globalThis.document };
  t.after(() => Object.assign(globalThis, real));
  const heard = [];
  // The header of the key, as the server writes it into the page. A loop that never leaves fails here instead of hanging.
  globalThis.document = { querySelector: () => null };
  let asked = 0;
  globalThis.fetch = async () => {
    asked += 1;
    if (asked > 4) return { ok: false, status: 401 };
    return answers.shift()();
  };
  globalThis.setTimeout = (task) => real.setTimeout(task, 0);
  globalThis.location = { replace: (where) => heard.push(['left', where]) };
  const say = (name) => (value) => heard.push([name, value]);
  await listen({ change: say('change'), activity: say('activity'), lost: say('lost'), back: say('back'), reload: say('reload') });
  assert.deepEqual(heard, [['change', 1], ['activity', { tool: 'é' }], ['lost', undefined], ['back', undefined],
    ['reload', { name: 'x' }], ['lost', undefined], ['left', '/closed']]);
});
