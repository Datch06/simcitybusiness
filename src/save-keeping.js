// Saving and opening from the settings of the installed game. The page of play/ has its own way, without a company to protect.
import fs from 'node:fs';
import path from 'node:path';
import { openCompany } from './core/company.js';
import { sha256 } from './core/delivery.js';
import { discard, remove, rename } from './core/held.js';
import { isReal } from './core/state.js';
import { PRIVATE_DIR } from './core/store.js';
import { readKey } from './engines/api/key.js';
import { LOG, PARTS, packSave, stageSave } from './save-file.js';

// How the work is done, what it may cost and what the reception was told belong to this computer: not put in a file.
const OWN = ['engine', 'model', 'dailyBudgetUsd', 'missionBudgetUsd', 'setup'];
const BACKUPS = 'backups';
// There while a company is taking the place of another one: it names the copy of the one that leaves.
const UNDER_WAY = 'opening.json';

function withoutMoney(log) {
  const spent = (line) => line.includes('"mission.spent"') && JSON.parse(line).type === 'mission.spent';
  return log.split('\n').filter((line) => !spent(line)).map((line) => {
    if (!line.includes('"settings.changed"')) return line;
    const event = JSON.parse(line);
    if (event.type !== 'settings.changed') return line;
    for (const key of OWN) delete event.data.patch[key];
    return JSON.stringify(event);
  }).join('\n');
}

// The key is in no file of the company. It could still have been typed into a job or a rule: taken out all the same.
function withoutKey(text, dir) {
  let key = null;
  try {
    key = readKey(dir);
  } catch { /* none that can be used */ }
  const clean = key ? text.replaceAll(key, '[API key removed]') : text;
  return clean.replace(/sk-ant-[A-Za-z0-9_-]{8,}/g, '[API key removed]');
}

// A file given with a job is known by its seal. Where the key is taken out of one, its seal follows:
// otherwise the file would pass for work of the employee.
function sealGiven(files, dir) {
  files[LOG] = files[LOG].split('\n').map((line) => {
    if (!line.includes('"attached"')) return line;
    const event = JSON.parse(line);
    if (event.type !== 'mission.created') return line;
    const { id, attached = [] } = event.data.mission;
    for (const file of attached) {
      const text = files[`missions/${id}/${file.path}`];
      // One that had already changed keeps the seal of what was given.
      if (text === undefined || sha256(text) !== file.sha256) continue;
      const clean = withoutKey(text, dir);
      Object.assign(file, { bytes: Buffer.byteLength(clean), sha256: sha256(clean) });
    }
    return JSON.stringify(event);
  }).join('\n');
}

// -> { name, text }. The file is read back before it is given: never one that could not be opened.
export function writeSave(company) {
  const { dir, state } = company;
  const save = JSON.parse(packSave(dir, company.now()));
  // After real work the file is refused as a whole, further down: nothing to take out of it.
  if (!state.missions.some(isReal)) save.files[LOG] = withoutMoney(save.files[LOG]);
  sealGiven(save.files, dir);
  const text = withoutKey(JSON.stringify(save), dir);
  const aside = path.join(dir, '.checking');
  try {
    stageSave(text, aside);
  } catch (error) {
    if (error.details) error.details.folder = dir;
    throw error;
  } finally {
    discard(aside);
  }
  return { name: state.company.name, text };
}

function put(from, to) {
  // It speaks of the journal that leaves.
  remove(path.join(to, 'snapshot.json'));
  for (const name of PARTS) {
    remove(path.join(to, name));
    if (fs.existsSync(path.join(from, name))) fs.cpSync(path.join(from, name), path.join(to, name), { recursive: true });
  }
}

// What the work may cost, and what was already spent of it, belong to this computer: the company that comes takes
// them over. Not the engine: real work is chosen again by the player.
function keepMoney(aside, { settings, private: { spentByDay } }, now) {
  const company = openCompany({ dir: aside, now: () => now });
  try {
    const patch = Object.fromEntries(OWN.filter((key) => key !== 'engine').map((key) => [key, settings[key]]));
    company.emit('settings.changed', { patch });
    for (const [day, usd] of Object.entries(spentByDay)) company.emit('mission.spent', { id: null, day, usd });
  } finally {
    company.close();
  }
}

// The company that is there is copied whole before it gives way to the one staged in `aside`. Both must be closed.
// -> the folder of the copy, a data folder like any other
export function replaceCompany(dir, aside, state, now = new Date()) {
  keepMoney(aside, state, now);
  const copy = path.join(dir, BACKUPS, now.toISOString().replace(/\D/g, ''));
  const partial = `${copy}.partial`;
  try {
    fs.mkdirSync(partial, { recursive: true, mode: PRIVATE_DIR });
    put(dir, partial);
    // The conversations never go into a file, but the copy goes on from them: without them, work is paid twice.
    const talks = path.join(dir, 'sessions');
    if (fs.existsSync(talks)) fs.cpSync(talks, path.join(partial, 'sessions'), { recursive: true });
    // Under its name only once it is whole.
    rename(partial, copy);
  } finally {
    discard(partial);
  }
  const underWay = path.join(dir, UNDER_WAY);
  fs.writeFileSync(`${underWay}.tmp`, JSON.stringify({ copy: path.basename(copy) }), { mode: 0o600 });
  rename(`${underWay}.tmp`, underWay);
  try {
    put(aside, dir);
  } catch (error) {
    // Refused again, the note stays: the next start brings the copy back.
    put(copy, dir);
    remove(underWay);
    throw error;
  }
  remove(underWay);
  return copy;
}

// The program was stopped while a company was taking the place of another: what is in the folder may be half of one.
// The one that was there comes back from its copy; the file that was being opened is still with whoever chose it.
// -> true when it did. To run while the folder is locked, before anything is read from it.
export function restoreCut(dir) {
  const underWay = path.join(dir, UNDER_WAY);
  let name;
  try {
    name = String(JSON.parse(fs.readFileSync(underWay, 'utf8')).copy);
  } catch {
    return false;
  }
  const copy = path.join(dir, BACKUPS, name);
  if (!/^\d+$/.test(name) || !fs.existsSync(path.join(copy, LOG))) return false;
  put(copy, dir);
  remove(underWay);
  discard(path.join(dir, '.opening'));
  return true;
}
