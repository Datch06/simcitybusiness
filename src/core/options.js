// What the page may read to build its forms. Read only, nothing secret.
import path from 'node:path';
import { dataDir } from '../config.js';
import { MODELS } from '../engines/api/pricing.js';

const quote = (value) => (process.platform === 'win32' ? `"${value}"` : `'${value.replaceAll("'", "'\\''")}'`);

// The key lives in the data folder: a game started elsewhere needs to be told which one.
export function keyCommandLine(dir) {
  const usual = dataDir(undefined, {});
  return path.resolve(dir) === usual ? 'node bin/cli.js key' : `node bin/cli.js key --data ${quote(dir)}`;
}

export function gameOptions(company) {
  return { models: MODELS, keyCommand: keyCommandLine(company.dir) };
}
