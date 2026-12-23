// "node bin/cli.js key": the only way the game writes the API key.
import { t } from './i18n/index.js';
import { forgetKey, KEY_ENV, keyFile, writeKey } from './engines/api/key.js';

// Reads one line. On a terminal, raw mode keeps the key off the screen.
function readHidden(input, output, prompt) {
  output.write(prompt);
  input.setEncoding('utf8');
  input.setRawMode?.(true);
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
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else value += char;
      }
      return undefined;
    }
    input.on('data', onData);
    input.on('end', onEnd);
  });
}

export async function keyCommand({ dir, forget, locale, input = process.stdin, output = process.stdout, env = process.env }) {
  const say = (key, params) => output.write(`${t(locale, key, params)}\n`);
  if (forget) say(forgetKey(dir) ? 'cli.key.forgotten' : 'cli.key.none');
  else {
    const value = await readHidden(input, output, t(locale, 'cli.key.prompt'));
    try {
      writeKey(dir, value);
    } catch {
      throw new Error(t(locale, 'cli.key.invalid'));
    }
    say('cli.key.saved', { file: keyFile(dir) });
  }
  if (env[KEY_ENV]) say('cli.key.env');
}
