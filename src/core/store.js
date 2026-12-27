import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { diskError, diskReason } from './disk.js';
import { GameError } from './errors.js';
import { discard, patiently, remove, rename } from './held.js';

const SNAPSHOT_EVERY = 100;
// Raise it whenever the reducer computes something new: old snapshots are then dropped and the log replayed.
const SNAPSHOT_FORMAT = 8;
const ROOM = 10 * 1024 * 1024;

// What the company says and makes is for its owner only, whoever else has an account on the computer.
export const PRIVATE_DIR = 0o700;
const PRIVATE_FILE = 0o600;

const LEFT_BEHIND_MS = 10_000;
const opened = new Set(); // the locks this very program holds
// The copy that runs dates its lock again this often.
const STILL_HERE_MS = 30_000;

// When this computer last started, on the clock of today. 0 where it cannot be known.
const startedAt = () => {
  try {
    return Date.now() - os.uptime() * 1000;
  } catch {
    return 0;
  }
};

const inUse = (dir, pid) => Object.assign(new GameError('locked', `Another copy of the app${pid ? ` (process ${pid})` : ''} is using ${dir}. `
  + 'Close it or use --data. If the app is not open, delete the file "lock" in that folder.', 409), { dir });

// A lock file keeps two servers from interleaving lines in the same log.
function lock(dir) {
  const file = path.join(dir, 'lock');
  const mine = `${process.pid} ${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const take = () => {
    try {
      patiently(() => fs.writeFileSync(file, mine, { flag: 'wx' }));
    } catch (error) {
      // A full disk leaves the file made and empty: the next start would take it for a game that is starting.
      if (diskReason(error)) discard(file);
      throw error;
    }
  };
  try {
    take();
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    replace(dir, file, take);
  }
  opened.add(mine);
  // A clock set forward would make the lock look older than the start of the computer: dated again, it is not.
  const dated = setInterval(() => {
    try {
      const now = new Date();
      if (holder(file) === mine) fs.utimesSync(file, now, now);
    } catch { /* a disk that refuses: the next turn */ }
  }, STILL_HERE_MS);
  dated.unref?.();
  return () => {
    clearInterval(dated);
    opened.delete(mine);
    if (holder(file) === mine) patiently(() => fs.rmSync(file, { force: true }));
  };
}

const holder = (file) => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
};

// null when it is not there: that is not the same as very old.
const ageOf = (file) => {
  try {
    return Date.now() - fs.statSync(file).mtimeMs;
  } catch {
    return null;
  }
};

// The lock of a game that crashed. Of all the games started at that moment, a single one may look at it and
// change it: the others would otherwise take away the new lock, thinking it is the old one.
function replace(dir, file, take) {
  const turn = `${file}.turn`;
  const age = ageOf(turn);
  if (age !== null && age > LEFT_BEHIND_MS) patiently(() => fs.rmSync(turn, { force: true }));
  try {
    patiently(() => fs.writeFileSync(turn, '', { flag: 'wx' }));
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw inUse(dir);
  }
  try {
    const found = holder(file);
    // Made, and not written yet: its game is starting right now.
    const made = ageOf(file);
    if (!found && made !== null && made < LEFT_BEHIND_MS) throw inUse(dir);
    const pid = Number(found.split(' ')[0]);
    // Written before the computer last started: its copy is gone, and its number may be another program's now.
    const before = made !== null && Date.now() - made < startedAt();
    if (opened.has(found) || (!before && pid && pid !== process.pid && isAlive(pid))) throw inUse(dir, pid);
    patiently(() => fs.rmSync(file, { force: true }));
    take();
  } catch (error) {
    throw error.code === 'EEXIST' ? inUse(dir) : error;
  } finally {
    patiently(() => fs.rmSync(turn, { force: true }));
  }
}

// Files made by an earlier version were readable by everybody.
function close(dir) {
  for (const [name, mode] of [['events.jsonl', PRIVATE_FILE], ['snapshot.json', PRIVATE_FILE], ['missions', PRIVATE_DIR]]) {
    try {
      fs.chmodSync(path.join(dir, name), mode);
    } catch { /* not there yet, or a disk that knows no rights */ }
  }
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

const parsed = (text) => {
  try {
    const event = JSON.parse(text);
    return Number.isInteger(event?.seq) && typeof event.type === 'string' && typeof event.at === 'string' ? event : null;
  } catch {
    return null;
  }
};

// Half a line, from a full disk, can have the next one stuck to it: that one is whole.
function endOf(line) {
  const start = '{"seq":';
  for (let at = line.indexOf(start, 1); at > 0; at = line.indexOf(start, at + 1)) {
    const event = parsed(line.slice(at));
    if (event) return event;
  }
  return null;
}

// A line without its final newline was never acknowledged: it is cut off the file.
// -> { events, damaged }: lines that cannot be read are left out, and counted.
function readLog(file) {
  if (!fs.existsSync(file)) return { events: [], damaged: 0 };
  const raw = fs.readFileSync(file);
  const end = raw.lastIndexOf(0x0a) + 1;
  if (end < raw.length) fs.truncateSync(file, end);
  const events = [];
  let damaged = 0;
  for (const line of raw.subarray(0, end).toString('utf8').split('\n').filter(Boolean)) {
    const whole = parsed(line);
    const event = whole ?? endOf(line);
    if (!whole) damaged += 1;
    if (event && event.seq > (events.at(-1)?.seq ?? 0)) events.push(event);
  }
  return { events, damaged };
}

// beforeRead runs once the folder is this copy's own, before its journal is read.
export function openStore(dir, beforeRead = () => {}) {
  fs.mkdirSync(dir, { recursive: true, mode: PRIVATE_DIR });
  const unlock = lock(dir);
  close(dir);
  const logFile = path.join(dir, 'events.jsonl');
  const snapshotFile = path.join(dir, 'snapshot.json');
  let events;
  let damaged;
  let handle;
  let size;
  let restored;
  try {
    restored = beforeRead();
    ({ events, damaged } = readLog(logFile));
    handle = fs.openSync(logFile, 'a', PRIVATE_FILE);
    size = fs.statSync(logFile).size;
  } catch (error) {
    unlock();
    throw error;
  }
  let sinceSnapshot = 0;
  let spoiled = false; // half a line is at the end of the file, and could not be taken off yet

  // By its name: Windows refuses to shorten a file through a handle that may only add to it.
  const cut = () => {
    fs.truncateSync(logFile, size);
    spoiled = false;
  };

  return {
    get events() { return events; },
    damaged,
    restored,
    loadSnapshot() {
      try {
        const snap = JSON.parse(fs.readFileSync(snapshotFile, 'utf8'));
        const event = events.findLast((e) => e.seq === snap.state.seq);
        return snap.format === SNAPSHOT_FORMAT && event && event.at === snap.at ? snap.state : null;
      } catch {
        return null;
      }
    },
    // The whole line or nothing.
    append(event) {
      const line = new TextEncoder().encode(`${JSON.stringify(event)}\n`);
      try {
        if (spoiled) cut();
        for (let done = 0; done < line.length;) {
          const written = fs.writeSync(handle, line.subarray(done));
          if (!written) throw Object.assign(new Error('Nothing was written.'), { code: 'ENOSPC' });
          done += written;
        }
        fs.fsyncSync(handle);
      } catch (error) {
        spoiled = true;
        try { cut(); } catch { /* tried again before the next line */ }
        throw diskError(error);
      }
      size += line.length;
      events.push(event);
      sinceSnapshot += 1;
    },
    // Only saves time at the next start: when it cannot be written, the journal is enough.
    snapshot(state, { force = false } = {}) {
      if (!state.seq || (!force && sinceSnapshot < SNAPSHOT_EVERY)) return;
      sinceSnapshot = 0;
      const body = { format: SNAPSHOT_FORMAT, at: events.at(-1).at, state };
      try {
        fs.writeFileSync(`${snapshotFile}.tmp`, JSON.stringify(body), { mode: PRIVATE_FILE });
        rename(`${snapshotFile}.tmp`, snapshotFile);
      } catch {
        discard(`${snapshotFile}.tmp`);
      }
    },
    // Keeps the damaged journal under another name, and goes on with the events that could be read. -> that name
    repair(kept) {
      const copy = `events.damaged-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}.jsonl`;
      try {
        fs.writeFileSync(path.join(dir, copy), fs.readFileSync(logFile), { mode: PRIVATE_FILE });
        fs.writeFileSync(`${logFile}.tmp`, kept.map((event) => `${JSON.stringify(event)}\n`).join(''), { mode: PRIVATE_FILE });
      } catch (error) {
        throw diskError(error);
      }
      // Closed first: Windows does not put a file in the place of one that is open.
      fs.closeSync(handle);
      try {
        // First: it must not outlive the journal it speaks of.
        remove(snapshotFile);
        rename(`${logFile}.tmp`, logFile);
      } catch (error) {
        throw diskError(error);
      } finally {
        // Refused or not, the store keeps a journal open.
        handle = fs.openSync(logFile, 'a', PRIVATE_FILE);
        size = fs.statSync(logFile).size;
      }
      events = kept;
      return copy;
    },
    // Enough room for a day of work, not only for the next line: otherwise the game would stop again at once.
    hasRoom() {
      const trial = path.join(dir, 'room.tmp');
      try {
        const { bavail, bsize } = fs.statfsSync(dir);
        if (bavail * bsize < ROOM) return false;
        fs.writeFileSync(trial, ' '.repeat(64 * 1024));
        return true;
      } catch {
        return false;
      } finally {
        discard(trial);
      }
    },
    close() {
      fs.closeSync(handle);
      unlock();
    },
  };
}
