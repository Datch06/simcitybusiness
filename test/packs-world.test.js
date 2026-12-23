import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addPack, dropPack, inspectPack } from '../src/core/commands-packs.js';
import { changeRound, foundCompany, hire } from '../src/core/commands-world.js';
import { checkPack } from '../src/packs/install.js';
import { replay } from '../src/core/reducer.js';
import { setup, tempDir } from '../scripts/testing.js';

const shop = fileURLToPath(new URL('../packs/small-shop', import.meta.url));
// Levels and coins are earned through approvals; these tests only need their result.
const rich = (company) => { for (let i = 0; i < 3; i += 1) company.emit('quest.claimed', { id: 'first-try-5' }); };

test('nothing is added unless ticked, and a full building says at which level', (t) => {
  const { company } = setup(t);
  foundCompany(company, { name: 'Test' });
  assert.deepEqual(inspectPack(company, { path: shop }).office, { needed: 1, free: 0, nextLevel: 2 });
  assert.throws(() => addPack(company, { path: shop, openRooms: true }), { code: 'locked_level' });
  assert.equal(company.state.packs.length, 0);
  addPack(company, { path: shop });
  assert.equal(company.state.rooms.length, 5);
  assert.equal(company.state.rounds.length, 0);
});

test('a pack task arrives paused, resumes once someone holds the role, and says why when it goes', (t) => {
  const { company } = setup(t);
  foundCompany(company, { name: 'Test' });
  rich(company);
  addPack(company, { path: shop, addRounds: true });
  addPack(company, { path: shop, addRounds: true });
  assert.equal(company.state.rounds.length, 1);
  const { id, active, employeeId } = company.state.rounds[0];
  assert.deepEqual([active, employeeId], [false, null]);
  assert.throws(() => changeRound(company, id, { active: true }), { code: 'no_one' });

  const who = hire(company, { roleId: 'shop-numbers', roomId: 'studio' });
  changeRound(company, id, { active: true });
  assert.equal(company.state.rounds[0].employeeId, who.id);

  dropPack(company, 'small-shop');
  assert.deepEqual([company.state.rounds[0].active, company.state.rounds[0].paused], [false, 'role_gone']);
  assert.ok(company.state.employees.some((e) => e.id === who.id));
  assert.throws(() => changeRound(company, id, { active: true }), { code: 'role_gone' });
  assert.match(company.state.journal.at(-1).text, /paused/);

  addPack(company, { path: shop });
  assert.equal(company.state.rounds[0].paused, null);
  changeRound(company, id, { active: true });
  const lines = fs.readFileSync(path.join(company.dir, 'events.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(replay(lines), company.state);
});

test('rooms and tasks of a manifest are checked strictly', (t) => {
  const good = JSON.parse(fs.readFileSync(path.join(shop, 'pack.json'), 'utf8'));
  const [round] = good.rounds;
  const [room] = good.rooms;
  const bad = [
    { rounds: [{ ...round, roleId: 'nobody-here' }] },
    { rounds: [{ ...round, at: '25:00' }] },
    { rounds: [{ ...round, days: ['mon', 'mon'] }] },
    { rounds: [{ ...round, days: [] }] },
    { rounds: [{ ...round, title: 'x'.repeat(141) }] },
    { rounds: [round, round] },
    { rooms: [{ ...room, kind: 'boss' }] },
    { rooms: [{ ...room, name: 7 }] },
    { rooms: [room, room] },
  ];
  for (const change of bad) {
    const dir = tempDir(t);
    fs.cpSync(shop, dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'pack.json'), JSON.stringify({ ...good, ...change }));
    assert.equal(checkPack(dir).ok, false, JSON.stringify(change));
  }
});
