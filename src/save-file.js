// A whole company in one file: saved by the page that plays in the browser or by the game, opened by the game.
// Such a file comes from outside. It is read as data, replayed aside, and refused whole at the first doubt.
import fs from 'node:fs';
import path from 'node:path';
import { earlierAnswer } from './core/chain.js';
import { checkSettings } from './core/commands-world.js';
import { openCompany } from './core/company.js';
import { diskReason } from './core/disk.js';
import { GameError } from './core/errors.js';
import { discard, remove, rename } from './core/held.js';
import { isPortable, twinOf } from './core/names.js';
import { DEFAULT_SETTINGS, isReal } from './core/state.js';
import { checkPack } from './packs/install.js';
import { ID } from './packs/role.js';

// Not the name of the game: a file saved before a change of name still opens.
const FORMAT = 'company-save';
const VERSION = 1;
export const LOG = 'events.jsonl';
const FOLDERS = ['missions', 'packs'];
// What makes a company, in the order it is put in place: the journal comes last, without it there is none.
export const PARTS = [...FOLDERS, LOG];
const LIMITS = { files: 5000, fileBytes: 5 * 1024 * 1024, logBytes: 60 * 1024 * 1024 };
export const SAVE_BYTES = 100 * 1024 * 1024;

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

// The reason lets the page say it in the language of the player.
const bad = (reason, message, file) => Object.assign(new GameError('bad_save', message), { details: { reason, file } });
const newer = () => bad('newer', 'This company was saved by a newer version of the app.');
// The page that plays in the browser opens a save too: no Buffer there.
const bytesOf = (text) => new TextEncoder().encode(text).length;
const damaged = () => bad('damaged', 'This saved company is damaged.');
const tooBig = () => bad('too_big', 'This saved company is too big.');
// missions/m1001/plan.md, packs/bakery/roles/baker.md: plain names, nothing hidden, no way out of the folder.
const PLAIN = /^(missions\/m\d+|packs\/[a-z0-9][a-z0-9-]*)(\/[\p{L}\p{N}][\p{L}\p{N} _.-]*){1,4}$/u;

function readSave(text) {
  const notSave = () => bad('not_save', 'This file is not a saved company.');
  let save;
  try {
    save = JSON.parse(text);
  } catch {
    // A file cut short still begins like a save.
    throw text.startsWith(`{"format":"${FORMAT}"`) ? damaged() : notSave();
  }
  if (save?.format !== FORMAT || typeof save.files?.[LOG] !== 'string') throw notSave();
  if (save.version !== VERSION) throw newer();
  const { [LOG]: log, ...rest } = save.files;
  const others = Object.entries(rest);
  if (others.length > LIMITS.files || bytesOf(log) > LIMITS.logBytes) throw tooBig();
  const notAllowed = (name) => {
    const short = name.slice(0, 80);
    return bad('not_allowed', `This saved company holds a file that is not allowed: ${short}`, short);
  };
  const spelled = new Map(); // folder -> the names in it
  for (const [name, body] of others) {
    const steps = name.split('/');
    // Refused on every system: the same file must open on all of them.
    if (!PLAIN.test(name) || name.includes('..') || !steps.every(isPortable)
      || typeof body !== 'string' || bytesOf(body) > LIMITS.fileBytes) throw notAllowed(name);
    for (const [index, step] of steps.entries()) {
      const folder = steps.slice(0, index).join('/');
      const names = spelled.get(folder) ?? spelled.set(folder, []).get(folder);
      if (twinOf(names, step)) throw notAllowed(name);
      if (!names.includes(step)) names.push(step);
    }
  }
  return { log, others };
}

// Only a demonstration travels in a file: nothing in it may ever spend money by itself.
function checkState({ company, settings, missions, packs, private: hidden }) {
  if (!company) throw bad('no_company', 'There is no company in this file.');
  if (missions.some((m) => !/^m\d+$/.test(m.id)) || packs.some((p) => !ID.test(p.id))) throw damaged();
  // The names of the files given with a job are shown, and compared with what is in its folder.
  const given = (file) => typeof file?.path === 'string' && /^attached\/[\p{L}\p{N}][\p{L}\p{N} _.-]*$/u.test(file.path);
  if (missions.some((m) => m.attached !== undefined && !(Array.isArray(m.attached) && m.attached.every(given)))) throw damaged();
  // A demonstration never spends. An amount in a file would move the limits of this computer, one below zero above all.
  const money = [hidden.spentByDay, hidden.holds].some((record) => Object.keys(record).length);
  if (money || missions.some((m) => isReal(m) || m.folders !== undefined) || ['engine', 'model', 'dailyBudgetUsd', 'missionBudgetUsd'].some((key) => settings[key] !== DEFAULT_SETTINGS[key])) {
    throw bad('real_work', 'Only a demonstration can be opened from a file.');
  }
  checkSettings(settings);
}

export const holdsCompany = (dir) => PARTS.some((name) => fs.existsSync(path.join(dir, name)));

// Writes the company of a file in a folder of its own, and replays it there. -> its name
// Nothing else is touched. The folder is removed when the file is refused, else the caller empties it.
export function stageSave(text, aside) {
  if (bytesOf(text) > SAVE_BYTES) throw tooBig();
  const { log, others } = readSave(text);
  remove(aside);
  try {
    for (const [name, body] of [...others, [LOG, log]]) {
      fs.mkdirSync(path.dirname(path.join(aside, name)), { recursive: true, mode: 0o700 });
      fs.writeFileSync(path.join(aside, name), body);
    }
    const packs = path.join(aside, 'packs');
    for (const id of fs.existsSync(packs) ? fs.readdirSync(packs) : []) {
      if (!checkPack(path.join(packs, id)).ok) throw bad('unsafe_pack', `The safety check refused a pack of this company: ${id}`);
    }
    return replayed(aside);
  } catch (error) {
    discard(aside);
    // Two names that cannot live together, a name too long: that is the file, not the disk.
    throw error.code === 'bad_save' || diskReason(error) ? error : damaged();
  }
}

// -> the name of the company. Never touches a company that is already there.
export function openSave(text, dir) {
  if (holdsCompany(dir)) throw new GameError('save_exists', `There is already a company in ${dir}.`, 409);
  const aside = path.join(dir, '.opening');
  const name = stageSave(text, aside);
  const put = [];
  try {
    for (const each of PARTS) {
      if (!fs.existsSync(path.join(aside, each))) continue;
      rename(path.join(aside, each), path.join(dir, each));
      put.push(each);
    }
    return name;
  } catch (error) {
    // All or nothing: half a company would pass for one, and no file could be opened here again.
    for (const each of put) discard(path.join(dir, each));
    throw error;
  } finally {
    discard(aside);
  }
}

export function openSaveFile(file, dir) {
  if (fs.statSync(file).size > SAVE_BYTES) throw tooBig();
  return openSave(fs.readFileSync(file, 'utf8'), dir);
}

function replayed(dir) {
  let company;
  try {
    company = openCompany({ dir });
  } catch (error) {
    if (error.code === 'newer_journal') throw newer();
    throw diskReason(error) ? error : damaged();
  }
  try {
    if (company.repaired) throw damaged();
    checkState(company.state);
    // The page writes a rule only from an answer, which travels as information. A rule written by hand would go into
    // the instructions of every agent once the work is real: from a file, that is somebody else speaking as the boss.
    for (const { id } of company.state.rules.filter((rule) => !earlierAnswer(rule.text))) company.emit('rule.removed', { id });
    return company.state.company.name;
  } catch (error) {
    throw error.code === 'bad_save' ? error : damaged();
  } finally {
    company.close();
  }
}
