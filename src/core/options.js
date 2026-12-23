// What the page may read to build its forms. Read only, nothing secret.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataDir } from '../config.js';
import { MODELS } from '../engines/api/pricing.js';
import { checkPack } from '../packs/install.js';
import { roles } from '../templates/index.js';
import { HIRE_COST, roomSlots } from './progress.js';

const SHIPPED = fileURLToPath(new URL('../../packs/', import.meta.url));

const quote = (value) => (process.platform === 'win32' ? `"${value}"` : `'${value.replaceAll("'", "'\\''")}'`);

// The key lives in the data folder: a game started elsewhere needs to be told which one.
export function keyCommandLine(dir) {
  const usual = dataDir(undefined, {});
  return path.resolve(dir) === usual ? 'node bin/cli.js key' : `node bin/cli.js key --data ${quote(dir)}`;
}

// Free spots for a new office and, when there is none, the level that opens one.
export function officeSlots(level, rooms) {
  const used = new Set(rooms.map((r) => r.slot));
  const free = (at) => [...Array(roomSlots(at)).keys()].filter((n) => !used.has(n)).length;
  if (free(level)) return { free: free(level), nextLevel: null };
  for (let next = level + 1; next <= 100; next += 1) if (free(next)) return { free: 0, nextLevel: next };
  return { free: 0, nextLevel: null };
}

export function gameOptions(company) {
  const { state } = company;
  const base = { models: MODELS, keyCommand: keyCommandLine(company.dir), hireCost: HIRE_COST };
  if (!state.company) return { ...base, roles: [], slots: null };
  return {
    ...base,
    roles: roles(company.dir, state).map(({ id, title, minLevel, description = '', packId = null }) =>
      ({ id, title, minLevel, description, packId })),
    slots: officeSlots(state.company.level, state.rooms),
  };
}

// The packs that come with the game, with the folder to check or install them from.
export function shippedPacks(root = SHIPPED) {
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).flatMap((entry) => {
    const folder = path.join(root, entry.name);
    const { manifest, ok } = checkPack(folder);
    if (!ok) return [];
    const { id, version, name, author, license, kinds } = manifest;
    return [{ id, version, name, author, license, kinds, path: folder }];
  });
}
