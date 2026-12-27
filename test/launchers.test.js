// The files a player double-clicks. A stand-in "node" tells them which version is there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tempDir } from '../scripts/testing.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MAC = path.join(ROOT, 'Start on Mac.command');
const WINDOWS = path.join(ROOT, 'Start on Windows.bat');
const LINUX = path.join(ROOT, 'start.sh');
const windows = process.platform === 'win32';
const unix = { skip: windows && 'a Unix shell' };
const onWindows = { skip: !windows && 'cmd.exe' };

// Answers --version as asked, and otherwise only says what it was asked to run.
function fakeNode(t, version) {
  const dir = tempDir(t);
  if (windows) {
    // It ends well, as Node does: "echo" alone would leave the failure of the Node before it.
    // "%~1": the first word without its own quotes. A path with a space, quoted twice, would break the line.
    fs.writeFileSync(path.join(dir, 'node.cmd'), `@echo off\r\nif "%~1"=="--version" (echo ${version}) else echo RAN %*\r\nexit /b 0\r\n`);
  } else {
    fs.writeFileSync(path.join(dir, 'node'), `#!/bin/sh\nif [ "$1" = --version ]; then echo ${version}; else echo "RAN $*"; fi\n`, { mode: 0o755 });
  }
  return dir;
}

// Started from another folder, as a double-click does. The real Node is kept out of reach.
function start(t, file, bin) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toUpperCase() !== 'PATH'));
  const options = { cwd: tempDir(t), encoding: 'utf8', input: '', timeout: 30000 };
  if (!windows) return spawnSync(file, [], { ...options, env: { ...env, PATH: `${bin}:/usr/bin:/bin` } });
  env.PATH = `${bin};${path.join(process.env.SystemRoot, 'System32')}`;
  return spawnSync('cmd.exe', ['/d', '/s', '/c', `""${file}""`], { ...options, env, windowsVerbatimArguments: true });
}

function assertRefused({ status, stdout }) {
  assert.equal(status, 1, stdout);
  assert.match(stdout, /To start, install Node\.js 20 or later from https:\/\/nodejs\.org /);
  assert.match(stdout, /Pour commencer, installe Node\.js 20 ou plus depuis https:\/\/nodejs\.org /);
  assert.match(stdout, /Para empezar, instala Node\.js 20 o posterior desde https:\/\/nodejs\.org /);
  assert.match(stdout, /Zum Starten installiere Node\.js 20 oder neuer von https:\/\/nodejs\.org /);
  assert.match(stdout, /Per iniziare, installa Node\.js 20 o successivo da https:\/\/nodejs\.org /);
  assert.match(stdout, /Para iniciar, instale o Node\.js 20 ou mais novo em https:\/\/nodejs\.org /);
  assert.doesNotMatch(stdout, /RAN/);
}

