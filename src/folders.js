// Folders of this computer that the boss opened to the team, to be read and nothing else. See docs/ENGINES.md.
// Their list is a file of the data folder: it belongs to this computer, not to the company, so it never goes
// into a saved file. It is read at every call: a folder that was closed is closed at once.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ATTACH } from './core/attach.js';
import { diskError } from './core/disk.js';
import { GameError } from './core/errors.js';
import { discard, rename } from './core/held.js';
import { ToolError } from './engines/api/files.js';
import { decodeText } from '../web/hud/model.js';

export const OPENED = { folders: 3, bytes: ATTACH.bytes, types: ATTACH.types, listed: 200 };
const PROGRAM = fileURLToPath(new URL('..', import.meta.url));
// Hidden by the system, not by their name.
const SYSTEM_HIDDEN = { darwin: 'Library', win32: 'AppData' }[process.platform];
// The buttons of the settings, with the name each folder has on Linux when the system speaks another language.
const USUAL = [['documents', 'Documents', 'DOCUMENTS'], ['desktop', 'Desktop', 'DESKTOP'], ['downloads', 'Downloads', 'DOWNLOAD']];

const statOf = (file) => {
  try {
    return fs.lstatSync(file, { bigint: true });
  } catch {
    return null;
  }
};
// Two spellings of one folder have the same key, whatever the disk does with capitals.
const keyOf = (stat) => (stat ? `${stat.dev}:${stat.ino}` : null);
const realOf = (file) => {
  try {
    return fs.realpathSync.native(file);
  } catch {
    return null;
  }
};

// Is `inner` the folder `outer`, or somewhere in it?
function within(inner, outer) {
  const wanted = keyOf(statOf(realOf(outer) ?? outer));
  for (let at = realOf(inner) ?? inner; wanted; at = path.dirname(at)) {
    if (keyOf(statOf(at)) === wanted) return true;
    if (at === path.dirname(at)) break;
  }
  return false;
}

const peekAt = (folder) => {
  const dir = fs.opendirSync(folder);
  try {
    dir.readSync();
  } finally {
    dir.closeSync();
  }
};

const REFUSED_BY_SYSTEM = ['EPERM', 'EACCES'];

