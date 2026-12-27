// Playing with the keyboard and a screen reader. No browser here: a page made of almost nothing, and the real panels.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { prepareDemo } from '../src/demo-setup.js';
import { createComposer } from '../web/hud/composer.js';
import { createDrawer } from '../web/hud/drawer.js';
import { createFlat } from '../web/hud/flat.js';
import { bookmark, toDesk } from '../web/hud/focus.js';
import { setLocale } from '../web/hud/i18n.js';
import { currentItem, waiting } from '../web/hud/model.js';
import { createPerson } from '../web/hud/person.js';
import { createQueue } from '../web/hud/queue.js';
import { createSaid, news } from '../web/hud/said.js';
import { openPage } from '../scripts/testing-page.js';
import { setup, until } from '../scripts/testing.js';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

// The demonstration as a newcomer finds it, in a page laid out like web/index.html.
async function office(t, locale = 'en') {
  const { company } = setup(t);
  prepareDemo(company, locale);
  const page = openPage(t, company);
  await setLocale(locale);
  const [top, stage, desk, composer] = ['top', 'stage', 'desk', 'composer'].map((id) => page.box(id));
  const state = JSON.parse(JSON.stringify(company.view()));
  const told = [];
  const done = [];
  const actions = new Proxy({ say: (text) => told.push(text) }, { get: (own, name) => own[name] ?? ((...args) => done.push([name, ...args])) });
  return { page, state, top, stage, desk, composer, actions, told, done, locale };
}

const context = ({ state, locale }, view = { mode: 'queue', personId: null }) => {
  const items = waiting(state);
  return { state, view, items, entry: currentItem(items, null), locale };
};

// A finished piece waiting on the desk.
function handIn(state, id = '1') {
  const mission = state.missions[0];
  Object.assign(mission, { id: `m${id}`, status: 'review', deliveryId: `d${id}` });
  state.deliveries = [{ id: `d${id}`, missionId: mission.id, employeeId: mission.employeeId, version: 1, decision: null, submittedAt: '2026-01-01', summary: 'done', files: [], seal: `seal${id}` }];
}

const press = (box, name) => box.querySelector(`[data-f="${name}"]`);

test('the keyboard goes back to the control that opened a sheet, even drawn again, else to the desk', async (t) => {
  const { page, top, desk } = await office(t);
  const slot = page.createElement('div');
  slot.setAttribute('class', 'slot');
  const title = page.createElement('h2');
  slot.append(title);
  desk.append(slot);
  const button = () => {
    const node = page.createElement('button');
    node.setAttribute('data-f', 'office');
    return node;
  };
  top.append(button());
  top.firstChild.focus();
  const back = bookmark();
  title.focus();
  back();
  assert.equal(page.activeElement, top.firstChild);
  top.replaceChildren(button());
  title.focus();
  back();
  assert.equal(page.activeElement, top.firstChild, 'the same control, drawn again');
  top.replaceChildren();
  back();
  assert.equal(page.activeElement, title);
  // Nothing had the keyboard: the card on the desk takes it.
  page.focused = null;
  bookmark()();
  assert.equal(page.activeElement, title);
  page.focused = null;
  toDesk();
  assert.equal(page.activeElement, title);
});

test('a new card takes the keyboard, and giving up a choice brings it back to the button that asked', async (t) => {
  const game = await office(t);
  const { page, state, desk, actions } = game;
  handIn(state);
  const queue = createQueue(actions);
  desk.append(queue.el);
  queue.update(context(game));

  for (const choice of ['fix', 'drop']) {
    press(desk, choice).focus();
    await press(desk, choice).click();
    await desk.querySelectorAll('button').find((b) => b.textContent === 'Cancel').click();
    assert.equal(page.activeElement, press(desk, choice), choice);
  }

  // Full screen folded and unfolded: the button stays the same stop, and nothing hidden behind can be reached.
  await press(desk, 'full').click();
  assert.deepEqual(['top', 'stage', 'composer'].map((id) => game[id].inert), [true, true, true]);
  press(desk, 'full').focus();
  queue.update(context(game));
  assert.equal(page.activeElement, press(desk, 'full'), 'a redraw keeps the keyboard where it was');
  assert.equal(queue.closeFull(), true);
  assert.deepEqual(['top', 'stage', 'composer'].map((id) => game[id].inert), [false, false, false]);

  press(desk, 'approve').focus();
  handIn(state, '2');
  queue.update(context(game));
  assert.equal(page.activeElement, desk.querySelector('.card h2'));
});

