// The download with everything in it. No network: a made-up archive stands for the one of Node.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTarGz, readZip, writeTarGz, writeZip } from '../scripts/archive.js';
import { checkPackage } from '../scripts/check-package.js';
import { buildPackage, PINNED, SYSTEMS } from '../scripts/package.js';
import { tempDir } from '../scripts/testing.js';
import { dataDir } from '../src/config.js';
import { keyCommandLine } from '../src/core/options.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const windows = process.platform === 'win32';
// The package takes the files git follows.
const checkout = { skip: !fs.existsSync(path.join(ROOT, '.git')) && 'needs the git checkout' };
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const has = (tool) => !spawnSync(tool, ['--help'], { stdio: 'ignore' }).error;

// What Node.js hands out for one system, made up, with the fingerprint that goes with it.
function fakeNodejs(system, program = 'a made-up program') {
  const { node } = SYSTEMS[system];
  const win = system.startsWith('windows');
  const top = `node-v${PINNED.version}-${node}`;
  const file = `${top}.${win ? 'zip' : 'tar.gz'}`;
  const entries = [
    { name: `${top}/README.md`, data: Buffer.from('not wanted'), mode: 0o644 },
    { name: `${top}/LICENSE`, data: Buffer.from('The license of Node.js'), mode: 0o644 },
    { name: `${top}/${win ? 'node.exe' : 'bin/node'}`, data: Buffer.from(program), mode: 0o755 },
  ];
  const archive = (win ? writeZip : writeTarGz)(entries);
  const asked = [];
  return {
    file, archive, asked, entries,
    pinned: { version: PINNED.version, sha256: { [file]: sha256(archive) } },
    download: async (address) => { asked.push(address); return archive; },
  };
}

// A folder name with a space and accents, as players have.
const outDir = (t) => path.join(tempDir(t), 'Jeu d’été (1)');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true, recursive: true }).filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath ?? entry.path, entry.name)).replaceAll('\\', '/')).sort();
}

test('one file holds the version of Node.js and the fingerprint of each archive', () => {
  assert.match(PINNED.version, /^\d+\.\d+\.\d+$/);
  const files = Object.entries(SYSTEMS).map(([system, { node }]) =>
    `node-v${PINNED.version}-${node}.${system.startsWith('windows') ? 'zip' : 'tar.gz'}`);
  assert.deepEqual(Object.keys(PINNED.sha256).sort(), files.sort());
  for (const value of Object.values(PINNED.sha256)) assert.match(value, /^[0-9a-f]{64}$/);
  assert.equal(new Set(Object.values(PINNED.sha256)).size, 6);
});

test('a wrong fingerprint stops everything, before the archive is opened', checkout, async (t) => {
  for (const system of ['linux-x64', 'windows-x64']) {
    const out = outDir(t);
    const { pinned } = fakeNodejs(system);
    // Not even an archive: opening it would fail with another message.
    const download = async () => Buffer.from('something else');
    await assert.rejects(buildPackage(system, { out, pinned, download }), /Wrong fingerprint .* Nothing was made\./);
    assert.equal(fs.existsSync(out), false);
  }
});

test('the archive is asked from nodejs.org/dist, for the version written down', checkout, async (t) => {
  const node = fakeNodejs('mac-arm64');
  await buildPackage('mac-arm64', { out: outDir(t), pinned: node.pinned, download: node.download });
  assert.deepEqual(node.asked, [`https://nodejs.org/dist/v${PINNED.version}/${node.file}`]);
  await assert.rejects(buildPackage('amiga', { out: outDir(t) }), /Usage: .* mac-arm64/);
});

