// The office is there when it has drawn a picture, not when it was built. An empty sky was seen twice on a loaded
// computer, its cause unknown: the simple view stands in, and the office takes its place back if it ends by drawing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { changeSettings } from '../src/core/commands-world.js';
import { prepareDemo } from '../src/demo-setup.js';
import { openPage } from '../scripts/testing-page.js';
import { setup, until } from '../scripts/testing.js';

const FAKE = pathToFileURL(fileURLToPath(new URL('../scripts/fake-scene.js', import.meta.url))).href;
register(`data:text/javascript,${encodeURIComponent(`export const resolve = (name, context, next) => name === './scene/index.js'
  ? { url: ${JSON.stringify(FAKE)}, shortCircuit: true } : next(name, context);`)}`);

test('an office built is waited for until it draws, while the window is shown, and built again when asked', async (t) => {
  const { company } = setup(t);
  prepareDemo(company, 'en');
  changeSettings(company, { setup: { answered: [], closed: true, real: false } });
  const page = openPage(t, company);
  page.hidden = false;
  // The turns of the timer that waits for the picture, played by hand.
  const timers = new Map();
  let last = 0;
  const turns = (n) => { for (let i = 0; i < n; i += 1) for (const task of [...timers.values()]) task(); };
  const real = globalThis.setTimeout;
  globalThis.setTimeout = (task, ms, ...rest) => {
    const timer = real(task, ms, ...rest);
    if (ms >= 500) timer.unref();
    return timer;
  };
  Object.assign(globalThis, {
    window: { addEventListener() {} },
    location: { search: '' },
    setInterval: (task, ms) => { if (ms !== 500) return 0; last += 1; timers.set(last, task); return last; },
    clearInterval: (id) => timers.delete(id),
    EventSource: class { addEventListener() {} },
  });
  const meta = page.createElement('meta');
  meta.setAttribute('name', 'app-name');
  meta.content = 'Office';
  page.body.append(meta);
  const box = Object.fromEntries(['top', 'stage', 'desk', 'composer', 'toasts', 'said', 'overlay'].map((id) => [id, page.box(id)]));
  for (const id of ['keys', 'view', 'flat']) {
    const inside = page.createElement('div');
    inside.setAttribute('id', id);
    if (id === 'flat') inside.hidden = true;
    box.stage.append(inside);
  }
  const { built } = await import('../scripts/fake-scene.js');
  const view = page.getElementById('view');
  const flat = page.getElementById('flat');
  const button = () => flat.querySelector('[data-f="back3d"]');

  const { ready } = await import('../web/app.js');
  await ready;
  await until(() => built.length === 1 && timers.size === 1, { label: 'the office built' });
  assert.equal(flat.hidden, true);

  // A hidden window draws nothing, and nothing is made of it.
  page.hidden = true;
  turns(100);
  assert.equal(flat.hidden, true);
  page.hidden = false;
  turns(9);
  assert.equal(flat.hidden, true, 'not yet');
  turns(1);
  assert.equal(flat.hidden, false);
  assert.equal(view.hidden, false, 'the office stays behind, where it can still draw');
  assert.ok(flat.querySelector('.rooms'), 'the simple view');
  assert.equal(timers.size, 0);

  // The button throws the office that drew nothing away, and builds another one.
  await button().click();
  await until(() => built.length === 2 && timers.size === 1, { label: 'another office' });
  assert.equal(built[0].disposed, true);
  assert.equal(flat.hidden, true);
  built[1].draw();
  assert.equal(timers.size, 0, 'nothing is waited for any more');
  turns(100);
  assert.equal(flat.hidden, true);

  // And one that was late, and draws in the end, takes its place without being built again.
  built[1].options.onSlow();
  await until(() => built.length === 3 && timers.size === 1, { label: 'the lighter office' });
  turns(10);
  assert.equal(flat.hidden, false);
  built[2].draw();
  assert.equal(flat.hidden, true);
  assert.equal(built[2].disposed, false);
});
