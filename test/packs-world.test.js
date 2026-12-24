import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addPack, dropPack, inspectPack } from '../src/core/commands-packs.js';
import { changeRound, foundCompany, hire } from '../src/core/commands-world.js';
import { checkPack, packContent } from '../src/packs/install.js';
import { roles } from '../src/templates/index.js';
import { replay } from '../src/core/reducer.js';
import { grow, setup, tempDir } from '../scripts/testing.js';
import { TRANSLATIONS } from '../web/languages.js';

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

test('a French company gets the French words of a pack, and English where there are none', (t) => {
  const { company } = setup(t);
  foundCompany(company, { name: 'Test', locale: 'fr' });
  rich(company);
  addPack(company, { path: shop, addRounds: true });
  assert.equal(company.state.rounds[0].title, 'Ce que dit la semaine');
  assert.equal(company.state.rounds[0].roleTitle, 'Chiffres de la boutique');
  assert.equal(company.state.packs[0].fr.name, 'Petite boutique');
  const role = roles(company.dir, company.state).find((r) => r.id === 'shop-numbers');
  assert.match(role.instructions, /^Tu lis/);
  const english = packContent(company.dir, company.state.packs, 'en')[0].roles.find((r) => r.id === 'shop-numbers');
  assert.equal(english.title, 'Shop numbers');
});

test('names that every object already has are ids like the others', (t) => {
  const dir = tempDir(t);
  fs.cpSync(shop, dir, { recursive: true });
  const good = JSON.parse(fs.readFileSync(path.join(shop, 'pack.json'), 'utf8'));
  const only = (list) => [{ ...good[list][0], id: 'constructor' }];
  fs.writeFileSync(path.join(dir, 'pack.json'), JSON.stringify({
    ...good, kinds: [...new Set([...good.kinds, 'decor'])], rooms: only('rooms'), rounds: only('rounds'),
    decor: [{ itemId: 'constructor', name: 'Plant', price: 5 }],
    ...Object.fromEntries(TRANSLATIONS.map((code) => [code, { name: 'Boutique', rooms: {}, rounds: {}, decor: {} }])),
  }));
  const { company } = setup(t);
  foundCompany(company, { name: 'Test', locale: 'fr' });
  grow(company, { level: 2 });
  const { roomId } = addPack(company, { path: dir, openRooms: true, addRounds: true });
  assert.equal(company.state.rooms.find((r) => r.id === roomId).name, good.rooms[0].name);
  assert.equal(company.state.rounds[0].title, good.rounds[0].title);
  assert.equal(packContent(company.dir, company.state.packs, 'fr')[0].decor[0].name, 'Plant');
});

test('the title and the description of a role have a size, in every language', (t) => {
  const role = path.join('roles', 'shop-numbers');
  for (const [file, change, ok] of [
    [`${role}.md`, ['title', 60], true], [`${role}.md`, ['title', 61], false], [`${role}.fr.md`, ['title', 61], false],
    [`${role}.md`, ['description', 300], true], [`${role}.md`, ['description', 301], false], [`${role}.fr.md`, ['description', 190_000], false],
  ]) {
    const dir = tempDir(t);
    fs.cpSync(shop, dir, { recursive: true });
    const [key, size] = change;
    const source = fs.readFileSync(path.join(dir, file), 'utf8');
    fs.writeFileSync(path.join(dir, file), source.replace(new RegExp(`^${key}:.*$`, 'm'), `${key}: ${'word '.repeat(size).slice(0, size - 1)}x`));
    assert.equal(checkPack(dir).ok, ok, `${file} ${key} ${size}`);
  }
});

test('the example of docs/PACKS.md is accepted, and a translation of nothing is refused', (t) => {
  const doc = fs.readFileSync(new URL('../docs/PACKS.md', import.meta.url), 'utf8');
  const [manifest, role, french, sample] = [...doc.matchAll(/```(?:json)?\n((?:\{|---)[\s\S]*?)```/g)].map((m) => m[1]);
  const dir = tempDir(t);
  fs.mkdirSync(path.join(dir, 'roles'));
  fs.mkdirSync(path.join(dir, 'samples'));
  fs.writeFileSync(path.join(dir, 'samples/flour-order.md'), sample);
  fs.writeFileSync(path.join(dir, 'pack.json'), manifest);
  fs.writeFileSync(path.join(dir, 'roles/baker-notes.md'), role);
  fs.writeFileSync(path.join(dir, 'roles/baker-notes.fr.md'), french);
  assert.deepEqual(checkPack(dir).findings, []);
  const broken = JSON.parse(manifest);
  broken.fr.rooms = { attic: 'Grenier' };
  fs.writeFileSync(path.join(dir, 'pack.json'), JSON.stringify(broken));
  assert.equal(checkPack(dir).ok, false);
});
