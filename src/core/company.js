import fs from 'node:fs';
import { missionDir } from './delivery.js';
import { GameError } from './errors.js';
import { openStore } from './store.js';
import { replay, replayWhatHolds, apply } from './reducer.js';
import { localDay, publicState } from './state.js';
import { hasKey } from '../engines/api/key.js';
import { roleFor, roles, searchesWeb } from '../templates/index.js';

// Above any fixed id of the starting team (e1 to e9) and any id made by earlier versions.
const ID_BASE = 1000;

export { apply, replay };

// The only place events are born: a command validates, then emits.
export function openCompany({ dir, now = () => new Date(), folders, market, phone, recover }) {
  const store = openStore(dir, recover);
  let state;
  // Told to the player: a journal put right at this start { lost, copy }, and a disk that refuses to write.
  let repaired = null;
  let disk = null;
  try {
    if (store.damaged) {
      const all = store.events.length;
      const { state: holds, kept } = replayWhatHolds(store.events);
      // Without its first line there is no company left to go on with: nothing is touched.
      if (!holds.company) throw new GameError('corrupt_log', `${dir}: the journal events.jsonl cannot be read. Restore a backup of this file.`, 500);
      state = holds;
      repaired = { lost: store.damaged + all - kept.length, copy: store.repair(kept) };
    } else state = replay(store.events, store.loadSnapshot() ?? undefined);
  } catch (error) {
    store.close();
    throw error;
  }
  const listeners = new Set();
  const activities = new Map();
  let closed = false;
  const tell = (event) => { for (const listener of listeners) listener(event); };

  // Who in the team searches the web: the price of a job depends on it.
  const searchers = () => {
    const all = roles(dir, state);
    return new Set(state.employees.filter((e) => searchesWeb(roleFor(all, e))).map((e) => e.id));
  };

  const company = {
    dir,
    now,
    activities,
    // The folders of the computer opened to the team (src/folders.js). The page in the browser has none.
    folders,
    // The market (src/market.js), only when an address is written for it. The page in the browser has none.
    market,
    get state() {
      return state;
    },
    get repaired() {
      return repaired;
    },
    get disk() {
      return disk;
    },
    // Whether a key exists is all the page ever learns about it.
    view: () => ({ ...publicState(state, now(), activities, searchers()), apiKeyPresent: hasKey(dir), disk, repaired, ...(store.restored && { restored: true }), ...(folders && { folders: folders.shown() }), ...(market && { market: true }), ...(phone && { phone: true }) }),
    // The event number only grows, so an id is never given twice. A mission also has a folder: after an older copy
    // of the journal is put back, its number skips those that are taken, by a job or by a folder.
    newId(prefix) {
      let n = ID_BASE + state.seq + 1;
      if (prefix === 'm') while (state.missions.some((m) => m.id === `m${n}`) || fs.existsSync(missionDir(dir, `m${n}`))) n += 1;
      return `${prefix}${n}`;
    },
    emit(type, data) {
      if (closed) return null;
      const time = now();
      const event = { seq: state.seq + 1, at: time.toISOString(), day: localDay(time), type, data };
      const next = apply(state, event);
      try {
        store.append(event);
      } catch (error) {
        company.stall(error.code);
        throw error;
      }
      state = next;
      store.snapshot(state);
      tell(event);
      return event;
    },
    // The disk refuses to write. Listeners get null: something to show, and no event.
    stall(reason) {
      if (closed || disk === reason) return;
      disk = reason;
      tell(null);
    },
    // -> true when it writes again
    recheckDisk() {
      if (!disk || !store.hasRoom()) return !disk;
      disk = null;
      tell(null);
      return true;
    },
    on(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close() {
      if (closed) return;
      closed = true;
      store.snapshot(state, { force: true });
      store.close();
    },
  };
  return company;
}
