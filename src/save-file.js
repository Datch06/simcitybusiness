// A whole company in one file: saved by the version that plays in the browser, opened by the game on the computer.
// Such a file comes from outside. It is read as data, replayed aside, and refused whole at the first doubt.
import fs from 'node:fs';
import path from 'node:path';
import { checkSettings } from './core/commands-world.js';
import { openCompany } from './core/company.js';
import { GameError } from './core/errors.js';
import { DEFAULT_SETTINGS, isReal } from './core/state.js';
import { checkPack } from './packs/install.js';
import { ID } from './packs/role.js';

// Not the name of the game: a file saved before a change of name still opens.
const FORMAT = 'company-save';
const VERSION = 1;
const LOG = 'events.jsonl';
const FOLDERS = ['missions', 'packs'];
const LIMITS = { files: 5000, fileBytes: 5 * 1024 * 1024, logBytes: 60 * 1024 * 1024 };
const SAVE_BYTES = 100 * 1024 * 1024;

function filesIn(dir, relative) {
  const folder = path.join(dir, relative);
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder, { withFileTypes: true }).filter((e) => !e.name.startsWith('.')).flatMap((entry) => {
    const name = `${relative}/${entry.name}`;
    return entry.isDirectory() ? filesIn(dir, name) : entry.isFile() ? [name] : [];
  });
}

// The journal says everything. The files of the jobs and the packs go with it.
export function packSave(dir, now = new Date()) {
  const names = [LOG, ...FOLDERS.flatMap((folder) => filesIn(dir, folder))];
  const files = Object.fromEntries(names.map((name) => [name, fs.readFileSync(path.join(dir, name), 'utf8')]));
  return JSON.stringify({ format: FORMAT, version: VERSION, savedAt: now.toISOString(), files });
}

const bad = (message) => new GameError('bad_save', message);
// missions/m1001/plan.md, packs/bakery/roles/baker.md: plain names, nothing hidden, no way out of the folder.
const PLAIN = /^(missions\/m\d+|packs\/[a-z0-9][a-z0-9-]*)(\/[\p{L}\p{N}][\p{L}\p{N} _.-]*){1,4}$/u;

function readSave(text) {
  let save;
  try {
    save = JSON.parse(text);
  } catch {
    throw bad('This file is not a saved company.');
  }
  if (save?.format !== FORMAT || typeof save.files?.[LOG] !== 'string') throw bad('This file is not a saved company.');
  if (save.version !== VERSION) throw bad('This company was saved by a newer version of the game.');
  const { [LOG]: log, ...rest } = save.files;
  const others = Object.entries(rest);
  if (others.length > LIMITS.files || log.length > LIMITS.logBytes) throw bad('This saved company is too big.');
  for (const [name, body] of others) {
    if (!PLAIN.test(name) || name.includes('..') || typeof body !== 'string' || body.length > LIMITS.fileBytes) throw bad(`This saved company holds a file that is not allowed: ${name.slice(0, 80)}`);
  }
  return { log, others };
}

// Only a demonstration travels in a file: nothing in it may ever spend money by itself.
function checkState({ company, settings, missions, packs }) {
  if (!company) throw bad('There is no company in this file.');
  if (missions.some((m) => !/^m\d+$/.test(m.id)) || packs.some((p) => !ID.test(p.id))) throw bad('This saved company is damaged.');
  // The names of the files given with a job are shown, and compared with what is in its folder.
  const given = (file) => typeof file?.path === 'string' && /^attached\/[\p{L}\p{N}][\p{L}\p{N} _.-]*$/u.test(file.path);
  if (missions.some((m) => m.attached !== undefined && !(Array.isArray(m.attached) && m.attached.every(given)))) throw bad('This saved company is damaged.');
  if (missions.some(isReal) || ['engine', 'model', 'dailyBudgetUsd', 'missionBudgetUsd'].some((key) => settings[key] !== DEFAULT_SETTINGS[key])) {
    throw bad('Only a demonstration can be opened from a file.');
  }
  checkSettings(settings);
}

export const holdsCompany = (dir) => [LOG, ...FOLDERS].some((name) => fs.existsSync(path.join(dir, name)));

// -> the name of the company. Never touches a company that is already there.
export function openSave(text, dir) {
  if (holdsCompany(dir)) throw new GameError('save_exists', `There is already a company in ${dir}.`, 409);
  const { log, others } = readSave(text);
  const aside = path.join(dir, '.opening');
  fs.rmSync(aside, { recursive: true, force: true });
  try {
    for (const [name, body] of [...others, [LOG, log]]) {
      fs.mkdirSync(path.dirname(path.join(aside, name)), { recursive: true, mode: 0o700 });
      fs.writeFileSync(path.join(aside, name), body);
    }
    const packs = path.join(aside, 'packs');
    for (const id of fs.existsSync(packs) ? fs.readdirSync(packs) : []) {
      if (!checkPack(path.join(packs, id)).ok) throw bad(`The safety check refused a pack of this company: ${id}`);
    }
    const name = replayed(aside);
    // The journal comes last: without it there is no company.
    for (const each of [...FOLDERS, LOG]) {
      if (fs.existsSync(path.join(aside, each))) fs.renameSync(path.join(aside, each), path.join(dir, each));
    }
    return name;
  } finally {
    fs.rmSync(aside, { recursive: true, force: true });
  }
}

export function openSaveFile(file, dir) {
  if (fs.statSync(file).size > SAVE_BYTES) throw bad('This saved company is too big.');
  return openSave(fs.readFileSync(file, 'utf8'), dir);
}

function replayed(dir) {
  let company;
  try {
    company = openCompany({ dir });
  } catch {
    throw bad('This saved company is damaged.');
  }
  try {
    if (company.repaired) throw bad('This saved company is damaged.');
    checkState(company.state);
    return company.state.company.name;
  } catch (error) {
    throw error.code === 'bad_save' ? error : bad('This saved company is damaged.');
  } finally {
    company.close();
  }
}
