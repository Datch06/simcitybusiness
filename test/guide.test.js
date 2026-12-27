// The questions of the reception: each one answered, passed, done again and taken back, by keyboard and on a phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { changeSettings, foundCompany } from '../src/core/commands-world.js';
import { removeKey, saveKey } from '../src/key-page.js';
import { createFolders } from '../src/folders.js';
import { findRoute } from '../src/server/routes.js';
import { openCompany } from '../src/core/company.js';
import { writeSave } from '../src/save-keeping.js';
import { openPage } from '../scripts/testing-page.js';
import { cleanup, setup, tempDir } from '../scripts/testing.js';
import { edition } from '../web/hud/api.js';
import { createGuide } from '../web/hud/guide.js';
import { setLocale } from '../web/hud/i18n.js';
import { followKeyboard } from '../web/hud/keyboard.js';
import { QUESTIONS, STEPS, stepState } from '../web/hud/steps.js';

delete process.env.ANTHROPIC_API_KEY;
// The shape of a real one: that is how a key pasted twice is known.
const FAKE_KEY = `sk-ant-${'fake'.repeat(8)}`;
const later = () => new Promise((next) => { setImmediate(next); });

// A company, the guide drawn as the page draws it, and a pretend computer for its folders.
async function reception(t, { locale = 'en', platform = 'linux', refuses = () => false } = {}) {
  // The long names, as the game records them: Windows gives its temporary folder by a short one (RUNNER~1).
  const base = fs.realpathSync.native(tempDir(t));
  const home = path.join(base, 'me');
  const data = path.join(base, 'data');
  const docs = path.join(home, 'Documents');
  for (const dir of [data, docs]) fs.mkdirSync(dir, { recursive: true });
  const peek = () => { if (refuses()) throw Object.assign(new Error('no'), { code: 'EPERM' }); };
  const folders = createFolders(data, { home, platform, peek });
  const { company } = setup(t, { dir: data, folders });
  foundCompany(company, { name: 'Test' });
  const page = openPage(t, company);
  const asked = [];
  const serve = globalThis.fetch;
  globalThis.fetch = async (target, options = {}) => {
    if (target !== '/api/privacy') return serve(target, options);
    asked.push(options.method);
    return { ok: true, json: async () => ({ ok: true }) };
  };
  await setLocale(locale);
  cleanup(t, () => setLocale('en'));
  let guide = null;
  let closed = 0;
  const update = () => guide.update({ state: company.view() });
  const actions = {
    say() {},
    fail(error) { throw error; },
    refresh: () => update(),
    sync: async () => update(),
    close() { closed += 1; },
    async save(method, route, body) {
      try {
        if (route === '/api/key') {
          if (method === 'POST') saveKey(company.dir, body);
          else removeKey(company);
        } else {
          const found = findRoute(method, route);
          found.run(company, body ?? {}, found.id);
        }
        update();
        return { ok: true };
      } catch (error) {
        return { ok: false, code: error.code };
      }
    },
  };
  guide = createGuide(actions);
  page.box('desk').append(guide.el);
  update();
  await later();

  const find = (name) => guide.el.querySelector(`[data-f="${name}"]`);
  const press = async (name) => {
    assert.ok(find(name), `no "${name}" to press: ${guide.el.textContent}`);
    await find(name).click();
    await later();
    await later();
  };
  const type = async (name, value) => {
    const input = find(name);
    input.value = value;
    await input.fire('input');
  };
  const submit = async (name) => {
    await find(name).closest('form').fire('submit');
    await later();
    await later();
  };
  const current = () => guide.el.querySelector('.question').dataset.step ?? 'end';
  const stateOf = (id) => find(`step-${id}`).querySelector('.state').getAttribute('class').split(' ')[1];
  return {
    company, page, guide, data, docs, home, asked, update, find, press, type, submit, current, stateOf,
    closed: () => closed, text: () => guide.el.textContent, settings: () => company.state.settings,
  };
}

