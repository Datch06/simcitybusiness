// The budget of the day when the date of the computer goes back: a trip, or a clock put right.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openCompany } from '../src/core/company.js';
import { createBudget, dayLeft } from '../src/core/budget.js';
import { spentToday } from '../src/core/state.js';
import { changeSettings, foundCompany } from '../src/core/commands-world.js';
import { createMission } from '../src/core/commands-missions.js';
import { cleanup, tempDir } from '../scripts/testing.js';

const at = (day, hour = 12) => new Date(2026, 11, day, hour, 30);

function rich(t, day) {
  const clock = { now: at(day) };
  const dir = tempDir(t);
  const company = openCompany({ dir, now: () => clock.now });
  cleanup(t, () => company.close());
  foundCompany(company, { name: 'Test' });
  changeSettings(company, { dailyBudgetUsd: 1, missionBudgetUsd: 0.5 });
  const { id } = createMission(company, { title: 'Work', employeeId: 'e3' });
  const pay = (usd) => {
    const hold = createBudget(company).forMission(id).reserve(usd);
    hold?.settle(usd);
    return Boolean(hold);
  };
  return { company, clock, dir, pay, more: () => company.emit('mission.retried', { id, extraUsd: 10 }) };
}

test('money spent counts for its own day, also when the date has gone back', (t) => {
  const { company, clock, pay, more } = rich(t, 24);
  more();
  assert.ok(pay(0.4));
  clock.now = at(23);
  assert.equal(company.view().spend.todayUsd, 0);
  assert.ok(pay(0.7));
  assert.equal(company.view().spend.todayUsd, 0.7);
  assert.equal(pay(0.4), false, 'the budget of this day still stops the work');
  clock.now = at(24, 18);
  assert.equal(company.view().spend.todayUsd, 0.4);
  assert.ok(Math.abs(dayLeft(company.state, clock.now) - 0.6) < 1e-9);
});

test('days that are over are forgotten, but not the ones a wrong clock can come back to', (t) => {
  const { company, clock, pay, more } = rich(t, 1);
  more();
  for (let day = 1; day <= 40; day += 1) {
    clock.now = at(day);
    assert.ok(pay(0.1));
  }
  assert.equal(Object.keys(company.state.private.spentByDay).length, 31);
  clock.now = at(39);
  assert.equal(spentToday(company.state, clock.now), 0.1);
  // A clock a year ahead, then put right.
  clock.now = new Date(2027, 11, 28, 12);
  assert.ok(pay(0.9));
  clock.now = at(40);
  assert.equal(pay(0.95), false);
});
