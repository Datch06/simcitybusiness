// What Windows does differently, played on any system: a disk that answers as Windows does, names it cannot keep,
// and the program that opens the browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { TOKEN_HEADER } from '../src/config.js';
import { checkFiles } from '../src/core/attach.js';
import { foundCompany } from '../src/core/commands-world.js';
import { openCompany } from '../src/core/company.js';
import { isPortable } from '../src/core/names.js';
import { openStore } from '../src/core/store.js';
import { listFiles, ToolError, writeText } from '../src/engines/api/files.js';
import { keyFile, readKey, writeKey } from '../src/engines/api/key.js';
import { loadSession, newSession, saveSession } from '../src/engines/api/session.js';
import { keyCommand } from '../src/key-command.js';
import { browserCommand } from '../src/open-browser.js';
import { checkPack, installPack, removePack } from '../src/packs/install.js';
import { validateManifest } from '../src/packs/manifest.js';
import { parseSample } from '../src/packs/sample.js';
import { replaceCompany } from '../src/save-keeping.js';
import { holdsCompany, openSave, packSave, stageSave } from '../src/save-file.js';
import { createServer } from '../src/server/http.js';
import { cleanup, request, setup, tempDir } from '../scripts/testing.js';

const shop = fileURLToPath(new URL('../packs/small-shop', import.meta.url));
const FAKE_KEY = `sk-ant-${'x'.repeat(20)}`;
const unix = { skip: process.platform === 'win32' && 'Windows cannot make these names' };

// The disk refuses each target `times` times, as while an antivirus reads it. -> call it to give the disk back
function held(t, method, { times = 2, code = 'EPERM', only = () => true } = {}) {
  const real = fs[method];
  const refused = new Map();
  const mock = t.mock.method(fs, method, (...args) => {
    const target = String(args[method === 'renameSync' ? 1 : 0]);
    const n = refused.get(target) ?? 0;
    if (only(target) && n < times) {
      refused.set(target, n + 1);
      throw Object.assign(new Error(`${code}: ${target}`), { code });
    }
    return real(...args);
  });
  return Object.assign(() => mock.mock.restore(), { refused });
}

function demoCompany(t) {
  const { company, dir } = setup(t);
  foundCompany(company, { name: 'Lemon & Co' });
  return { company, dir, save: packSave(dir) };
}

test('a file held for a moment is put in its place all the same', (t) => {
  const { company, save } = demoCompany(t);
  for (const code of ['EPERM', 'EACCES', 'EBUSY']) {
    const data = tempDir(t);
    const release = held(t, 'renameSync', { code });

    writeKey(data, FAKE_KEY);
    assert.equal(readKey(data, {}), FAKE_KEY);

    const mission = { id: 'm1', createdAt: '2026-01-01T00:00:00.000Z' };
    const ref = saveSession(data, mission.id, newSession(mission));
    assert.equal(loadSession(data, mission, ref)?.sid, ref.sid);

    const store = openStore(path.join(data, 'store'));
    store.append({ seq: 1, type: 'x', at: '2026-01-01T00:00:00.000Z' });
    store.snapshot({ seq: 1 }, { force: true });
    store.close();
    assert.ok(fs.existsSync(path.join(data, 'store', 'snapshot.json')));

    assert.equal(installPack(shop, data).id, 'small-shop');

    const opened = path.join(data, 'opened');
    assert.equal(openSave(save, opened), 'Lemon & Co');

    const aside = path.join(opened, '.opening');
    stageSave(save, aside);
    const copy = replaceCompany(opened, aside, company.state);
    assert.ok(holdsCompany(copy));

    // Every place where the game renames was refused twice on the way.
    const renamed = [...release.refused.keys()].map((target) => path.relative(data, target).replaceAll('\\', '/'));
    release();
    for (const target of ['key', 'sessions/m1.json', 'store/snapshot.json', 'packs/small-shop', 'opened/events.jsonl']) {
      assert.ok(renamed.includes(target), `${code}: ${target} in ${renamed.join(', ')}`);
    }
    assert.ok(renamed.some((target) => /^opened\/backups\/\d+$/.test(target)), `${code}: the copy`);
  }
});