test('the list is written in the code, and shows nothing of what is still to come', async (t) => {
  assert.deepEqual(QUESTIONS, ['mode', 'name', 'key', 'folders', 'cap']);
  assert.deepEqual(STEPS.filter((s) => s.later).map((s) => s.id), ['messages', 'video', 'browser']);
  for (const locale of ['en', 'fr']) {
    const it = await reception(t, { locale });
    assert.equal(it.guide.el.querySelector('.steps').children.length, QUESTIONS.length);
    for (const id of QUESTIONS) {
      await it.press(`step-${id}`);
      assert.equal(it.current(), id);
      // Every sentence is there: none shows as the name of its text.
      assert.doesNotMatch(it.text(), /\b(guide|keyfield|error|folders|settings|welcome|pause)\.\w/, `${locale} ${id}`);
    }
    assert.match(it.text(), locale === 'en' ? /To do/ : /À faire/);
    assert.doesNotMatch(it.text(), /messages|video|vidéo|browser|navigateur/i);
  }
});

test('before the choice, it is said that the demonstration is simulated and that real work is paid', async (t) => {
  for (const [locale, simulated, paid] of [['en', /simulated/, /is paid/], ['fr', /simulé/, /est payant/]]) {
    const it = await reception(t, { locale });
    assert.match(it.guide.el.querySelector('.question').textContent, simulated);
    assert.match(it.guide.el.querySelector('.question').textContent, paid);
  }
  // Only where the choice exists: the page in the browser says why there is none, and keeps to that.
  const { company } = setup(t);
  foundCompany(company, { name: 'Test' });
  const here = { realWork: true, keys: true, keyFromEnv: false };
  assert.deepEqual(stepState('mode', company.view(), here), { status: 'todo', why: 'guide.is.choice' });
  assert.deepEqual(stepState('mode', company.view(), { ...here, realWork: false }), { status: 'blocked', why: 'guide.why.page' });
  for (const locale of ['en', 'fr', 'de', 'es', 'it', 'pt-BR']) {
    assert.ok(JSON.parse(fs.readFileSync(new URL(`../web/i18n/${locale}.json`, import.meta.url), 'utf8'))['guide.is.choice'], locale);
  }
});

test('passing a question leaves it to do, and the last one leads back to the office', async (t) => {
  const it = await reception(t);
  // Nothing was chosen: no key, no folder and no limit are asked of who has not asked for real work.
  for (const id of ['mode', 'name']) {
    assert.equal(it.current(), id);
    await it.press('pass');
  }
  assert.equal(it.current(), 'end');
  assert.deepEqual(QUESTIONS.map(it.stateOf), QUESTIONS.map(() => 'todo'));
  assert.equal(it.settings().setup, null, 'nothing was answered');
  await it.press('finish');
  assert.equal(it.closed(), 1);
  // Opened again from the settings, it starts at the first one still to do.
  it.guide.open();
  assert.equal(it.current(), 'mode');
});

test('the key is asked of who wants real work, and of nobody else', async (t) => {
  const it = await reception(t);
  await it.press('tryDemo');
  await it.submit('keepName');
  assert.equal(it.current(), 'end');
  assert.match(it.guide.el.querySelector('.steps').textContent, /For real work.*For real work.*For real work/);
  // Taken from the list, the question is there all the same.
  await it.press('step-key');
  assert.ok(it.find('apiKey'));

  await it.press('step-mode');
  await it.press('wantReal');
  for (const id of QUESTIONS.slice(1)) {
    assert.equal(it.current(), id);
    await it.press('pass');
  }
  assert.equal(it.current(), 'end');
});

test('demonstration or real work: chosen, done again, taken back, and never paid without a yes', async (t) => {
  const it = await reception(t);
  await it.press('tryDemo');
  assert.equal(it.current(), 'name');
  assert.equal(it.stateOf('mode'), 'done');

  await it.press('step-mode');
  await it.press('wantReal');
  assert.equal(it.current(), 'name', 'without a key, the next questions come first');
  const line = () => it.find('step-mode').textContent;
  assert.match(line(), /Chosen, key missing/);
  assert.equal(it.settings().engine, 'demo');
  assert.equal(it.stateOf('mode'), 'todo');

  saveKey(it.data, { key: FAKE_KEY });
  await it.press('step-mode');
  assert.match(it.guide.el.querySelector('.confirm').textContent, /sent to Anthropic.*A job usually costs/);
  assert.equal(it.settings().engine, 'demo', 'told first');
  assert.match(line(), /Chosen, not confirmed/);
  await it.press('startReal');
  assert.equal(it.settings().engine, 'api');
  assert.equal(it.stateOf('mode'), 'done');

  await it.press('step-mode');
  await it.press('undo');
  assert.equal(it.settings().engine, 'demo');
  assert.equal(it.stateOf('mode'), 'todo');
  assert.deepEqual(it.settings().setup, { answered: [], closed: false, real: false });
});

