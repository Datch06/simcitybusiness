import fs from 'node:fs';
import path from 'node:path';
import { diskError } from './disk.js';
import { GameError } from './errors.js';

const SNAPSHOT_EVERY = 100;
// Raise it whenever the reducer computes something new: old snapshots are then dropped and the log replayed.
const SNAPSHOT_FORMAT = 7;
const ROOM = 10 * 1024 * 1024;

// A lock file keeps two servers from interleaving lines in the same log.
function lock(dir) {
  const file = path.join(dir, 'lock');
  try {
    fs.writeFileSync(file, String(process.pid), { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const pid = Number(fs.readFileSync(file, 'utf8'));
    if (pid && pid !== process.pid && isAlive(pid)) {
      throw new GameError('locked', `Another game (process ${pid}) is using ${dir}. Close it or use --data.`, 409);
    }
    fs.writeFileSync(file, String(process.pid));
  }
  return () => fs.rmSync(file, { force: true });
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

export function openStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const unlock = lock(dir);
  const logFile = path.join(dir, 'events.jsonl');
  const snapshotFile = path.join(dir, 'snapshot.json');
  let events;
  let damaged;
  let handle;
  let size;
  try {
    ({ events, damaged } = readLog(logFile));
    handle = fs.openSync(logFile, 'a');
    size = fs.statSync(logFile).size;
  } catch (error) {
    unlock();
    throw error;
  }
  let sinceSnapshot = 0;
  let spoiled = false; // half a line is at the end of the file, and could not be taken off yet

  const cut = () => {
    fs.ftruncateSync(handle, size);
    spoiled = false;
  };

  return {
    get events() { return events; },
    damaged,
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
        fs.writeFileSync(`${snapshotFile}.tmp`, JSON.stringify(body));
        fs.renameSync(`${snapshotFile}.tmp`, snapshotFile);
      } catch {
        fs.rmSync(`${snapshotFile}.tmp`, { force: true });
      }
    },
    // Keeps the damaged journal under another name, and goes on with the events that could be read. -> that name
    repair(kept) {
      const copy = `events.damaged-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}.jsonl`;
      try {
        fs.writeFileSync(path.join(dir, copy), fs.readFileSync(logFile));
        fs.writeFileSync(`${logFile}.tmp`, kept.map((event) => `${JSON.stringify(event)}\n`).join(''));
      } catch (error) {
        throw diskError(error);
      }
      fs.closeSync(handle);
      fs.renameSync(`${logFile}.tmp`, logFile);
      fs.rmSync(snapshotFile, { force: true });
      handle = fs.openSync(logFile, 'a');
      size = fs.statSync(logFile).size;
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
        fs.rmSync(trial, { force: true });
      }
    },
    close() {
      fs.closeSync(handle);
      unlock();
    },
  };
}