test('a journal that cannot be replaced is left in use', (t) => {
  const dir = tempDir(t);
  const line = (seq) => `${JSON.stringify({ seq, type: 'x', at: '2026-01-01T00:00:00.000Z' })}\n`;
  fs.writeFileSync(path.join(dir, 'events.jsonl'), `${line(1)}damaged\n${line(2)}`);
  const store = openStore(dir);
  const release = held(t, 'renameSync', { times: Infinity });
  assert.throws(() => store.repair(store.events), { code: 'disk_error' });
  release();
  store.append({ seq: 3, type: 'x', at: '2026-01-01T00:00:00.000Z' });
  store.close();
  assert.ok(fs.readFileSync(path.join(dir, 'events.jsonl'), 'utf8').endsWith(line(3)));
});

test('a key that cannot be put in place is not called wrong, and stays nowhere', async (t) => {
  const dir = tempDir(t);
  const release = held(t, 'renameSync', { times: Infinity });
  const input = new PassThrough();
  const output = new PassThrough();
  output.resume();
  const asked = keyCommand({ dir, locale: 'en', input, output, env: {} });
  input.write(`${FAKE_KEY}\r\n`);
  await assert.rejects(asked, { code: 'EPERM' });
  release();
  assert.deepEqual(fs.readdirSync(dir), []);
  assert.ok(!fs.existsSync(keyFile(dir)));
});

test('a company that cannot be put in place whole leaves nothing, and opens later', (t) => {
  const { save } = demoCompany(t);
  const dir = tempDir(t);
  // The packs and the missions have already moved when the journal, the last one, is refused.
  const whole = JSON.parse(save);
  whole.files['missions/m1001/plan.md'] = 'Plan';
  const release = held(t, 'renameSync', { times: Infinity, only: (target) => target === path.join(dir, 'events.jsonl') });
  assert.throws(() => openSave(JSON.stringify(whole), dir), { code: 'EPERM' });
  release();
  assert.ok(!holdsCompany(dir));
  assert.equal(openSave(JSON.stringify(whole), dir), 'Lemon & Co');
});

test('a folder that empties late is deleted all the same', (t) => {
  const data = tempDir(t);
  installPack(shop, data);
  const release = held(t, 'rmSync', { code: 'ENOTEMPTY' });
  removePack(data, 'small-shop');
  release();
  assert.ok(!fs.existsSync(path.join(data, 'packs', 'small-shop')));
});

test('what cannot be cleared away does not hide how the work ended', (t) => {
  const { save } = demoCompany(t);
  const dir = tempDir(t);
  const trial = path.join(dir, 'room.tmp');
  const aside = path.join(dir, '.opening');
  const release = held(t, 'rmSync', { times: Infinity, only: (target) => [trial, aside].includes(target) && fs.existsSync(target) });
  assert.equal(openSave(save, dir), 'Lemon & Co');
  const store = openStore(dir);
  assert.equal(typeof store.hasRoom(), 'boolean');
  store.close();
  release();
  assert.ok(holdsCompany(dir));
});

test('names Windows keeps or changes are told apart', () => {
  for (const name of ['CON', 'nul.txt', 'Aux.tar.gz', 'com1', 'LPT¹.md', 'con .md', 'end.', 'end ', 'a<b', 'a|b', 'a?', 'a*', 'a"b', 'a:b', 'a\\b']) {
    assert.ok(!isPortable(name), name);
  }
  for (const name of ['console.md', 'com10.txt', 'null', 'a b.md', 'été (2).md', 'file-con']) assert.ok(isPortable(name), name);
});

test('an employee writes no name Windows cannot keep, nor two that it takes for one', (t) => {
  const root = tempDir(t);
  for (const name of ['nul', 'aux.md', 'notes.', 'notes ', 'dir./a.md', 'attached /a.md', 'a?.md']) {
    assert.throws(() => writeText(root, name, 'x'), ToolError, name);
  }
  writeText(root, 'Site/Notes.md', 'one');
  assert.throws(() => writeText(root, 'Site/notes.md', 'two'), /"Notes\.md" is already there/);
  assert.throws(() => writeText(root, 'site/other.md', 'two'), /"Site" is already there/);
  writeText(root, 'Site/Notes.md', 'three');
  assert.deepEqual(listFiles(root), [{ path: 'Site/Notes.md', bytes: 5 }]);
});

test('a file given with a job never takes the name of a device', () => {
  const names = ['CON.txt', 'nul .old.txt', 'COM¹.txt', 'lpt0.md', 'console.txt'];
  assert.deepEqual(checkFiles(names.map((name) => ({ name, text: 'x' }))).map((f) => f.path),
    ['attached/file-CON.txt', 'attached/file-nul .old.txt', 'attached/file-COM¹.txt', 'attached/file-lpt0.md', 'attached/console.txt']);
});

