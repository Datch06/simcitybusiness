// How much of a finished piece is drawn, and what happens to one that stopped the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { inline, parseCsv, parseMarkdown, roomFor } from '../web/hud/text.js';
import { beginDrawing, mayDraw } from '../web/hud/frozen.js';

const cells = (rows) => rows.reduce((n, row) => n + row.length, 0);

test('a huge table is cut, and says so', () => {
  const wide = roomFor(4000);
  assert.ok(cells(parseCsv(','.repeat(190_000), wide)) <= 4000);
  assert.equal(wide.cut, true);
  const tall = roomFor(4000);
  assert.ok(cells(parseCsv('a,b\n'.repeat(50_000), tall)) <= 4000);
  assert.equal(tall.cut, true);
  // Lines without anything in them cost a row each.
  const empty = roomFor(4000);
  assert.ok(parseCsv('\n'.repeat(190_000), empty).length <= 4000);
  assert.equal(empty.cut, true);
  const usual = roomFor(4000);
  assert.deepEqual(parseCsv('a,"b,""c"""\r\n1,2\n', usual), [['a', 'b,"c"'], ['1', '2']]);
  assert.equal(usual.cut, false);
  const exact = roomFor(4);
  assert.equal(cells(parseCsv('a,b\n1,2\n', exact)), 4);
  assert.equal(exact.cut, false);
});

test('a huge document is cut the same way, table or not', () => {
  const parts = (blocks) => blocks.reduce((n, b) => n + 1 + (b.items?.length ?? 0) + (b.rows ? cells(b.rows) : 0), 0);
  for (const [name, source] of Object.entries({
    'one wide row': `|${'|'.repeat(190_000)}`, 'many rows': '|a|b|\n'.repeat(30_000), list: '- a\n'.repeat(50_000),
    titles: '# a\n'.repeat(50_000), rules: '---\n'.repeat(50_000), paragraphs: 'a\n\n'.repeat(60_000), codes: '```\n```\n'.repeat(20_000),
  })) {
    const room = roomFor(4000);
    assert.ok(parts(parseMarkdown(source, room)) <= 8000, name);
    assert.equal(room.cut, true, name);
  }
  const room = roomFor(4000);
  parseMarkdown('# T\n\ntext\n\n| a | b |\n|---|---|\n| 1 | 2 |', room);
  assert.equal(room.cut, false);
});

test('the marks inside a line take a time that does not explode, and are cut too', () => {
  for (const unit of ['[', '[a](https://b', '**a', '`a', '**a**', '`a`', '[a](']) {
    const room = roomFor(4000);
    const before = performance.now();
    const parts = inline(unit.repeat(Math.floor(190_000 / unit.length)), room);
    assert.ok(performance.now() - before < 3000, unit);
    assert.ok(parts.length <= 4001, unit);
    // Nothing disappears: what is not drawn in bold is still there as text.
    assert.ok(parts.map((p) => p.text).join('').length > 60_000, unit);
  }
});

test('a piece that stopped the page is not drawn again by itself', () => {
  const kept = new Map();
  const shelf = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  const first = beginDrawing('d1', shelf);
  first.done();
  assert.equal(mayDraw('d1', shelf), true, 'it was drawn to the end');
  beginDrawing('d1', shelf);
  // The page froze there, and was opened again.
  assert.equal(mayDraw('d1', shelf), false);
  assert.equal(mayDraw('d2', shelf), true, 'another piece is not concerned');
  beginDrawing('d2', shelf).done();
  assert.equal(mayDraw('d1', shelf), false, 'and does not make it forgotten');
  beginDrawing('d1', shelf).done();
  assert.equal(mayDraw('d1', shelf), true, 'asked for by the player, and it went well');
  // A browser that keeps nothing draws, as before.
  const none = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
  beginDrawing('d1', none).done();
  assert.equal(mayDraw('d1', none), true);
});

test('what is cut or not drawn is said in both languages, with a way to the whole file', () => {
  for (const locale of ['en', 'fr']) {
    const table = JSON.parse(fs.readFileSync(new URL(`../web/i18n/${locale}.json`, import.meta.url), 'utf8'));
    for (const key of ['piece.cut', 'piece.whole', 'piece.froze', 'piece.drawAnyway', 'piece.cutExample']) assert.ok(table[key], `${locale} ${key}`);
  }
});

