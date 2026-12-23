import fs from 'node:fs';
import path from 'node:path';
import { GameError } from '../core/errors.js';
import { LIMITS, scanPack } from './scan.js';
import { TRANSLATIONS, validateManifest } from './manifest.js';
import { packDecor, packRole } from './locale.js';
import { ID, parseRole, parseTranslation } from './role.js';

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
  const roles = (manifest.roles ?? []).map((file) => {
    const role = parseRole(read(root, file), file);
    for (const locale of TRANSLATIONS) {
      const translated = file.replace(/\.md$/i, `.${locale}.md`);
      if (fs.existsSync(path.join(root, translated))) role[locale] = parseTranslation(read(root, translated), translated);
    }
    return role;
  });
  checkContent(manifest, roles);
  return { manifest, roles };
}

// What one entry says about another: ids are unique and a task names a role of the same pack.
function checkContent(manifest, roles) {
  const bad = (message) => new GameError('invalid_pack', `pack.json: ${message}`);
  const lists = { roles, rooms: manifest.rooms ?? [], decor: manifest.decor ?? [], rounds: manifest.rounds ?? [] };
  for (const [kind, list] of Object.entries(lists)) {
    const ids = list.map((entry) => entry.id ?? entry.itemId);
    if (new Set(ids).size !== ids.length) throw bad(`two entries of "${kind}" have the same id.`);
  }
  for (const round of lists.rounds) {
    if (!roles.some((r) => r.id === round.roleId)) throw bad(`the task "${round.id}" names a role that is not in the pack.`);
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
  let content = { manifest: null, roles: [] };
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
  fs.rmSync(staging, { recursive: true, force: true });
  try {
    for (const file of report.files) {
      fs.mkdirSync(path.dirname(path.join(staging, file)), { recursive: true });
      fs.writeFileSync(path.join(staging, file), fs.readFileSync(path.join(path.resolve(source), file)));
    }
    const copy = checkPack(staging);
    if (!copy.ok) throw refuse(copy.findings);
    const { id, version, name, kinds, fr } = copy.manifest;
    fs.rmSync(packDir(dataDir, id), { recursive: true, force: true });
    fs.renameSync(staging, packDir(dataDir, id));
    return { id, version, name, ...(fr?.name && { fr: { name: fr.name } }), kinds, source: path.basename(path.resolve(source)), enabled: true };
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
}

export function removePack(dataDir, id) {
  if (!ID.test(id)) throw new GameError('invalid', 'Wrong pack id.');
  fs.rmSync(packDir(dataDir, id), { recursive: true, force: true });
}

// What installed packs add to the game. A pack damaged on disk is simply ignored.
export function packContent(dataDir, packs, locale = 'en') {
  return packs.filter((p) => p.enabled).flatMap((pack) => {
    try {
      const { manifest, roles } = load(packDir(dataDir, pack.id));
      return [{
        roles: roles.map((r) => ({ ...packRole(r, locale), minLevel: 0, output: 'document', keywords: [], packId: pack.id })),
        decor: packDecor(manifest, locale).map((d) => ({ ...d, itemId: `${pack.id}:${d.itemId}`, minLevel: 0 })),
      }];
    } catch {
      return [];
    }
  });
}
