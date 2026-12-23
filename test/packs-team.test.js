import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMission, decideDelivery } from '../src/core/commands-missions.js';
import { addPack, dropPack, inspectPack } from '../src/core/commands-packs.js';
import { foundCompany, hire } from '../src/core/commands-world.js';
import { jobIdeas, shippedPacks } from '../src/core/options.js';
import { replay } from '../src/core/reducer.js';
import { checkPack } from '../src/packs/install.js';
import { demoAt, grow, setup, tempDir, until } from '../scripts/testing.js';

const root = fileURLToPath(new URL('../packs/', import.meta.url));
const folder = (id) => path.join(root, id);
const shipped = fs.readdirSync(root);

function founded(t, { level = 2, locale = 'en', ...options } = {}) {
  const game = setup(t, options);
  foundCompany(game.company, { name: 'Test', locale });
  grow(game.company, { level });
  return game;
}

test('a team arrives with its office, for free, with the faces of its card', (t) => {
  const { company } = founded(t);
  const card = shippedPacks(company).find((p) => p.id === 'small-restaurant');
  assert.deepEqual(card.office, { needed: 1, free: 1, nextLevel: null });
  const { coins } = company.state.company;
  const { roomId } = addPack(company, { path: card.path, openRooms: true, addRounds: true });
  const room = company.state.rooms.find((r) => r.id === roomId);
  assert.deepEqual([room.name, room.theme], [card.room.name, 'kitchen']);
  const team = company.state.employees.filter((e) => e.roomId === roomId);
  assert.deepEqual(team.map((e) => [e.name, e.title, e.look.seed]), card.team.map((r) => [r.person, r.title, r.look.seed]));
  assert.deepEqual(team.map((e) => e.isChief), [true, false, false]);
  assert.equal(company.state.company.coins, coins);
  assert.equal(company.state.private.stats.hires, 0, 'the first hire is still the cheap one');
  const [round] = company.state.rounds;
  assert.deepEqual([round.active, team.some((e) => e.id === round.employeeId)], [false, true]);
  // Nobody comes twice.
  addPack(company, { path: card.path, openRooms: true, addRounds: true });
  assert.equal(company.state.employees.length, 9 + 3);
  const lines = fs.readFileSync(path.join(company.dir, 'events.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(replay(lines), company.state);
});

test('a role somebody already holds is not doubled, a name already taken is changed', (t) => {
  const { company } = founded(t);
  addPack(company, { path: folder('small-restaurant') });
  assert.equal(company.state.employees.length, 9, 'without an office the roles come alone');
  hire(company, { roleId: 'daily-menu', roomId: 'studio', name: 'Lila' });
  const { roomId } = addPack(company, { path: folder('small-restaurant'), openRooms: true });
  const team = company.state.employees.filter((e) => e.roomId === roomId);
  assert.deepEqual(team.map((e) => e.roleId), ['kitchen-orders', 'guest-replies']);
  assert.equal(new Set(company.state.employees.map((e) => e.name)).size, company.state.employees.length);
});

test('the four packs that come with the game are complete, in both languages', () => {
  const people = [];
  assert.equal(shipped.length, 4);
  for (const id of shipped) {
    const { manifest, roles, samples } = checkPack(folder(id));
    assert.ok(manifest.about && manifest.fr.about && manifest.fr.name, id);
    assert.ok(manifest.rooms.every((r) => r.theme && manifest.fr.rooms[r.id]), id);
    assert.equal(roles.length, 3, id);
    for (const role of roles) {
      people.push(role.person);
      assert.ok(role.fr.title && role.fr.description && role.fr.instructions, role.id);
      assert.ok(samples.some((s) => s.roleId === role.id), `${role.id} has something to show`);
    }
    assert.equal(samples.filter((s) => s.flaw).length, 1, `${id}: one example in three hides a mistake`);
    for (const sample of samples) {
      assert.ok(sample.fr.title && sample.fr.brief && sample.fr.summary && sample.fr.body, sample.id);
      assert.equal(Boolean(sample.flaw), Boolean(sample.fr.flaw && sample.fr.right && sample.fr.wrong), sample.id);
      for (const { file, body } of [sample, { file: sample.file, ...sample.fr }]) {
        if (file.endsWith('.csv')) assert.equal(new Set(body.split('\n').map((l) => l.split(',').length)).size, 1, sample.id);
      }
    }
  }
  assert.equal(new Set(people).size, people.length, 'twelve different people');
});

test('nothing sent to the page says which example hides a mistake', (t) => {
  const { company } = founded(t, { locale: 'fr' });
  addPack(company, { path: folder('small-shop') });
  for (const answer of [shippedPacks(company), jobIdeas(company), ...shipped.map((id) => inspectPack(company, { path: folder(id) }).samples)]) {
    assert.doesNotMatch(JSON.stringify(answer), /"(flaw|wrong|right)"/);
  }
});

test('the examples of a pack become jobs once it is installed, and leave with it', async (t) => {
  for (const locale of ['en', 'fr']) {
    const { company, runner } = founded(t, { locale, engine: demoAt(1000) });
    runner.start();
    const card = shippedPacks(company).find((p) => p.id === 'building-trades');
    const wanted = card.samples[0];
    const listed = () => jobIdeas(company).some((i) => i.title === wanted.title);
    assert.equal(listed(), false);
    const { roomId } = addPack(company, { path: card.path, openRooms: true });
    assert.equal(listed(), true);
    const who = company.state.employees.find((e) => e.roomId === roomId && e.roleId === wanted.roleId);
    const { id } = createMission(company, { title: wanted.title, brief: wanted.brief, employeeId: who.id });
    const handed = (version) => until(() => company.state.deliveries.find((d) => d.missionId === id && d.version === version), { label: `version ${version}` });
    const read = () => fs.readFileSync(path.join(company.dir, 'missions', id, wanted.file), 'utf8').trim();
    const { flaw, right, wrong } = { ...checkPack(card.path).samples[0], ...(locale === 'fr' && checkPack(card.path).samples[0].fr) };
    const first = await handed(1);
    assert.equal(read(), wanted.body.replace(right, wrong));
    decideDelivery(company, first.id, { version: 1, seal: first.seal, decision: 'fix', note: 'Read my request again' });
    assert.equal(company.view().deliveries.find((d) => d.id === first.id).flaw, flaw);
    await handed(2);
    assert.equal(read(), wanted.body);
    dropPack(company, 'building-trades');
    assert.equal(listed(), false);
  }
});

test('examples, rooms and presentation of a pack are checked strictly', (t) => {
  const file = 'samples/thursday-menu.md';
  const good = fs.readFileSync(path.join(folder('small-restaurant'), file), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(folder('small-restaurant'), 'pack.json'), 'utf8'));
  const refused = [
    [good.replace('role: daily-menu', 'role: nobody-here')],
    [good.replace('file: menu.md', 'file: ../menu.md')],
    [good.replace('file: menu.md', 'file: menu.html')],
    [good.replace(/^flaw: .*\n/m, '')],
    [good.replace(/^right: .*$/m, 'right: Something else')],
    [good.replace(/^summary: .*\n/m, '')],
    [good.replace(/^title: /m, 'secret: ')],
    [good, { about: 'x'.repeat(201) }],
    [good, { rooms: [{ ...manifest.rooms[0], theme: 'castle' }] }],
    [good, { samples: ['../thursday-menu.md'] }],
    [good, { fr: { about: 7 } }],
  ];
  const checked = ([sample, change = {}]) => {
    const dir = tempDir(t);
    fs.cpSync(folder('small-restaurant'), dir, { recursive: true });
    fs.writeFileSync(path.join(dir, file), sample);
    fs.writeFileSync(path.join(dir, 'pack.json'), JSON.stringify({ ...manifest, ...change }));
    return checkPack(dir).ok;
  };
  assert.equal(checked([good]), true);
  for (const [i, attempt] of refused.entries()) assert.equal(checked(attempt), false, `attempt ${i}`);
});