test('a saved company with a name one system cannot keep is refused on all of them', (t) => {
  const { save } = demoCompany(t);
  const holding = (...names) => {
    const value = JSON.parse(save);
    for (const name of names) value.files[name] = 'x';
    return JSON.stringify(value);
  };
  const dir = tempDir(t);
  for (const names of [['missions/m1/aux.md'], ['missions/m1/con/a.md'], ['missions/m1/a.'], ['missions/m1/a '],
    ['missions/m1/a.md', 'missions/m1/A.md'], ['missions/m1/Site/a.md', 'missions/m1/site/b.md']]) {
    assert.throws(() => openSave(holding(...names), dir), (error) => error.details?.reason === 'not_allowed', names.join());
    assert.ok(!holdsCompany(dir));
  }
  assert.equal(openSave(holding('missions/m1/Site/a.md', 'missions/m1/Site/b.md', 'missions/m2/site/a.md'), dir), 'Lemon & Co');
});

test('a pack and its examples are not named after a device', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(shop, 'pack.json'), 'utf8'));
  for (const id of ['aux', 'nul', 'com1']) assert.throws(() => validateManifest({ ...manifest, id }), /"id"/);
  const sample = (file) => `---\nid: a-sample\nrole: a-role\ntitle: T\nbrief: B\nsummary: S\nfile: ${file}\n---\nText`;
  assert.throws(() => parseSample(sample('nul.md'), 's.md'), /device/);
  assert.equal(parseSample(sample('null.md'), 's.md').file, 'null.md');
});

test('the check of a pack refuses names Windows cannot keep, and two that differ by their capitals', unix, (t) => {
  const dir = tempDir(t);
  fs.cpSync(shop, dir, { recursive: true });
  assert.ok(checkPack(dir).ok);
  for (const name of ['aux.md', 'end.md.', 'Notes.md', 'notes.md']) fs.writeFileSync(path.join(dir, name), 'x');
  const found = checkPack(dir).findings.filter((f) => f.code === 'file_name').map((f) => f.file);
  // A file system that ignores case, on a Mac, keeps only one of the last two.
  assert.deepEqual(found.filter((f) => !/notes/i.test(f)), ['aux.md', 'end.md.']);
  if (fs.readdirSync(dir).includes('notes.md') && fs.readdirSync(dir).includes('Notes.md')) {
    assert.deepEqual(found.filter((f) => /notes/i.test(f)), ['Notes.md', 'notes.md']);
  }
});

test('the page is shut in however its name is written', async (t) => {
  const { company } = setup(t);
  const webRoot = tempDir(t);
  fs.writeFileSync(path.join(webRoot, 'PAGE.HTML'), '<html><head><title></title></head></html>');
  fs.writeFileSync(path.join(webRoot, 'key.'), 'x');
  const server = createServer(company, { webRoot });
  cleanup(t, () => server.close());
  const port = await server.listen(0);
  const page = await request(port, { path: '/PAGE.HTML', headers: { [TOKEN_HEADER]: server.token } });
  assert.match(page.headers['content-security-policy'], /default-src 'self'/);
  assert.ok(page.text.includes(TOKEN_HEADER) && !page.text.includes(server.token));
  for (const target of ['/key.', '/PAGE.HTML.', '/PAGE.HTML%20']) assert.equal((await request(port, { path: target, headers: { [TOKEN_HEADER]: server.token } })).status, 404, target);
});

test('the browser is opened by the program of the system, which never receives the key', () => {
  const env = { SystemRoot: 'C:\\Windows', Anthropic_Api_Key: FAKE_KEY, ANTHROPIC_API_KEY: FAKE_KEY, STAYS: 'yes' };
  const windows = browserCommand('http://127.0.0.1:1/', { platform: 'win32', env });
  assert.equal(windows.command, 'C:\\Windows\\explorer.exe');
  assert.deepEqual(windows.args, ['http://127.0.0.1:1/']);
  assert.deepEqual(windows.env, { SystemRoot: 'C:\\Windows', STAYS: 'yes' });
  assert.equal(browserCommand('u', { platform: 'win32', env: {} }).command, 'explorer.exe');
  assert.equal(browserCommand('u', { platform: 'darwin', env }).command, 'open');
  assert.equal(browserCommand('u', { platform: 'linux', env }).command, 'xdg-open');
});
