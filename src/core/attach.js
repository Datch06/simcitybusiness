// Text files the player gives with a mission. Their names and sizes are checked like every path of a mission
// folder. What they say is information about the work, like the words of the mission.
import fs from 'node:fs';
import path from 'node:path';
import { missionDir, sha256 } from './delivery.js';
import { diskError, diskReason } from './disk.js';
import { GameError } from './errors.js';
import { PRIVATE_DIR } from './store.js';

export const ATTACH = { files: 5, bytes: 200 * 1024, types: ['.txt', '.md', '.csv', '.json', '.html'] };
// Apart from the work, so that nothing the employee writes takes the place of a file by accident.
export const GIVEN_DIR = 'attached';
// Short enough for every disk, and for the tools of the employee.
const LETTERS = 45;

const refuse = (code, message) => new GameError(code, message);

// A name that tries to go somewhere or to hide is refused. Harmless signs are replaced, so that a company
// holding the file can still be saved and opened again (save-file.js).
function safeName(name) {
  if (typeof name !== 'string' || !name || name.length > 255 || name.startsWith('.') || /[\\/:\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(name)) {
    throw refuse('file_name', 'A file name is a plain name: no folder, no "..", not hidden.');
  }
  const extension = path.extname(name).toLowerCase();
  if (!ATTACH.types.includes(extension)) throw refuse('file_type', `Only ${ATTACH.types.join(', ')} files can be given.`);
  const clean = name.slice(0, -extension.length).normalize('NFC')
    .replace(/[^\p{L}\p{N} _.-]+/gu, '_').replace(/\.{2,}/g, '.').replace(/^[^\p{L}\p{N}]+/u, '');
  const stem = Array.from(clean).slice(0, LETTERS).join('').replace(/[ .]+$/, '') || 'file';
  // Windows keeps a few names for its devices.
  return { stem: /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(stem) ? `file-${stem}` : stem, extension };
}

// -> [{ path, bytes, sha256, data }]. Everything is checked before anything is written.
export function checkFiles(files = []) {
  if (!Array.isArray(files)) throw refuse('invalid', '"files" is a list.');
  if (files.length > ATTACH.files) throw refuse('file_count', `At most ${ATTACH.files} files per mission.`);
  const taken = new Set();
  return files.map((file) => {
    const { stem, extension } = safeName(file?.name);
    if (typeof file.text !== 'string' || file.text.includes('\0')) throw refuse('file_text', 'A file holds text only.');
    const data = new TextEncoder().encode(file.text);
    if (data.length > ATTACH.bytes) throw refuse('file_size', `A file holds at most ${ATTACH.bytes} bytes.`);
    let name = `${stem}${extension}`;
    for (let n = 2; taken.has(name.toLowerCase()); n += 1) name = `${stem}-${n}${extension}`;
    taken.add(name.toLowerCase());
    return { path: `${GIVEN_DIR}/${name}`, bytes: data.length, sha256: sha256(data), data };
  });
}

export const dropFiles = (dataDir, missionId) =>
  fs.rmSync(path.join(missionDir(dataDir, missionId), GIVEN_DIR), { recursive: true, force: true });

export function writeFiles(dataDir, missionId, files) {
  const dir = missionDir(dataDir, missionId);
  try {
    // A game killed between writing and recording can leave files here: this mission has not begun.
    dropFiles(dataDir, missionId);
    fs.mkdirSync(path.join(dir, GIVEN_DIR), { recursive: true, mode: PRIVATE_DIR });
    // "wx": nothing that is there is ever written over or followed.
    for (const file of files) fs.writeFileSync(path.join(dir, file.path), file.data, { flag: 'wx', mode: 0o600 });
  } catch (error) {
    dropFiles(dataDir, missionId);
    throw diskReason(error) ? diskError(error) : error;
  }
}
