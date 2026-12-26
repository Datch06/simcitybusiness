// A company opened from the welcome screen: the name just given is not asked again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from '../scripts/testing-page.js';
import { setup, until } from '../scripts/testing.js';

test('the name typed to open the company counts as answered', async (t) => {
  const { company } = setup(t);
  const page = openPage(t, company);
  let reloaded = false;
  Object.assign(globalThis, {
    window: { addEventListener() {} }, location: { search: '', reload: () => { reloaded = true; } },
  });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'en' } });
  page.addEventListener = () => {};
  const overlay = page.box('overlay');
  const { ready } = await import('../web/app.js');
  await ready;
  await until(() => overlay.querySelector('form'), { label: 'the welcome screen' });
  overlay.querySelector('input').value = 'Bread & Co';
  await overlay.querySelector('form').fire('submit');
  await until(() => reloaded, { label: 'the reload' });
  assert.equal(company.state.company.name, 'Bread & Co');
  assert.deepEqual(company.state.settings.setup, { answered: ['name'], closed: false, real: false });
});
