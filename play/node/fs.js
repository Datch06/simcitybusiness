// node:fs, on a disk held in memory: only what the game uses, with the same answers and the same error codes.
// Everything written is told to whoever listens (keep.js puts it in the storage of the browser).
import path from './path.js';
import { fileURLToPath } from './url.js';

const files = new Map(); // path -> { parts: [Bytes], size, mtimeMs }
const folders = new Set(['/']);
const handles = new Map();
let listener = null;

class Bytes extends Uint8Array {
  toString() {
    return new TextDecoder('utf-8', { ignoreBOM: true }).decode(this);
  }
}

const encoder = new TextEncoder();
// Always a copy: what is on the disk changes only by writing to it.
const bytesOf = (data) => new Bytes(typeof data === 'string' ? encoder.encode(data) : data);
const at = (target) => (target instanceof URL ? fileURLToPath(target) : path.resolve(target)).replace(/(.)\/$/, '$1');
const fail = (code, name) => Object.assign(new Error(`${code}: ${name}`), { code });
const tell = (...change) => listener?.(change);
const within = (folder) => (name) => name.startsWith(folder === '/' ? '/' : `${folder}/`);

function file(name) {
  const found = files.get(name);
  if (!found) throw fail(folders.has(name) ? 'EISDIR' : 'ENOENT', name);
  return found;
}

function addFolder(name) {
  if (files.has(name)) throw fail('EEXIST', name);
  for (let folder = name; !folders.has(folder); folder = path.dirname(folder)) folders.add(folder);
}

function put(name, data) {
  if (!folders.has(path.dirname(name))) throw fail('ENOENT', name);
  if (folders.has(name)) throw fail('EISDIR', name);
  files.set(name, { parts: [data], size: data.length, mtimeMs: Date.now() });
  tell('write', name, data);
}

function drop(name) {
  if (files.delete(name)) tell('delete', name);
}

function whole(found) {
  if (found.parts.length !== 1) {
    const all = new Bytes(found.size);
    let from = 0;
    for (const part of found.parts) { all.set(part, from); from += part.length; }
    found.parts = [all];
  }
  return found.parts[0];
}

function stat(target) {
  const name = at(target);
  const found = files.get(name);
  if (!found && !folders.has(name)) throw fail('ENOENT', name);
  return {
    size: found?.size ?? 0, mtimeMs: found?.mtimeMs ?? 0, mode: 0o644,
    isFile: () => Boolean(found), isDirectory: () => !found, isSymbolicLink: () => false,
  };
}

const fs = {
  existsSync: (target) => files.has(at(target)) || folders.has(at(target)),
  statSync: stat,
  lstatSync: stat,
  readFileSync(target, encoding) {
    const data = whole(file(at(target)));
    return encoding ? data.toString() : data;
  },
  writeFileSync(target, data, { flag } = {}) {
    if (flag === 'wx' && fs.existsSync(target)) throw fail('EEXIST', at(target));
    put(at(target), bytesOf(data));
  },
  truncateSync(target, size) {
    put(at(target), whole(file(at(target))).slice(0, size));
  },
  mkdirSync(target, { recursive } = {}) {
    if (!recursive && fs.existsSync(target)) throw fail('EEXIST', at(target));
    addFolder(at(target));
  },
  readdirSync(target, { withFileTypes } = {}) {
    const folder = at(target);
    if (!folders.has(folder)) throw fail(files.has(folder) ? 'ENOTDIR' : 'ENOENT', folder);
    const names = [...folders, ...files.keys()].filter((name) => name !== '/' && path.dirname(name) === folder).map(path.basename).sort();
    return withFileTypes ? names.map((name) => ({ name, ...stat(path.join(folder, name)) })) : names;
  },
  rmSync(target, { recursive, force } = {}) {
    const name = at(target);
    if (folders.has(name)) {
      if (!recursive) throw fail('EISDIR', name);
      [...files.keys()].filter(within(name)).forEach(drop);
      for (const folder of [...folders].filter(within(name))) folders.delete(folder);
      if (name !== '/') folders.delete(name);
    } else if (files.has(name)) drop(name);
    else if (!force) throw fail('ENOENT', name);
  },
  renameSync(from, to) {
    const [old, name] = [at(from), at(to)];
    if (files.has(old)) {
      put(name, whole(file(old)));
      drop(old);
      return;
    }
    if (!folders.has(old)) throw fail('ENOENT', old);
    if (fs.existsSync(name)) throw fail('ENOTEMPTY', name);
    const moved = [...files.keys()].filter(within(old));
    for (const folder of [old, ...[...folders].filter(within(old))]) addFolder(name + folder.slice(old.length));
    for (const each of moved) put(name + each.slice(old.length), whole(file(each)));
    fs.rmSync(old, { recursive: true });
  },
  // Handles only serve to add lines at the end of a file.
  openSync(target, flags) {
    if (flags !== 'a') throw fail('EINVAL', at(target));
    const name = at(target);
    if (!files.has(name)) put(name, new Bytes(0));
    const handle = handles.size + 3;
    handles.set(handle, name);
    return handle;
  },
  writeSync(handle, text) {
    const name = handles.get(handle);
    const found = file(name);
    const data = bytesOf(text);
    tell('append', name, data, found.size);
    found.parts.push(data);
    found.size += data.length;
    found.mtimeMs = Date.now();
    return data.length;
  },
  chmodSync() {},
  fsyncSync() {},
  closeSync() {},
};

// Puts files on the disk without telling anyone: they come from where they are kept.
export function mount(folder, entries) {
  for (const [name, data] of entries) {
    const full = path.join(folder, name);
    addFolder(path.dirname(full));
    const bytes = bytesOf(data);
    files.set(full, { parts: [bytes], size: bytes.length, mtimeMs: 0 });
  }
}

export const onWrite = (next) => { listener = next; };

export default fs;
