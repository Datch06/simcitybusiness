// The program starts whatever the port does: taken, or refused by the system.
import test from 'node:test';
import assert from 'node:assert/strict';
import { listenFrom } from '../src/game.js';

const refusing = (code, taken) => {
  const asked = [];
  return {
    asked,
    async listen(port) {
      asked.push(port);
      if (port && taken(port)) throw Object.assign(new Error(`listen ${code}`), { code });
      return port || 50123;
    },
  };
};

test('a port that is taken, or that Windows sets aside, leads to the next one', async () => {
  for (const code of ['EADDRINUSE', 'EACCES']) {
    assert.equal(await listenFrom(refusing(code, (port) => port < 4873), 4870), 4873, code);
  }
});

test('when every port near the usual one is refused, any free one is taken', async () => {
  for (const code of ['EADDRINUSE', 'EACCES']) {
    const server = refusing(code, () => true);
    assert.equal(await listenFrom(server, 4870), 50123, code);
    assert.equal(server.asked.length, 32, code);
  }
});

test('another error is not hidden, and port 0 asks only once', async () => {
  await assert.rejects(listenFrom(refusing('ENETDOWN', () => true), 4870), { code: 'ENETDOWN' });
  const server = refusing('EACCES', () => true);
  assert.equal(await listenFrom(server, 0), 50123);
  assert.deepEqual(server.asked, [0]);
});
