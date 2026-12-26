// The whole page started as web/index.html lays it out, with the simple view: where the keyboard goes, what is said.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { changeSettings } from '../src/core/commands-world.js';
import { prepareDemo } from '../src/demo-setup.js';
import { openPage } from '../scripts/testing-page.js';
import { setup, until } from '../scripts/testing.js';

// What the page needs and a test process does not have. The long timers of passing messages must not hold it open.
function browser(page, live) {
  const real = globalThis.setTimeout;
  globalThis.setTimeout = (task, ms, ...rest) => {
    const timer = real(task, ms, ...rest);
    if (ms >= 1000) timer.unref();
    return timer;
  };
  Object.assign(globalThis, {
    window: { addEventListener() {} },
    location: { search: '?flat' },
    setInterval: () => 0,
    EventSource: class { addEventListener(type, listener) { live[type] = listener; } },
  });
  const meta = page.createElement('meta');
  meta.setAttribute('name', 'app-name');
  meta.content = 'Office';
  page.body.append(meta);
}

test('a sheet closed gives the keyboard back to what opened it, and what arrives is said once', async (t) => {
  const { company } = setup(t);
  prepareDemo(company, 'en');
  // Somebody who has been through the questions of the reception: the first visit is in test/guide-first.test.js.
  changeSettings(company, { setup: { answered: [], closed: true, real: false } });
  const page = openPage(t, company);
  const live = {};
  const keys = {};
  page.addEventListener = (type, listener) => { keys[type] = listener; };
  browser(page, live);
  const html = fs.readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  const box = Object.fromEntries(['top', 'stage', 'desk', 'composer', 'toasts', 'said', 'overlay'].map((id) => [id, page.box(id)]));
  for (const id of ['keys', 'view', 'flat']) {
    assert.ok(html.includes(`id="${id}"`), id);
    const inside = page.createElement('div');
    inside.setAttribute('id', id);
    box.stage.append(inside);
  }
  const { ready } = await import('../web/app.js');
  await ready;
  await until(() => box.desk.querySelector('.slot h2') && box.overlay.firstChild, { label: 'the page' });
  const escape = () => keys.keydown({ key: 'Escape' });
  const title = () => box.desk.querySelector('.slot h2');

  // The visit ends on what to do now.
  escape();
  assert.equal(page.activeElement, title());

  const officeBook = box.top.querySelector('[data-f="office"]');
  officeBook.focus();
  await officeBook.click();
  assert.equal(page.activeElement, box.desk.querySelector('[aria-selected="true"]'), 'into the book, on its open tab');
  escape();
  assert.equal(page.activeElement, box.top.querySelector('[data-f="office"]'), 'and out, on the button that opened it');

  // Someone, from the list of the office.
  const employee = company.state.employees[1];
  const person = () => page.getElementById('flat').querySelector(`[data-f="f${employee.id}"]`);
  person().focus();
  await person().click();
  assert.equal(page.activeElement, box.desk.querySelector('.person-panel h2'));
  await box.desk.querySelector('[data-f="back"]').click();
  assert.equal(page.activeElement, person());

  // A question arrives while the page is open.
  assert.equal(box.said.children.length, 0, 'nothing is said of what was there already');
  const state = JSON.parse(JSON.stringify(company.view()));
  const mission = state.missions[0];
  mission.status = 'question';
  state.questions.push({ id: 'q9', missionId: mission.id, employeeId: mission.employeeId, level: 'boss', answer: null, text: 'Which one?', options: ['A', 'B'], askedAt: '2026-01-01' });
  state.seq += 1;
  live.change({ data: JSON.stringify({ state }) });
  await until(() => box.said.children.length, { label: 'the news' });
  live.change({ data: JSON.stringify({ state: { ...state, seq: state.seq + 1 } }) });
  await new Promise((next) => { setImmediate(next); });
  const who = state.employees.find((e) => e.id === mission.employeeId);
  assert.deepEqual(box.said.children.map((line) => line.textContent), [`${who.name} has a question: ${mission.title}.`]);
});