test('each system gets the game, its Node.js, the license and its own start file', checkout, async (t) => {
  const starts = ['Start on Mac.command', 'Start on Windows.bat', 'start.sh'];
  for (const system of Object.keys(SYSTEMS)) {
    const node = fakeNodejs(system);
    const made = await buildPackage(system, { out: outDir(t), pinned: node.pinned, download: node.download });
    const files = walk(made.folder);
    const program = system.startsWith('windows') ? 'runtime/node.exe' : 'runtime/node';
    for (const file of [program, 'runtime/LICENSE', 'runtime/ORIGIN.txt', 'bin/cli.js', 'src/game.js', 'web/index.html', 'LICENSE']) {
      assert.ok(files.includes(file), `${system}: ${file}`);
    }
    assert.ok(files.some((file) => file.startsWith('packs/')), system);
    assert.deepEqual(files.filter((file) => /^(test|\.git|\.github|dist-web|dist-package)(\/|$)|^\.git/.test(file)), []);
    assert.deepEqual(files.filter((file) => starts.includes(file)), SYSTEMS[system].launchers, system);
    assert.equal(fs.readFileSync(path.join(made.folder, program), 'utf8'), 'a made-up program');
    assert.equal(fs.readFileSync(path.join(made.folder, 'runtime/LICENSE'), 'utf8'), 'The license of Node.js');
    assert.ok(fs.readFileSync(path.join(made.folder, 'runtime/ORIGIN.txt'), 'utf8').includes(node.pinned.sha256[node.file]));

    // The archive holds the same files, under one folder, and its fingerprint is next to it.
    const bytes = fs.readFileSync(made.archive);
    assert.match(made.archive, system.startsWith('linux') ? /\.tar\.gz$/ : /\.zip$/);
    assert.equal(fs.readFileSync(`${made.archive}.sha256`, 'utf8'), `${sha256(bytes)}  ${path.basename(made.archive)}\n`);
    const top = path.basename(made.folder);
    const read = (system.startsWith('linux') ? readTarGz : readZip)(bytes, files.map((file) => `${top}/${file}`));
    assert.equal(read.size, files.length, system);
    for (const file of files) assert.ok(read.get(`${top}/${file}`).equals(fs.readFileSync(path.join(made.folder, file))), file);
  }
});

// The tools of the system read what we write, and we read what they write.
test('tar and unzip open the packages, and keep the right to run', { skip: checkout.skip || ((windows || !has('tar') || !has('unzip')) && 'needs tar and unzip') }, async (t) => {
  for (const system of ['linux-x64', 'mac-x64']) {
    const node = fakeNodejs(system);
    const made = await buildPackage(system, { out: outDir(t), pinned: node.pinned, download: node.download });
    const dir = outDir(t);
    fs.mkdirSync(dir);
    const tool = system.startsWith('linux') ? spawnSync('tar', ['-xzf', made.archive, '-C', dir], { encoding: 'utf8' })
      : spawnSync('unzip', ['-q', made.archive, '-d', dir], { encoding: 'utf8' });
    assert.equal(tool.status, 0, tool.stderr);
    const folder = path.join(dir, path.basename(made.folder));
    assert.deepEqual(walk(folder), walk(made.folder));
    for (const file of ['runtime/node', ...SYSTEMS[system].launchers]) {
      assert.equal(fs.statSync(path.join(folder, file)).mode & 0o111, 0o111, `${system}: ${file}`);
    }
    assert.equal(fs.statSync(path.join(folder, 'LICENSE')).mode & 0o111, 0, system);
  }
});

test('an archive made by tar or zip is read', { skip: (windows || !has('tar') || !has('zip')) && 'needs tar and zip' }, (t) => {
  const source = tempDir(t);
  // A long name makes tar use its own way of writing it.
  const long = `top/${'d'.repeat(90)}/${'f'.repeat(90)}`;
  const files = { 'top/LICENSE': 'license', 'top/bin/node': 'program '.repeat(500), [long]: 'long' };
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(source, name)), { recursive: true });
    fs.writeFileSync(path.join(source, name), text);
  }
  for (const [tool, args, file, read] of [['tar', ['-czf'], 'a.tar.gz', readTarGz], ['zip', ['-qr'], 'a.zip', readZip]]) {
    const made = spawnSync(tool, [...args, file, 'top'], { cwd: source, encoding: 'utf8' });
    assert.equal(made.status, 0, made.stderr);
    const found = read(fs.readFileSync(path.join(source, file)), ['top/LICENSE', 'top/bin/node']);
    assert.deepEqual([...found.keys()].sort(), ['top/LICENSE', 'top/bin/node'], tool);
    for (const [name, data] of found) assert.equal(data.toString(), files[name], tool);
  }
});

