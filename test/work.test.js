// What was approved stays within reach: opened and saved from the box that says so, from the page of whoever did it, and from the book.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMission, decideDelivery } from '../src/core/commands-missions.js';
import { foundCompany } from '../src/core/commands-world.js';
import { createDrawer } from '../web/hud/drawer.js';
import { setLocale } from '../web/hud/i18n.js';
import { currentItem, waiting } from '../web/hud/model.js';
import { createPerson } from '../web/hud/person.js';
import { createResult } from '../web/hud/result.js';
import { createPiece } from '../web/hud/piece.js';
import { deliveryCard } from '../web/hud/queue.js';
import { listFiles, readText } from '../src/engines/api/files.js';
import { openPage } from '../scripts/testing-page.js';
import { setup, until } from '../scripts/testing.js';

const press = (box, name) => box.querySelector(`[data-f="${name}"]`);

// Jobs done for good by the real game, and the panels of the page over it.
async function office(t, titles) {
  const { company, runner } = setup(t);
  foundCompany(company, { name: 'Test' });
  runner.start();
  for (const title of titles) {
    const { id } = createMission(company, { title, employeeId: 'e3' });
    const piece = await until(() => company.state.deliveries.find((d) => d.missionId === id), { label: title });
    decideDelivery(company, piece.id, { version: piece.version, seal: piece.seal, decision: 'approve' });
  }
  const page = openPage(t, company);
  await setLocale('en');
  const desk = page.box('desk');
  const saved = [];
  const { createElement } = page;
  page.createElement = (tag) => Object.assign(createElement(tag), tag === 'a' && { click() { saved.push(this.attrs.download); } });
  t.mock.method(URL, 'createObjectURL', () => 'blob:1');
  t.mock.method(URL, 'revokeObjectURL', () => {});
  const state = () => JSON.parse(JSON.stringify(company.view()));
  const context = (view = {}) => {
    const now = state();
    const items = waiting(now);
    return { state: now, view: { mode: 'drawer', personId: null, ...view }, items, entry: currentItem(items, null), locale: 'en' };
  };
  const opened = [];
  const actions = new Proxy({ say() {}, openWork: (id) => opened.push(id) }, { get: (own, name) => own[name] ?? (() => {}) });
  return { company, page, desk, saved, context, actions, opened };
}

test('the book keeps all that was approved: read again, saved, and Escape goes back one step at a time', async (t) => {
  const { company, page, desk, saved, context, actions } = await office(t, ['First poster', 'Second poster']);
  const drawer = createDrawer(actions);
  desk.append(drawer.el);
  actions.refresh = () => drawer.update(context());
  drawer.open('work', {});
  const [first, second] = company.state.deliveries;
  const titles = () => desk.querySelectorAll('.work li b').map((b) => b.textContent);
  assert.deepEqual(titles().toSorted(), ['First poster', 'Second poster']);

  // Whoever did it has left: the work stays.
  company.emit('employee.left', { id: 'e3' });
  actions.refresh();
  assert.equal(titles().length, 2);

  await press(desk, `work${first.id}`).click();
  assert.equal(page.activeElement.textContent, 'First poster', 'the keyboard is on the title of the piece');
  await until(() => desk.querySelector('.doc'), { label: 'the piece' });
  assert.match(desk.querySelector('.doc').textContent, /First poster/);
  await press(desk, 'save0').click();
  assert.deepEqual(saved, ['result.md']);

  // News of the office does not close what is being read.
  const reading = desk.querySelector('.piece');
  company.emit('company.renamed', { name: 'Other' });
  actions.refresh();
  assert.equal(desk.querySelector('.piece'), reading);

  assert.equal(drawer.escape(), true, 'back to the list');
  assert.equal(page.activeElement, press(desk, `work${first.id}`), 'on the line it was opened from');
  assert.equal(drawer.escape(), false, 'and only then out of the book');

  // Opened from elsewhere: straight on the piece.
  drawer.open('work', { id: second.id });
  assert.equal(press(desk, 'workTitle').textContent, 'Second poster');
  await until(() => desk.querySelector('.doc'), { label: 'the second piece' });
  // Its file has gone from the disk: said, and the page holds.
  fs.rmSync(path.join(company.dir, 'missions', second.missionId, 'result.md'));
  drawer.reset();
  drawer.open('work', { id: second.id });
  await until(() => desk.querySelector('.file .warning'), { label: 'the missing file' });
});

