import fs from 'node:fs';
import path from 'node:path';
import { GameError } from './errors.js';

const SNAPSHOT_EVERY = 100;
// Raise it whenever the reducer computes something new: old snapshots are then dropped and the log replayed.
const SNAPSHOT_FORMAT = 4;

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

// A line without its final newline was never acknowledged: it is cut off the file.
function readLog(file) {
  if (!fs.existsSync(file)) return [];
  const raw = fs.readFileSync(file);
  const end = raw.lastIndexOf(0x0a) + 1;
  if (end < raw.length) fs.truncateSync(file, end);
  return raw.subarray(0, end).toString('utf8').split('\n').filter(Boolean).map((line, index) => {
    try {
      return JSON.parse(line);
    } catch {
      throw new GameError('corrupt_log', `${file}: line ${index + 1} is not valid JSON. Restore a backup of this file.`, 500);
    }
  });
}

export function openStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const unlock = lock(dir);
  const logFile = path.join(dir, 'events.jsonl');
  const snapshotFile = path.join(dir, 'snapshot.json');
  let events;
  let handle;
  try {
    events = readLog(logFile);
    handle = fs.openSync(logFile, 'a');
  } catch (error) {
    unlock();
    throw error;
  }
  let sinceSnapshot = 0;

  return {
    events,
    loadSnapshot() {
      try {
        const snap = JSON.parse(fs.readFileSync(snapshotFile, 'utf8'));
        const event = events[snap.state.seq - 1];
        return snap.format === SNAPSHOT_FORMAT && event && event.at === snap.at ? snap.state : null;
      } catch {
        return null;
      }
    },
    append(event) {
      fs.writeSync(handle, `${JSON.stringify(event)}\n`);
      fs.fsyncSync(handle);
      events.push(event);
      sinceSnapshot += 1;
    },
    snapshot(state, { force = false } = {}) {
      if (!state.seq || (!force && sinceSnapshot < SNAPSHOT_EVERY)) return;
      const body = { format: SNAPSHOT_FORMAT, at: events[state.seq - 1].at, state };
      fs.writeFileSync(`${snapshotFile}.tmp`, JSON.stringify(body));
      fs.renameSync(`${snapshotFile}.tmp`, snapshotFile);
      sinceSnapshot = 0;
    },
    close() {
      fs.closeSync(handle);
      unlock();
    },
  };
}
