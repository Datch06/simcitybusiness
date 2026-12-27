// Saving and opening from the installed game: the company that was there is never lost, and the key never leaves.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { TOKEN_HEADER } from '../src/config.js';
import { createMission } from '../src/core/commands-missions.js';
import { addRule, changeSettings, foundCompany } from '../src/core/commands-world.js';
import { openCompany } from '../src/core/company.js';
import { collectFiles, missionDir } from '../src/core/delivery.js';
import { localDay } from '../src/core/state.js';
import demo from '../src/engines/demo.js';
import { writeKey } from '../src/engines/api/key.js';
import { startGame } from '../src/game.js';
import { packSave } from '../src/save-file.js';
import { FAKE_KEY } from '../scripts/fake-api.js';
import { cleanup, request, tempDir, until } from '../scripts/testing.js';

async function playing(t, name) {
  const dir = tempDir(t);
  const game = await startGame({ dir, port: 0, runner: { chiefDelayMs: 1, tickMs: 20 } });
  cleanup(t, () => game.close());
  if (name) foundCompany(game.company, { name });
  const headers = { [TOKEN_HEADER]: game.token, origin: `http://127.0.0.1:${game.port}`, [TOKEN_HEADER]: game.token, 'content-type': 'application/json' };
  const answer = ({ status, text }) => ({ status, body: JSON.parse(text) });
  return {
    game,
    dir,
    save: async () => answer(await request(game.port, { path: '/api/save', headers })),
    open: async (body, more) => answer(await request(game.port, { method: 'POST', path: '/api/save', headers: { ...headers, ...more }, body })),
  };
}

const journal = (dir) => fs.readFileSync(path.join(dir, 'events.jsonl'), 'utf8');
const reopened = (t, dir) => {
  const company = openCompany({ dir });
  cleanup(t, () => company.close());
  return company;
};
const aSave = async (t, name = 'Lemon & Co') => {
  const { save } = await playing(t, name);
  return (await save()).body.text;
};

test('the file holds the company and never the API key, not even one typed into a job', async (t) => {
  const before = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  cleanup(t, () => { if (before !== undefined) process.env.ANTHROPIC_API_KEY = before; });
  const { game, dir, save } = await playing(t, 'Lemon & Co');
  writeKey(dir, FAKE_KEY);
  let { body } = await save();
  assert.equal(body.name, 'Lemon & Co');
  assert.ok(!body.text.includes(FAKE_KEY));
  assert.deepEqual(Object.keys(JSON.parse(body.text).files), ['events.jsonl']);

  addRule(game.company, { text: `My key is ${FAKE_KEY}` });
  createMission(game.company, { title: 'Keep this', brief: FAKE_KEY });
  ({ body } = await save());
  assert.ok(!body.text.includes(FAKE_KEY));
  assert.match(body.text, /API key removed/);
  assert.ok(!fs.existsSync(path.join(dir, '.checking')));
});

test('model and budgets stay on the computer: a demonstration that changed them is saved all the same', async (t) => {
  const { game, save } = await playing(t, 'Lemon & Co');
  changeSettings(game.company, { dailyBudgetUsd: 9, missionBudgetUsd: 3, model: 'claude-haiku-5-5', sound: false });
  changeSettings(game.company, { engine: 'api' });
  const { status, body } = await save();
  assert.equal(status, 200);
  const other = await playing(t, 'Other');
  assert.equal((await other.open(body.text)).status, 200);
  const { settings } = other.game.company.state;
  assert.deepEqual([settings.engine, settings.dailyBudgetUsd, settings.missionBudgetUsd, settings.sound], ['demo', 2, 0.5, false]);
  assert.equal(game.company.state.settings.dailyBudgetUsd, 9, 'the company that was saved has not moved');
});

