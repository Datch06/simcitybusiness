import { openStore } from './store.js';
import { replay, apply } from './reducer.js';
import { localDay, publicState } from './state.js';
import { hasKey } from '../engines/api/key.js';

// Above any fixed id of the starting team (e1 to e9) and any id made by earlier versions.
const ID_BASE = 1000;

export { apply, replay };

// The only place events are born: a command validates, then emits.
export function openCompany({ dir, now = () => new Date() }) {
  const store = openStore(dir);
  let state;
  try {
    state = replay(store.events, store.loadSnapshot() ?? undefined);
  } catch (error) {
    store.close();
    throw error;
  }
  const listeners = new Set();
  const activities = new Map();
  let closed = false;

  const company = {
    dir,
    now,
    activities,
    get state() {
      return state;
    },
    // Whether a key exists is all the page ever learns about it.
    view: () => ({ ...publicState(state, now(), activities), apiKeyPresent: hasKey(dir) }),
    // The event number only grows, so an id is never given twice.
    newId: (prefix) => `${prefix}${ID_BASE + state.seq + 1}`,
    emit(type, data) {
      if (closed) return null;
      const time = now();
      const event = { seq: state.seq + 1, at: time.toISOString(), day: localDay(time), type, data };
      const next = apply(state, event);
      store.append(event);
      state = next;
      store.snapshot(state);
      for (const listener of listeners) listener(event);
      return event;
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