// Just enough of a page to build a piece without a browser.
function fakePage(t, files) {
  class Node {
    constructor(tag) { Object.assign(this, { tag, attributes: {}, children: [], on: {}, parent: null }); }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener(name, run) { this.on[name] = run; }
    get lastChild() { return this.children.at(-1); }
    append(...nodes) { for (const node of nodes) { if (node instanceof Node) node.parent = this; this.children.push(node); } }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    put(nodes, removed) { for (const node of nodes) node.parent = this.parent; this.parent.children.splice(this.parent.children.indexOf(this), removed, ...nodes); }
    before(...nodes) { this.put(nodes, 0); }
    replaceWith(...nodes) { this.put(nodes, 1); }
    find(tag) { return this.children.flatMap((c) => (c instanceof Node ? [...(c.tag === tag ? [c] : []), ...c.find(tag)] : [])); }
    contains() { return false; }
    querySelector() { return null; }
    scrollIntoView() { this.scrolledTo = true; }
    focus() { this.focused = true; }
  }
  const kept = new Map();
  const stand = {
    Node,
    document: { createElement: (tag) => new Node(tag) },
    localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) },
    addEventListener() {}, removeEventListener() {},
    fetch: async (address) => new Response(files[new URL(address, 'http://127.0.0.1').searchParams.get('path')]),
  };
  const before = Object.keys(stand).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  for (const [name, value] of Object.entries(stand)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  t.after(() => { for (const [name, was] of before) if (was) Object.defineProperty(globalThis, name, was); else delete globalThis[name]; });
  return kept;
}

test('a finished piece: shut in, cut when it is too long, and never drawn twice over a freeze', async (t) => {
  const files = { 'index.html': '<link rel=prerender href=//out.test><h1>x</h1>', 'plan.svg': '<svg/>', 'table.csv': ','.repeat(190_000) };
  const kept = fakePage(t, files);
  const { createPiece } = await import('../web/hud/piece.js');
  const kinds = { html: 'html', svg: 'image', csv: 'text' };
  const delivery = { id: 'd1', seal: 'abc', files: Object.entries(files).map(([path, body]) => ({
    path, kind: kinds[path.split('.')[1]], sha256: createHash('sha256').update(body).digest('hex') })) };
  const piece = createPiece(delivery);
  assert.ok(kept.size, 'written down before anything is drawn');
  assert.equal(await piece.ready, true);
  const frames = piece.el.find('iframe');
  assert.equal(frames.length, 2, 'the page and the drawing');
  assert.ok(frames.every((f) => f.attributes.sandbox === '' && f.srcdoc.startsWith('<meta http-equiv="Content-Security-Policy"')));
  assert.doesNotMatch(frames[0].srcdoc, /<link/);
  assert.equal(piece.el.find('img').length, 0);
  assert.ok(piece.el.find('th').length <= 8000);
  assert.deepEqual(piece.el.find('a').map((a) => a.attributes.download), ['table.csv']);
  piece.dispose();
  assert.equal(kept.size, 0, 'crossed out');

  // The page froze, and was opened again.
  beginDrawing('abc');
  const again = createPiece(delivery);
  assert.equal(again.el.find('iframe').length, 0);
  assert.equal(await Promise.race([again.ready, 'waiting']), 'waiting', 'nothing can be approved unseen');
  again.el.find('button')[0].on.click();
  assert.equal(await again.ready, true);
  assert.equal(again.el.find('iframe').length, 2);
  again.dispose();
});