test('opening takes the place of the company, keeps a whole copy of it, and tells every page', async (t) => {
  const file = await aSave(t);
  const { game, dir, open } = await playing(t, 'Mine');
  writeKey(dir, FAKE_KEY);
  createMission(game.company, { title: 'A long job', brief: '' });
  await until(() => game.company.state.missions[0].status === 'working', { label: 'a job under way' });
  let live = '';
  await new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port: game.port, path: '/api/live', headers: { [TOKEN_HEADER]: game.token } }, (res) => { res.on('data', (c) => { live += c; }); res.on('error', () => {}); resolve(); });
  });

  const { status, body } = await open(file);
  assert.equal(status, 200);
  assert.equal(body.name, 'Lemon & Co');
  assert.equal(game.company.state.company.name, 'Lemon & Co');
  assert.deepEqual(game.company.state.missions, []);
  await until(() => live.includes('event: reload'), { label: 'the pages told' });
  assert.ok(fs.existsSync(path.join(dir, 'key')), 'the key stays where it was');
  assert.ok(!fs.existsSync(path.join(body.copy, 'key')), 'and is not copied');
  assert.ok(!fs.existsSync(path.join(dir, '.opening')));

  const copy = reopened(t, body.copy);
  assert.equal(copy.state.company.name, 'Mine');
  assert.deepEqual(copy.state.missions.map((m) => m.title), ['A long job']);

  // The team of the new company works, and the next opening keeps a second copy.
  demo.configure({ speed: 400 });
  cleanup(t, () => demo.configure({ speed: 1 }));
  createMission(game.company, { title: 'A poster', brief: 'Yellow.' });
  await until(() => game.company.state.deliveries.length || game.company.state.questions.length, { label: 'work in the new company' });
  const second = await open(file);
  assert.equal(second.status, 200);
  assert.notEqual(second.body.copy, body.copy);
  assert.ok(fs.existsSync(path.join(body.copy, 'events.jsonl')));
});

test('a damaged or wrong file changes nothing, and says what is wrong', async (t) => {
  const file = await aSave(t);
  const { game, dir, open } = await playing(t, 'Mine');
  const before = journal(dir);
  const newer = JSON.stringify({ ...JSON.parse(file), version: 2 });
  const asks = [['damaged', file.slice(0, file.length / 2)], ['not_save', 'hello'], ['not_save', ''], ['newer', newer]];
  for (const [reason, text] of asks) {
    const { status, body } = await open(text);
    assert.deepEqual([status, body.error, body.reason], [400, 'bad_save', reason], reason);
  }
  assert.equal((await open(file, { [TOKEN_HEADER]: 'wrong' })).status, 401);
  assert.equal((await open(file, { origin: 'http://elsewhere.example' })).status, 403);
  assert.equal(journal(dir), before);
  assert.equal(game.company.state.company.name, 'Mine');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['events.jsonl', 'lock', 'page-secret']);
});

test('without its safety copy, the company is not replaced', async (t) => {
  const file = await aSave(t);
  const { game, dir, open } = await playing(t, 'Mine');
  const before = journal(dir);
  // A file where the folder of the copies goes.
  fs.writeFileSync(path.join(dir, 'backups'), '');
  const log = console.error;
  console.error = () => {};
  cleanup(t, () => { console.error = log; });
  assert.notEqual((await open(file)).status, 200);
  assert.equal(journal(dir), before);
  changeSettings(game.company, { sound: false });
  assert.equal(game.company.state.company.name, 'Mine');
});

test('a company saved by an older version opens', async (t) => {
  const old = tempDir(t);
  fs.copyFileSync(new URL('./fixtures/journal-0.1.0.jsonl', import.meta.url), path.join(old, 'events.jsonl'));
  const { game, open } = await playing(t, 'Mine');
  const { status, body } = await open(packSave(old));
  assert.equal(status, 200);
  assert.equal(body.name, 'Sample & Co');
  assert.ok(game.company.state.missions.length > 1);
});

test('a company that did real work is not put in a file, and is told where it is', async (t) => {
  const { game, dir, save } = await playing(t, 'Mine');
  const { id: employeeId, roomId } = game.company.state.employees[0];
  game.company.emit('mission.created', { mission: { id: 'm9000', title: 'Paid', brief: '', employeeId, roomId, from: 'boss', engine: 'api' } });
  const { status, body } = await save();
  assert.deepEqual([status, body.reason, body.folder], [400, 'real_work', dir]);
  assert.equal(body.text, undefined);
  assert.ok(!fs.existsSync(path.join(dir, '.checking')));
});

