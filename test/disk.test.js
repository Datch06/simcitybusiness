// A disk that is full, or a journal found damaged: nothing recorded is lost, and the player is told.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createBudget } from '../src/core/budget.js';
import { openCompany } from '../src/core/company.js';
import { foundCompany } from '../src/core/commands-world.js';
import { createMission } from '../src/core/commands-missions.js';
import { addRule } from '../src/core/commands-world.js';
import { openSave } from '../src/save-file.js';
import { startGame } from '../src/game.js';
import { TOKEN_HEADER } from '../src/config.js';
import { apiGame, delivered } from '../scripts/fake-api.js';
import { cleanup, realSync, request, scriptedEngine, setup, tempDir, until } from '../scripts/testing.js';
import { startTrouble } from '../src/start-trouble.js';
import { CODES } from '../web/languages.js';

const logOf = (dir) => path.join(dir, 'events.jsonl');
const lines = (dir) => fs.readFileSync(logOf(dir), 'utf8').split('\n').slice(0, -1);

// From now on the disk takes `room` more bytes of the journal, then refuses, as a full disk does.
function fill(t, room = 0) {
  const real = { writeSync: fs.writeSync, writeFileSync: fs.writeFileSync, statfsSync: fs.statfsSync };
  const refuse = () => { throw Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' }); };
  let left = room;
  fs.writeSync = (handle, data, ...rest) => {
    const bytes = Buffer.from(data);
    if (bytes.length <= left) { left -= bytes.length; return real.writeSync(handle, data, ...rest); }
    if (!left) return refuse();
    const part = real.writeSync(handle, bytes.subarray(0, left));
    left = 0;
    return part;
  };
  fs.writeFileSync = refuse;
  fs.statfsSync = () => ({ bavail: 0, bsize: 4096 });
  const empty = () => Object.assign(fs, real);
  cleanup(t, empty);
  return empty;
}

function founded(t, dir = tempDir(t)) {
  const company = openCompany({ dir });
  cleanup(t, () => company.close());
  foundCompany(company, { name: 'Test' });
  return { company, dir };
}

test('each line of the journal is held by the disk before the command returns', (t) => {
  const { company, dir } = founded(t);
  const held = [];
  t.mock.method(fs, 'fsyncSync', (handle) => {
    realSync(handle);
    held.push(fs.fstatSync(handle).size);
  });
  for (const text of ['one', 'two']) {
    addRule(company, { text });
    assert.equal(held.at(-1), fs.statSync(logOf(dir)).size, text);
  }
  assert.equal(held.length, 2);
});

test('a full disk refuses the event whole: the journal stays readable, and what follows is kept', (t) => {
  const { company, dir } = founded(t);
  addRule(company, { text: 'before' });
  const makeRoom = fill(t, 40);
  assert.throws(() => addRule(company, { text: 'during' }), { code: 'disk_full' });
  assert.throws(() => addRule(company, { text: 'again' }), { code: 'disk_full' });
  assert.equal(company.view().disk, 'disk_full');
  makeRoom();
  addRule(company, { text: 'after' });
  assert.deepEqual(lines(dir).map((l) => JSON.parse(l).seq), Array.from({ length: company.state.seq }, (_, i) => i + 1));
  company.close();
  const again = openCompany({ dir });
  cleanup(t, () => again.close());
  assert.deepEqual(again.state.rules.map((r) => r.text), ['before', 'after']);
  assert.equal(again.view().repaired, null);
});

test('a snapshot that cannot be written stops nothing', (t) => {
  const { company, dir } = founded(t);
  const real = fs.writeFileSync;
  cleanup(t, () => { fs.writeFileSync = real; });
  fs.writeFileSync = () => { throw Object.assign(new Error('ENOSPC'), { code: 'ENOSPC' }); };
  for (let i = 0; i < 120; i += 1) addRule(company, { text: `rule ${i}` });
  company.close();
  fs.writeFileSync = real;
  assert.equal(fs.existsSync(path.join(dir, 'lock')), false, 'the folder is free again');
  const again = openCompany({ dir });
  cleanup(t, () => again.close());
  assert.equal(again.state.rules.length, 120);
});

test('a disk too full to write the lock leaves none behind: the game starts as soon as there is room', (t) => {
  const dir = tempDir(t);
  const real = fs.writeFileSync;
  cleanup(t, () => { fs.writeFileSync = real; });
  // As a full disk does: the file is made, and nothing goes into it.
  fs.writeFileSync = (file, data, options) => {
    real(file, '', options);
    throw Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });
  };
  assert.throws(() => openCompany({ dir }), { code: 'ENOSPC' });
  fs.writeFileSync = real;
  openCompany({ dir }).close();
});

