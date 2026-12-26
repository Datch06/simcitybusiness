// What the player pastes: the address the computer shows, for the browser or for the application, or its code alone.
// Only the code is taken from it: the relay is the one written in the page, whatever the address says.
import { SECRET } from '../src/remote/protocol.js';

export function secretOf(text) {
  const last = String(text).trim().split('#').pop();
  return SECRET.test(last) ? last : null;
}
