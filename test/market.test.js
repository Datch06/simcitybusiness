// The market (docs/MARKET.md) against the stand-in of scripts/fake-market.js: what is taken is installed like any pack,
// nothing is spent without a yes, and no balance ever reaches the disk.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildWeb } from '../scripts/build-web.js';
import { fakeItem, packBytes, sampleItems, startFakeMarket } from '../scripts/fake-market.js';
import { openPage } from '../scripts/testing-page.js';
import { cleanup, request, setup, tempDir, until } from '../scripts/testing.js';
import { MARKET, TOKEN_HEADER } from '../src/config.js';
import { openCompany } from '../src/core/company.js';
import { prepareDemo } from '../src/demo-setup.js';
import { startGame } from '../src/game.js';
import { createMarket } from '../src/market.js';
import { createDrawer } from '../web/hud/drawer.js';
import { setLocale } from '../web/hud/i18n.js';
import { createMarket as createPanel } from '../web/hud/market.js';

const fake = async (t, options) => {
  const market = await startFakeMarket(options);
  cleanup(t, () => market.close());
  return market;
};

// A game wired to a fake market, asked over HTTP like the page does.
async function play(t, { market, dir = tempDir(t), timeoutMs } = {}) {
  const game = await startGame({
    dir, port: 0, market: market && { url: market.url, timeoutMs },
    prepare: (company) => { if (!company.state.company) prepareDemo(company, 'en'); },
  });
  cleanup(t, () => game.close());
  const origin = `http://127.0.0.1:${game.port}`;
  const ask = async (method, target, body) => {
    const answer = await request(game.port, {
      method, path: target, body: body && JSON.stringify(body),
      headers: method === 'GET' ? { [TOKEN_HEADER]: game.token } : { [TOKEN_HEADER]: game.token, origin, [TOKEN_HEADER]: game.token, ...(body && { 'content-type': 'application/json' }) },
    });
    return { status: answer.status, ...JSON.parse(answer.text) };
  };
  const take = (item) => ask('POST', `/api/market/${item.id}/take`, { credits: item.price.credits, sha256: item.sha256 });
  return { game, dir, ask, take };
}

const wallet = (market) => [...market.wallets.values()][0];
const spent = (market) => market.requests.filter((r) => r.method === 'POST');
const everything = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
  .map((e) => path.join(e.parentPath ?? e.path, e.name));
const nothingDownloaded = (dir) => assert.ok(!fs.existsSync(path.join(dir, 'market', 'flower-shop')), 'a pack was written');

test('no address is written: no market, nothing shown, nothing sent, nothing made', async (t) => {
  assert.equal(MARKET, '', 'the game is published with its market off');
  assert.equal(createMarket(tempDir(t)), null);
  const { game, dir, ask } = await play(t);
  assert.equal(game.company.view().market, undefined);
  assert.equal((await ask('GET', '/api/market')).status, 404);
  assert.equal((await ask('POST', '/api/market/flower-shop/take', {})).status, 404);
  assert.ok(!fs.existsSync(path.join(dir, 'market-id')));

  openPage(t, game.company);
  await setLocale('en');
  const drawer = createDrawer({ refresh() {}, fail: assert.fail });
  drawer.update({ state: game.company.view(), locale: 'en' });
  assert.ok(drawer.el.querySelector('[data-f="tabpacks"]'));
  assert.equal(drawer.el.querySelector('[data-f="tabmarket"]'), null);
  // The page that plays without a server does not even carry the screen.
  const { game: shipped } = buildWeb({ out: path.join(tempDir(t), 'site'), repo: '', site: '' });
  assert.ok(!shipped.includes('web/hud/market.js'));
});

test('the address of a market is https, or this computer', (t) => {
  for (const url of ['http://market.example.org', 'ftp://127.0.0.1', 'market']) assert.throws(() => createMarket(tempDir(t), { url }), url);
  assert.ok(createMarket(tempDir(t), { url: 'https://market.example.org/v1' }));
});

