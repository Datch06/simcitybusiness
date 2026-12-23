import { openStore } from './store.js';
import { replay, apply } from './reducer.js';
import { publicState } from './state.js';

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
    view: () => publicState(state, now(), activities),
    newId: (prefix) => `${prefix}${state.seq + 1}`,
    emit(type, data) {
      if (closed) return null;
      const event = { seq: state.seq + 1, at: now().toISOString(), type, data };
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
