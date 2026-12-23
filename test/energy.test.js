import test from 'node:test';
import assert from 'node:assert/strict';
import { createMission } from '../src/core/commands-missions.js';
import { addRound, changeRound, changeSettings, foundCompany } from '../src/core/commands-world.js';
import { scriptedEngine, setup, until } from '../scripts/testing.js';

const PEOPLE = ['e3', 'e4', 'e6', 'e7'];
const count = (company, status) => company.state.missions.filter((m) => m.status === status).length;

test('energy limits the missions of a day and comes back the next day', async (t) => {
  let day = new Date(2030, 0, 7, 12);
  const { company, runner } = setup(t, { now: () => day });
  foundCompany(company, { name: 'Test' });
  changeSettings(company, { energyMax: 2 });
  runner.start();
  for (const employeeId of PEOPLE) createMission(company, { title: 'Work', employeeId });
  await until(() => count(company, 'review') === 2, { label: 'two done' });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(count(company, 'queued'), 2);
  assert.equal(company.view().energy.used, 2);

  day = new Date(2030, 0, 8, 9);
  assert.equal(company.view().energy.used, 0);
  await until(() => count(company, 'review') === 4, { label: 'the rest the next day' });
  assert.equal(company.view().energy.used, 2);
});

test('no more missions run at once than the concurrency setting', async (t) => {
  let active = 0;
  let peak = 0;
  const engine = scriptedEngine({
    async run() {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 30));
      active -= 1;
      return { kind: 'failed', reason: 'test' };
    },
  });
  const { company, runner } = setup(t, { engine });
  foundCompany(company, { name: 'Test' });
  runner.start();
  for (const employeeId of PEOPLE) createMission(company, { title: 'Work', employeeId });
  await until(() => count(company, 'failed') === 4, { label: 'all done' });
  assert.equal(peak, 2);
});

test('a round creates its mission once a day', async (t) => {
  let now = new Date(2030, 0, 7, 8, 0); // a Monday
  const { company, runner } = setup(t, { now: () => now });
  foundCompany(company, { name: 'Test' });
  addRound(company, { title: 'Monday report', employeeId: 'e9', days: ['mon'], at: '09:00' });
  runner.start();
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(company.state.missions.length, 0);
  now = new Date(2030, 0, 7, 9, 1);
  await until(() => company.state.missions.length, { label: 'round' });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(company.state.missions.length, 1);
  assert.equal(company.state.missions[0].from, 'round');
});

test('a task set up or switched back on after its time waits for the next one', async (t) => {
  let now = new Date(2030, 0, 7, 10, 0); // a Monday
  const { company, runner } = setup(t, { now: () => now });
  foundCompany(company, { name: 'Test' });
  addRound(company, { title: 'Monday report', employeeId: 'e9', days: ['mon'], at: '09:00' });
  runner.start();
  const settle = () => new Promise((r) => setTimeout(r, 60));
  await settle();
  assert.equal(company.state.missions.length, 0);
  now = new Date(2030, 0, 14, 9, 1);
  await until(() => company.state.missions.length === 1, { label: 'next Monday' });

  const { id } = company.state.rounds[0];
  changeRound(company, id, { active: false });
  now = new Date(2030, 0, 21, 11, 0);
  changeRound(company, id, { active: true });
  await settle();
  assert.equal(company.state.missions.length, 1);
  now = new Date(2030, 0, 28, 9, 1);
  await until(() => company.state.missions.length === 2, { label: 'the Monday after' });
});