test('an empty book says what will be kept there', async (t) => {
  const { desk, context, actions } = await office(t, []);
  const drawer = createDrawer(actions);
  desk.append(drawer.el);
  actions.refresh = () => drawer.update(context());
  drawer.open('work', {});
  assert.match(desk.textContent, /Nothing approved yet/);
});

test('the box of a decision and the page of an employee lead to the piece', async (t) => {
  const { company, desk, context, actions, opened } = await office(t, ['A poster']);
  const [piece] = company.state.deliveries;
  const box = createResult(actions);
  desk.append(box.el);
  const employee = company.state.employees.find((e) => e.id === 'e3');
  box.show({ kind: 'approved', id: piece.id, title: 'A poster', employee, room: company.state.rooms[0] });
  await press(desk, 'openWork').click();
  // A mistake found by the boss is not kept: there is nothing to open.
  box.show({ kind: 'spotted', id: false, title: 'A poster', employee, room: company.state.rooms[0], flaw: 'The price is wrong.' });
  assert.equal(press(desk, 'openWork'), null);
  box.close();

  const person = createPerson(actions);
  desk.replaceChildren(person.el);
  person.update(context({ mode: 'person', personId: 'e3' }));
  await press(desk, `past${piece.missionId}`).click();
  assert.deepEqual(opened, [piece.id, piece.id]);
});

test('after "Needs a fix", the version handed in before is kept and saved from the card, and is no part of the new one', async (t) => {
  const { company, runner } = setup(t);
  foundCompany(company, { name: 'Test' });
  runner.start();
  const { id } = createMission(company, { title: 'A poster', employeeId: 'e3' });
  const handed = (version) => until(() => company.state.deliveries.find((d) => d.missionId === id && d.version === version), { label: `version ${version}` });
  const first = await handed(1);
  const file = path.join(company.dir, 'missions', id, 'result.md');
  fs.appendFileSync(file, '\nTHE FIRST ONE\n');
  const before = fs.readFileSync(file, 'utf8');
  decideDelivery(company, first.id, { version: 1, seal: first.seal, decision: 'fix', note: 'Shorter' });
  const second = await handed(2);
  assert.notEqual(fs.readFileSync(file, 'utf8'), before, 'written over');
  assert.deepEqual(second.files.map((f) => f.path), first.files.map((f) => f.path), 'not handed in with the new one');
  assert.deepEqual(listFiles(path.join(company.dir, 'missions', id)).map((f) => f.path), ['result.md'], 'nor shown to the agent');
  assert.throws(() => readText(path.join(company.dir, 'missions', id), `.before/${first.id}/result.md`), /Refused/);

  const page = openPage(t, company);
  await setLocale('en');
  const desk = page.box('desk');
  const saved = [];
  const { createElement } = page;
  page.createElement = (tag) => Object.assign(createElement(tag), tag === 'a' && { click() { saved.push(this.attrs.download); } });
  const blobs = [];
  t.mock.method(URL, 'createObjectURL', (blob) => { blobs.push(blob); return 'blob:1'; });
  t.mock.method(URL, 'revokeObjectURL', () => {});
  const state = JSON.parse(JSON.stringify(company.view()));
  const entry = currentItem(waiting(state), null);
  const piece = createPiece(entry.data);
  desk.append(...deliveryCard(state, entry, {}, piece, () => {}).filter(Boolean));
  await piece.ready;
  blobs.length = 0;
  await press(desk, 'before0').click();
  await until(() => saved.length, { label: 'saved' });
  assert.deepEqual(saved, ['result.md']);
  assert.equal(await blobs.at(-1).text(), before);
  assert.match(desk.textContent, /Version before:/);
});
