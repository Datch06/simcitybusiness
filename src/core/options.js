// What the page may read to build its forms. Read only, nothing secret.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataDir } from '../config.js';
import { keyStamp } from '../engines/api/key.js';
import { MODELS } from '../engines/api/pricing.js';
import { ideas } from '../engines/demo/pieces.js';
import { checkPack, packContent } from '../packs/install.js';
import { packCard } from './commands-packs.js';
import { roles } from '../templates/index.js';
import { EXTRA_ROOMS, hireCost, officeSlots } from './progress.js';

export { officeSlots };

const SHIPPED = fileURLToPath(new URL('../../packs/', import.meta.url));

const quote = (value) => (process.platform === 'win32' ? `"${value}"` : `'${value.replaceAll("'", "'\\''")}'`);

// The key lives in the data folder: a game started elsewhere needs to be told which one.
export function keyCommandLine(dir) {
  const usual = dataDir(undefined, {});
  return path.resolve(dir) === usual ? 'node bin/cli.js key' : `node bin/cli.js key --data ${quote(dir)}`;
}

export function gameOptions(company, env) {
  const { state } = company;
  const base = {
    models: MODELS, keyCommand: keyCommandLine(company.dir), hireCost: hireCost(state),
    // A key from the environment comes before the file: the command alone would change nothing.
    keyFromEnv: keyStamp(company.dir, env) === 'env',
  };
  if (!state.company) return { ...base, roles: [], slots: null };
  return {
    ...base,
    roles: roles(company.dir, state).map(({ id, title, minLevel, description = '', packId = null }) =>
      ({ id, title, minLevel, description, packId })),
    slots: officeSlots(state.company.level, state.rooms),
    extraRooms: Object.entries(EXTRA_ROOMS).map(([kind, rule]) => ({ kind, ...rule })),
  };
}

// Jobs to give in one click. Only the simulated team has some: real work costs money and has a real subject.
// The examples of the installed packs are jobs like the others.
export function jobIdeas({ dir, state }) {
  if (!state.company || state.settings.engine !== 'demo') return [];
  const { locale } = state.company;
  const own = packContent(dir, state.packs, locale).flatMap((pack) => pack.samples);
  return [...own.map(({ id, title, brief, roleId }) => ({ id, title, brief, roleId })), ...ideas(locale)];
}

// The packs that come with the game, with the folder to check or install them from.
export function shippedPacks(company, root = SHIPPED) {
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).flatMap((entry) => {
    const folder = path.join(root, entry.name);
    const report = checkPack(folder);
    if (!report.ok) return [];
    const { id, version, author, license, kinds } = report.manifest;
    return [{ id, version, author, license, kinds, path: folder, ...(company.state.company && packCard(company, report)) }];
  });
}
