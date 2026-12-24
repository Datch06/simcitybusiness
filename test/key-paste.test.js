import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { keyCommand } from '../src/key-command.js';

const KEY = `sk-ant-${'fake'.repeat(8)}`;

function terminal(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'key-paste-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const input = Object.assign(new EventEmitter(), { isTTY: true, setEncoding() {}, setRawMode() {}, pause() {} });
  let shown = '';
  const output = { write: (text) => { shown += text; } };
  const typed = (text) => {
    const done = keyCommand({ dir, locale: 'en', input, output, env: {} });
    input.emit('data', text);
    return done;
  };
  return { typed, shown: () => shown, saved: () => fs.existsSync(path.join(dir, 'key')) };
}

test('a pasted key shows as dots, never as letters', async (t) => {
  const it = terminal(t);
  await it.typed(`${KEY}x\u007f\r`);
  assert.equal(it.saved(), true);
  assert.equal(it.shown().split('•').length - 1, KEY.length + 1);
  assert.ok(!it.shown().includes('fake'));
});

test('a key pasted twice, whole or not, is refused in clear words and not saved', async (t) => {
  for (const text of [KEY + KEY, KEY.slice(0, 20) + KEY]) {
    const it = terminal(t);
    await assert.rejects(it.typed(`${text}\r`), /came twice/);
    assert.equal(it.saved(), false);
    assert.ok(!it.shown().includes('fake'));
  }
});
