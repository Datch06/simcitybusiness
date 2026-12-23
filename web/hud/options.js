// Lists only the server knows. Fetched again when what they depend on moves.
import { api } from './api.js';

export function createOptions(actions, redraw) {
  let value = null;
  let wanted = '';
  return {
    get version() { return wanted + (value ? '!' : ''); },
    get(state) {
      const key = JSON.stringify([state.company.locale, state.company.level, state.packs.map((p) => [p.id, p.version]), state.rooms.length, state.employees.length]);
      if (key !== wanted) {
        wanted = key;
        api('GET', '/api/options').then((next) => { value = next; redraw(); }).catch(actions.fail);
      }
      return value;
    },
    forget() { wanted = ''; },
  };
}