export function createFolders(dataDir, { home = os.homedir(), platform = process.platform, peek = peekAt } = {}) {
  const file = path.join(dataDir, 'folders.json');
  // Closed by the boss, whether or not the disk took it.
  const closed = new Set();

  function list() {
    try {
      const all = JSON.parse(fs.readFileSync(file, 'utf8'));
      return all.filter((f) => [f.id, f.name, f.path].every((v) => typeof v === 'string' && v) && !closed.has(f.id)).slice(0, OPENED.folders);
    } catch {
      return [];
    }
  }

  function save(all) {
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(all), { mode: 0o600 });
    rename(`${file}.tmp`, file);
  }

  // A Mac lets the folder be seen and refuses to list it: found only by trying. -> the code that says so, or null
  function denial(real) {
    try {
      peek(real);
      return null;
    } catch (error) {
      if (!REFUSED_BY_SYSTEM.includes(error.code)) return null;
      return platform === 'darwin' ? 'folder_denied_mac' : 'folder_denied';
    }
  }

  // As the page shows them: with what the system refuses now.
  const shown = () => list().map((folder) => {
    const denied = denial(folder.path);
    return denied ? { ...folder, denied } : folder;
  });

  // Why this real path may not be opened, or null.
  function refusal(real) {
    if (!statOf(real)?.isDirectory()) return 'folder_path';
    const { root } = path.parse(real);
    if (real === root) return 'folder_root';
    if (real.slice(root.length).split(path.sep).some((part) => part.startsWith('.'))) return 'folder_hidden';
    if (within(home, real)) return 'folder_home';
    if (SYSTEM_HIDDEN && within(real, path.join(home, SYSTEM_HIDDEN))) return 'folder_hidden';
    // The game itself, and the data folder with its key, even from above.
    return within(real, PROGRAM) || within(real, dataDir) || within(dataDir, real) ? 'folder_game' : null;
  }

  function open(typed) {
    let wanted = typed.trim().replace(/^(["'])(.*)\1$/, '$2');
    if (wanted === '~' || /^~[\\/]/.test(wanted)) wanted = path.join(home, wanted.slice(1));
    const real = path.isAbsolute(wanted) ? realOf(wanted) : null;
    const code = real ? refusal(real) ?? denial(real) : 'folder_path';
    if (code) throw new GameError(code, `This folder cannot be opened (${code}).`, 409);
    const all = list();
    if (all.some((f) => keyOf(statOf(f.path)) === keyOf(statOf(real)))) throw new GameError('folder_twice', 'This folder is open already.', 409);
    if (all.length >= OPENED.folders) throw new GameError('folder_count', `At most ${OPENED.folders} folders.`, 409);
    // The team knows a folder by its own name, never by the whole path.
    let name = path.basename(real);
    for (let n = 2; all.some((f) => f.name.toLowerCase() === name.toLowerCase()); n += 1) name = `${path.basename(real)}-${n}`;
    const folder = { id: crypto.randomUUID(), name, path: real };
    save([...all, folder]);
    return folder;
  }

  function close(id) {
    if (!list().some((f) => f.id === id)) return;
    closed.add(id);
    try {
      save(list());
    } catch (error) {
      // Removing a file needs no room: every folder is closed, rather than this one open again at the next start.
      discard(file);
      throw diskError(error);
    }
  }

  function usualName(variable) {
    try {
      const set = fs.readFileSync(path.join(home, '.config', 'user-dirs.dirs'), 'utf8');
      return new RegExp(`^XDG_${variable}_DIR="\\$HOME/(.+)"`, 'm').exec(set)?.[1];
    } catch {
      return undefined;
    }
  }

  const suggestions = () => USUAL.flatMap(([id, name, variable]) => {
    const real = realOf(path.join(home, usualName(variable) ?? name));
    return real && !refusal(real) ? [{ id, path: real }] : [];
  });

  // A permission taken back while the game runs is said to the model like any other refusal.
  function namesIn(folder, options) {
    try {
      return fs.readdirSync(folder, options);
    } catch (error) {
      if (!REFUSED_BY_SYSTEM.includes(error.code)) throw error;
      throw new ToolError('This computer does not let the game read this.');
    }
  }

  // The way to a file or a folder inside an open one, checked step by step. "relative" is what the model wrote.
  function reach(id, relative) {
    const folder = list().find((f) => f.id === id);
    if (!folder) throw new ToolError('The boss closed this folder.');
    // Still the folder that was opened: not moved, not replaced by a link.
    if (realOf(folder.path) !== folder.path || refusal(folder.path)) throw new ToolError('This folder cannot be read any more.');
    if (typeof relative !== 'string' || relative.length > 1000) throw new ToolError('A path is a short text.');
    const parts = relative ? relative.split('/') : [];
    if (parts.some((p) => !p || p.startsWith('.'))) {
      throw new ToolError('Refused: use a plain relative path inside the folder, without "..", hidden names or a leading "/".');
    }
    let full = folder.path;
    let stat = statOf(full);
    for (const part of parts) {
      if (!stat?.isDirectory()) throw new ToolError('No such file.');
      // Only a name the folder really lists: no other spelling, short name or device gets through.
      const name = namesIn(full).find((other) => other.normalize('NFC') === part.normalize('NFC'));
      if (!name) throw new ToolError('No such file.');
      full = path.join(full, name);
      stat = statOf(full);
      if (stat?.isSymbolicLink()) throw new ToolError('Refused: links are not allowed.');
      if (within(full, PROGRAM) || within(full, dataDir)) throw new ToolError('Refused: this belongs to the game.');
    }
    if (!stat || realOf(full) !== full) throw new ToolError('No such file.');
    return { full, stat };
  }

  const readable = (name) => OPENED.types.includes(path.extname(name).toLowerCase());

  // One level: folders, and the files that can be read.
  function entries(id, relative = '') {
    const { full, stat } = reach(id, relative);
    if (!stat.isDirectory()) throw new ToolError('This is not a folder.');
    const found = namesIn(full, { withFileTypes: true }).filter((e) => !e.name.startsWith('.')).flatMap((entry) => {
      const inside = path.join(full, entry.name);
      // A link is neither a folder nor a file here: it is not listed.
      if (entry.isDirectory()) return within(inside, PROGRAM) || within(inside, dataDir) ? [] : [{ name: `${entry.name}/` }];
      return entry.isFile() && readable(entry.name) ? [{ name: entry.name, bytes: Number(statOf(inside)?.size ?? 0) }] : [];
    }).sort((a, b) => (a.name < b.name ? -1 : 1));
    // Still the very folder that was checked: otherwise these names may come from elsewhere.
    if (realOf(full) !== full || keyOf(statOf(full)) !== keyOf(stat)) throw new ToolError('This folder cannot be read any more.');
    return { entries: found.slice(0, OPENED.listed), ...(found.length > OPENED.listed && { not_shown: found.length - OPENED.listed }) };
  }

  // -> { text, bytes }
  function read(id, relative) {
    const { full, stat } = reach(id, relative);
    // A file with two names could be a second name of the key.
    if (!stat.isFile() || stat.nlink > 1n) throw new ToolError('No such file.');
    if (!readable(full)) throw new ToolError(`Only ${OPENED.types.join(', ')} files can be read.`);
    const tooBig = () => new ToolError(`This file is larger than ${OPENED.bytes} bytes.`);
    if (stat.size > OPENED.bytes) throw tooBig();
    const handle = fs.openSync(full, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0));
    let data;
    try {
      // The very file that was just checked.
      if (keyOf(fs.fstatSync(handle, { bigint: true })) !== keyOf(stat)) throw new ToolError('No such file.');
      data = fs.readFileSync(handle);
    } finally {
      fs.closeSync(handle);
    }
    if (data.length > OPENED.bytes) throw tooBig();
    const text = decodeText(data);
    if (text === null) throw new ToolError('This is not a text file.');
    return { text, bytes: data.length };
  }

  return { list, shown, open, close, suggestions, entries, read };
}
