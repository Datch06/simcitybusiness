import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMission, decideDelivery } from '../src/core/commands-missions.js';
import { foundCompany } from '../src/core/commands-world.js';
import { missionDir } from '../src/core/delivery.js';
import { setup, until } from '../scripts/testing.js';

async function delivered(t) {
  const game = setup(t);
  foundCompany(game.company, { name: 'Test' });
  game.runner.start();
  const mission = createMission(game.company, { title: 'Sealed', employeeId: 'e3' });
  const delivery = await until(() => game.company.state.deliveries[0], { label: 'delivery' });
  return { ...game, mission, delivery, file: path.join(missionDir(game.dir, mission.id), 'result.md') };
}
const approve = (d) => ({ version: d.version, seal: d.seal, decision: 'approve' });

test('a file changed after submission voids the approval', async (t) => {
  const { company, delivery, file } = await delivered(t);
  fs.appendFileSync(file, 'changed behind the boss’s back');
  assert.throws(() => decideDelivery(company, delivery.id, approve(delivery)), { code: 'changed', status: 409 });
  const { state } = company;
  assert.equal(state.company.coins, 0);
  assert.equal(state.deliveries[0].decision, null);
  assert.equal(state.missions[0].status, 'review');
  const next = state.deliveries[1];
  assert.equal(next.version, 2);
  assert.notEqual(next.seal, delivery.seal);
  assert.throws(() => decideDelivery(company, delivery.id, approve(delivery)), { status: 409 });
  decideDelivery(company, next.id, approve(next));
  assert.equal(company.state.missions[0].status, 'approved');
});

test('an added or removed file breaks the seal too', async (t) => {
  const { company, delivery, file } = await delivered(t);
  fs.writeFileSync(path.join(path.dirname(file), 'extra.txt'), 'x');
  assert.throws(() => decideDelivery(company, delivery.id, approve(delivery)), { code: 'changed' });
  fs.rmSync(path.dirname(file), { recursive: true });
  const next = company.state.deliveries[1];
  assert.throws(() => decideDelivery(company, next.id, approve(next)), { code: 'changed' });
  assert.equal(company.state.missions[0].status, 'failed');
});

test('a wrong seal or version is refused', async (t) => {
  const { company, delivery } = await delivered(t);
  for (const patch of [{ seal: 'f'.repeat(64) }, { version: 2 }]) {
    assert.throws(() => decideDelivery(company, delivery.id, { ...approve(delivery), ...patch }), { code: 'changed' });
  }
});

test('approval at first try pays with the bonus and raises trust by 6', async (t) => {
  const { company, delivery } = await delivered(t);
  decideDelivery(company, delivery.id, approve(delivery));
  const { state } = company;
  const writer = state.employees.find((e) => e.id === 'e3');
  assert.deepEqual([writer.xp, writer.trust, state.company.xp, state.company.coins], [30, 56, 15, 23]);
});

test('after a fix the pay is plain and trust rises by 3', async (t) => {
  const { company, delivery } = await delivered(t);
  decideDelivery(company, delivery.id, { ...approve(delivery), decision: 'fix', note: 'shorter' });
  const second = await until(() => company.state.deliveries[1], { label: 'second version' });
  decideDelivery(company, second.id, approve(second));
  const writer = company.state.employees.find((e) => e.id === 'e3');
  assert.deepEqual([writer.xp, writer.trust, company.state.company.coins], [20, 53, 15]);
});

test('dropping gives nothing and costs 4 trust', async (t) => {
  const { company, delivery } = await delivered(t);
  decideDelivery(company, delivery.id, { ...approve(delivery), decision: 'drop' });
  const writer = company.state.employees.find((e) => e.id === 'e3');
  assert.deepEqual([writer.xp, writer.trust, company.state.company.coins], [0, 46, 0]);
  assert.equal(company.state.missions[0].status, 'dropped');
});
