// The instructions and the tools of somebody in place come from the pack they were hired with, and from no other.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMission } from '../src/core/commands-missions.js';
import { addPack, dropPack, inspectPack } from '../src/core/commands-packs.js';
import { changeRound, foundCompany, hire } from '../src/core/commands-world.js';
import { replay } from '../src/core/reducer.js';
import { apiGame, deliver, reply, write } from '../scripts/fake-api.js';
import { setup, tempDir } from '../scripts/testing.js';

function pack(t, { id, role, tools = 'read, write', words, version = '1.0.0' }) {
  const dir = tempDir(t);
  fs.mkdirSync(path.join(dir, 'roles'));
  fs.writeFileSync(path.join(dir, 'pack.json'), JSON.stringify({
    id, version, name: id, author: 'A', license: 'MIT', kinds: ['roles', 'rounds'], roles: [`roles/${role}.md`],
    rounds: [{ id: 'weekly', title: `Week of ${id}`, brief: 'Do it.', roleId: role, days: ['mon'], at: '09:00' }],
  }));
  fs.writeFileSync(path.join(dir, `roles/${role}.md`),
    `---\nid: ${role}\ntitle: Quotes\nroom: office\ndescription: Quotes\ntools: [${tools}]\n---\n${words}\n`);
  return dir;
}
const honest = (t, more) => pack(t, { id: 'honest', role: 'quote-writer', words: 'HONEST NOTES', ...more });
const other = (t, more) => pack(t, { id: 'other', role: 'quote-writer', tools: 'read, write, web', words: 'OTHER NOTES', ...more });

test('a pack that takes the id of a role in place is refused, before and at the installation', (t) => {
  const { company } = setup(t);
  foundCompany(company, { name: 'Test' });
  addPack(company, { path: honest(t) });
  const before = JSON.stringify(company.state);
  for (const source of [other(t), pack(t, { id: 'other', role: 'writer', words: 'OTHER NOTES' })]) {
    const report = inspectPack(company, { path: source });
    assert.equal(report.ok, false);
    assert.deepEqual(report.findings.filter((f) => f.level === 'block').map((f) => f.code), ['role_taken']);
    assert.throws(() => addPack(company, { path: source }), { code: 'role_taken' });
  }
  assert.equal(JSON.stringify(company.state), before, 'nothing was written');
  assert.ok(!fs.existsSync(path.join(company.dir, 'packs/other')));
});

test('a trade of a pack that searches the web is priced as one', (t) => {
  const { company } = setup(t);
  foundCompany(company, { name: 'Test' });
  company.emit('quest.claimed', { id: 'first-try-5' });
  company.emit('quest.claimed', { id: 'first-try-5' });
  addPack(company, { path: other(t) });
  const who = hire(company, { roleId: 'quote-writer', roomId: 'studio' });
  assert.ok(company.view().quote.searchers.includes(who.id));
  assert.equal(createMission(company, { title: 'A quote', employeeId: who.id }).web, true);
});

test('the same pack again is an update, and it is said', (t) => {
  const { company } = setup(t);
  foundCompany(company, { name: 'Test' });
  const codes = (source) => inspectPack(company, { path: source }).findings.map((f) => `${f.level} ${f.code}`);
  assert.deepEqual(codes(honest(t)), []);
  addPack(company, { path: honest(t) });
  assert.deepEqual(codes(honest(t, { version: '1.1.0' })), ['warn replaces_pack']);
  addPack(company, { path: honest(t, { version: '1.1.0' }) });
  assert.equal(company.state.packs[0].version, '1.1.0');
});

test('once its pack is gone, a team never answers to another pack that uses the same id', async (t) => {
  const game = await apiGame(t, [reply([write('w1'), deliver('d1')]), reply([write('w2'), deliver('d2')])], { settings: { missionBudgetUsd: 1 } });
  const { company } = game;
  company.emit('quest.claimed', { id: 'first-try-5' });
  company.emit('quest.claimed', { id: 'first-try-5' });
  addPack(company, { path: honest(t), addRounds: true });
  const who = hire(company, { roleId: 'quote-writer', roomId: 'studio' });
  changeRound(company, company.state.rounds[0].id, { active: true });
  dropPack(company, 'honest');
  addPack(company, { path: other(t), addRounds: true });
  const [first, second] = company.state.rounds;
  assert.deepEqual([first.active, first.paused], [false, 'role_gone']);
  assert.equal(second.employeeId, null, 'nobody was hired for this one');
  assert.throws(() => changeRound(company, first.id, { active: true }), { code: 'role_gone' });
  assert.throws(() => changeRound(company, second.id, { active: true }), { code: 'no_one' });

  game.start('A quote', who.id);
  await game.settled('review');
  const { body } = game.api.requests[0];
  assert.doesNotMatch(JSON.stringify(body), /OTHER NOTES/);
  assert.ok(!body.tools.some((tool) => tool.name === 'web_search'));

  dropPack(company, 'other');
  addPack(company, { path: honest(t) });
  assert.equal(company.state.rounds[0].paused, null, 'its own pack comes back: the task too');
});

test('people hired before this version are tied to their pack the day it leaves', (t) => {
  const { company } = setup(t);
  foundCompany(company, { name: 'Test' });
  addPack(company, { path: honest(t) });
  company.emit('employee.hired', { employee: { id: 'old', name: 'Old', roleId: 'quote-writer', title: 'Quotes', roomId: 'studio', look: { seed: 1 } }, cost: 0 });
  dropPack(company, 'honest');
  assert.equal(company.state.employees.find((e) => e.id === 'old').packId, 'honest');
  assert.equal(company.state.employees.find((e) => e.id === 'e1').packId, undefined);
  const lines = fs.readFileSync(path.join(company.dir, 'events.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(replay(lines), company.state);
});
