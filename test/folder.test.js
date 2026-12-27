// The folder of a company: one game at a time, and nobody else to read it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { foundCompany } from '../src/core/commands-world.js';
import { createMission } from '../src/core/commands-missions.js';
import { openStore } from '../src/core/store.js';
import { cleanup, setup, tempDir, until } from '../scripts/testing.js';

const windows = process.platform === 'win32';
const STORE = new URL('../src/core/store.js', import.meta.url).href;

test('one game at a time, in the same program too, and a lock left by a crash is taken over', (t) => {
  const dir = tempDir(t);
  const first = openStore(dir);
  assert.throws(() => openStore(dir), { code: 'locked' });
  first.close();
  // Nobody can have this number: the game that held it is gone.
  fs.writeFileSync(path.join(dir, 'lock'), '999999999');
  // Nor is it our own, left by an earlier game that had the same number.
  openStore(dir).close();
  fs.writeFileSync(path.join(dir, 'lock'), String(process.pid));
  const again = openStore(dir);
  // Closing only takes away one's own lock.
  fs.writeFileSync(path.join(dir, 'lock'), '1 somebody-else');
  again.close();
  assert.equal(fs.readFileSync(path.join(dir, 'lock'), 'utf8'), '1 somebody-else');
});

test('several games started at once after a crash: only one opens the folder', async (t) => {
  // Each one waits for the same moment, takes the folder, and keeps it until all the others have tried.
  const code = `const { openStore } = await import(${JSON.stringify(STORE)});
    const [dir, at] = process.argv.slice(1);
    process.stdin.on('end', () => process.exit()).resume();
    while (Date.now() < Number(at));
    try { openStore(dir); console.log('open'); } catch (error) { console.log(error.code); }`;
  for (let round = 0; round < 3; round += 1) {
    const dir = tempDir(t);
    fs.writeFileSync(path.join(dir, 'lock'), '999999999');
    const at = String(Date.now() + 900);
    const games = Array.from({ length: 6 }, () => spawn(process.execPath, ['--input-type=module', '-e', code, dir, at], { stdio: ['pipe', 'pipe', 'inherit'] }));
    const said = await Promise.all(games.map((one) => new Promise((resolve) => {
      one.stdout.once('data', (c) => resolve(String(c).trim()));
      one.once('close', () => resolve('closed'));
    })));
    await Promise.all(games.map((one) => new Promise((resolve) => { one.once('close', resolve); one.stdin.end(); })));
    assert.deepEqual(said.sort(), ['locked', 'locked', 'locked', 'locked', 'locked', 'open']);
  }
});

test('a file Windows is still deleting is tried again, a real refusal is not hidden', (t) => {
  const dir = tempDir(t);
  const { writeFileSync } = fs;
  let refusals = 3;
  t.mock.method(fs, 'writeFileSync', (file, ...more) => {
    if (String(file).endsWith('lock') && refusals > 0) {
      refusals -= 1;
      throw Object.assign(new Error('EPERM'), { code: 'EPERM' });
    }
    return writeFileSync(file, ...more);
  });
  openStore(dir).close();
  assert.equal(refusals, 0);
  refusals = Infinity;
  assert.throws(() => openStore(dir), { code: 'EPERM' });
});

test('the turn another game has just taken is left alone', (t) => {
  const dir = tempDir(t);
  const turn = path.join(dir, 'lock.turn');
  fs.writeFileSync(path.join(dir, 'lock'), '999999999');
  // The other one comes right after this game looked, and saw nobody.
  const { statSync } = fs;
  let came = false;
  t.mock.method(fs, 'statSync', (file, ...more) => {
    if (file !== turn || came) return statSync(file, ...more);
    came = true;
    try {
      return statSync(file, ...more);
    } finally {
      fs.writeFileSync(turn, 'another game');
    }
  });
  assert.throws(() => openStore(dir), { code: 'locked' });
  assert.ok(came);
  assert.equal(fs.readFileSync(turn, 'utf8'), 'another game');
  assert.equal(fs.readFileSync(path.join(dir, 'lock'), 'utf8'), '999999999');
  // Left there by a game that crashed at that very moment, it does not last.
  fs.utimesSync(turn, new Date(Date.now() - 60_000), new Date(Date.now() - 60_000));
  openStore(dir).close();
  assert.ok(!fs.existsSync(turn));
});

test('another account of the computer reads neither the journal nor the work', { skip: windows }, async (t) => {
  const dir = path.join(tempDir(t), 'company');
  const mode = (name) => (fs.statSync(path.join(dir, name)).mode & 0o777).toString(8);
  const { company, runner } = setup(t, { dir });
  foundCompany(company, { name: 'Test' });
  runner.start();
  createMission(company, { title: 'Private' });
  await until(() => company.state.missions[0].status === 'review', { label: 'review' });
  company.close();
  assert.deepEqual([mode('.'), mode('events.jsonl'), mode('snapshot.json'), mode('missions')], ['700', '600', '600', '700']);

  // A company from before: its files are closed when it is opened. The folder itself may be one the player shares.
  fs.chmodSync(dir, 0o755);
  for (const name of ['events.jsonl', 'snapshot.json']) fs.chmodSync(path.join(dir, name), 0o644);
  fs.chmodSync(path.join(dir, 'missions'), 0o755);
  openStore(dir).close();
  assert.deepEqual([mode('.'), mode('events.jsonl'), mode('snapshot.json'), mode('missions')], ['755', '600', '600', '700']);
});

test('a lock written before the computer last started holds nothing, whoever has its number now', (t) => {
  const dir = tempDir(t);
  const file = path.join(dir, 'lock');
  // A number that is running: this test's own parent, as any program may have it after a restart.
  const left = `${process.ppid} left`;
  const at = (ms) => { fs.writeFileSync(file, left); fs.utimesSync(file, ms / 1000, ms / 1000); };
  at(Date.now() - os.uptime() * 1000 + 60_000);
  assert.throws(() => openStore(dir), { code: 'locked' }, 'written since the start: it is in use');
  at(Date.now() - os.uptime() * 1000 - 60_000);
  openStore(dir).close();
  assert.ok(!fs.existsSync(file));
});

test('the lock of a copy that runs is dated again and again, so that a clock set forward does not give it away', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const dir = tempDir(t);
  const file = path.join(dir, 'lock');
  const store = openStore(dir);
  cleanup(t, () => store.close());
  const old = new Date(Date.now() - 3_600_000);
  fs.utimesSync(file, old, old);
  t.mock.timers.tick(30_000);
  assert.ok(Date.now() - fs.statSync(file).mtimeMs < 60_000);
});