test('the name of the company: kept, changed, and the first one taken back', async (t) => {
  const it = await reception(t);
  await it.press('step-name');
  await it.submit('keepName');
  assert.equal(it.current(), 'end');
  assert.equal(it.stateOf('name'), 'done');
  assert.equal(it.find('undo'), null);

  // Only kept as it was: the answer is taken back all the same.
  await it.press('step-name');
  await it.press('undo');
  assert.equal(it.stateOf('name'), 'todo');

  await it.type('guideName', '  Bread & Co  ');
  await it.submit('keepName');
  assert.equal(it.company.state.company.name, 'Bread & Co');

  await it.press('step-name');
  await it.press('undo');
  assert.equal(it.company.state.company.name, 'Test');
  assert.equal(it.stateOf('name'), 'todo');

  // The journal says the same when it is read again.
  const aside = tempDir(t);
  fs.copyFileSync(path.join(it.data, 'events.jsonl'), path.join(aside, 'events.jsonl'));
  const again = openCompany({ dir: aside });
  cleanup(t, () => again.close());
  assert.equal(again.state.company.name, 'Test');
});

// Everything the page holds, as written: texts and attributes. What a player is typing is not there.
const written = (el) => el.all().map((n) => `${Object.values(n.attrs).join(' ')} ${n.childNodes.filter((c) => typeof c === 'string').join(' ')}`).join('\n');

test('the key: pasted in a masked field that is emptied at once, replaced, and removed', async (t) => {
  const it = await reception(t);
  await it.press('step-key');
  assert.equal(it.find('apiKey').getAttribute('type'), 'password');
  assert.equal(it.find('apiKey').getAttribute('autocomplete'), 'off');

  for (const [value, said] of [['nope', /does not look like/], [FAKE_KEY + FAKE_KEY, /came twice/]]) {
    it.find('apiKey').value = value;
    await it.submit('keySave');
    assert.equal(it.find('apiKey').value, '');
    assert.match(it.text(), said);
    assert.equal(it.company.view().apiKeyPresent, false);
  }
  it.find('apiKey').value = `  ${FAKE_KEY}  `;
  await it.submit('keySave');
  assert.equal(it.company.view().apiKeyPresent, true);
  assert.equal(it.stateOf('key'), 'done');
  assert.equal(it.find('apiKey'), null);
  assert.ok(!written(it.guide.el).includes(FAKE_KEY));
  assert.equal(it.settings().engine, 'demo', 'a key alone starts nothing');

  await it.press('replaceKey');
  assert.equal(it.find('apiKey').value, '');
  // Pasted and not saved: gone as soon as another question is taken.
  const field = it.find('apiKey');
  field.value = FAKE_KEY;
  await it.press('step-name');
  assert.equal(field.value, '');

  changeSettings(it.company, { engine: 'api' });
  await it.press('step-key');
  await it.press('undo');
  assert.match(it.text(), /back to the demonstration/);
  assert.equal(it.company.view().apiKeyPresent, true, 'asked first');
  await it.press('removeYes');
  assert.equal(it.company.view().apiKeyPresent, false);
  assert.equal(it.settings().engine, 'demo');
  assert.equal(it.stateOf('key'), 'todo');
});

test('a key that comes from the system is not asked for, and one that is not a key is said', async (t) => {
  const it = await reception(t);
  const here = { realWork: true, keys: true, keyFromEnv: true };
  assert.deepEqual(stepState('key', it.company.view(), here), { status: 'blocked', why: 'guide.why.badEnv' });
  assert.deepEqual(stepState('key', { ...it.company.view(), apiKeyPresent: true }, here), { status: 'done', why: 'guide.is.env' });
  process.env.ANTHROPIC_API_KEY = FAKE_KEY;
  cleanup(t, () => { delete process.env.ANTHROPIC_API_KEY; });
  const other = await reception(t);
  await other.press('step-key');
  assert.equal(other.find('apiKey'), null);
  assert.equal(other.find('undo'), null);
  assert.match(other.text(), /changed there, not here/);
});

