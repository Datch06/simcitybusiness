import fs from 'node:fs';
import path from 'node:path';
import { isPortable, twinOf } from '../core/names.js';
import { INVISIBLE, TEXT_RULES } from './patterns.js';

export const LIMITS = { fileBytes: 200 * 1024, totalBytes: 2 * 1024 * 1024, files: 100, depth: 4 };

const TEXT = ['.json', '.md', '.txt'];
const IMAGES = ['.png', '.jpg', '.jpeg', '.webp'];
const EXECUTABLE = ['.sh', '.bash', '.zsh', '.bat', '.cmd', '.ps1', '.exe', '.com', '.scr', '.msi', '.dll', '.so',
  '.dylib', '.jar', '.app', '.js', '.mjs', '.cjs', '.py', '.rb', '.pl', '.php', '.vbs', '.wasm', '.command'];
const MAGIC = [[0x4d, 0x5a], [0x7f, 0x45, 0x4c, 0x46], [0xcf, 0xfa, 0xed, 0xfe], [0xca, 0xfe, 0xba, 0xbe], [0x23, 0x21]];

const MESSAGES = {
  symlink: 'Symbolic links are not allowed.',
  hidden: 'Hidden files are not allowed.',
  executable: 'Executable content is not allowed: a pack is only data.',
  file_type: 'This type of file is not allowed in a pack.',
  oversized: 'This file or this pack is too big.',
  too_many: 'Too many files, or folders nested too deep.',
  file_name: 'Windows cannot keep this name, or takes it for another one that differs only by its capitals.',
  not_text: 'This file should be UTF-8 text.',
  invisible_text: 'Invisible or direction-changing characters can hide instructions.',
  ignore_instructions: 'Asks to ignore instructions.',
  reads_secrets: 'Asks to read keys, passwords or environment files.',
  sends_data: 'Asks to send data out.',
  runs_shell: 'Asks to run a shell or a command.',
  has_link: 'Contains a web link.',
  encoded_blob: 'Contains a long encoded block.',
};

// A long line is read piece by piece, each one overlapping the next by more than any rule can span.
const PIECE = 2000;
const OVERLAP = 400;

function piecesOf(line) {
  if (line.length <= PIECE) return [line];
  const tight = line.replace(/\s{2,}/g, ' ');
  const pieces = [];
  for (let at = 0; at === 0 || at + OVERLAP < tight.length; at += PIECE - OVERLAP) pieces.push(tight.slice(at, at + PIECE));
  return pieces;
}

function scanText(body, add) {
  body.split(/\r?\n/).forEach((raw, index) => {
    const line = index === 0 ? raw.replace(/^\ufeff/, '') : raw;
    if (INVISIBLE.test(line)) add('block', 'invisible_text', index + 1);
    // Compatibility forms (full width letters and the like) must not slip past the rules.
    const pieces = piecesOf(line.normalize('NFKC'));
    for (const [code, level, pattern] of TEXT_RULES) if (pieces.some((piece) => pattern.test(piece))) add(level, code, index + 1);
  });
}

function scanFile(full, name, size, add) {
  const ext = path.extname(name).toLowerCase();
  if (size > LIMITS.fileBytes) return add('block', 'oversized');
  const data = fs.readFileSync(full);
  if (EXECUTABLE.includes(ext) || MAGIC.some((m) => m.every((byte, i) => data[i] === byte))) add('block', 'executable');
  else if (!TEXT.includes(ext) && !IMAGES.includes(ext)) add('block', 'file_type');
  if (IMAGES.includes(ext)) return undefined;
  let body;
  try {
    body = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data);
  } catch {
    return add('block', 'not_text');
  }
  return scanText(body, add);
}

// -> { findings: [{ level, code, file, line, message }], files: [relative paths] }
export function scanPack(root) {
  const findings = [];
  const files = [];
  let total = 0;
  const report = (file) => (level, code, line = null) => findings.push({ level, code, file, line, message: MESSAGES[code] });

  const walk = (relative, depth) => {
    const names = fs.readdirSync(path.join(root, relative)).sort();
    for (const name of names) {
      const rel = relative ? `${relative}/${name}` : name;
      const full = path.join(root, rel);
      const stat = fs.lstatSync(full);
      const add = report(rel);
      if (name.startsWith('.')) add('block', 'hidden');
      if (!isPortable(name) || twinOf(names, name)) add('block', 'file_name');
      if (stat.isSymbolicLink()) add('block', 'symlink');
      else if (stat.isDirectory()) {
        if (depth >= LIMITS.depth) add('block', 'too_many');
        else walk(rel, depth + 1);
      } else if (stat.isFile()) {
        files.push(rel);
        total += stat.size;
        if (files.length > LIMITS.files) add('block', 'too_many');
        else {
          if (process.platform !== 'win32' && stat.mode & 0o111) add('block', 'executable');
          scanFile(full, name, stat.size, add);
        }
      } else add('block', 'file_type');
      if (files.length > LIMITS.files) return;
    }
  };
  walk('', 1);
  if (total > LIMITS.totalBytes) report('.')('block', 'oversized');
  return { findings, files };
}