test('a box closed by the player, or a notice gone, never leaves the keyboard nowhere', async (t) => {
  const game = await office(t);
  const { page, state, desk, actions, told } = game;
  const queue = createQueue(actions);
  desk.append(queue.el);
  queue.update(context(game));
  const title = () => desk.querySelector('.slot h2');

  queue.levelUp(2);
  press(desk, 'levelok').focus();
  await press(desk, 'levelok').click();
  assert.equal(page.activeElement, title());

  queue.tell({ kind: 'approved', title: 'The note', coins: 0 });
  const close = desk.querySelectorAll('button').find((b) => b.getAttribute('aria-label') === 'Close');
  close.focus();
  await close.click();
  assert.equal(page.activeElement, title());

  Object.assign(state.settings, { engine: 'api' });
  state.pause = { reason: 'network' };
  queue.update(context(game));
  queue.update(context(game));
  press(desk, 'resume').focus();
  state.pause = null;
  queue.update(context(game));
  assert.equal(page.activeElement, title());

  assert.deepEqual(told, [
    'Level 2! A free plot. Room for an office, or for a ready-made team from the packs. You can also hire an editor.',
    'Approved! The note.',
    'Real work is paused. The AI service cannot be reached. Check your internet connection.',
  ], 'each said once');
});

test('the tabs of the office book are one stop, and the arrows go from one to the next', async (t) => {
  const game = await office(t);
  const { page, desk, actions } = game;
  const drawer = createDrawer(actions);
  desk.append(drawer.el);
  actions.refresh = () => drawer.update(context(game));
  drawer.open('goals');
  const chosen = () => desk.querySelector('[aria-selected="true"]');
  const stops = () => desk.querySelectorAll('[role="tab"]').filter((b) => b.getAttribute('tabindex') === '0');
  chosen().focus();
  const moves = [['ArrowRight', 'tabdecor'], ['ArrowLeft', 'tabgoals'], ['Home', 'tabjournal'], ['ArrowLeft', 'tabsettings'], ['ArrowRight', 'tabjournal'], ['End', 'tabsettings']];
  for (const [key, tab] of moves) {
    const { event } = chosen().fire('keydown', { key });
    assert.equal(event.defaultPrevented, true, key);
    assert.equal(chosen().dataset.f, tab, key);
    assert.equal(page.activeElement, chosen(), key);
    assert.deepEqual(stops(), [chosen()]);
  }
  assert.equal(chosen().fire('keydown', { key: 'Tab' }).event.defaultPrevented, undefined, 'the Tab key goes on its way');
});

test('asking before a removal puts the keyboard on the way out, and back afterwards', async (t) => {
  const game = await office(t);
  const { page, state, desk, actions } = game;
  state.rounds = [{ id: 'n1', title: 'Weekly note', brief: '', employeeId: state.employees[1].id, days: ['mon'], at: '09:00', active: true }];
  const drawer = createDrawer(actions);
  desk.append(drawer.el);
  actions.refresh = () => drawer.update(context(game));
  drawer.open('rounds');
  press(desk, 'delete-n1').focus();
  await press(desk, 'delete-n1').click();
  assert.equal(page.activeElement, press(desk, 'keep-n1'));
  assert.equal(drawer.escape(), true);
  assert.equal(page.activeElement, press(desk, 'delete-n1'));
});

// What a screen reader would call a control.
const nameOf = (node, root) => node.getAttribute('aria-label') || node.textContent.trim()
  || root.querySelectorAll('label').find((l) => l.getAttribute('for') === node.id)?.textContent || node.closest('label')?.textContent;

test('every control of every panel has a name, in both languages', async (t) => {
  for (const locale of ['en', 'fr']) {
    const game = await office(t, locale);
    const { page, state, desk, composer, actions } = game;
    handIn(state);
    state.rules = [{ id: 'r1', text: 'Short answers' }];
    const nameless = [];
    const check = (where) => {
      for (const node of page.body.querySelectorAll('button, input, select, textarea, progress, meter')) {
        if (!node.closest('[hidden]') && !nameOf(node, page.body)) nameless.push(`${locale} ${where}: ${node.tag} ${node.dataset.f ?? node.getAttribute('class')}`);
      }
    };
    createComposer(composer, actions).update(context(game));
    const queue = createQueue(actions);
    desk.append(queue.el);
    queue.update(context(game));
    check('card');
    const drawer = createDrawer(actions);
    desk.replaceChildren(drawer.el);
    actions.refresh = () => drawer.update(context(game));
    for (const tab of ['journal', 'work', 'team', 'rounds', 'goals', 'decor', 'packs', 'rules', 'settings']) {
      drawer.open(tab, {});
      // Lists only the game knows come a moment later.
      await new Promise((next) => { setTimeout(next, 30); });
      check(tab);
    }
    const person = createPerson(actions);
    desk.replaceChildren(person.el);
    person.update(context(game, { mode: 'person', personId: state.employees[1].id }));
    check('person');
    assert.deepEqual(nameless, []);
  }
});