test('an item taken is paid once, checked and installed like any pack', async (t) => {
  const market = await fake(t);
  const { game, dir, ask, take } = await play(t, { market });
  assert.equal(game.company.view().market, true);
  assert.equal(market.requests.length, 0, 'nothing is sent before the market is opened');

  const shown = await ask('GET', '/api/market');
  assert.equal(shown.credits, 100);
  assert.deepEqual(shown.owned, []);
  const [item] = shown.items;
  assert.deepEqual(item.price, { credits: 30, eurCents: 300 });
  assert.equal(market.requests.find((r) => r.path === '/catalogue').headers.authorization, undefined, 'the catalogue needs no name');

  const taken = await take(item);
  assert.equal(taken.credits, 70);
  assert.deepEqual(game.company.state.packs, [], 'taking does not install');
  const report = await ask('POST', '/api/packs/check', { path: taken.path });
  assert.equal(report.ok, true);
  await ask('POST', '/api/packs/install', { path: taken.path });
  assert.deepEqual(game.company.state.packs.map((p) => p.id), ['flower-shop']);

  // Once more: it is owned, and costs nothing.
  assert.equal((await take(item)).credits, 70);
  assert.deepEqual((await ask('GET', '/api/market')).owned, ['flower-shop']);
  assert.match(fs.readFileSync(path.join(dir, 'market-id'), 'utf8'), /^[0-9a-f]{64}$/);
  assert.equal(market.wallets.size, 1, 'the same folder of data is the same holder');
});

test('no balance is ever written on the disk, nor in the journal, nor in the state', async (t) => {
  const market = await fake(t, { credits: 9182736 });
  const { game, dir, ask, take } = await play(t, { market });
  const [item] = (await ask('GET', '/api/market')).items;
  const { path: folder, credits } = await take(item);
  assert.equal(credits, 9182706);
  await ask('POST', '/api/packs/install', { path: folder });
  const balances = /9182736|9182706/;
  assert.doesNotMatch(JSON.stringify(game.company.view()), balances);
  await game.close();
  const files = everything(dir);
  assert.ok(files.some((f) => f.endsWith('events.jsonl')));
  for (const file of files) assert.doesNotMatch(fs.readFileSync(file, 'utf8'), balances, file);
});

test('too few credits: nothing is spent, nothing is downloaded', async (t) => {
  const market = await fake(t, { credits: 10 });
  const { dir, ask, take } = await play(t, { market });
  const [item] = (await ask('GET', '/api/market')).items;
  const refused = await take(item);
  assert.deepEqual([refused.status, refused.error], [402, 'not_enough_credits']);
  assert.equal(wallet(market).credits, 10);
  assert.ok(!market.requests.some((r) => r.path.endsWith('/pack')));
  nothingDownloaded(dir);
});

test('a price that changed since the yes spends nothing', async (t) => {
  const market = await fake(t);
  const { ask, take } = await play(t, { market });
  const [item] = (await ask('GET', '/api/market')).items;
  market.items[0].price = { credits: 90, eurCents: 900 };
  const refused = await take(item);
  assert.deepEqual([refused.status, refused.error], [409, 'market_changed']);
  assert.equal(wallet(market).credits, 100);
});

test('a pack without the fingerprint announced is not even written', async (t) => {
  const market = await fake(t);
  const { game, dir, ask, take } = await play(t, { market });
  const [item] = (await ask('GET', '/api/market')).items;
  market.items[0].body = packBytes({ 'pack.json': '{}' });
  assert.equal((await take(item)).error, 'market_fingerprint');
  nothingDownloaded(dir);
  assert.deepEqual(game.company.state.packs, []);
});

test('a refusal after the yes does not claim that nothing was spent', async (t) => {
  const market = await fake(t);
  const { ask, take } = await play(t, { market });
  const [item] = (await ask('GET', '/api/market')).items;
  // Paid, then the pack cannot be had.
  market.items[0].body = null;
  assert.equal((await take(item)).error, 'market_answer');
  assert.equal(wallet(market).credits, 70);
  assert.deepEqual((await ask('GET', '/api/market')).owned, ['flower-shop'], 'it stays owned');
});