test('a long name goes through our tar', () => {
  const name = `top/${'d'.repeat(90)}/${'f'.repeat(90)}`;
  const archive = writeTarGz([{ name, data: Buffer.from('long'), mode: 0o644 }]);
  assert.equal(readTarGz(archive, [name]).get(name).toString(), 'long');
  assert.throws(() => writeTarGz([{ name: 'n'.repeat(101), data: Buffer.alloc(0), mode: 0o644 }]), /too long/);
});

// On Windows the game opens a browser by a path no stand-in can take: only where nobody is bothered by it.
const starting = { skip: checkout.skip || (windows && !process.env.CI && 'would open a browser') };
test('the demo starts from the package, with no Node.js on the computer', starting, async (t) => {
  const arch = process.arch === 'arm64' ? 'arm64' : 'x64';
  const system = `${{ win32: 'windows', darwin: 'mac' }[process.platform] ?? 'linux'}-${arch}`;
  // Windows cannot take a script for a program: there, the Node.js running this test goes into the archive.
  const program = windows ? fs.readFileSync(process.execPath) : `#!/bin/sh\nexec '${process.execPath.replaceAll("'", "'\\''")}' "$@"\n`;
  const node = fakeNodejs(system, program);
  const made = await buildPackage(system, { out: outDir(t), pinned: node.pinned, download: node.download });
  const { url } = await checkPackage(made.folder);
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/$/);

  // The check means something: the same package with a Node.js that cannot run does not pass it.
  const carried = path.join(made.folder, 'runtime', windows ? 'node.exe' : 'node');
  if (windows) {
    // Windows lets go of a program a moment after it stops, and a file being erased keeps its name until then:
    // ask for both again for up to about ten seconds instead of failing at once.
    const other = path.join(process.env.SystemRoot, 'System32', 'where.exe');
    for (let left = 50; ; left -= 1) {
      try {
        fs.rmSync(carried, { force: true });
        fs.copyFileSync(other, carried);
        break;
      } catch (e) {
        if (!left) throw e;
        await new Promise((again) => { setTimeout(again, 200); });
      }
    }
  } else fs.writeFileSync(carried, '#!/bin/sh\nexit 126\n');
  await assert.rejects(checkPackage(made.folder), /before giving its address/);
});

test('the key command shown names the Node.js of the package when that one runs the game', () => {
  const usual = dataDir(undefined, {});
  const carried = path.join(ROOT, 'runtime', windows ? 'node.exe' : 'node');
  assert.equal(keyCommandLine(usual, carried), `${windows ? '.\\runtime\\node.exe' : './runtime/node'} bin/cli.js key`);
  assert.equal(keyCommandLine(usual), 'node bin/cli.js key');
});

test('the workflow runs by hand only and can only read', () => {
  const text = fs.readFileSync(path.join(ROOT, '.github/workflows/package.yml'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(text, /^on:\n {2}workflow_dispatch:\n\npermissions:\n {2}contents: read\n/m);
  assert.equal(text.match(/permissions:/g).length, 1);
  assert.doesNotMatch(text, /\b(write|write-all|release|publish|push|pull_request|schedule|secrets|GITHUB_TOKEN)\b/);
  for (const system of Object.keys(SYSTEMS)) assert.ok(text.includes(`system: ${system},`), system);
});
