import os from 'node:os';
import path from 'node:path';

// The name of the game lives in these two lines only. Change it with scripts/set-name.js.
export const APP_NAME = 'SimCityBusiness';
export const SLUG = 'simcitybusiness';
export const VERSION = '0.1.0';
// Where the source code and the page to play in the browser are published. Empty until they are: nothing links to them.
export const REPOSITORY = 'https://github.com/Datch06/simcitybusiness';
export const SITE = '';
export const DEFAULT_PORT = 4870;
export const ENV_PREFIX = SLUG.toUpperCase().replaceAll('-', '_');
export const DATA_ENV = `${ENV_PREFIX}_DATA`;
export const TOKEN_HEADER = `x-${SLUG}-token`;

export function dataDir(flag, env = process.env) {
  return path.resolve(flag || env[DATA_ENV] || path.join(os.homedir(), `.${SLUG}`));
}
