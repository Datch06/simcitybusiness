// The only code that touches the API key. It is returned to the HTTP client and nowhere else.
import fs from 'node:fs';
import path from 'node:path';
import { GameError } from '../../core/errors.js';
import { discard, remove, rename } from '../../core/held.js';

export const KEY_ENV = 'ANTHROPIC_API_KEY';
export const keyFile = (dataDir) => path.join(dataDir, 'key');

// Pasted twice, whole or not: the second beginning is found inside.
export const isTwice = (value) => value.lastIndexOf('sk-ant-') > 0;

// A key is printable ASCII without spaces. Anything else would end up quoted in a header error.
export const isKey = (value) => /^[\x21-\x7e]{8,512}$/.test(value) && !isTwice(value);

const fail = (code) => new GameError(code, `The API key cannot be used (${code}).`, 409);

export function readKey(dataDir, env = process.env) {
  const fromEnv = (env[KEY_ENV] ?? '').trim();
  if (fromEnv) {
    if (!isKey(fromEnv)) throw fail('key_invalid');
    return fromEnv;
  }
  let stat;
  try {
    stat = fs.lstatSync(keyFile(dataDir));
  } catch {
    throw fail('key_missing');
  }
  // Windows has no permission bits to check.
  if (!stat.isFile() || (process.platform !== 'win32' && (stat.mode & 0o077))) throw fail('key_unsafe');
  const key = fs.readFileSync(keyFile(dataDir), 'utf8').trim();
  if (!isKey(key)) throw fail('key_invalid');
  return key;
}

export function hasKey(dataDir, env = process.env) {
  try {
    return Boolean(readKey(dataDir, env));
  } catch {
    return false;
  }
}

// Tells whether the key changed, without reading it: when its file was written, or "env".
export function keyStamp(dataDir, env = process.env) {
  if ((env[KEY_ENV] ?? '').trim()) return 'env';
  try {
    return fs.lstatSync(keyFile(dataDir)).mtimeMs;
  } catch {
    return 0;
  }
}

export function writeKey(dataDir, value) {
  const key = String(value).trim();
  if (!isKey(key)) throw fail('key_invalid');
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const temporary = `${keyFile(dataDir)}.tmp`;
  remove(temporary);
  try {
    fs.writeFileSync(temporary, `${key}\n`, { mode: 0o600, flag: 'wx' });
    rename(temporary, keyFile(dataDir));
  } catch (error) {
    // The key does not stay under a name that "forget" would not look for.
    discard(temporary);
    throw error;
  }
}

export function forgetKey(dataDir) {
  const existed = fs.existsSync(keyFile(dataDir));
  remove(keyFile(dataDir));
  return existed;
}
