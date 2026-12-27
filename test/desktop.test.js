// The program with its own window, without Electron: what makes it, and what it does once a stand-in takes the
// place of Electron. The real one is started by scripts/check-desktop.js, on a computer thrown away afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PINNED, SYSTEMS, buildDesktop, fileName, shutDoors } from '../scripts/desktop.js';
import { fileStem } from '../scripts/set-name.js';
import { tempDir } from '../scripts/testing.js';
import { APP_NAME, REPOSITORY, SLUG } from '../src/config.js';
import { openCompany } from '../src/core/company.js';
import { DEMO_DIR } from '../src/key-command.js';
import { CODES } from '../web/languages.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
const MARK = 'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX';

// A program as Electron is built: the mark, the kind of the row, its length, then one byte for each door.
const program = (row = '11111111', kind = 1) => Buffer.concat([
  Buffer.from(`before ${MARK}`), Buffer.from([kind, row.length]), Buffer.from(row), Buffer.from(' after'),
]);
const doors = (bytes) => bytes.toString('latin1').split(MARK).slice(1).map((rest) => rest.slice(2, 2 + rest.charCodeAt(1)));

test('the three doors of Electron are shut, and only they', () => {
  // Scripts as Node.js, options from the environment, the debugger.
  assert.deepEqual(doors(shutDoors(program())), ['01001111']);
  // A Mac program for two processors has the row twice.
  assert.deepEqual(doors(shutDoors(Buffer.concat([program(), program()]))), ['01001111', '01001111']);
});

test('doors that are not as expected stop everything', () => {
  assert.throws(() => shutDoors(Buffer.from('no mark here')), /not found/);
  assert.throws(() => shutDoors(program('11111111', 2)), /Unknown kind/);
  assert.throws(() => shutDoors(program('111')), /missing/);
});

test('an archive with a wrong fingerprint is refused before anything is opened', async (t) => {
  for (const system of Object.keys(SYSTEMS)) {
    const out = path.join(tempDir(t), 'made');
    const asked = [];
    const download = async (address) => { asked.push(address); return Buffer.from('not Electron'); };
    const platform = { mac: 'darwin', windows: 'win32', linux: 'linux' }[system.split('-')[0]];
    await assert.rejects(buildDesktop(system, { out, platform, download, env: {} }), /Wrong fingerprint .* Nothing was made/);
    assert.equal(asked.length, 1);
    assert.ok(asked[0].startsWith(`https://github.com/electron/electron/releases/download/v${PINNED.version}/`), asked[0]);
    assert.ok(!fs.existsSync(out), 'not even the folder');
  }
});

test('nothing is asked of the network for a system that cannot be made here', async () => {
  const download = async () => assert.fail('downloaded');
  await assert.rejects(buildDesktop('mac-arm64', { platform: 'linux', download }), /on a Mac/);
  await assert.rejects(buildDesktop('windows-x64', { platform: 'darwin', download }), /on Windows/);
  await assert.rejects(buildDesktop('linux-x64', { platform: 'darwin', download }), /on Linux/);
  await assert.rejects(buildDesktop('linux-arm64', { platform: 'win32', download }), /on Linux/);
  await assert.rejects(buildDesktop('linux-x64', { platform: 'linux', msix: true, download }), /Usage/);
  await assert.rejects(buildDesktop('amiga', { download }), /Usage/);
});

test('every archive of Electron has its fingerprint', () => {
  assert.deepEqual(Object.keys(PINNED.sha256).sort(), Object.values(SYSTEMS).map((kind) => `electron-v${PINNED.version}-${kind}.zip`).sort());
  for (const print of [...Object.values(PINNED.sha256), PINNED.rcedit.sha256]) assert.match(print, /^[0-9a-f]{64}$/);
});

