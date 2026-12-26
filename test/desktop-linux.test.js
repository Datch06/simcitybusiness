// The Linux downloads, without Linux tools and without Electron: a stand-in archive takes its place, the .deb and the
// tar.gz are read back here, and the two files a player runs are tried with a stand-in for the program.
// The real program is installed and started by scripts/check-desktop.js, on a computer thrown away afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { writeZip } from '../scripts/archive.js';
import { PINNED, buildDesktop, fileName } from '../scripts/desktop.js';
import { DEPENDS, unpack } from '../scripts/linux.js';
import { tempDir } from '../scripts/testing.js';
import { APP_NAME, SLUG, VERSION } from '../src/config.js';
import { CODES } from '../web/languages.js';

const WORDS = JSON.parse(fs.readFileSync(new URL('../desktop/words.json', import.meta.url), 'utf8'));
const MARK = 'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX';
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const unix = { skip: process.platform === 'win32' && 'a Unix shell' };

const electron = (more = []) => writeZip([
  { name: 'electron', data: Buffer.concat([Buffer.from(MARK), Buffer.from([1, 8]), Buffer.from('11111111')]), mode: 0o755 },
  { name: 'chrome-sandbox', data: Buffer.from('helper'), mode: 0o755 },
  { name: 'chrome_crashpad_handler', data: Buffer.from('handler'), mode: 0o755 },
  { name: 'LICENSE', data: Buffer.from('license'), mode: 0o644 },
  { name: 'locales/en-US.pak', data: Buffer.from('words'), mode: 0o644 },
  { name: 'resources/default_app.asar', data: Buffer.from('the welcome of Electron'), mode: 0o644 },
  ...more,
]);

// Makes the two files from a stand-in archive, pinned to its own fingerprint.
async function build(t, system = 'linux-x64', archive = electron()) {
  const out = path.join(tempDir(t), 'made');
  const pinned = { version: PINNED.version, sha256: { [`electron-v${PINNED.version}-${system}.zip`]: sha256(archive) } };
  const asked = [];
  const download = async (address) => { asked.push(address); return archive; };
  const made = await buildDesktop(system, { out, platform: 'linux', download, env: {}, pinned });
  return { ...made, out, asked };
}

// Read back here, not by the code that wrote them.
function ar(bytes) {
  assert.equal(bytes.toString('latin1', 0, 8), '!<arch>\n');
  const members = [];
  for (let at = 8; at < bytes.length;) {
    const header = bytes.toString('latin1', at, at + 60);
    assert.equal(header.slice(58), '`\n');
    const size = Number(header.slice(48, 58));
    members.push({ name: header.slice(0, 16).trimEnd(), data: bytes.subarray(at + 60, at + 60 + size) });
    at += 60 + size + (size % 2);
  }
  return members;
}

