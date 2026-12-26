// The first visit of the installed game: the reception comes forward before the visit, once.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { prepareDemo } from '../src/demo-setup.js';
import { openPage } from '../scripts/testing-page.js';
import { setup, until } from '../scripts/testing.js';

test('at the first launch the reception asks, Escape leaves, the visit follows, and it does not come back', async (t) => {
  const { company } = setup(t);
  prepareDemo(company, 'en');
  const page = openPage(t, company);
  const keys = {};
  page.addEventListener = (type, listener) => { keys[type] = listener; };
  const real = globalThis.setTimeout;
  globalThis.setTimeout = (task, ms, ...rest) => {
    const timer = real(task, ms, ...rest);
    if (ms >= 1000) timer.unref();
    return timer;
  };
  Object.assign(globalThis, {
    window: { addEventListener() {} }, location: { search: '?flat' }, setInterval: () => 0,
    EventSource: class { addEventListener() {} },
  });
  const meta = page.createElement('meta');
  meta.setAttribute('name', 'app-name');
  meta.content = 'Office';
  page.body.append(meta);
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
  const title = () => box.desk.querySelector('.guide h3');
  await until(() => title(), { label: 'the reception' });
  assert.match(box.desk.querySelector('.guide .host').textContent, /Noor/);
  assert.equal(page.body.dataset.card, 'setup');
  assert.equal(page.activeElement, title());
  await new Promise((next) => { real(next, 1000); });
  assert.equal(box.overlay.firstChild, null, 'one thing at a time: no visit over the questions');

  keys.keydown({ key: 'Escape' });
  await until(() => company.state.settings.setup?.closed, { label: 'put off' });
  await until(() => box.overlay.firstChild && box.desk.querySelector('.slot h2'), { label: 'the visit' });
  keys.keydown({ key: 'Escape' });

  // From the settings, any time.
  const book = box.top.querySelector('[data-f="office"]');
  await book.click();
  await box.desk.querySelector('[data-f="tabsettings"]').click();
  await until(() => box.desk.querySelector('[data-f="openGuide"]'), { label: 'the settings' });
  assert.match(box.desk.textContent, /Access and tools/);
  await box.desk.querySelector('[data-f="openGuide"]').click();
  assert.equal(page.activeElement, title());
  keys.keydown({ key: 'Escape' });
  assert.equal(box.desk.querySelector('.guide'), null);
});