test('the menus have every word in every language', () => {
  const words = JSON.parse(read('desktop/words.json'));
  assert.deepEqual(Object.keys(words).sort(), [...CODES].sort());
  // Every word the menus ask for.
  const menu = read('desktop/menu.js');
  const asked = [...menu.matchAll(/item\('(\w+)'/g), ...menu.matchAll(/words\.(?!json)(\w+)/g)].map((found) => found[1]);
  for (const wanted of [...menu.matchAll(/wanted = .*$/gm)]) asked.push(...[...wanted[0].matchAll(/'(\w+)'/g)].map((found) => found[1]));
  const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();
  for (const code of CODES) {
    assert.deepEqual(Object.keys(words[code]), Object.keys(words.en), code);
    for (const key of asked) assert.ok(words[code][key]?.trim(), `${code} ${key}`);
    for (const [key, value] of Object.entries(words.en)) assert.equal(holes(words[code][key]), holes(value), `${code} ${key}`);
  }
});

test('the workflow can read the repository, and nothing else', () => {
  const flow = read('.github/workflows/desktop.yml');
  assert.match(flow, /^permissions:\n {2}contents: read\n\n/m);
  assert.equal(flow.match(/permissions:/g).length, 1, 'no job gives itself more');
  assert.doesNotMatch(flow, /:\s*write\b|write-all|secrets\.|GITHUB_TOKEN|pull_request_target/);
  assert.match(flow, /persist-credentials: false/);
});

test('the name of the game is written nowhere in the program', () => {
  const spelled = new RegExp(`${APP_NAME}|${SLUG}`, 'i');
  const files = [
    ...fs.readdirSync(path.join(ROOT, 'desktop')).filter((name) => !/\.(png|ico)$/.test(name)).map((name) => `desktop/${name}`),
    'scripts/desktop.js', 'scripts/dmg.js', 'scripts/sign.js', 'scripts/msix.js', 'scripts/linux.js', 'scripts/check-desktop.js', 'scripts/electron-pinned.json', '.github/workflows/desktop.yml', '.github/workflows/release.yml',
  ];
  for (const file of files) assert.doesNotMatch(read(file), spelled, file);
});

// desktop/main.js in a Node.js of its own, where "electron" is scripts/fake-electron.js. Out of test/: not a test.
function play(t, script, { locale = 'en', data = tempDir(t), store = false } = {}) {
  const hooks = `export const resolve = (name, context, next) => name === 'electron'
    ? { url: ${JSON.stringify(pathToFileURL(path.join(ROOT, 'scripts/fake-electron.js')).href)}, shortCircuit: true } : next(name, context);`;
  const register = `import { register } from 'node:module'; register(${JSON.stringify(`data:text/javascript,${encodeURIComponent(hooks)}`)});`;
  const run = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(register)}`, path.join(ROOT, 'scripts/play-desktop.js'), script], {
    encoding: 'utf8', timeout: 30000,
    env: { ...process.env, ANTHROPIC_API_KEY: 'stand-in', [`${SLUG.toUpperCase().replaceAll('-', '_')}_DATA`]: data, STAND_IN_LOCALE: locale, ...(store && { STAND_IN_STORE: '1' }) },
  });
  const said = run.stdout.split('\n').find((line) => line.startsWith('SEEN '));
  assert.ok(said, `${run.stderr}\n${run.stdout}`);
  return JSON.parse(said.slice(5));
}

test('the window is closed to the computer, and opens the web in the browser only', (t) => {
  const seen = play(t, 'window', { locale: 'fr-FR' });
  assert.deepEqual(seen.web, { sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, spellcheck: false });
  assert.match(seen.loaded, /^http:\/\/127\.0\.0\.1:\d+\/enter\/[0-9a-f]{64}$/);
  assert.deepEqual(seen.outside, ['https://example.org/a']);
  // The browser starts without the API key of the environment, and the app still has it afterwards.
  assert.deepEqual(seen.key, { given: [false, false], after: 'stand-in' });
  // Nothing was opened before the player asked, and the entry opens the page of the releases.
  assert.equal(seen.atStart, 0);
  assert.deepEqual(seen.looked, [`${REPOSITORY}/releases`]);
  assert.ok(seen.menu.includes('Chercher une nouvelle version'), seen.menu.join());
  assert.deepEqual(seen.moved, ['stayed', 'stayed', 'left', 'stayed']);
  assert.deepEqual(seen.permissions, { media: false, notifications: false, geolocation: false, 'clipboard-sanitized-write': true });
  assert.ok(seen.menu.includes('Coller'), seen.menu.join());
  assert.equal(seen.lock, false, 'the company is closed when the window is');
});

test('the package of the Microsoft Store offers no look for a new version: the Store brings it', (t) => {
  const seen = play(t, 'window', { locale: 'fr-FR', store: true });
  assert.ok(!seen.menu.includes('Chercher une nouvelle version'), seen.menu.join());
  assert.deepEqual(seen.looked, []);
  assert.ok(seen.menu.includes('Coller'), seen.menu.join());
});

test('a second double-click shows the window that is there', (t) => {
  assert.deepEqual(play(t, 'twice'), { windows: 1, restored: 1, focused: 1 });
});

test('a game that runs already is said clearly, in the language of the computer', (t) => {
  const words = JSON.parse(read('desktop/words.json'));
  const data = tempDir(t);
  const dir = path.join(data, DEMO_DIR);
  // The other game: the terminal or a start file holds the folder of the player.
  const company = openCompany({ dir });
  try {
    for (const code of CODES) {
      const seen = play(t, 'locked', { locale: code, data });
      const text = words[code].locked.replaceAll('{app}', APP_NAME).replace('{dir}', () => dir);
      assert.deepEqual(seen, { errors: [{ title: APP_NAME, text }], exit: 1, windows: 0 }, code);
      if (code !== 'en') assert.notEqual(words[code].locked, words.en.locked, code);
    }
  } finally {
    company.close();
  }
});

// What a release holds. Windows on ARM takes the Windows file: it has no line of its own.
const RELEASED = ['mac-arm64', 'mac-x64', 'windows-x64', 'linux-x64'];
const released = () => RELEASED.flatMap((system) => (system.startsWith('linux') ? [fileName(system), fileName(system).replace(/deb$/, 'tar.gz')] : [fileName(system)]));

test('the names of the downloads are words, without a version', () => {
  const stem = fileStem(APP_NAME);
  assert.deepEqual(released(), ['mac-apple-silicon.dmg', 'mac-intel.dmg', 'windows.exe', 'linux.deb', 'linux.tar.gz'].map((end) => `${stem}-${end}`));
  assert.equal(fileName('linux-arm64'), `${stem}-linux-arm.deb`);
  assert.equal(fileStem("Quibble's Desk"), 'Quibble-s-Desk');
});

test('the README of each language names the files of a release, all of them and no other', () => {
  const made = released().sort();
  for (const code of CODES) {
    const file = code === 'en' ? 'README.md' : `README.${code}.md`;
    const named = [...read(file).matchAll(/`([\w.-]+-(?:mac|windows|linux)[\w-]*\.(?:dmg|exe|msix|deb|tar\.gz))`/g)].map((found) => found[1]);
    assert.deepEqual([...new Set(named)].sort(), made, file);
    // Two backticks that touch break the line on GitHub.
    assert.doesNotMatch(read(file), /[^`\n]``[^`\n]/, file);
  }
});

test('a release is a draft made by hand, and only its last job may write', () => {
  const flow = read('.github/workflows/release.yml');
  assert.match(flow, /^on:\n {2}workflow_dispatch:\n/m);
  assert.doesNotMatch(flow, /^ {2}(push|pull_request|schedule|release|workflow_run):/m);
  assert.match(flow, /^permissions:\n {2}contents: read\n\n/m);
  assert.equal(flow.match(/: write\b/g).length, 1);
  const draft = flow.slice(flow.indexOf('\n  draft:'));
  assert.match(draft, /contents: write/);
  assert.doesNotMatch(draft, /actions\/checkout|node /, 'the job that writes runs nothing of the repository');
  assert.match(flow, /gh release create [^\n]* --draft /);
  assert.doesNotMatch(flow, /--latest|gh release (edit|upload|delete)|--draft=false/);
  // The same trials as a try, and every action pinned to a commit.
  assert.match(flow, /uses: \.\/\.github\/workflows\/desktop\.yml/);
  for (const [, used] of `${flow}${read('.github/workflows/desktop.yml')}`.matchAll(/uses: (actions\/\S+)/g)) assert.match(used, /@[0-9a-f]{40}$/);
  // The files the workflow looks for are those the script makes, and the draft holds what the README names.
  const tried = read('.github/workflows/desktop.yml');
  const all = JSON.parse(tried.match(/\|\| '(\[\{[\s\S]*?\}\])'/)[1]);
  const looked = all.map((entry) => `${fileStem(APP_NAME)}-${entry.stem}.${entry.end}`);
  const second = all.flatMap((entry) => entry.more_stem ?? []);
  assert.deepEqual(looked.sort(), ['mac-arm64', 'windows-x64', 'linux-x64'].map((system) => fileName(system)).sort());
  assert.deepEqual(second, ['mac-intel', 'linux-arm']);
  assert.ok(draft.includes(`-eq ${released().length}\n`));
  // What nothing tries is not released.
  assert.match(draft, /pattern: '\{mac-arm64,mac-x64,windows-x64,linux-x64\}'/);
});

test('an update closes a program left open instead of stopping on an error', () => {
  assert.match(read('desktop/installer.iss'), /^CloseApplications=force$/m);
});

test('installing over an older version cannot touch the company', () => {
  const installer = read('desktop/installer.iss');
  // The same application for Windows from one version to the next: installed over, not beside.
  assert.match(installer, /^AppId=\{\{E7B1C9A4-5D0E-4C1B-9A63-2F8D4A7C5B10\}$/m);
  assert.ok(installer.includes('DefaultDirName={localappdata}\\Programs\\{#AppName}'));
  const removed = installer.split(/^\[/m).filter((part) => /^(InstallDelete|UninstallDelete)\]/.test(part)).join('').match(/Name: "[^"]*"/g);
  assert.ok(removed.length > 0 && removed.every((line) => line.startsWith('Name: "{app}\\')), removed.join());
  assert.doesNotMatch(installer, /\{userprofile\}|\{%USERPROFILE|UninstallDelete/i);
  assert.ok(read('scripts/desktop.js').includes('CFBundleIdentifier: `com.${SLUG}.app`'), 'the same application for a Mac');
});
