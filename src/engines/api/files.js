// The only file access an employee has: its mission folder. No link, no hidden file, no way out.
import fs from 'node:fs';
import path from 'node:path';
import { ATTACH, GIVEN_DIR } from '../../core/attach.js';
import { isPortable, twinOf } from '../../core/names.js';
import { resolveInside } from '../../server/static.js';

// given: a file that came with the mission is read whole, up to the size the game accepts.
export const LIMITS = { read: 100 * 1024, given: ATTACH.bytes, write: 200 * 1024, files: 30, depth: 5 };

export class ToolError extends Error {}

function parts(relative) {
  if (typeof relative !== 'string' || relative.length > 300) throw new ToolError('A path is a short text.');
  const list = relative.split('/');
  if (/[\\\0:]/.test(relative) || list.length > LIMITS.depth || list.some((p) => !p || p.startsWith('.') || p.length > 100)) {
    throw new ToolError('Refused: use a plain relative path inside your folder, without "..", hidden names or a leading "/".');
  }
  if (!list.every(isPortable)) {
    throw new ToolError('Refused: Windows cannot keep this name. No < > " | ? * , no dot or space at the end, and not CON, NUL, AUX, PRN, COM1 or LPT1.');
  }
  return list;
}

const statOf = (file) => {
  try {
    return fs.lstatSync(file);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new ToolError('This path cannot be used.');
  }
};

// Walks the path without ever following a link. Returns the full path and what is there, if anything.
function walk(root, relative, { create = false } = {}) {
  const list = parts(relative);
  let current = root;
  for (const [index, part] of list.entries()) {
    const stat = statOf(current);
    if (!stat && create) fs.mkdirSync(current);
    else if (!stat?.isDirectory()) throw new ToolError('No such file.');
    const twin = create && twinOf(fs.readdirSync(current), part);
    if (twin) throw new ToolError(`"${twin}" is already there: use that exact name, capitals included.`);
    current = path.join(current, part);
    if (statOf(current)?.isSymbolicLink()) throw new ToolError('Refused: links are not allowed.');
    if (index === list.length - 1) return { full: current, stat: statOf(current) };
  }
  throw new ToolError('No such file.');
}

export function listFiles(root) {
  const found = [];
  const visit = (relative, depth) => {
    for (const entry of fs.readdirSync(path.join(root, relative), { withFileTypes: true })) {
      if (entry.name.startsWith('.') || found.length >= 200) continue;
      const name = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory() && depth < LIMITS.depth) visit(name, depth + 1);
      else if (entry.isFile()) found.push({ path: name, bytes: fs.statSync(path.join(root, name)).size });
    }
  };
  visit('', 1);
  return found.sort((a, b) => (a.path < b.path ? -1 : 1));
}

export function readText(root, relative) {
  const { stat } = walk(root, relative);
  if (!stat?.isFile() || stat.nlink > 1) throw new ToolError('No such file.');
  const max = relative.startsWith(`${GIVEN_DIR}/`) ? LIMITS.given : LIMITS.read;
  if (stat.size > max) throw new ToolError(`This file is larger than ${max} bytes.`);
  const data = fs.readFileSync(resolveInside(root, relative));
  if (data.includes(0)) throw new ToolError('This is not a text file.');
  return data.toString('utf8');
}

export function writeText(root, relative, content) {
  if (typeof content !== 'string') throw new ToolError('"content" is a text.');
  const bytes = Buffer.byteLength(content);
  if (bytes > LIMITS.write) throw new ToolError(`A file holds at most ${LIMITS.write} bytes.`);
  parts(relative);
  if (!statOf(path.join(root, ...relative.split('/'))) && listFiles(root).length >= LIMITS.files) {
    throw new ToolError(`A folder holds at most ${LIMITS.files} files.`);
  }
  try {
    const { full, stat } = walk(root, relative, { create: true });
    if (stat && (!stat.isFile() || stat.nlink > 1)) throw new ToolError('Refused: this is not a plain file.');
    const flags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | (fs.constants.O_NOFOLLOW ?? 0);
    fs.writeFileSync(full, content, { flag: flags });
  } catch (error) {
    throw error instanceof ToolError ? error : new ToolError('This file cannot be written.');
  }
  return bytes;
}