test('what the team can read: real work first, then a folder after the yes, or nothing more', async (t) => {
  const it = await reception(t);
  await it.press('step-folders');
  assert.match(it.text(), /read in real work only/);
  assert.equal(it.find('folderPath'), null);
  await it.press('goMode');
  assert.equal(it.current(), 'mode');

  await it.press('step-folders');
  await it.press('nothing');
  assert.equal(it.current(), 'end');
  assert.equal(it.stateOf('folders'), 'done');
  await it.press('step-folders');
  await it.press('undo');
  assert.equal(it.stateOf('folders'), 'todo');

  changeSettings(it.company, { engine: 'api' });
  it.update();
  await it.press('step-folders');
  await it.press('folder-documents');
  assert.match(it.guide.el.querySelector('.confirm').textContent, /sent to Anthropic/);
  assert.equal(it.guide.escape(), true, 'Escape closes the question first');
  assert.equal(it.guide.el.querySelector('.confirm'), null);
  assert.equal(it.guide.escape(), false);
  await it.press('folder-documents');
  await it.press('folderYes');
  assert.deepEqual(it.company.view().folders.map((f) => f.path), [it.docs]);
  await it.press('folderClose0');
  assert.deepEqual(it.company.view().folders, []);
});

test('a Mac that refuses a folder: where to allow it, its settings opened on request, and tried again', async (t) => {
  for (const [locale, where] of [['en', /System Settings, Privacy & Security, Files and Folders/], ['fr', /Réglages Système, Confidentialité et sécurité, Fichiers et dossiers/]]) {
    let allowed = false;
    const it = await reception(t, { locale, platform: 'darwin', refuses: () => !allowed });
    changeSettings(it.company, { engine: 'api' });
    it.update();
    await it.press('step-folders');
    await it.press('folder-documents');
    await it.press('folderYes');
    assert.deepEqual(it.company.view().folders, []);
    assert.match(it.text(), where);
    assert.deepEqual(it.asked, [], 'nothing is opened by itself');
    await it.press('openPrivacy');
    assert.deepEqual(it.asked, ['POST']);
    await it.press('folderAgain');
    assert.match(it.text(), where);
    allowed = true;
    await it.press('folderAgain');
    assert.deepEqual(it.company.view().folders.map((f) => f.path), [it.docs]);
    assert.doesNotMatch(it.text(), where);
    assert.equal(it.stateOf('folders'), 'done');

    // Taken back later, in the settings of the system.
    allowed = false;
    it.guide.open();
    await it.press('step-folders');
    assert.equal(it.stateOf('folders'), 'blocked');
    assert.match(it.text(), where);
    allowed = true;
    await it.press('folderAgain');
    assert.equal(it.stateOf('folders'), 'done');
  }
});

test('elsewhere than on a Mac, a refused folder offers no settings to open', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, (t) => {
  const base = fs.realpathSync(tempDir(t));
  const locked = path.join(base, 'me', 'Locked');
  fs.mkdirSync(locked, { recursive: true });
  fs.chmodSync(locked, 0o000);
  cleanup(t, () => fs.chmodSync(locked, 0o700));
  const folders = createFolders(path.join(base, 'data'), { home: path.join(base, 'me'), platform: 'linux' });
  assert.throws(() => folders.open(locked), { code: 'folder_denied' });
});

test('the spending limit: both kept together, a wrong one refused, the usual ones put back', async (t) => {
  const it = await reception(t);
  await it.press('step-cap');
  assert.equal(it.find('undo'), null);
  await it.type('guide-dailyBudgetUsd', 'many');
  await it.submit('keepCap');
  assert.match(it.text(), /from 0 to 1000/);
  assert.equal(it.settings().dailyBudgetUsd, 2);
  assert.equal(it.stateOf('cap'), 'todo');

  await it.type('guide-dailyBudgetUsd', '5,5');
  await it.type('guide-missionBudgetUsd', '1');
  await it.submit('keepCap');
  assert.deepEqual([it.settings().dailyBudgetUsd, it.settings().missionBudgetUsd], [5.5, 1]);
  assert.equal(it.current(), 'end');
  assert.equal(it.stateOf('cap'), 'done');

  await it.press('step-cap');
  await it.press('undo');
  assert.deepEqual([it.settings().dailyBudgetUsd, it.settings().missionBudgetUsd], [2, 0.5]);
  assert.equal(it.stateOf('cap'), 'todo');
});

