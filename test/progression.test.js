// What makes the first hour last: levels, land, rooms to buy, and a chain of goals that does not run dry.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { replay } from '../src/core/company.js';
import * as world from '../src/core/commands-world.js';
import { EXTRA_ROOMS, QUESTS, MAX_SLOTS, levelForXp, nextPlot, roomSlots, xpForLevel } from '../src/core/progress.js';
import { freePlots } from '../web/hud/model.js';
import { grow, setup } from '../scripts/testing.js';

test('the new curve never takes a level away from an older game', () => {
  const old = (n) => 25 * n * (n + 1);
  for (let n = 1; n <= 60; n += 1) {
    assert.ok(xpForLevel(n) <= old(n), `level ${n}`);
    assert.equal(levelForXp(xpForLevel(n)), n);
  }
});

test('the land grows every other level, until it is full', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(roomSlots), [5, 5, 6, 6, 7]);
  assert.deepEqual([0, 1, 2, 3].map(nextPlot), [2, 2, 4, 4]);
  for (let level = 0; nextPlot(level); level += 1) assert.ok(roomSlots(nextPlot(level)) > roomSlots(level));
  assert.equal(roomSlots(40), MAX_SLOTS);
  assert.equal(nextPlot(40), null);
});

test('a break room is bought, needs its level and a free plot, and replays the same', (t) => {
  const { company } = setup(t);
  world.foundCompany(company, { name: 'Test' });
  const build = (kind) => world.addRoom(company, { name: 'Kitchen', color: '#4f86c6', kind });
  assert.throws(() => build('lounge'), { code: 'locked_level' });
  grow(company, { level: EXTRA_ROOMS.lounge.minLevel });
  while (company.state.company.coins >= EXTRA_ROOMS.lounge.price) world.hire(company, { roleId: 'writer', roomId: 'studio' });
  assert.throws(() => build('lounge'), { code: 'coins' });
  grow(company, { coins: 400 });
  const before = company.state.company.coins;
  assert.equal(build('lounge').kind, 'lounge');
  assert.equal(company.state.company.coins, before - EXTRA_ROOMS.lounge.price);
  assert.equal(company.state.quests.find((q) => q.id === 'break-room').done, true);
  assert.equal(company.state.quests.find((q) => q.id === 'new-office').done, false, 'a break room is not an office');
  assert.throws(() => build('boss'), { code: 'invalid' });
  assert.equal(freePlots(company.state), 1);
  build('office');
  assert.throws(() => build('office'), { code: 'locked_level' });
  const lines = fs.readFileSync(path.join(company.dir, 'events.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(replay(lines), company.state);
});

test('the first hour never runs out of goals', () => {
  const approvals = QUESTS.filter((q) => q.stat === 'approved').map((q) => q.goal);
  assert.ok(Math.max(...approvals) >= 50, 'an hour is about fifty approvals');
  assert.equal(new Set(QUESTS.map((q) => q.id)).size, QUESTS.length);
});