test('a job whose next step costs more than a whole day leads to the settings, and goes on once the limit is higher', async (t) => {
  const game = await office(t);
  const { state, desk, actions, done } = game;
  Object.assign(state.missions[0], { status: 'failed', error: 'over_day', needsYou: true, needUsd: 3.2, engine: 'api' });
  state.settings.dailyBudgetUsd = 2;
  const queue = createQueue(actions);
  desk.append(queue.el);
  queue.update(context(game));
  assert.match(desk.textContent, /up to \$3\.20.*\$2\.00/);
  assert.equal(press(desk, 'goOn'), null, 'it would stop at the same place');
  await press(desk, 'settings').click();
  assert.deepEqual(done.at(-1), ['openBook', 'settings']);
  assert.ok(press(desk, 'reword') && press(desk, 'drop'));

  state.settings.dailyBudgetUsd = 4;
  queue.update(context(game));
  assert.equal(press(desk, 'settings'), null);
  await press(desk, 'goOn').click();
  assert.deepEqual(done.at(-1), ['retry', state.missions[0].id, 0]);
});

test('beside the 3D office, everyone in it and every room to fill is a button', async (t) => {
  const game = await office(t);
  const { state, stage, actions, done } = game;
  createFlat(stage, actions)(context(game));
  for (const employee of state.employees) assert.ok(press(stage, `f${employee.id}`), employee.name);
  for (const room of state.rooms.filter((r) => r.kind === 'office')) assert.ok(press(stage, `h${room.id}`), room.name);
  await press(stage, `f${state.employees[1].id}`).click();
  assert.deepEqual(done, [['openPerson', state.employees[1].id]]);
  assert.match(read('web/index.html'), /<main id="stage">\s*<nav id="keys">/);
  assert.match(read('web/app.js'), /createFlat\(\$\('keys'\), actions\)/);
  const css = read('web/hud/style.css');
  assert.match(css, /#keys:not\(:focus-within\) \{[^}]*clip-path: inset\(50%\)/, 'out of sight, not out of reach');
  assert.doesNotMatch(css, /#keys[^{]*\{[^}]*(display: none|visibility)/);
});

test('what happens is added to a calm live region, in the words of the player', async (t) => {
  const item = { employee: { name: 'Lea' }, mission: { title: 'The menu' } };
  const sentences = {
    en: ['Lea has a question: The menu.', 'Lea has finished: The menu.', 'The menu: stopped, it needs you.'],
    fr: ['Lea a une question : The menu.', 'Lea a terminé : The menu.', 'The menu : à l’arrêt, à toi de voir.'],
  };
  for (const locale of ['en', 'fr']) {
    const { page } = await office(t, locale);
    // In French, a space that cannot break stands before the colon.
    const heard = ['question', 'delivery', 'trouble'].map((type) => news({ ...item, type }).replaceAll(' ', ' '));
    assert.deepEqual(heard, sentences[locale]);
    const box = page.box('said');
    const say = createSaid(box, 20);
    say('one');
    say('two');
    assert.deepEqual(box.children.map((line) => line.textContent), ['one', 'two']);
    await until(() => !box.children.length, { label: 'the old words leaving' });
  }
  await setLocale('en');
  assert.match(read('web/index.html'), /<div id="said" class="sr" role="status" aria-live="polite">/);
  assert.match(read('web/app.js'), /say\(told\.map\(news\)/);
  // Only a disk that refuses to write and an answer to what the player just did may cut in.
  assert.doesNotMatch(read('web/hud/pause.js'), /alert/);
});

test('a job sent from the keyboard, or a name taken off, leaves the keyboard in the box', async (t) => {
  const game = await office(t);
  const { page, state, composer, actions } = game;
  actions.create = async () => true;
  const box = createComposer(composer, actions);
  box.update(context(game));
  const input = composer.querySelector('textarea');
  box.giveTo(state.employees[1].id);
  const chip = composer.querySelector('.chip');
  chip.focus();
  await chip.click();
  assert.equal(page.activeElement, input);

  Object.assign(input, { scrollHeight: 40, offsetHeight: 40, clientHeight: 40, value: 'A note' });
  const send = press(composer, 'send');
  send.disabled = false;
  send.matches = () => true;
  send.focus();
  input.form.fire('submit');
  await until(() => input.value === '', { label: 'the job sent' });
  assert.equal(page.activeElement, input);
});