test('a pack the safety check refuses is not installed', async (t) => {
  const items = sampleItems();
  const good = JSON.parse(items[0].body).files;
  items[0] = fakeItem({ id: 'flower-shop', name: 'Flower shop', about: 'Cards.', files: { ...good, 'setup.sh': 'echo hello' } });
  const market = await fake(t, { items });
  const { game, ask, take } = await play(t, { market });
  const taken = await take(items[0]);
  const report = await ask('POST', '/api/packs/check', { path: taken.path });
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((f) => f.code === 'executable'));
  assert.equal((await ask('POST', '/api/packs/install', { path: taken.path })).error, 'unsafe_pack');
  assert.deepEqual(game.company.state.packs, []);
});

test('a pack that would land outside its folder, or pass for another, is thrown away', async (t) => {
  const manifest = (id) => JSON.stringify({ id, version: '1.0.0', name: 'Cards', author: 'x', license: 'x', kinds: ['roles'], roles: ['roles/helper.md'] });
  const role = JSON.parse(sampleItems()[0].body).files['roles/helper.md'];
  const wrong = [
    { '../../escaped.md': 'x' }, { '/tmp/escaped.md': 'x' }, { '.hidden': 'x' }, { 'a': 'x', 'a/b.md': 'x' }, { 'pack.json': 7 },
    { 'pack.json': manifest('small-shop'), 'roles/helper.md': role },
  ];
  for (const files of wrong) {
    const item = fakeItem({ id: 'flower-shop', name: 'Cards', about: 'Cards.', files });
    const market = await fake(t, { items: [item] });
    const { dir, take } = await play(t, { market });
    assert.equal((await take(item)).error, 'market_answer', Object.keys(files).join());
    nothingDownloaded(dir);
    assert.ok(!everything(dir).some((f) => f.endsWith('escaped.md')));
  }
});

test('a price without its price in euros is not shown at all', async (t) => {
  const market = await fake(t);
  delete market.items[1].price.eurCents;
  const { ask } = await play(t, { market });
  const refused = await ask('GET', '/api/market');
  assert.equal(refused.error, 'market_answer');
  assert.equal(refused.items, undefined);
});

test('a market that says nothing is given up, and the game goes on', async (t) => {
  const market = await fake(t);
  const { game, dir, ask, take } = await play(t, { market, timeoutMs: 200 });
  const [item] = (await ask('GET', '/api/market')).items;
  market.mute = true;
  assert.equal((await ask('GET', '/api/market')).error, 'market_unreachable');
  assert.equal((await take(item)).error, 'market_unreachable');
  nothingDownloaded(dir);
  assert.equal((await ask('GET', '/api/state')).status, 200);
  assert.deepEqual(game.company.state.packs, []);
});

test('a damaged identity is kept as it is, and nothing is sent in its place', async (t) => {
  const market = await fake(t);
  const dir = tempDir(t);
  fs.writeFileSync(path.join(dir, 'market-id'), 'damaged');
  const { ask } = await play(t, { market, dir });
  assert.equal((await ask('GET', '/api/market')).error, 'market_id');
  assert.equal(fs.readFileSync(path.join(dir, 'market-id'), 'utf8'), 'damaged');
  assert.ok(market.requests.every((r) => !r.headers.authorization));
});

// The panel alone, with the game and the fake market behind it.
async function panel(t, options) {
  const market = await fake(t, options);
  const dir = tempDir(t);
  const company = openCompany({ dir, market: createMarket(dir, { url: market.url }) });
  cleanup(t, () => company.close());
  prepareDemo(company, 'en');
  const page = openPage(t, company);
  await setLocale('en');
  const opened = [];
  const box = page.box('market');
  const actions = {
    openBook: (...call) => opened.push(call),
    async save(method, target, body) {
      const answer = await fetch(target, { method, body: JSON.stringify(body) });
      const data = await answer.json();
      return answer.ok ? { ok: true, data } : { ok: false, code: data.error };
    },
  };
  const view = createPanel(actions, () => draw());
  function draw() { box.replaceChildren(...view.draw({ state: company.view() }).flat(3).filter(Boolean)); }
  const get = (f) => box.querySelector(`[data-f="${f}"]`);
  draw();
  await until(() => get('item-flower-shop'), { label: 'the market' });
  return { market, box, get, opened, view };
}

