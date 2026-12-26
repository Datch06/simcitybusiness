#!/usr/bin/env node
// Makes the program with its own window, and what installs it: node scripts/desktop.js <system> [msix]
// Mac: a disk image, to be made on a Mac. Windows: an installer, to be made on Windows with Inno Setup 6.
// Linux: a .deb and a tar.gz, to be made on Linux, see linux.js.
// With msix, on Windows: the package of the Microsoft Store instead, see msix.js.
// Inside: the official Electron, unchanged but for its name, its icon and three doors that are shut, and the game.
// Its version and the fingerprints of its archives are in electron-pinned.json, and nowhere else. Nothing is published.
// Signed only when the variables listed in sign.js are given. See docs/DESKTOP.md.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP_NAME, REPOSITORY, SLUG, VERSION } from '../src/config.js';
import { makeLinux, unpack } from './linux.js';
import { identity, makeMsix } from './msix.js';
import { gameFiles } from './package.js';
import { fileStem } from './set-name.js';
import { innoSignTool, macSigning, sdkTool, signMac, signWindows, windowsSigning } from './sign.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const PINNED = JSON.parse(fs.readFileSync(new URL('./electron-pinned.json', import.meta.url), 'utf8'));
export const SYSTEMS = {
  'mac-arm64': 'darwin-arm64', 'mac-x64': 'darwin-x64', 'windows-x64': 'win32-x64', 'windows-arm64': 'win32-arm64',
  'linux-x64': 'linux-x64', 'linux-arm64': 'linux-arm64',
};
const USAGE = `Usage: node scripts/desktop.js <system> [msix], one of: ${Object.keys(SYSTEMS).join(', ')}. msix: Windows only.`;
const RELEASES = 'https://github.com/electron';

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const run = (command, ...args) => execFileSync(command, args, { stdio: ['ignore', 'ignore', 'inherit'] });