test('the team stops while the disk is full, and goes on by itself when there is room', async (t) => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let runs = 0;
  const engine = scriptedEngine({ async run(ctx) { runs += 1; await gate; return scriptedEngine().run(ctx); } });
  const { company, runner } = setup(t, { engine });
  foundCompany(company, { name: 'Test' });
  const seen = [];
  company.on(() => seen.push(company.view().disk));
  runner.start();
  createMission(company, { title: 'Work', employeeId: 'e3' });
  await until(() => runs === 1, { label: 'work begun' });
  const makeRoom = fill(t);
  release();
  await until(() => company.view().disk === 'disk_full', { label: 'told' });
  await new Promise((r) => { setTimeout(r, 80); });
  assert.equal(runs, 1, 'nothing starts on a full disk');
  assert.equal(company.state.missions[0].status, 'working');
  makeRoom();
  await until(() => company.state.missions[0].status === 'review', { label: 'the work goes on' });
  assert.equal(company.view().disk, null);
  assert.ok(seen.includes('disk_full') && seen.includes(null), 'the page hears both');
});

test('a disk that takes everything but the journal does not hold the game', async (t) => {
  const { company, runner } = setup(t);
  foundCompany(company, { name: 'Test' });
  const real = fs.writeSync;
  cleanup(t, () => { fs.writeSync = real; });
  let asked = 0;
  fs.writeSync = () => { asked += 1; throw Object.assign(new Error('EIO'), { code: 'EIO' }); };
  assert.throws(() => createMission(company, { title: 'Work', employeeId: 'e3' }), { code: 'disk_error' });
  runner.start();
  await new Promise((r) => { setTimeout(r, 120); });
  assert.ok(asked < 20, String(asked));
  fs.writeSync = real;
  await until(() => !company.disk, { label: 'writes again' });
});

test('a paid request whose answer could not be written is still counted', async (t) => {
  const game = await apiGame(t, [delivered(), delivered()]);
  let makeRoom = null;
  game.company.on((event) => { if (event?.type === 'spend.held' && !makeRoom) makeRoom = fill(t); });
  game.start();
  await until(() => game.company.view().disk === 'disk_full', { label: 'told' });
  makeRoom();
  await game.settled('review');
  const { spend } = game.company.view();
  assert.ok(spend.todayUsd > 0);
  assert.deepEqual(game.company.state.private.holds, {});
});

test('a cost the disk refuses to write leaves its hold in place, without breaking the answer', (t) => {
  const { company } = founded(t);
  const budget = createBudget(company);
  const { id } = createMission(company, { title: 'Paid' });
  const before = budget.dayLeft();
  const [spent, freed] = [0.1, 0.2].map((usd) => budget.forMission(id).reserve(usd));
  const makeRoom = fill(t);
  assert.doesNotThrow(() => spent.settle(0.05));
  assert.doesNotThrow(() => freed.settle(0));
  assert.ok(Math.abs(before - budget.dayLeft() - 0.3) < 1e-9, 'both still count, at what was set aside');
  makeRoom();
  budget.recover();
  assert.ok(Math.abs(before - budget.dayLeft() - 0.3) < 1e-9);
  assert.deepEqual(Object.keys(company.state.private.holds), []);
});

