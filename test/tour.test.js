import assert from 'node:assert/strict';
import test from 'node:test';
import { openPage } from '../scripts/testing-page.js';
import { startTour } from '../web/hud/tour.js';

// The office as the visit sees it: the scene, the desk, and on it the goal or the sheet of somebody.
function office(t) {
  const page = openPage(t, null);
  const [stage, desk, overlay] = [page.box('stage'), page.box('desk'), page.box('overlay')];
  const node = (tag, name, ...inside) => {
    const made = page.createElement(tag);
    if (name) made.className = name;
    made.append(...inside);
    return made;
  };
  const goal = node('section', 'goal');
  const sheet = node('div', 'person-panel', node('h2'));
  const queue = node('section', 'queue', goal);
  desk.append(queue);
  const next = () => overlay.querySelector('.primary').click();
  return { page, stage, desk, overlay, goal, sheet, queue, next };
}

test('a sheet opened during the visit is left before the next bubble', async (t) => {
  const { stage, desk, overlay, goal, sheet, queue, next } = office(t);
  startTour(overlay, () => desk.replaceChildren(queue));
  assert.ok(stage.classList.contains('spot'));
  desk.replaceChildren(sheet);
  await next();
  assert.equal(desk.firstChild, queue);
  assert.ok(desk.classList.contains('spot'));
  desk.replaceChildren(sheet);
  await next();
  assert.ok(goal.classList.contains('spot'), 'the goal is shown, not the sheet');
});

test('a bubble about something that is not there is passed over, without an error', async (t) => {
  const { page, desk, overlay, sheet, next } = office(t);
  startTour(overlay);
  await next();
  desk.replaceChildren(sheet);
  await next();
  assert.equal(overlay.firstChild, null);
  assert.equal(desk.classList.contains('spot'), false);
  assert.equal(page.activeElement, sheet.firstChild, 'the keyboard is on what is on screen');
});
