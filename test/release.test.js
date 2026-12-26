// The last job of release.yml, the only one that may write, played here against a stand-in for gh.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileName } from '../scripts/desktop.js';
import { tempDir } from '../scripts/testing.js';
import { REPOSITORY } from '../src/config.js';
import { CODES } from '../web/languages.js';

const read = (name) => fs.readFileSync(new URL(`../.github/workflows/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const FLOW = read('release.yml');
const SCRIPT = FLOW.slice(FLOW.lastIndexOf('run: |\n') + 'run: |\n'.length).replace(/^ {10}/gm, '');
const COMMIT = 'a'.repeat(40);
const FILES = [...['mac-arm64', 'mac-x64', 'windows-x64', 'linux-x64'].map((system) => fileName(system)), fileName('linux-x64').replace(/deb$/, 'tar.gz')];
const can = { skip: (process.platform === 'win32' && 'a Unix shell') || (spawnSync('sha256sum', ['--version']).error && 'no sha256sum here') };

// `releases` and `tags`: what GitHub would answer. `broken`: it does not answer. `spoil`: a file changed on the way.
function draft(t, { releases = '', tags = '', broken = false, spoil = false } = {}) {
  const dir = tempDir(t);
  const files = path.join(dir, 'files');
  fs.mkdirSync(files);
  // The package of the Store travels with the Windows installer and is not released.
  for (const name of [...FILES, fileName('windows-x64', { msix: true })]) {
    fs.writeFileSync(path.join(files, name), name);
    fs.writeFileSync(path.join(files, `${name}.sha256`), `${crypto.createHash('sha256').update(name).digest('hex')}  ${name}\n`);
  }
  if (spoil) fs.writeFileSync(path.join(files, FILES[0]), 'other bytes');
  const said = path.join(dir, 'said');
  fs.writeFileSync(path.join(dir, 'gh'), `#!/bin/sh
case "$1 $2" in
  "api repos/me/game/releases") ${broken ? 'exit 1' : 'printf %s "$RELEASES"'} ;;
  "api repos/me/game/tags") printf %s "$TAGS" ;;
  *) printf '%s\\n' "$@" > '${said}' ;;
esac
`, { mode: 0o755 });
  const run = spawnSync('bash', ['-c', SCRIPT], {
    cwd: dir, encoding: 'utf8',
    env: { PATH: `${dir}:${process.env.PATH}`, GH_TOKEN: 'none', WANTED: '0.1.0', REPO: 'me/game', COMMIT, RELEASES: releases, TAGS: tags },
  });
  const asked = fs.existsSync(said) ? fs.readFileSync(said, 'utf8').trim().split('\n') : null;
  return { status: run.status, out: `${run.stdout}${run.stderr}`, asked, dir, files };
}

test('a draft with the five files, their fingerprints and a page that says which is which', can, (t) => {
  const made = draft(t, { releases: 'v0.0.9\n', tags: `v0.0.9 ${'b'.repeat(40)}\n` });
  assert.equal(made.status, 0, made.out);
  assert.deepEqual(made.asked.slice(0, 3), ['release', 'create', 'v0.1.0']);
  assert.ok(made.asked.includes('--draft') && made.asked.includes(COMMIT));
  assert.deepEqual(made.asked.slice(made.asked.indexOf('--notes-file') + 2).sort(), [...FILES, 'SHA256SUMS.txt'].sort());
  const sums = fs.readFileSync(path.join(made.files, 'SHA256SUMS.txt'), 'utf8').trim().split('\n');
  assert.deepEqual(sums.map((line) => line.split('  ')[1]).sort(), [...FILES].sort());
  const notes = fs.readFileSync(path.join(made.dir, 'notes.md'), 'utf8');
  for (const name of FILES) assert.ok(notes.includes(`| \`${name}\` |`), name);
  assert.ok(notes.includes('https://github.com/me/game#start-in-two-minutes') && notes.includes('`SHA256SUMS.txt`'), notes);
});

test('nothing is made over a release, a tag elsewhere, a silence of GitHub or a damaged file', can, (t) => {
  for (const [why, options] of [
    ['already a release', { releases: 'v0.1.0\n' }],
    ['tag on another commit', { tags: `v0.1.0 ${'b'.repeat(40)}\n` }],
    ['no answer', { broken: true }],
    ['damaged', { spoil: true }],
  ]) {
    const made = draft(t, options);
    assert.notEqual(made.status, 0, why);
    assert.equal(made.asked, null, why);
  }
  // The tag of the version on the very commit is the way a release is run from a tag.
  assert.equal(draft(t, { tags: `v0.1.0 ${COMMIT}\n` }).status, 0);
});

test('the checks run on the very code of the release, before anything is made', () => {
  assert.match(FLOW, /\n {2}checks:\n {4}needs: confirm\n {4}uses: \.\/\.github\/workflows\/checks\.yml\n/);
  assert.match(FLOW, /\n {2}build:\n {4}needs: checks\n/);
  assert.match(read('checks.yml'), /^ {2}workflow_call:$/m);
  // A system run again after a failure replaces its files.
  const uploads = read('desktop.yml').match(/uses: actions\/upload-artifact/g).length;
  assert.equal(read('desktop.yml').match(/overwrite: true/g).length, uploads);
});

test('each README links every file of the last release, under its own name', () => {
  const files = FILES.slice().sort();
  for (const code of CODES) {
    const readme = fs.readFileSync(new URL(`../README${code === 'en' ? '' : `.${code}`}.md`, import.meta.url), 'utf8');
    const links = [...readme.matchAll(/\[`([^`]+)`\]\((\S+?)\/releases\/latest\/download\/([^)]+)\)/g)];
    assert.deepEqual(links.map((link) => link[1]).sort(), files, code);
    for (const [, shown, repository, asked] of links) assert.deepEqual([repository, asked], [REPOSITORY, shown], code);
    assert.ok(readme.includes(`](${REPOSITORY}/releases).`), code);
  }
});