async function fromNetwork(address) {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${address}: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

async function checked(address, expected, download) {
  const bytes = await download(address);
  const got = sha256(bytes);
  // Before anything is opened.
  if (got !== expected) throw new Error(`Wrong fingerprint for ${address}: expected ${expected}, got ${got}. Nothing was made.`);
  return bytes;
}

// Electron keeps its doors in a row of characters after a fixed mark: "1" open, "0" shut.
// Shut: running any script as Node.js, options from the environment, and a debugger from the command line.
const MARK = Buffer.from('dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX');
const SHUT = { runAsNode: 0, nodeOptions: 2, inspect: 3 };

export function shutDoors(program) {
  let found = 0;
  for (let at = program.indexOf(MARK); at >= 0; at = program.indexOf(MARK, at + 1)) {
    const row = at + MARK.length;
    if (program[row] !== 1) throw new Error(`Unknown kind of doors: ${program[row]}`);
    for (const door of Object.values(SHUT)) {
      if (door >= program[row + 1]) throw new Error('A door is missing.');
      program[row + 2 + door] = 0x30;
    }
    found += 1;
  }
  if (!found) throw new Error('The doors of Electron were not found.');
  return program;
}

const shutIn = (file) => fs.writeFileSync(file, shutDoors(fs.readFileSync(file)));

// The game as git follows it, with the line that tells Electron where to begin.
function putGame(resources, more = {}) {
  fs.rmSync(path.join(resources, 'default_app.asar'), { force: true });
  const game = path.join(resources, 'app');
  for (const name of gameFiles(ROOT, [])) {
    const file = path.join(game, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.copyFileSync(path.join(ROOT, name), file);
  }
  const about = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  fs.writeFileSync(path.join(game, 'package.json'), `${JSON.stringify({ ...about, productName: APP_NAME, main: 'desktop/main.js', ...more }, null, 2)}\n`);
}

function makeMac(from, work, out, signing) {
  const stage = path.join(work, 'disk');
  const bundle = path.join(stage, `${APP_NAME}.app`);
  const inside = path.join(bundle, 'Contents');
  const resources = path.join(inside, 'Resources');
  fs.mkdirSync(stage);
  fs.renameSync(path.join(from, 'Electron.app'), bundle);
  fs.renameSync(path.join(inside, 'MacOS', 'Electron'), path.join(inside, 'MacOS', APP_NAME));
  for (const name of ['LICENSE', 'LICENSES.chromium.html']) fs.copyFileSync(path.join(from, name), path.join(resources, name));
  shutIn(path.join(inside, 'Frameworks', 'Electron Framework.framework', 'Versions', 'A', 'Electron Framework'));
  putGame(resources);

  const icons = path.join(work, 'icon.iconset');
  fs.mkdirSync(icons);
  for (const size of [16, 32, 128, 256, 512]) {
    for (const [scale, end] of [[1, ''], [2, '@2x']]) {
      run('sips', '-z', String(size * scale), String(size * scale), path.join(ROOT, 'desktop/icon.png'), '--out', path.join(icons, `icon_${size}x${size}${end}.png`));
    }
  }
  fs.rmSync(path.join(resources, 'electron.icns'));
  run('iconutil', '-c', 'icns', icons, '-o', path.join(resources, 'icon.icns'));

  const plist = path.join(inside, 'Info.plist');
  const facts = JSON.parse(execFileSync('plutil', ['-convert', 'json', '-o', '-', plist], { encoding: 'utf8' }));
  // Electron explains there why a program may want the camera, the microphone or Bluetooth. This one never asks.
  for (const name of Object.keys(facts)) if (/UsageDescription$|^ElectronAsarIntegrity$|^DT|^NSAppTransportSecurity$/.test(name)) delete facts[name];
  Object.assign(facts, {
    CFBundleName: APP_NAME, CFBundleDisplayName: APP_NAME, CFBundleExecutable: APP_NAME, CFBundleIdentifier: `com.${SLUG}.app`,
    CFBundleShortVersionString: VERSION, CFBundleVersion: VERSION, CFBundleIconFile: 'icon.icns',
    LSApplicationCategoryType: 'public.app-category.simulation-games',
    NSAppTransportSecurity: { NSAllowsLocalNetworking: true },
  });
  fs.writeFileSync(plist, JSON.stringify(facts));
  run('plutil', '-convert', 'xml1', plist);

  const makeImage = () => {
    fs.symlinkSync('/Applications', path.join(stage, 'Applications'));
    const image = `${out}.dmg`;
    fs.rmSync(image, { force: true });
    run('hdiutil', 'create', '-quiet', '-volname', APP_NAME, '-srcfolder', stage, '-format', 'UDZO', '-imagekey', 'zlib-level=9', image);
    return image;
  };
  if (signing) return signMac(signing, bundle, work, makeImage);
  // Signed by nobody: a Mac refuses to start a program without any seal, and warns the player about this one.
  run('codesign', '--force', '--deep', '--sign', '-', bundle);
  run('codesign', '--verify', '--deep', '--strict', bundle);
  return makeImage();
}

function makeLinuxFiles(from, out, system, runnable) {
  const program = path.join(from, SLUG);
  fs.renameSync(path.join(from, 'electron'), program);
  shutIn(program);
  // The name the desktop knows the window by: the one of its menu entry.
  putGame(path.join(from, 'resources'), { desktopName: `${SLUG}.desktop` });
  return makeLinux(from, out, { icon: path.join(ROOT, 'desktop/icon.png'), system, runnable });
}

async function makeWindows(from, work, out, arm, { download, signing, env, store }) {
  const program = path.join(from, `${APP_NAME}.exe`);
  fs.renameSync(path.join(from, 'electron.exe'), program);
  shutIn(program);
  putGame(path.join(from, 'resources'));
  const { version, file, sha256: expected } = PINNED.rcedit;
  const tool = path.join(work, file);
  fs.writeFileSync(tool, await checked(`${RELEASES}/rcedit/releases/download/v${version}/${file}`, expected, download));
  run(tool, program, '--set-icon', path.join(ROOT, 'desktop/icon.ico'), '--set-file-version', VERSION, '--set-product-version', VERSION,
    ...Object.entries({ ProductName: APP_NAME, FileDescription: APP_NAME, CompanyName: APP_NAME, InternalName: APP_NAME, OriginalFilename: `${APP_NAME}.exe`, LegalCopyright: 'Apache-2.0' })
      .flatMap(([name, value]) => ['--set-version-string', name, value]));
  if (store) return makeMsix(from, out, { icon: path.join(ROOT, 'desktop/icon.png'), arm, who: store, env });
  const signtool = signing && sdkTool('signtool.exe', env);
  if (signing) signWindows(signing, signtool, program, work);
  const compiler = path.join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Inno Setup 6', 'ISCC.exe');
  const given = { AppName: APP_NAME, AppVersion: VERSION, Address: REPOSITORY, From: from, Out: path.dirname(out), OutName: path.basename(out), Kind: arm ? 'arm64' : 'x64compatible' };
  const signed = signing ? ['/DSign', `/Sgame=${innoSignTool(signing, signtool, work)}`] : [];
  run(compiler, '/Q', ...signed, ...Object.entries(given).map(([name, value]) => `/D${name}=${value}`), path.join(ROOT, 'desktop', 'installer.iss'));
  return `${out}.exe`;
}

// The names of what a player downloads: words for someone who is not a technician, and no version, so that the address
// of the last one never changes. The version is in the properties of the program. The README of each language says
// these names: a test compares.
const CALLED = { 'mac-arm64': 'mac-apple-silicon', 'mac-x64': 'mac-intel', 'windows-x64': 'windows', 'windows-arm64': 'windows-arm', 'linux-x64': 'linux', 'linux-arm64': 'linux-arm' };
export function fileName(system, { msix = false } = {}) {
  // Linux has a second file, the same name ending in .tar.gz.
  const end = system.startsWith('mac') ? '.dmg' : system.startsWith('linux') ? '.deb' : msix ? '.msix' : '.exe';
  return `${fileStem(APP_NAME)}-${CALLED[system]}${end}`;
}

// `platform`, `download`, `env` and `pinned` are given by the tests only.
export async function buildDesktop(system, { out = path.join(ROOT, 'dist-package'), platform = process.platform, download = fromNetwork, env = process.env, msix = false, pinned = PINNED } = {}) {
  if (!Object.hasOwn(SYSTEMS, system) || (msix && !system.startsWith('windows'))) throw new Error(USAGE);
  const mac = system.startsWith('mac');
  const linux = system.startsWith('linux');
  const [wanted, where] = mac ? ['darwin', 'a Mac'] : linux ? ['linux', 'Linux'] : ['win32', 'Windows'];
  if (platform !== wanted) throw new Error(`${system} has to be made on ${where}.`);
  // Variables given by half stop everything before anything is downloaded.
  // The Store signs its package itself. Nothing is signed for Linux.
  const store = msix ? identity(env) : null;
  const signing = mac ? macSigning(env) : msix || linux ? null : windowsSigning(env);
  const source = `electron-v${pinned.version}-${SYSTEMS[system]}.zip`;
  const archive = await checked(`${RELEASES}/electron/releases/download/v${pinned.version}/${source}`, pinned.sha256[source], download);
  fs.mkdirSync(out, { recursive: true });
  const work = fs.mkdtempSync(path.join(out, 'work-'));
  try {
    const from = path.join(work, 'electron');
    fs.mkdirSync(from);
    let runnable;
    // Read by us on Linux, where the rights of each file are needed for the two packages.
    if (linux) runnable = unpack(archive, from);
    else fs.writeFileSync(path.join(work, source), archive);
    // The tool of each system: it keeps the links a Mac program is full of.
    if (mac) run('ditto', '-xk', path.join(work, source), from);
    else if (!linux) run(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), '-xf', path.join(work, source), '-C', from);
    // The tools are given the name without its end.
    const name = path.join(out, fileName(system, { msix }).replace(/\.\w+$/, ''));
    const files = linux ? makeLinuxFiles(from, name, system, runnable)
      : [mac ? makeMac(from, work, name, signing) : await makeWindows(from, work, name, system.endsWith('arm64'), { download, signing, env, store })];
    // The first is the one to give: the .deb on Linux, with the tar.gz in `others`.
    const [first, ...others] = files.map((made) => {
      const fingerprint = sha256(fs.readFileSync(made));
      fs.writeFileSync(`${made}.sha256`, `${fingerprint}  ${path.basename(made)}\n`);
      return { made, sha256: fingerprint };
    });
    return { ...first, others, standIn: store?.standIn ?? false };
  } finally {
    fs.rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1] ?? '')).href) {
  try {
    const [system, kind, ...more] = process.argv.slice(2);
    if (more.length || (kind !== undefined && kind !== 'msix')) throw new Error(USAGE);
    const { made, sha256: fingerprint, others, standIn } = await buildDesktop(system, { msix: kind === 'msix' });
    for (const file of [{ made, sha256: fingerprint }, ...others]) console.log(`File:    ${file.made}\nSHA-256: ${file.sha256}`);
    if (standIn) console.log('A stand-in identity: the Store will refuse this package. See docs/DESKTOP.md.');
  } catch (error) {
    console.error(error.cause ? `${error.message}: ${error.cause.message}` : error.message);
    process.exit(1);
  }
}
