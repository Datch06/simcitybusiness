// The sheets of know-how in the office book, and their absence from the page that only plays the demonstration.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { changeSettings } from '../src/core/commands-world.js';
import { prepareDemo } from '../src/demo-setup.js';
import { loadSkills } from '../src/skills.js';
import { createSkills } from '../web/hud/skills.js';
import { setLocale } from '../web/hud/i18n.js';
import { buildWeb } from '../scripts/build-web.js';
import { openPage } from '../scripts/testing-page.js';
import { setup, tempDir, until } from '../scripts/testing.js';

test('the office book lists the sheets, says who has them, and turns one off', async (t) => {
  const { company } = setup(t);
  prepareDemo(company, 'en');
  const page = openPage(t, company);
  await setLocale('en');
  const box = page.box('book');
  let panel;
  const draw = () => box.replaceChildren(...panel.draw({ state: company.view() }).filter(Boolean));
  panel = createSkills({
    fail: (error) => { throw error; },
    save: async (method, route, body) => { changeSettings(company, body); return { ok: true }; },
  }, () => draw());
  draw();
  await until(() => box.querySelectorAll('li').length === loadSkills().length, { label: 'the list' });
  const writer = company.state.employees.find((e) => e.roleId === 'writer');
  assert.ok(box.textContent.includes('The whole team knows it.'));
  assert.ok(box.textContent.includes(writer.name), 'who is closest to a sheet');

  const tick = box.querySelector('[data-f="skill-translate"]');
  tick.checked = false;
  await tick.fire('change');
  assert.deepEqual(company.state.settings.skillsOff, ['translate']);
  await until(() => box.textContent.includes('Turned off: no job receives it.'), { label: 'the list again' });
});

test('the page that only plays the demonstration carries no sheet', (t) => {
  const out = path.join(tempDir(t), 'site');
  const { game } = buildWeb({ out, repo: '', site: '' });
  assert.ok(game.includes('play/no-skills.js'));
  assert.ok(!game.includes('src/skills.js') && !game.includes('web/hud/skills.js'));
});
