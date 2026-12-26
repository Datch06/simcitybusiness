// "node bin/cli.js key": the API key written, or removed, from a terminal.
import fs from 'node:fs';
import path from 'node:path';
import { remove } from './core/held.js';
import { t } from './i18n/index.js';
import { forgetKey, isTwice, KEY_ENV, keyFile, writeKey } from './engines/api/key.js';

// The folder of "--demo", inside the data folder.
export const DEMO_DIR = 'demo';

// The key, and the copy a crash may have left half saved. -> whether there was one of the two
export function takeBack(dir) {
  const partial = `${keyFile(dir)}.tmp`;
  const left = fs.existsSync(partial);
  remove(partial);
  return forgetKey(dir) || left;
}

// Reads one line. On a terminal, raw mode keeps the key off the screen: one dot for each letter tells that it came.
// With nothing at all on the screen, people paste a second time.
function readHidden(input, output, prompt) {
  output.write(prompt);
  input.setEncoding('utf8');
  input.setRawMode?.(true);
  const dots = (text) => { if (input.isTTY) output.write(text); };
  return new Promise((resolve, reject) => {
    let value = '';
    const finish = (error) => {
      input.off('data', onData);
      input.off('end', onEnd);
      input.setRawMode?.(false);
      input.pause();
      output.write('\n');
      if (error) reject(error);
      else resolve(value);
    };
    const onEnd = () => finish();
    function onData(chunk) {
      for (const char of chunk) {
        if (char === '\r' || char === '\n' || char === '\u0004') return finish();
        if (char === '\u0003') return finish(new Error('Cancelled.'));
        if (char === '\u007f' || char === '\b') {
          if (value) dots('\b \b');
          value = value.slice(0, -1);
        } else {
          value += char;
          dots('•');
        }
      }
      return undefined;
    }
    input.on('data', onData);
    input.on('end', onEnd);
  });
}

export async function keyCommand({ dir, forget, locale, input = process.stdin, output = process.stdout, env = process.env }) {
  const say = (key, params) => output.write(`${t(locale, key, params)}\n`);
  // The demonstration of the start files has a folder of its own, and its page takes a key too.
  if (forget) say([dir, path.join(dir, DEMO_DIR)].map(takeBack).includes(true) ? 'cli.key.forgotten' : 'cli.key.none');
  else {
    const value = await readHidden(input, output, t(locale, 'cli.key.prompt'));
    try {
      writeKey(dir, value);
    } catch (error) {
      // A file that cannot be written says so: the key itself may be fine.
      if (error.code !== 'key_invalid') throw error;
      throw new Error(t(locale, isTwice(value.trim()) ? 'cli.key.twice' : 'cli.key.invalid'));
    }
    say('cli.key.saved', { file: keyFile(dir) });
  }
  if (env[KEY_ENV]) say('cli.key.env');
}
