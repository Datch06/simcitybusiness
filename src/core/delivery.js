import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GameError, notFound } from './errors.js';

const MAX_FILES = 50;
const MAX_BYTES = 5 * 1024 * 1024;

const KINDS = {
  markdown: ['.md'],
  text: ['.txt', '.csv'],
  html: ['.html', '.htm'],
  image: ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'],
  code: ['.js', '.mjs', '.ts', '.py', '.css', '.json', '.sh'],
};

export const kindOf = (file) =>
  Object.keys(KINDS).find((kind) => KINDS[kind].includes(path.extname(file).toLowerCase())) ?? 'other';

export const missionDir = (dataDir, missionId) => path.join(dataDir, 'missions', missionId);

// The files of a version sent back are copied here before the next one is written over them. A hidden folder:
// no agent reads it, and nothing in it is ever handed in.
const keptDir = (dataDir, { missionId, id }) => path.join(missionDir(dataDir, missionId), '.before', id);

export function keepVersion(dataDir, delivery) {
  const from = missionDir(dataDir, delivery.missionId);
  for (const { path: name } of delivery.files) {
    try {
      const file = path.join(from, name);
      if (!fs.lstatSync(file).isFile()) continue;
      const to = path.join(keptDir(dataDir, delivery), name);
      fs.mkdirSync(path.dirname(to), { recursive: true, mode: 0o700 });
      fs.writeFileSync(to, fs.readFileSync(file), { mode: 0o600 });
    } catch { /* gone, or a disk that refuses: sending a piece back is always possible */ }
  }
}

// Where a file handed in lives. Only what the delivery lists may be read.
export function pieceDir(company, deliveryId, file) {
  const delivery = company.state.deliveries.find((d) => d.id === deliveryId);
  if (!delivery?.files.some((f) => f.path === file)) throw notFound('file', file);
  return delivery.decision === 'fix' ? keptDir(company.dir, delivery) : missionDir(company.dir, delivery.missionId);
}

export const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');

// What the engine says it wrote is never trusted: the folder itself is read.
// Links and hidden files are not part of a delivery, nor is a file that was given with the mission and has not changed.
export function collectFiles(root, given = []) {
  const files = [];
  const walk = (relative) => {
    const entries = fs.readdirSync(path.join(root, relative), { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const rel = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(rel);
      else if (entry.isFile()) {
        const full = path.join(root, rel);
        const tooBig = () => new GameError('delivery_too_big', `A delivery holds at most ${MAX_FILES} files of 5 MB each.`);
        if (fs.statSync(full).size > MAX_BYTES) throw tooBig();
        const data = fs.readFileSync(full);
        const hash = sha256(data);
        if (given.some((f) => f.path === rel && f.sha256 === hash)) continue;
        if (files.length >= MAX_FILES) throw tooBig();
        files.push({ path: rel, kind: kindOf(rel), bytes: data.length, sha256: hash });
      }
    }
  };
  if (fs.existsSync(root)) walk('');
  return files.sort((a, b) => (a.path < b.path ? -1 : 1));
}

export const sealOf = (files) =>
  sha256(files.map((f) => `${f.path}\0${f.sha256}\n`).sort().join(''));
