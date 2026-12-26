// The key pasted in the page of the installed game. It is written where "node bin/cli.js key" writes it,
// and never given back: every refusal is a code and a fixed sentence.
import { changeSettings } from './core/commands-world.js';
import { diskError, diskReason } from './core/disk.js';
import { GameError } from './core/errors.js';
import { isTwice, writeKey } from './engines/api/key.js';
import { takeBack } from './key-command.js';

export function saveKey(dir, { key }) {
  const value = typeof key === 'string' ? key.trim() : '';
  try {
    writeKey(dir, value);
  } catch (error) {
    if (error.code === 'key_invalid') throw new GameError(isTwice(value) ? 'key_twice' : 'key_invalid', 'This is not an API key.', 409);
    // The error of the system stays here: only its kind goes further.
    throw new GameError(diskReason(error) ?? 'key_unsaved', 'The key could not be written.', 507);
  }
  return { ok: true };
}

export function removeKey(company) {
  try {
    // Real work stops first: nothing more leaves with a key the boss takes back.
    if (company.state.company && company.state.settings.engine === 'api') changeSettings(company, { engine: 'demo' });
  } catch (error) {
    throw diskReason(error) ? diskError(error) : error;
  } finally {
    // Even when the disk refuses to write that: removing a file needs no room.
    try {
      takeBack(company.dir);
    } catch (error) {
      throw new GameError(diskReason(error) ?? 'key_unsaved', 'The key could not be removed.', 507);
    }
  }
  return { ok: true };
}