test('the screen shows euros beside credits, and spends nothing before a yes', async (t) => {
  const { market, box, get, opened } = await panel(t);
  assert.ok(box.textContent.includes('You have 100 credits.'));
  assert.ok(box.textContent.includes('30 credits (€3.00)') && box.textContent.includes('10 credits (€1.00)'));
  await get('item-flower-shop').click();
  await get('take').click();
  assert.ok(box.textContent.includes('Spend 30 credits (€3.00)? You will have 70 credits left.'));
  await get('keep').click();
  assert.equal(spent(market).length, 0);
  await get('take').click();
  await get('yes').click();
  await until(() => opened.length, { label: 'the preview' });
  assert.equal(spent(market).length, 1);
  assert.equal(opened[0][0], 'packs');
  assert.ok(opened[0][1].path.endsWith(path.join('market', 'flower-shop')));
});

test('getting again what is shown as owned never pays, even when the market no longer says so', async (t) => {
  const { market, box, get, opened, view } = await panel(t);
  await get('item-flower-shop').click();
  await get('take').click();
  await get('yes').click();
  await until(() => opened.length, { label: 'the preview' });
  view.reset();
  box.replaceChildren(...view.draw({ state: { company: { locale: 'en' }, packs: [] } }).flat(3).filter(Boolean));
  await until(() => get('item-flower-shop'), { label: 'the market again' });
  await get('item-flower-shop').click();
  assert.equal(get('take').textContent, 'Get it again');
  // Given back meanwhile, for one.
  wallet(market).owned.clear();
  await get('take').click();
  await until(() => spent(market).length === 2, { label: 'the second request' });
  assert.equal(wallet(market).credits, 70, 'no yes was said to a price');
});

test('the screen offers no way to take what the balance does not cover', async (t) => {
  const { market, box, get } = await panel(t, { credits: 10 });
  await get('item-flower-shop').click();
  assert.ok(box.textContent.includes('Not enough credits. You have 10 credits; it costs 30 credits (€3.00).'));
  assert.equal(get('take').disabled, true);
  assert.equal(get('yes'), null);
  assert.equal(spent(market).length, 0);
});

test('the screen says it when the market does not answer', async (t) => {
  const { market, box, view } = await panel(t);
  await market.close();
  view.reset();
  box.replaceChildren(...view.draw({ state: { company: { locale: 'en' }, packs: [] } }).flat(3).filter(Boolean));
  await until(() => box.textContent.includes('The market did not answer.'), { label: 'the refusal' });
});

test('in the office book, what is taken opens as any pack, and says when it is refused', async (t) => {
  const items = sampleItems();
  const good = JSON.parse(items[0].body).files;
  items[0] = fakeItem({ id: 'flower-shop', name: 'Flower shop', about: 'Cards.', files: { ...good, 'setup.sh': 'echo hello' } });
  const market = await fake(t, { items });
  const dir = tempDir(t);
  const company = openCompany({ dir, market: createMarket(dir, { url: market.url }) });
  cleanup(t, () => company.close());
  prepareDemo(company, 'en');
  const page = openPage(t, company);
  await setLocale('en');
  let drawer;
  const draw = () => drawer.update({ state: company.view(), locale: 'en' });
  const actions = {
    refresh: () => draw(),
    fail: assert.fail,
    openBook(tab, params) { drawer.reset(); drawer.open(tab, params); },
    async save(method, target, body) {
      const answer = await fetch(target, { method, body: JSON.stringify(body) });
      const data = await answer.json();
      return answer.ok ? { ok: true, data } : { ok: false, code: data.error };
    },
  };
  drawer = createDrawer(actions);
  page.body.append(drawer.el);
  draw();
  const get = (f) => drawer.el.querySelector(`[data-f="${f}"]`);
  await get('tabmarket').click();
  await until(() => get('item-flower-shop'), { label: 'the market' });
  assert.ok(!drawer.el.textContent.includes('[object'), 'the cards are drawn, not written out');
  await get('item-flower-shop').click();
  await get('take').click();
  await get('yes').click();
  await until(() => get('install'), { label: 'the preview' });
  assert.equal(get('install').disabled, true);
  assert.ok(drawer.el.textContent.includes('Nothing of it can be installed. It stays yours'));
});
