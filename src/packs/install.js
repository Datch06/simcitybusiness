import fs from 'node:fs';
import path from 'node:path';
import { GameError } from '../core/errors.js';
import { discard, remove, rename } from '../core/held.js';
import { LIMITS, scanPack } from './scan.js';
import { TRANSLATIONS } from '../../web/languages.js';
import { validateManifest } from './manifest.js';
import { packDecor, packRole, packSample } from './locale.js';
import { ID, parseRole, parseTranslation } from './role.js';
import { parseSample, parseSampleTranslation } from './sample.js';

const packDir = (dataDir, id) => path.join(dataDir, 'packs', id);

function read(root, file) {
  const full = path.join(root, file);
  let stat;
  try {
    stat = fs.lstatSync(full);
  } catch {
    throw new GameError('invalid_pack', `${file} is missing from the pack.`);
  }
  if (!stat.isFile() || stat.size > LIMITS.fileBytes) throw new GameError('invalid_pack', `${file} is not a small plain file.`);
  return fs.readFileSync(full, 'utf8');
}

function load(root) {
  let manifest;
  try {
    manifest = JSON.parse(read(root, 'pack.json').replace(/^\ufeff/, ''));
  } catch (error) {
    if (error instanceof GameError) throw error;
    throw new GameError('invalid_pack', 'pack.json is not valid JSON.');
  }
  validateManifest(manifest);
  // One file per entry, and one more next to it for each translation.
  const entries = (files, parse, translate) => (files ?? []).map((file) => {
    const entry = parse(read(root, file), file);
    for (const locale of TRANSLATIONS) {
      const translated = file.replace(/\.md$/i, `.${locale}.md`);
      if (fs.existsSync(path.join(root, translated))) entry[locale] = translate(read(root, translated), translated, entry);
    }
    return entry;
  });
  const roles = entries(manifest.roles, parseRole, parseTranslation);
  const samples = entries(manifest.samples, parseSample, parseSampleTranslation);
  checkContent(manifest, roles, samples);
  return { manifest, roles, samples };
}

// What one entry says about another: ids are unique, a task and an example name a role of the same pack.
function checkContent(manifest, roles, samples) {
  const bad = (message) => new GameError('invalid_pack', `pack.json: ${message}`);
  const lists = { roles, rooms: manifest.rooms ?? [], decor: manifest.decor ?? [], rounds: manifest.rounds ?? [], samples };
  for (const [kind, list] of Object.entries(lists)) {
    const ids = list.map((entry) => entry.id ?? entry.itemId);
    if (new Set(ids).size !== ids.length) throw bad(`two entries of "${kind}" have the same id.`);
  }
  for (const round of lists.rounds) {
    if (!roles.some((r) => r.id === round.roleId)) throw bad(`the task "${round.id}" names a role that is not in the pack.`);
  }
  for (const sample of samples) {
    if (!roles.some((r) => r.id === sample.roleId)) throw bad(`the example "${sample.id}" names a role that is not in the pack.`);
  }
}

export const readPack = (dataDir, id) => load(packDir(dataDir, id));

// Everything the pack contains and asks for, without installing anything.
export function checkPack(source) {
  const root = path.resolve(source);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new GameError('invalid_pack', 'A pack is a folder holding a pack.json.');
  }
  const { findings, files } = scanPack(root);
  let content = { manifest: null, roles: [], samples: [] };
  try {
    content = load(root);
  } catch (error) {
    if (!(error instanceof GameError)) throw error;
    findings.push({ level: 'block', code: error.code, file: 'pack.json', line: null, message: error.message });
  }
  const tools = [...new Set(content.roles.flatMap((r) => r.tools))];
  for (const role of content.roles.filter((r) => r.tools.includes('web'))) {
    findings.push({ level: 'warn', code: 'web_access', file: role.id, line: null, message: 'This role asks for web access.' });
  }
  return { ...content, files, tools, findings, ok: !findings.some((f) => f.level === 'block') };
}

const refuse = (findings) => {
  const first = findings.find((f) => f.level === 'block');
  return new GameError('unsafe_pack', `Pack refused: ${first.file}${first.line ? `:${first.line}` : ''} ${first.message}`);
};

// Copies data, never runs anything. The copy is checked again, in case the source moved meanwhile.
export function installPack(source, dataDir) {
  const report = checkPack(source);
  if (!report.ok) throw refuse(report.findings);
  const staging = packDir(dataDir, `.staging-${process.pid}`);
  remove(staging);
  try {
    for (const file of report.files) {
      fs.mkdirSync(path.dirname(path.join(staging, file)), { recursive: true });
      fs.writeFileSync(path.join(staging, file), fs.readFileSync(path.join(path.resolve(source), file)));
    }
    const copy = checkPack(staging);
    if (!copy.ok) throw refuse(copy.findings);
    const { id, version, name, kinds } = copy.manifest;
    const names = TRANSLATIONS.filter((l) => copy.manifest[l]?.name).map((l) => [l, { name: copy.manifest[l].name }]);
    remove(packDir(dataDir, id));
    rename(staging, packDir(dataDir, id));
    return { id, version, name, ...Object.fromEntries(names), kinds, source: path.basename(path.resolve(source)), enabled: true };
  } finally {
    discard(staging);
  }
}

export function removePack(dataDir, id) {
  if (!ID.test(id)) throw new GameError('invalid', 'Wrong pack id.');
  remove(packDir(dataDir, id));
}

// What installed packs add to the game. A pack damaged on disk is simply ignored.
export function packContent(dataDir, packs, locale = 'en') {
  return packs.filter((p) => p.enabled).flatMap((pack) => {
    try {
      const { manifest, roles, samples } = load(packDir(dataDir, pack.id));
      return [{
        roles: roles.map((r) => ({ ...packRole(r, locale), minLevel: 0, output: 'document', keywords: [], packId: pack.id })),
        decor: packDecor(manifest, locale).map((d) => ({ ...d, itemId: `${pack.id}:${d.itemId}`, minLevel: 0 })),
        samples: samples.map((s) => packSample(s, locale)),
      }];
    } catch {
      return [];
    }
  });
}