function assertStarted({ status, stdout, stderr }) {
  assert.equal(status, 0, stderr);
  assert.match(stdout, /^RAN .*bin[\\/]cli\.js"? --demo\r?\n$/);
}

test('the three files are there, with the line endings their system reads', () => {
  for (const file of [MAC, LINUX]) {
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(text.startsWith('#!/bin/sh\n'), file);
    assert.ok(!text.includes('\r'), file);
  }
  const batch = fs.readFileSync(WINDOWS, 'utf8');
  assert.equal(batch.split('\r\n').length, batch.split('\n').length, 'every line of the .bat ends with CR LF');
  assert.match(batch, /^[\t\r\n -~]*$/, 'plain ASCII');
  assert.match(batch, /^pushd "%~dp0"\r$/m);
  assert.match(batch, /call node "bin\\cli\.js" --demo/);
});

test('the Mac and Linux files can be run', unix, () => {
  for (const file of [MAC, LINUX]) assert.equal(fs.statSync(file).mode & 0o111, 0o111, file);
});

test('on Mac and Linux, Node 20 or later starts the demo', unix, (t) => {
  for (const version of ['v20.0.0', 'v100.1.0']) {
    for (const file of [MAC, LINUX]) assertStarted(start(t, file, fakeNode(t, version)));
  }
});

test('on Mac and Linux, an older Node is refused', unix, (t) => {
  for (const version of ['v19.9.0', 'v8.17.0']) {
    for (const file of [MAC, LINUX]) assertRefused(start(t, file, fakeNode(t, version)));
  }
});

test('on Mac and Linux, a missing Node is said the same way', unix, (t) => {
  // Nothing on the path but the one tool the script needs.
  const bin = tempDir(t);
  fs.symlinkSync('/usr/bin/dirname', path.join(bin, 'dirname'));
  for (const file of [MAC, LINUX]) {
    assertRefused(spawnSync(file, [], { cwd: tempDir(t), env: { PATH: bin }, encoding: 'utf8' }));
  }
});

test('on Windows, Node 20 or later starts the demo', onWindows, (t) => {
  for (const version of ['v20.0.0', 'v100.1.0']) assertStarted(start(t, WINDOWS, fakeNode(t, version)));
});

test('on Windows, an older or missing Node is refused', onWindows, (t) => {
  for (const version of ['v19.9.0', 'v8.17.0']) assertRefused(start(t, WINDOWS, fakeNode(t, version)));
  assertRefused(start(t, WINDOWS, tempDir(t)));
});

test('on Windows, a file taken alone out of the ZIP asks for the whole ZIP', onWindows, (t) => {
  const alone = path.join(tempDir(t), path.basename(WINDOWS));
  fs.copyFileSync(WINDOWS, alone);
  const { status, stdout } = start(t, alone, fakeNode(t, 'v20.0.0'));
  assert.equal(status, 1, stdout);
  assert.match(stdout, /Extract the whole ZIP first/);
  assert.match(stdout, /Extrais d'abord tout le ZIP/);
});

// The launchers in a folder as a package makes it, with a space and accents in its name.
function packaged(t) {
  const dir = path.join(tempDir(t), "Jeu d’été 100% & l'ami ! (1)");
  for (const folder of ['bin', 'runtime']) fs.mkdirSync(path.join(dir, folder), { recursive: true });
  for (const file of [MAC, LINUX, WINDOWS]) fs.copyFileSync(file, path.join(dir, path.basename(file)));
  // Only the real Node.js of the Windows test reads this.
  fs.writeFileSync(path.join(dir, 'bin', 'cli.js'), "console.log('PACKAGED', ...process.argv.slice(2));\n");
  return dir;
}

// What is in runtime/: a Node.js that works, one that does not run here, or nothing.
function carry(dir, kind) {
  const file = path.join(dir, 'runtime', windows ? 'node.exe' : 'node');
  fs.rmSync(file, { force: true });
  if (kind === 'none') return;
  if (windows) {
    // It has to be a real program: the one running this test, or one that refuses --version.
    const where = path.join(process.env.SystemRoot, 'System32', 'where.exe');
    fs.copyFileSync(kind === 'works' ? process.execPath : where, file);
    return;
  }
  const works = 'if [ "$1" = --version ]; then echo v24.0.0; else shift; echo "PACKAGED $*"; fi';
  fs.writeFileSync(file, ['#!/bin/sh', kind === 'works' ? works : 'exit 126', ''].join('\n'), { mode: 0o755 });
}

test('the Node.js of a package comes first, then the one of the computer, then the words to install one', (t) => {
  const dir = packaged(t);
  for (const file of (windows ? [WINDOWS] : [MAC, LINUX]).map((from) => path.join(dir, path.basename(from)))) {
    const [recent, old] = [fakeNode(t, 'v20.0.0'), fakeNode(t, 'v8.17.0')];
    carry(dir, 'works');
    for (const bin of [recent, old]) {
      const { status, stdout, stderr } = start(t, file, bin);
      assert.equal(status, 0, stderr);
      assert.match(stdout, /^PACKAGED --demo\r?\n$/);
    }
    for (const kind of ['broken', 'none']) {
      carry(dir, kind);
      assertStarted(start(t, file, recent));
      assertRefused(start(t, file, old));
    }
  }
});

// No stand-in here: a player who has installed Node.js, and the game in a folder named as people name theirs.
test('the real Node.js of the computer starts the program from a folder with apostrophes, brackets, % and &', (t) => {
  const dir = packaged(t);
  assert.match(path.basename(dir), /’.*%.*&.*'.*!.*\(1\)$/);
  for (const file of (windows ? [WINDOWS] : [MAC, LINUX]).map((from) => path.join(dir, path.basename(from)))) {
    const { status, stdout, stderr } = start(t, file, path.dirname(process.execPath));
    assert.equal(status, 0, `${stdout}${stderr}`);
    assert.match(stdout, /^PACKAGED --demo\r?\n$/);
  }
});