test('every file of a piece can be saved as it is, drawn or not, and a change made since is told', async (t) => {
  const files = { 'result.md': '# Done', 'data.bin': '\u0000\u0001', 'old/result.md': 'other' };
  fakePage(t, files);
  const saved = [];
  let made = [];
  t.mock.method(URL, 'createObjectURL', (blob) => `blob:${made.push(blob)}`);
  t.mock.method(URL, 'revokeObjectURL', () => {});
  const { createElement } = document;
  document.createElement = (tag) => Object.assign(createElement(tag), {
    click() { saved.push([this.attributes.download, made.at(-1)]); }, remove() { this.gone = true; } });
  document.body = document.createElement('body');
  const { createPiece } = await import('../web/hud/piece.js');
  const kinds = { md: 'markdown', bin: 'other' };
  const delivery = { id: 'd1', seal: 'one', files: Object.entries(files).map(([path, body]) => ({
    path, kind: kinds[path.split('.')[1]], sha256: createHash('sha256').update(body).digest('hex') })) };
  const buttons = (piece) => piece.el.find('button').filter((b) => b.attributes['data-f']?.startsWith('save'));
  const texts = (piece) => piece.el.find('p').map((p) => p.textContent);

  const piece = createPiece(delivery);
  await piece.ready;
  assert.equal(buttons(piece).length, 3, 'one for each file, readable here or not');
  for (const button of buttons(piece)) await button.on.click();
  assert.deepEqual(saved.map(([name]) => name), ['result.md', 'result.md', 'data.bin']);
  assert.deepEqual(await Promise.all(saved.map(([, blob]) => blob.text())), ['# Done', 'other', '\u0000\u0001']);
  assert.ok(document.body.children.every((link) => link.gone), 'nothing is left in the page');
  piece.dispose();

  // A piece that stopped the page: its files still come out, and nothing is drawn for that.
  beginDrawing('one');
  const frozen = createPiece(delivery, { approved: true });
  assert.deepEqual(texts(frozen), ['piece.frozeSince']);
  assert.equal(buttons(frozen).length, 3);
  made = [];
  await buttons(frozen)[0].on.click();
  assert.equal(await made[0].text(), '# Done');
  assert.equal(frozen.el.find('div').some((d) => d.attributes.class === 'doc'), false);
  frozen.dispose();

  // Changed on the disk after the approval, then gone from it.
  files['result.md'] = '# Someone else wrote here';
  const later = createPiece({ ...delivery, seal: 'two' }, { approved: true });
  await later.ready;
  assert.equal(texts(later).filter((text) => text === 'piece.changedSince').length, 1);
  globalThis.fetch = async () => new Response('', { status: 404 });
  const [first] = buttons(later);
  await first.on.click();
  await first.on.click();
  assert.equal(texts(later).filter((text) => text === 'piece.missing').length, 1, 'said once, beside the button');
  later.dispose();
});

test('on the card the piece comes before the lists, and one line leads to the points to check', async (t) => {
  fakePage(t, {});
  const { deliveryCard } = await import('../web/hud/queue.js');
  const piece = { el: document.createElement('div'), ready: Promise.resolve(true) };
  const state = { settings: { engine: 'api' }, deliveries: [] };
  const card = ({ checks, engine = 'api', brief = 'A poster\nFor Saturday' }) => deliveryCard(state, {
    mission: { title: 'A poster', brief, engine },
    data: { id: 'd1', missionId: 'm1', version: 1, summary: 'Done.', checks, review: engine === 'api' ? { by: 'Ann', verdict: 'ok', note: 'Fine.' } : undefined },
  }, {}, piece, () => {})[0].children.filter(Boolean);
  const names = (nodes) => nodes.map((n) => (n === piece.el ? 'piece' : n.attributes.class));

  const body = card({ checks: ['the price', 'the date'] });
  assert.deepEqual(names(body), ['asked', 'muted', 'link tochecks', 'piece', 'advice', 'checks', 'muted']);
  assert.equal(body[0].find('span')[0].textContent, 'For Saturday', 'the title is not said twice');
  // Without its table, a text is its own key.
  assert.equal(body[2].textContent, 'checks.jump.other');
  body[2].on.click();
  assert.ok(body[5].scrolledTo && body[5].focused);
  assert.equal(body[5].find('li').length, 2);

  // Nothing to count: no line. A brief that only repeats the title: nothing was asked beyond it.
  assert.deepEqual(names(card({ brief: 'A poster' })), ['muted', 'piece', 'advice', 'checks', 'muted']);
  // That a piece is simulated is still said before it is read.
  assert.deepEqual(names(card({ engine: 'demo', brief: '' })), ['muted', 'advice', 'piece']);
  // In the demonstration too, where nothing else on the card says it. Real work says nothing of the kind.
  const simulated = (engine, mission) => deliveryCard({ settings: { engine }, deliveries: [] }, {
    mission: { title: 'A poster', brief: '', engine: mission },
    data: { id: 'd1', missionId: 'm1', version: 1, summary: 'Done.' },
  }, {}, piece, () => {})[0].children.some((n) => n?.textContent === 'delivery.simulated');
  assert.equal(simulated('demo', 'demo'), true);
  assert.equal(simulated('api', 'demo'), true);
  assert.equal(simulated('api', 'api'), false);
});