test('every reason a file is refused for has a sentence in both languages', () => {
  const source = fs.readFileSync(new URL('../src/save-file.js', import.meta.url), 'utf8');
  const reasons = [...new Set([...source.matchAll(/bad\('(\w+)'/g)].map((m) => m[1]))];
  assert.ok(reasons.includes('damaged') && reasons.includes('real_work'));
  for (const locale of ['en', 'fr']) {
    const table = JSON.parse(fs.readFileSync(new URL(`../web/i18n/${locale}.json`, import.meta.url), 'utf8'));
    for (const reason of reasons) assert.ok(table[`keep.bad.${reason}`], `${locale} ${reason}`);
  }
});

test('a file given with a job stays apart from the work once saved and opened, even one the key was taken out of', async (t) => {
  const before = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  cleanup(t, () => { if (before !== undefined) process.env.ANTHROPIC_API_KEY = before; });
  const { game, dir, save } = await playing(t, 'Lemon & Co');
  writeKey(dir, FAKE_KEY);
  const files = [{ name: 'plain.txt', text: 'Été: three lemons.' }, { name: 'keys.txt', text: `Été: my key is ${FAKE_KEY}` }];
  createMission(game.company, { title: 'Read my notes', files });
  const { body } = await save();
  assert.ok(!body.text.includes(FAKE_KEY));

  const other = await playing(t, 'Other');
  assert.equal((await other.open(body.text)).status, 200);
  const [{ id, attached }] = other.game.company.state.missions;
  assert.equal(attached.length, 2);
  const folder = missionDir(other.dir, id);
  assert.match(fs.readFileSync(path.join(folder, 'attached/keys.txt'), 'utf8'), /API key removed/);
  assert.deepEqual(collectFiles(folder, attached).map((f) => f.path).filter((f) => f.startsWith('attached/')), []);
});

test("opening a file keeps what this computer allows to spend, and what it has spent today", async (t) => {
  const file = await aSave(t);
  const { game, open, save } = await playing(t, "Mine");
  const mine = { model: "claude-haiku-5-5", dailyBudgetUsd: 0.2, missionBudgetUsd: 0.1 };
  changeSettings(game.company, mine);
  changeSettings(game.company, { engine: "api" });
  game.company.emit("mission.spent", { id: null, day: localDay(new Date()), usd: 0.15 });

  assert.equal((await open(file)).status, 200);
  const { settings, spend } = game.company.view();
  assert.deepEqual([settings.model, settings.dailyBudgetUsd, settings.missionBudgetUsd], Object.values(mine));
  assert.equal(spend.todayUsd, 0.15);
  assert.equal(settings.engine, "demo", "real work is chosen again, never brought by a file");

  // None of it goes into the next file, which opens all the same.
  const next = await save();
  assert.equal(next.status, 200);
  const other = await playing(t, "Other");
  assert.equal((await other.open(next.body.text)).status, 200);
  assert.equal(other.game.company.view().spend.todayUsd, 0);
  assert.equal(other.game.company.state.settings.dailyBudgetUsd, 2);
});

test("the copy keeps the conversations of the work under way, which the new company may write over", async (t) => {
  const file = await aSave(t);
  const { dir, open } = await playing(t, "Mine");
  fs.mkdirSync(path.join(dir, "sessions"));
  fs.writeFileSync(path.join(dir, "sessions", "m1005.json"), "the talk so far");
  const { body } = await open(file);
  assert.equal(fs.readFileSync(path.join(body.copy, "sessions", "m1005.json"), "utf8"), "the talk so far");
});

test("a player told to copy the folder of the game is told to leave the key out of the copy", () => {
  for (const [locale, words] of [["en", /without the file “key”, which holds your API key/], ["fr", /sans le fichier « key », qui contient ta clé d’API/]]) {
    const table = JSON.parse(fs.readFileSync(new URL('../web/i18n/' + locale + '.json', import.meta.url), "utf8"));
    assert.match(table["keep.noFile"], words);
  }
});
