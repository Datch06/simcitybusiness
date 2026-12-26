#!/usr/bin/env node
// Makes the download that has everything in it: node scripts/package.js <system>
// In dist-package/: a folder with the game, the official Node.js in runtime/ with its license, and the start file of
// that system. Then the same as a ZIP (tar.gz for Linux), with its SHA-256 next to it. Nothing is published.
// The version of Node.js and the fingerprints of its archives are in node-pinned.json, and nowhere else.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SLUG, VERSION } from '../src/config.js';
import { readTarGz, readZip, writeTarGz, writeZip } from './archive.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const PINNED = JSON.parse(fs.readFileSync(new URL('./node-pinned.json', import.meta.url), 'utf8'));

const MAC = ['Start on Mac.command', 'start.sh'];
const WINDOWS = ['Start on Windows.bat'];
// Each system: what Node.js calls it, and the files the player starts the game with.
export const SYSTEMS = {
  'mac-arm64': { node: 'darwin-arm64', launchers: MAC },
  'mac-x64': { node: 'darwin-x64', launchers: MAC },
  'windows-x64': { node: 'win-x64', launchers: WINDOWS },
  'windows-arm64': { node: 'win-arm64', launchers: WINDOWS },
  'linux-x64': { node: 'linux-x64', launchers: ['start.sh'] },
  'linux-arm64': { node: 'linux-arm64', launchers: ['start.sh'] },
};
const LAUNCHERS = new Set(Object.values(SYSTEMS).flatMap((system) => system.launchers));
// Of the repository, what a player has no use for.
const LEFT_OUT = /^(test\/|phone\/|relay\/|\.git|dist-web\/|dist-package\/)/;
const USAGE = `Usage: node scripts/package.js <system>, one of: ${Object.keys(SYSTEMS).join(', ')}`;

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');

async function fromNodejs(address) {
  // No redirect: the archive comes from that address or not at all.
  const response = await fetch(address, { redirect: 'error' });
  if (!response.ok) throw new Error(`${address}: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

// Only what git follows: a file left lying in the folder never ends up in a player's download.
export function gameFiles(root, launchers) {
  return execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0')
    .filter((file) => file && !LEFT_OUT.test(file) && (!LAUNCHERS.has(file) || launchers.includes(file)));
}

export async function buildPackage(system, { root = ROOT, out = path.join(root, 'dist-package'), pinned = PINNED, download = fromNodejs } = {}) {
  if (!Object.hasOwn(SYSTEMS, system)) throw new Error(USAGE);
  const { node, launchers } = SYSTEMS[system];
  const windows = system.startsWith('windows');
  const top = `node-v${pinned.version}-${node}`;
  const source = `${top}.${windows ? 'zip' : 'tar.gz'}`;
  const expected = pinned.sha256[source];
  if (!expected) throw new Error(`No fingerprint for ${source} in scripts/node-pinned.json.`);
  const address = `https://nodejs.org/dist/v${pinned.version}/${source}`;
  const archive = await download(address);
  // Before anything is opened.
  const got = sha256(archive);
  if (got !== expected) throw new Error(`Wrong fingerprint for ${source}: expected ${expected}, got ${got}. Nothing was made.`);

  const [inside, program] = windows ? ['node.exe', 'node.exe'] : ['bin/node', 'node'];
  const wanted = [`${top}/${inside}`, `${top}/LICENSE`];
  const found = (windows ? readZip : readTarGz)(archive, wanted);
  const missing = wanted.filter((name) => !found.has(name));
  if (missing.length) throw new Error(`Not in ${source}: ${missing.join(', ')}`);

  const origin = `Node.js v${pinned.version}, the official build, unchanged. Its license is in LICENSE.\n`
    + `From ${address}\nSHA-256 of that archive: ${expected}\n`;
  const entries = [
    ...gameFiles(root, launchers).map((name) => ({ name, data: fs.readFileSync(path.join(root, name)) })),
    { name: `runtime/${program}`, data: found.get(wanted[0]) },
    { name: 'runtime/LICENSE', data: found.get(wanted[1]) },
    { name: 'runtime/ORIGIN.txt', data: Buffer.from(origin) },
  ].map((entry) => ({ ...entry, mode: entry.name === `runtime/${program}` || /\.(sh|command)$/.test(entry.name) ? 0o755 : 0o644 }));

  const name = `${SLUG}-${VERSION}-${system}`;
  const folder = path.join(out, name);
  fs.rmSync(folder, { recursive: true, force: true });
  for (const entry of entries) {
    const file = path.join(folder, entry.name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, entry.data, { mode: entry.mode });
  }
  const linux = system.startsWith('linux');
  const packed = `${folder}.${linux ? 'tar.gz' : 'zip'}`;
  const bytes = (linux ? writeTarGz : writeZip)(entries.map((entry) => ({ ...entry, name: `${name}/${entry.name}` })));
  fs.writeFileSync(packed, bytes);
  const fingerprint = sha256(bytes);
  fs.writeFileSync(`${packed}.sha256`, `${fingerprint}  ${path.basename(packed)}\n`);
  return { folder, archive: packed, sha256: fingerprint };
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1] ?? '')).href) {
  try {
    if (process.argv.length !== 3) throw new Error(USAGE);
    const made = await buildPackage(process.argv[2]);
    console.log(`Folder:  ${made.folder}\nArchive: ${made.archive}\nSHA-256: ${made.sha256}`);
  } catch (error) {
    console.error(error.cause ? `${error.message}: ${error.cause.message}` : error.message);
    process.exit(1);
  }
}