test('a chief who could not read the piece says so before it, any other word of theirs comes after', async (t) => {
  fakePage(t, {});
  const { deliveryCard } = await import('../web/hud/queue.js');
  const piece = { el: document.createElement('div'), ready: Promise.resolve(true) };
  const names = (verdict, checks) => deliveryCard({ settings: { engine: 'api' }, deliveries: [] }, {
    mission: { title: 'A poster', brief: '', engine: 'api' },
    data: { id: 'd1', missionId: 'm1', version: 1, summary: 'Done.', checks, review: { by: 'Ann', verdict, note: '' } },
  }, {}, piece, () => {})[0].children.filter(Boolean).map((n) => (n === piece.el ? 'piece' : n.attributes.class));

  for (const verdict of ['ok', 'fixed']) assert.deepEqual(names(verdict, ['the date']), ['muted', 'link tochecks', 'piece', 'advice', 'checks', 'muted'], verdict);
  assert.deepEqual(names('skipped', ['the date']), ['muted', 'advice', 'link tochecks', 'piece', 'checks', 'muted']);
  assert.deepEqual(names('skipped'), ['muted', 'advice', 'piece', 'checks', 'muted']);
});

const sheet = () => fs.readFileSync(new URL('../web/hud/style.css', import.meta.url), 'utf8');

test('a word too long for the card is broken, not scrolled to', () => {
  assert.match(sheet(), /\.card \.body > p \{ overflow-wrap: anywhere; \}/);
});

test('a very long request is read in its own box, and leaves the piece its place', () => {
  assert.match(sheet(), /\.asked \{[^}]*max-height: 30vh; overflow: auto;/);
});

test('on a phone, the jobs not started leave the room to the piece that is read', () => {
  const narrow = sheet().slice(sheet().indexOf('@media (max-width: 700px)'));
  assert.match(narrow, /body\[data-card="delivery"\] \.held \{ display: none; \}/);
});

test('an empty file says so instead of showing a blank box', async (t) => {
  fakePage(t, { 'a.md': '' });
  const { createPiece } = await import('../web/hud/piece.js');
  const piece = createPiece({ id: 'd1', seal: 'x', files: [{ path: 'a.md', kind: 'markdown', sha256: createHash('sha256').update('').digest('hex') }] });
  assert.equal(await piece.ready, true);
  assert.ok(piece.el.find('p').some((p) => p.textContent === 'piece.empty'));
  piece.dispose();
});

test('the button of the version sent back says that it saves it', async (t) => {
  fakePage(t, {});
  const { earlierFiles } = await import('../web/hud/piece.js');
  const [button] = earlierFiles({ id: 'd1', files: [{ path: 'quote.md', kind: 'markdown' }] }).find('button');
  assert.equal(button.attributes['aria-label'], 'piece.save: piece.before quote.md');
});

test('Escape takes back "fix" and "drop", and keeps what was being written', async (t) => {
  fakePage(t, {});
  const { deliveryCard } = await import('../web/hud/queue.js');
  const piece = { el: document.createElement('div'), ready: Promise.resolve(true) };
  const foot = deliveryCard({ settings: { engine: 'api' }, deliveries: [] }, {
    mission: { title: 'A poster', brief: '', engine: 'api' }, data: { id: 'd1', missionId: 'm1', version: 1, summary: 'Done.' },
  }, {}, piece, () => {})[1];
  const drop = () => foot.find('button').find((b) => b.attributes['data-f'] === 'drop');
  const sure = () => foot.find('button').some((b) => b.attributes['data-f'] === 'sure');
  drop().on.click();
  assert.equal(sure(), true);
  foot.on.keydown({ key: 'Escape', stopPropagation() {} });
  assert.equal(sure(), false);
  assert.ok(drop());
});

test('a list to choose from keeps the height asked, in Safari too', () => {
  const phone = fs.readFileSync(new URL('../phone/style.css', import.meta.url), 'utf8');
  for (const css of [sheet(), phone]) assert.match(css, /\nselect \{ appearance: none; padding-right: \d+px; background: conic-gradient\(/);
});