function tar(gz) {
  const bytes = zlib.gunzipSync(gz);
  const entries = [];
  for (let at = 0; bytes[at];) {
    const text = (from, length) => bytes.toString('utf8', at + from, at + from + length).split('\0')[0];
    const size = parseInt(text(124, 12), 8);
    entries.push({
      name: [text(345, 155), text(0, 100)].filter(Boolean).join('/'), mode: parseInt(text(100, 8), 8), type: text(156, 1),
      owner: parseInt(text(108, 8), 8) + parseInt(text(116, 8), 8), data: bytes.subarray(at + 512, at + 512 + size),
    });
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return entries;
}

// Every folder comes before what it holds, and belongs to root: nothing is left for the package manager to guess.
function assertTree(entries) {
  const seen = new Set();
  for (const { name, type, mode, owner } of entries) {
    const parent = name.replace(/[^/]+\/?$/, '');
    assert.ok(!parent || seen.has(parent), `${name} before its folder`);
    assert.equal(name.endsWith('/'), type === '5', name);
    if (type === '5') assert.equal(mode, 0o755, name);
    assert.equal(owner, 0, name);
    seen.add(name);
  }
}

const file = (entries, name) => entries.find((entry) => entry.name === name);

test('the .deb: the program in /opt, its sandbox helper setuid root, a menu entry, an icon, and nothing run as root', async (t) => {
  const { made, sha256: print, asked } = await build(t);
  assert.deepEqual(asked, [`https://github.com/electron/electron/releases/download/v${PINNED.version}/electron-v${PINNED.version}-linux-x64.zip`]);
  assert.equal(path.basename(made), fileName('linux-x64'));
  const bytes = fs.readFileSync(made);
  assert.equal(print, sha256(bytes));
  assert.equal(fs.readFileSync(`${made}.sha256`, 'utf8'), `${print}  ${path.basename(made)}\n`);

  const [version, control, data] = ar(bytes);
  assert.deepEqual([version.name, control.name, data.name], ['debian-binary', 'control.tar.gz', 'data.tar.gz']);
  assert.equal(version.data.toString(), '2.0\n');

  // Only the paper: no script that would run as root when installing or removing.
  const paper = tar(control.data);
  assert.deepEqual(paper.map((entry) => entry.name), ['./', './control']);
  const said = file(paper, './control').data.toString();
  assert.ok(said.includes(`Package: ${SLUG}\nVersion: ${VERSION}\nArchitecture: amd64\n`), said);
  assert.ok(said.includes(`\nDepends: ${DEPENDS.join(', ')}\n`), said);
  for (const code of CODES) assert.ok(said.includes(`\n ${APP_NAME}: ${WORDS[code].comment}.\n`), code);

  const inside = tar(data.data);
  assertTree(inside);
  const files = inside.filter((entry) => entry.type === '0').map((entry) => entry.name);
  const own = `./opt/${SLUG}/`;
  assert.deepEqual(files.filter((name) => !name.startsWith(own)), [`./usr/share/applications/${SLUG}.desktop`, `./usr/share/pixmaps/${SLUG}.png`]);

  assert.equal(file(inside, `${own}chrome-sandbox`).mode, 0o4755);
  assert.equal(file(inside, `${own}chrome_crashpad_handler`).mode, 0o755);
  assert.equal(file(inside, `${own}LICENSE`).mode, 0o644);
  assert.deepEqual(inside.filter((entry) => entry.mode & 0o6000).map((entry) => entry.name), [`${own}chrome-sandbox`]);
  assert.deepEqual(inside.filter((entry) => entry.mode & 0o022), [], 'nothing that another account can rewrite');

  // The same three doors shut as on a Mac and on Windows.
  const program = file(inside, `${own}${SLUG}`);
  assert.equal(program.mode, 0o755);
  assert.equal(program.data.toString('latin1').slice(MARK.length + 2), '01001111');
  assert.equal(file(inside, `${own}electron`), undefined);
  assert.equal(file(inside, `${own}resources/default_app.asar`), undefined);
  const about = JSON.parse(file(inside, `${own}resources/app/package.json`).data);
  assert.deepEqual([about.main, about.productName, about.desktopName], ['desktop/main.js', APP_NAME, `${SLUG}.desktop`]);
  assert.ok(file(inside, `${own}resources/app/desktop/main.js`));
  assert.ok(!files.some((name) => name.startsWith(`${own}resources/app/test/`)));

  const entry = file(inside, `./usr/share/applications/${SLUG}.desktop`).data.toString();
  assert.ok(entry.startsWith('[Desktop Entry]\n'));
  assert.ok(entry.endsWith(`\nExec=/opt/${SLUG}/${SLUG}\nIcon=${SLUG}\n`), entry);
  for (const code of CODES) {
    const key = code === 'en' ? '' : `[${code.replace('-', '_')}]`;
    for (const line of [`Name${key}=${APP_NAME}`, `GenericName${key}=${WORDS[code].generic}`, `Comment${key}=${WORDS[code].comment}`]) {
      assert.ok(entry.split('\n').includes(line), line);
    }
  }
});

test('the tar.gz: one folder, two files to run, and nothing that asks for root', async (t) => {
  const { others: [{ made, sha256: print }] } = await build(t, 'linux-arm64');
  assert.equal(path.basename(made), fileName('linux-arm64').replace(/deb$/, 'tar.gz'));
  assert.equal(fs.readFileSync(`${made}.sha256`, 'utf8'), `${print}  ${path.basename(made)}\n`);
  const entries = tar(fs.readFileSync(made));
  assertTree(entries);
  const top = `${SLUG}-${VERSION}-linux-arm64/`;
  assert.ok(entries.every((entry) => entry.name.startsWith(top)));
  for (const name of ['start.sh', 'add-to-menu.sh', `program/${SLUG}`, 'program/chrome-sandbox']) assert.equal(file(entries, top + name).mode, 0o755, name);
  assert.deepEqual(entries.filter((entry) => entry.mode & 0o6022), []);
  for (const name of ['start.sh', 'add-to-menu.sh']) assert.doesNotMatch(file(entries, top + name).data.toString(), /@[A-Z]+@|\r/, name);
});

test('the .deb of an ARM computer says so', async (t) => {
  const { made } = await build(t, 'linux-arm64');
  assert.match(file(tar(ar(fs.readFileSync(made))[1].data), './control').data.toString(), /\nArchitecture: arm64\n/);
});

test('dpkg-deb reads the package', async (t) => {
  if (spawnSync('dpkg-deb', ['--version']).status !== 0) return t.skip('no dpkg-deb here');
  const { made } = await build(t);
  const read = (...args) => {
    const run = spawnSync('dpkg-deb', [...args, made], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stderr, '');
    return run.stdout;
  };
  assert.equal(read('--field').split('\n')[0], `Package: ${SLUG}`);
  assert.match(read('--contents'), new RegExp(`^-rwsr-xr-x (root/root|0/0) .* \\./opt/${SLUG}/chrome-sandbox$`, 'm'));
  return undefined;
});

test('an archive of Electron with a link, a way out or no sandbox helper is refused', async (t) => {
  // 0o120000 is the mode of a link.
  assert.throws(() => unpack(writeZip([{ name: 'door', data: Buffer.from('/etc'), mode: 0o120000 }]), tempDir(t)), /A link/);
  assert.throws(() => unpack(writeZip([{ name: '../out', data: Buffer.from('x'), mode: 0o644 }]), tempDir(t)), /A way out/);
  const bare = writeZip([{ name: 'electron', data: Buffer.concat([Buffer.from(MARK), Buffer.from([1, 8]), Buffer.from('11111111')]), mode: 0o755 }]);
  await assert.rejects(build(t, 'linux-x64', bare), /chrome-sandbox/);
});

test('what the Linux files say exists in every language', () => {
  const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();
  for (const code of CODES) {
    for (const key of ['generic', 'comment', 'sandbox', 'sandboxOther', 'added', 'removed']) {
      assert.ok(WORDS[code][key]?.trim(), `${code} ${key}`);
      assert.equal(holes(WORDS[code][key]), holes(WORDS.en[key]), `${code} ${key}`);
      if (code !== 'en') assert.notEqual(WORDS[code][key], WORDS.en[key], `${code} ${key}`);
    }
  }
});

test('the workflow installs and starts the .deb under a virtual screen, and makes the one for ARM too', () => {
  const flow = fs.readFileSync(new URL('../.github/workflows/desktop.yml', import.meta.url), 'utf8');
  const [alone, all] = [...flow.matchAll(/'(\[\{[\s\S]*?\}\])'/g)].map((found) => JSON.parse(found[1]));
  assert.deepEqual(all.map((entry) => entry.system), ['mac-arm64', 'windows-x64', 'linux-x64']);
  // What a branch in "-linux" tries is what a release tries for Linux.
  assert.deepEqual(alone, [all[2]]);
  assert.deepEqual(all[2], { system: 'linux-x64', os: 'ubuntu-latest', stem: 'linux', end: 'deb', more: 'linux-arm64', more_stem: 'linux-arm' });
  // Only a push may leave the others out: release.yml is started by hand.
  assert.match(flow, /github\.event_name == 'push' && endsWith\(github\.ref, '-linux'\)/);
  assert.match(flow, /run: xvfb-run .*node scripts\/check-desktop\.js /);
  // As on a recent Ubuntu, whatever the machine had.
  assert.match(flow, /apparmor_restrict_unprivileged_userns=1/);
});

test('the sandbox of the engine is never switched off', () => {
  const flag = ['--no', 'sandbox'].join('-');
  for (const name of ['desktop/linux-start.sh', 'desktop/linux-add-to-menu.sh', 'desktop/main.js', 'scripts/linux.js', 'scripts/desktop.js']) {
    assert.ok(!fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8').includes(flag), name);
  }
});

// The tar.gz unpacked in a folder whose name is hard on a shell, with `program` in place of the program.
async function unpacked(t, program) {
  const { others: [{ made }] } = await build(t);
  const where = path.join(tempDir(t), 'my games & "toys" $HOME 100% it\'s');
  for (const { name, type, mode, data } of tar(fs.readFileSync(made))) {
    if (type === '5') fs.mkdirSync(path.join(where, name), { recursive: true });
    else fs.writeFileSync(path.join(where, name), data, { mode });
  }
  // The path the scripts find: a Mac keeps its temporary files behind a link.
  const folder = fs.realpathSync(path.join(where, `${SLUG}-${VERSION}-linux-x64`));
  fs.writeFileSync(path.join(folder, 'program', SLUG), `#!/bin/sh\n${program}\n`);
  return folder;
}

// Without a screen, unless one is given.
const sh = (script, args = [], env = {}) => spawnSync(script, args, {
  encoding: 'utf8', timeout: 30000, env: { PATH: '/usr/bin:/bin', LANG: 'en_US.UTF-8', ...env },
});

// The two sentences Chromium gives up with.
const REFUSALS = ['The SUID sandbox helper binary was found, but is not configured correctly.', 'No usable sandbox!'];

test('start.sh starts the program, and keeps what it says and how it ends', unix, async (t) => {
  const folder = await unpacked(t, 'echo "RAN $*"; echo "a sandbox warning" >&2; exit 3');
  const run = sh(path.join(folder, 'start.sh'), ['one two']);
  assert.deepEqual([run.status, run.stdout, run.stderr], [3, 'RAN one two\n', 'a sandbox warning\n']);
});

test('asked to end, start.sh ends the game and waits for it', unix, async (t) => {
  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) {
    const folder = await unpacked(t, `trap 'sleep 0.3; echo closed; exit 0' TERM; echo ready; while :; do sleep 0.1; done`);
    const run = spawn(path.join(folder, 'start.sh'), [], { env: { PATH: '/usr/bin:/bin', LANG: 'en_US.UTF-8' } });
    let said = '';
    const late = setTimeout(() => run.kill('SIGKILL'), 20000);
    run.stdout.on('data', (data) => {
      if (!said) run.kill(signal);
      said += data;
    });
    // "close": every program that held the output has ended too.
    const [status] = await once(run, 'close');
    clearTimeout(late);
    assert.deepEqual([said, status], ['ready\nclosed\n', 0], signal);
  }
});

test('a system that refuses the sandbox is told what to do, in the language of the player', unix, async (t) => {
  for (const refusal of REFUSALS) {
    const folder = await unpacked(t, `echo '${refusal}' >&2; exit 133`);
    const helper = path.join(folder, 'program', 'chrome-sandbox');
    for (const code of CODES) {
      const run = sh(path.join(folder, 'start.sh'), [], { LANG: `${code.slice(0, 2)}_XX.UTF-8` });
      assert.equal(run.status, 133, code);
      assert.ok(run.stderr.includes(WORDS[code].sandbox.replaceAll('{app}', APP_NAME)), `${code} ${run.stderr}`);
      assert.ok(run.stderr.includes(WORDS[code].sandboxOther.replaceAll('{app}', APP_NAME)), code);
      // The two lines can be pasted as they are: the shell reads back the one path.
      for (const command of ['sudo chown root:root ', 'sudo chmod 4755 ']) {
        const line = run.stderr.split('\n').find((text) => text.trim().startsWith(command));
        const read = spawnSync('/bin/sh', ['-c', `printf %s ${line.trim().slice(command.length)}`], { encoding: 'utf8' });
        assert.equal(read.stdout, helper, line);
      }
    }
  }
});

test('from the menu, the same words are shown in a window', unix, async (t) => {
  const folder = await unpacked(t, `echo '${REFUSALS[0]}' >&2; exit 133`);
  const bin = tempDir(t);
  const shown = path.join(bin, 'shown');
  fs.writeFileSync(path.join(bin, 'zenity'), `#!/bin/sh\nprintf '%s\\n' "$@" > '${shown}'\n`, { mode: 0o755 });
  sh(path.join(folder, 'start.sh'), [], { PATH: `${bin}:/usr/bin:/bin`, DISPLAY: ':0', LANG: 'fr_FR.UTF-8' });
  const window = fs.readFileSync(shown, 'utf8');
  assert.ok(window.startsWith(`--error\n`) && window.includes(`--title=${APP_NAME}\n`), window);
  assert.ok(window.includes('tape ces deux lignes') && window.includes('sudo chmod 4755'), window);
});

test('add-to-menu.sh writes an entry that leads to the folder, and takes it out again', unix, async (t) => {
  const folder = await unpacked(t, 'exit 0');
  const share = tempDir(t);
  const entry = path.join(share, 'applications', `${SLUG}.desktop`);
  const env = { XDG_DATA_HOME: share, LANG: 'fr_FR.UTF-8' };
  const added = sh(path.join(folder, 'add-to-menu.sh'), [], env);
  assert.equal(added.status, 0, added.stderr);
  assert.ok(added.stderr.includes(WORDS.fr.added.replaceAll('{app}', APP_NAME)), added.stderr);

  const lines = fs.readFileSync(entry, 'utf8').split('\n');
  assert.equal(lines[0], '[Desktop Entry]');
  assert.ok(lines.includes(`Comment[fr]=${WORDS.fr.comment}`));
  const value = (key) => lines.find((line) => line.startsWith(`${key}=`)).slice(key.length + 1);
  // As a desktop reads them: first the escapes of any value, then those of a quoted argument, then "%%".
  const plain = (text) => text.replace(/\\\\/g, '\\');
  assert.equal(plain(value('Icon')), path.join(folder, 'icon.png'));
  const command = /^"(.*)"$/.exec(value('Exec'))[1];
  assert.equal(plain(command).replace(/\\([\\"`$])/g, '$1').replace(/%%/g, '%'), path.join(folder, 'start.sh'));

  const removed = sh(path.join(folder, 'add-to-menu.sh'), ['--remove'], env);
  assert.equal(removed.status, 0, removed.stderr);
  assert.ok(removed.stderr.includes(WORDS.fr.removed.replaceAll('{app}', APP_NAME)), removed.stderr);
  assert.ok(!fs.existsSync(entry));
});
