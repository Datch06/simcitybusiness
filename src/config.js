import os from 'node:os';
import path from 'node:path';

export const APP_NAME = 'BOSS';
export const SLUG = 'boss';
export const VERSION = '0.1.0';
export const DEFAULT_PORT = 4870;
export const DATA_ENV = `${SLUG.toUpperCase()}_DATA`;
export const TOKEN_HEADER = `x-${SLUG}-token`;

export function dataDir(flag, env = process.env) {
  return path.resolve(flag || env[DATA_ENV] || path.join(os.homedir(), `.${SLUG}`));
}