test('the page gets a plain refusal, and the notice', async (t) => {
  const game = await startGame({ dir: tempDir(t), port: 0, runner: { engines: () => scriptedEngine(), tickMs: 20 } });
  cleanup(t, () => game.close());
  foundCompany(game.company, { name: 'Test' });
  const makeRoom = fill(t);
  const answer = await request(game.port, { method: 'POST', path: '/api/rules', body: JSON.stringify({ text: 'x' }),
    headers: { [TOKEN_HEADER]: game.token, origin: `http://127.0.0.1:${game.port}`, [TOKEN_HEADER]: game.token, 'content-type': 'application/json' } });
  assert.deepEqual([answer.status, JSON.parse(answer.text).error], [507, 'disk_full']);
  assert.equal(JSON.parse((await request(game.port, { path: '/api/state', headers: { [TOKEN_HEADER]: game.token } })).text).disk, 'disk_full');
  makeRoom();
  for (const locale of ['en', 'fr']) {
    const table = JSON.parse(fs.readFileSync(new URL(`../web/i18n/${locale}.json`, import.meta.url), 'utf8'));
    for (const key of ['error.disk_full', 'error.disk_error', 'disk_full.title', 'disk_full.text', 'disk_error.title', 'disk_error.text', 'repaired.copy']) assert.ok(table[key], `${locale} ${key}`);
  }
});

// What an earlier version left behind on a full disk: a line cut in the middle, with the next one stuck to it.
test('a damaged journal is repaired at the start: healthy lines stay, and the old file is kept', (t) => {
  const { company, dir } = founded(t);
  for (const text of ['one', 'two', 'three']) addRule(company, { text });
  const { seq } = company.state;
  company.close();
  fs.rmSync(path.join(dir, 'snapshot.json'));
  const all = lines(dir);
  const last = all.pop();
  const damaged = `${all.join('\n')}\n${last.slice(0, 50)}${last}\n`;
  fs.writeFileSync(logOf(dir), damaged);
  const again = openCompany({ dir });
  cleanup(t, () => again.close());
  assert.deepEqual(again.state.rules.map((r) => r.text), ['one', 'two', 'three']);
  assert.equal(again.state.seq, seq);
  const { repaired } = again.view();
  assert.equal(fs.readFileSync(path.join(dir, repaired.copy), 'utf8'), damaged);
  addRule(again, { text: 'four' });
  again.close();
  const third = openCompany({ dir });
  cleanup(t, () => third.close());
  assert.equal(third.state.rules.length, 4);
  assert.equal(third.view().repaired, null, 'repaired once and for all');
});

test('a line that is lost takes with it only what depended on it, and no number is given twice', async (t) => {
  const { company, dir } = founded(t);
  addRule(company, { text: 'one' });
  const { id } = createMission(company, { title: 'Lost', employeeId: 'e3' });
  company.emit('mission.closed', { id, status: 'dropped' });
  addRule(company, { text: 'two' });
  const last = company.state.seq;
  company.close();
  const all = lines(dir);
  const at = all.findIndex((l) => l.includes('"mission.created"'));
  all[at] = '\0'.repeat(200);
  fs.writeFileSync(logOf(dir), `${all.join('\n')}\n`);
  const again = openCompany({ dir });
  cleanup(t, () => again.close());
  assert.deepEqual([again.state.rules.map((r) => r.text), again.state.missions.length], [['one', 'two'], 0]);
  assert.equal(again.view().repaired.lost, 2);
  assert.equal(again.state.seq, last, 'the numbering goes on, so that no id comes back');
  for (let i = 0; i < 101; i += 1) addRule(again, { text: `more ${i}` });
  again.close();
  const third = openCompany({ dir });
  cleanup(t, () => third.close());
  assert.equal(third.state.rules.length, 103, 'also from the snapshot');
});

test('a damaged company that comes from outside is refused, not repaired', (t) => {
  const { company, dir } = founded(t);
  addRule(company, { text: 'one' });
  company.close();
  const log = `${lines(dir).join('\n')}\nbroken\n`;
  const save = JSON.stringify({ format: 'company-save', version: 1, savedAt: '', files: { 'events.jsonl': log } });
  assert.throws(() => openSave(save, tempDir(t)), { code: 'bad_save' });
});

test('a start the disk refuses says what to do, in the six languages', () => {
  for (const code of CODES) {
    const said = startTrouble(code, Object.assign(new Error('read only'), { code: 'EROFS' }));
    // What happened, what is kept, then what to do: restart, and if it says it again, look at the disk.
    assert.ok(said.split('. ').length >= 4, `${code}: ${said}`);
    assert.ok(!said.includes('--data'), `${code}: the app with a window has no option to type`);
  }
});