test('the page that plays in the browser says what it cannot do, and why', async (t) => {
  const installed = { ...edition };
  cleanup(t, () => Object.assign(edition, installed));
  Object.assign(edition, { realWork: false, keys: undefined });
  for (const [locale, label] of [['en', 'Not possible on this computer'], ['fr', 'Pas possible sur cet ordinateur']]) {
    const it = await reception(t, { locale });
    // As in that page: no folder of the computer at all.
    const state = () => ({ ...it.company.view(), folders: undefined });
    it.guide.reset();
    it.guide.update({ state: state() });
    for (const id of ['mode', 'key', 'folders', 'cap']) {
      await it.find(`step-${id}`).click();
      it.guide.update({ state: state() });
      assert.equal(it.stateOf(id), 'blocked', id);
      assert.ok(it.guide.el.querySelector('.question').textContent.includes(label), id);
      for (const control of ['apiKey', 'folderPath', 'tryDemo', 'keepCap']) assert.equal(it.find(control), null, `${id} ${control}`);
    }
  }
});

test('by keyboard: each new question takes the focus, and every answer is a button or a form', async (t) => {
  const it = await reception(t);
  const title = () => it.guide.el.querySelector('h3');
  it.guide.open();
  assert.equal(it.page.activeElement, title());
  assert.equal(title().getAttribute('tabindex'), '-1');
  await it.press('pass');
  assert.equal(it.current(), 'name');
  assert.equal(it.page.activeElement, title());
  // Enter in a field sends its form, which has its button.
  for (const [step, send] of [['name', 'keepName'], ['key', 'keySave'], ['cap', 'keepCap']]) {
    await it.press(`step-${step}`);
    assert.equal(it.find(send).getAttribute('type'), 'submit', step);
    assert.ok(it.find(send).closest('form'), step);
  }
  assert.equal(it.find('step-cap').getAttribute('aria-current'), 'step');
  // Work going on in the office does not redraw the field being written in.
  await it.press('step-name');
  const field = it.find('guideName');
  field.focus();
  it.company.emit('rule.added', { rule: { id: 'r', text: 'x', roomId: null } });
  it.update();
  assert.equal(it.find('guideName'), field);
  assert.equal(it.page.activeElement, field);
});

test('on a phone: the questions take the screen, fields are a finger high, and stay above the keyboard', async (t) => {
  const css = fs.readFileSync(new URL('../web/hud/style.css', import.meta.url), 'utf8');
  assert.match(css, /body\[data-card="setup"\] \{ --stage: 0px; \}/);
  const phone = css.slice(css.indexOf('@media (max-width: 700px) {'));
  assert.match(phone, /input\[type="password"\][^{}]*\{ min-height: 44px; \}/);
  assert.match(phone, /body\[data-keyboard="page"\] :is\([^)]*\.guide \.bar, \.guide \.host\)/);

  const it = await reception(t);
  await it.press('step-key');
  const heard = {};
  const body = { dataset: {}, style: { setProperty() {}, removeProperty() {} } };
  const win = {
    innerHeight: 700, matchMedia: () => ({ matches: true }),
    visualViewport: { height: 700, offsetTop: 0, scale: 1, addEventListener: (type, fn) => { heard[type] = fn; } },
    document: { body, activeElement: it.find('apiKey'), addEventListener() {} },
  };
  const seen = [];
  it.find('keySave').scrollIntoView = () => seen.push('send');
  it.find('apiKey').matches = (selector) => selector.startsWith('textarea');
  followKeyboard(win);
  win.visualViewport.height = 380;
  heard.resize();
  assert.equal(body.dataset.keyboard, 'page');
  assert.deepEqual(seen, ['send']);
});

test('what the reception was told belongs to this computer: checked, and left out of a saved file', (t) => {
  const { company } = setup(t);
  foundCompany(company, { name: 'Test' });
  for (const bad of [{ answered: ['rm'], closed: true, real: false }, { answered: [], closed: 'yes', real: false }, { answered: [] }, 'x',
    { answered: [], closed: true, real: false, more: 1 }]) {
    assert.throws(() => changeSettings(company, { setup: bad }), { code: 'invalid' }, JSON.stringify(bad));
  }
  changeSettings(company, { setup: { answered: ['name', 'name'], closed: true, real: false } });
  assert.deepEqual(company.state.settings.setup.answered, ['name']);
  assert.doesNotMatch(writeSave(company).text, /answered/);
});
