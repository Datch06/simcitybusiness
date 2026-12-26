// The name of the game lives in one place. After scripts/set-name.js, nothing of the old one is left.
// The word "boss" alone may stay: it is the player, their office and their character.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP_NAME, SLUG, TOKEN_HEADER } from '../src/config.js';
import { setName } from '../scripts/set-name.js';
import { tempDir } from '../scripts/testing.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['.git', 'node_modules', 'vendor', 'dist-web', 'dist-package']);
const BINARY = /\.(png|jpe?g|webp|gif|ico)$/;

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return files(full);
    return BINARY.test(entry.name) ? [] : [full];
  });
}

const escaped = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const matching = (root, patterns) => files(root).flatMap((file) =>
  fs.readFileSync(file, 'utf8').split('\n').flatMap((line, i) =>
    (patterns.some((p) => p.test(line)) ? [`${path.relative(root, file).replaceAll('\\', '/')}:${i + 1}`] : [])));

// Every shape the current name can take, without catching the player's "boss".
const traces = () => [
  new RegExp(`(?<![\\w-])${escaped(APP_NAME)}(?![\\w-])`),
  new RegExp(`x-${escaped(SLUG)}-`),
  new RegExp(`(?<![A-Z0-9_])${SLUG.toUpperCase().replaceAll('-', '_')}_(DATA|PRIVATE)`),
  new RegExp(`[~/]\\.${escaped(SLUG)}(?![\\w.-])`),
];

function copy(t) {
  const dir = tempDir(t);
  fs.cpSync(ROOT, dir, { recursive: true, filter: (from) => !['.git', 'node_modules', 'dist-web', 'dist-package'].includes(path.basename(from)) });
  return dir;
}

test('outside its one place, the code never spells the name', () => {
  const [name, header, env, folder] = traces();
  for (const folderName of ['src', 'web', 'play', 'bin', 'scripts']) {
    const found = matching(path.join(ROOT, folderName), [name, header, env, folder]);
    assert.deepEqual(found.filter((f) => !f.startsWith('config.js:')), [], folderName);
  }
});

test('one command renames everything and leaves no old name behind', async (t) => {
  const dir = copy(t);
  const before = traces();
  setName(dir, 'Zorblax Town', 'zorblax-town');
  assert.deepEqual(matching(dir, before), []);
  const manifest = () => JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  assert.equal(manifest().name, 'zorblax-town');
  assert.deepEqual(manifest().bin, { 'zorblax-town': 'bin/cli.js' });
  const config = await import(pathToFileURL(path.join(dir, 'src/config.js')).href);
  assert.equal(config.APP_NAME, 'Zorblax Town');
  assert.equal(config.TOKEN_HEADER, 'x-zorblax-town-token');
  assert.equal(config.DATA_ENV, 'ZORBLAX_TOWN_DATA');
  assert.equal(path.basename(config.dataDir(undefined, {})), '.zorblax-town');
  assert.match(fs.readFileSync(path.join(dir, 'README.md'), 'utf8'), /^# <!-- name -->Zorblax Town<!-- \/name -->\n/);
  // The names of the files to download, between backticks, follow too.
  assert.ok(fs.readFileSync(path.join(dir, 'README.md'), 'utf8').includes('`Zorblax-Town-mac-apple-silicon.dmg`'));
  for (const said of ['`Zorblax-Town-linux.tar.gz`', '`sudo apt remove zorblax-town`', '`%USERPROFILE%\\.zorblax-town\\demo`', '`~/.config/Zorblax Town`']) {
    assert.ok(fs.readFileSync(path.join(dir, 'README.md'), 'utf8').includes(said), said);
  }

  // A made-up word can only be the name: after a second rename, not one is left anywhere.
  setName(dir, "Quibble's Desk", 'quibble');
  // This file spells the made-up words itself.
  assert.deepEqual(matching(dir, [/zorblax/i]).filter((f) => !f.startsWith('test/name.test.js:')), []);
  assert.notEqual(TOKEN_HEADER, 'x-quibble-token');
});

test('the page that plays in the browser takes the new name and the new addresses', (t) => {
  const dir = copy(t);
  const before = traces();
  setName(dir, 'Zorblax Town', 'zorblax-town', { repo: 'https://git.example.org/me/zorblax/', site: 'https://zorblax.example.org' });
  const made = spawnSync(process.execPath, [path.join(dir, 'scripts/build-web.js')], { encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  const site = path.join(dir, 'dist-web');
  assert.deepEqual(matching(site, before), []);
  const page = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
  assert.match(page, /<title>Zorblax Town: /);
  assert.ok(page.includes('href="https://git.example.org/me/zorblax#start-in-two-minutes"'));
  assert.ok(page.includes('content="https://zorblax.example.org/share.en.jpg"'));
  for (const file of ['README.md', 'README.fr.md', 'README.es.md', 'README.de.md', 'README.it.md', 'README.pt-BR.md']) assert.match(fs.readFileSync(path.join(dir, file), 'utf8'), /^git clone https:\/\/git\.example\.org\/me\/zorblax\.git$/m);
  assert.throws(() => setName(dir, 'Ok', 'ok', { repo: 'http://plain.example.org' }), /https/);
});

test('a name that could break a file is refused', (t) => {
  const dir = copy(t);
  for (const [name, id] of [['<b>', 'ok'], ['Ok', 'Not Ok'], ['', 'ok'], ['Ok', '../x'], ['a$&', undefined]]) {
    assert.throws(() => setName(dir, name, id), `${name} ${id}`);
  }
});
