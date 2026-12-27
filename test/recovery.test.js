import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { openCompany } from '../src/core/company.js';
import { createRunner } from '../src/core/runner.js';
import { createMission, decideDelivery, stopMission } from '../src/core/commands-missions.js';
import { foundCompany } from '../src/core/commands-world.js';
import { scriptedEngine, setup, tempDir, until } from '../scripts/testing.js';

const hangs = (ctx) => new Promise((resolve, reject) => {
  ctx.signal.addEventListener('abort', () => reject(new Error('aborted')));
});

test('a mission that was working is queued again with its session and input', async (t) => {
  const dir = tempDir(t);
  const before = openCompany({ dir });
  let calls = 0;
  const first = createRunner(before, {
    tickMs: 20,
    engines: () => scriptedEngine({
      run(ctx) {
        calls += 1;
        if (calls > 1) return hangs(ctx);
        return scriptedEngine().run(ctx);
      },
    }),
  });
  foundCompany(before, { name: 'Test' });
  first.start();
  createMission(before, { title: 'Long work', employeeId: 'e3' });
  const d = await until(() => before.state.deliveries[0], { label: 'first version' });
  decideDelivery(before, d.id, { version: 1, seal: d.seal, decision: 'fix', note: 'again' });
  await until(() => before.state.missions[0].status === 'working', { label: 'working' });
  first.stop();
  before.close(); // as if the game had been killed mid work

  const seen = [];
  const engine = scriptedEngine({ run(ctx) { seen.push([ctx.session, ctx.input]); return scriptedEngine().run(ctx); } });
  const { company, runner } = setup(t, { engine, dir });
  assert.equal(company.state.missions[0].status, 'working');
  runner.start();
  assert.ok(company.state.journal.some((j) => j.kind === 'mission.requeued'));
  await until(() => company.state.deliveries.length === 2, { label: 'second version' });
  assert.deepEqual(seen, [[{ done: true }, { kind: 'fix', note: 'again' }]]);
  assert.equal(company.view().energy.used, 1, 'resuming costs no energy');
});

test('stopping a mission aborts the engine and frees the person', async (t) => {
  let aborted = false;
  const engine = scriptedEngine({
    run(ctx) { ctx.signal.addEventListener('abort', () => { aborted = true; }); return hangs(ctx); },
  });
  const { company, runner } = setup(t, { engine });
  foundCompany(company, { name: 'Test' });
  runner.start();
  const mission = createMission(company, { title: 'Endless', employeeId: 'e3' });
  await until(() => company.state.missions[0].status === 'working', { label: 'working' });
  stopMission(company, mission.id);
  await until(() => aborted, { label: 'abort' });
  assert.equal(company.state.missions[0].status, 'dropped');
  assert.equal(company.state.employees.find((e) => e.id === 'e3').status, 'idle');
});

test('an engine that throws fails the mission without stopping the game', async (t) => {
  const { company, runner } = setup(t, { engine: scriptedEngine({ run() { throw new Error('boom'); } }) });
  foundCompany(company, { name: 'Test' });
  runner.start();
  createMission(company, { title: 'Broken', employeeId: 'e3' });
  await until(() => company.state.missions[0].status === 'failed', { label: 'failed' });
  assert.equal(company.state.missions[0].error, 'boom');
});

// An older copy of the journal put back alone: the folders of the later jobs are still there.
test('a new job never takes the number, nor the folder, of an earlier one', (t) => {
  const { company } = setup(t);
  foundCompany(company, { name: 'Test' });
  const next = company.newId('m');
  const old = path.join(company.dir, 'missions', next, 'bank.md');
  fs.mkdirSync(path.dirname(old), { recursive: true });
  fs.writeFileSync(old, 'Letter to the bank');
  const first = createMission(company, { title: 'Flyer' });
  assert.notEqual(first.id, next);
  // Nor the number it moved on to, though it has no folder yet.
  const second = createMission(company, { title: 'Poster' });
  assert.equal(new Set([next, first.id, second.id]).size, 3);
  assert.equal(fs.readFileSync(old, 'utf8'), 'Letter to the bank');
});
