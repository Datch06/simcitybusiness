import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TOKEN_HEADER } from '../src/config.js';
import { beyondTitle, currentItem, notStarted, onHold, levelProgress, nextRun, schedule, personStatus, previousNote, splitMission, takers, waiting } from '../web/hud/model.js';
import { inline, parseCsv, parseMarkdown } from '../web/hud/text.js';
import { format, glued } from '../web/hud/i18n.js';
import { priceNote, priceSpan, usualPrice } from '../web/hud/forms.js';
import { moreMoney } from '../web/hud/trouble.js';
import { startGame } from '../src/game.js';
import { cleanup, request, tempDir } from '../scripts/testing.js';

const web = (file) => fs.readFileSync(new URL(`../web/${file}`, import.meta.url), 'utf8');
// The texts of the page, and those a part of it keeps apart.
const table = (code) => ({ ...JSON.parse(web(`i18n/${code}.json`)), ...JSON.parse(web(`i18n/market/${code}.json`)), ...JSON.parse(web(`i18n/phone/${code}.json`)) });
const tables = { en: table('en'), fr: table('fr') };
const code = ['app.js', ...fs.readdirSync(new URL('../web/hud/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `hud/${f}`)];
const holes = (text) => [...text.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();

test('both languages have the same keys and the same blanks', () => {
  assert.deepEqual(Object.keys(tables.fr).sort(), Object.keys(tables.en).sort());
  for (const [key, value] of Object.entries(tables.en)) {
    assert.ok(value.trim() && tables.fr[key].trim(), key);
    assert.equal(holes(tables.fr[key]), holes(value), key);
  }
  assert.equal(format('{a} and {b}', { a: 1 }), '1 and ');
});

test('every text asked for by the interface exists', () => {
  for (const file of code) {
    const source = web(file);
    for (const [, key] of source.matchAll(/\bt\('([\w.-]+)'/g)) assert.ok(tables.en[key], `${file}: ${key}`);
    for (const [, key] of source.matchAll(/\btn\('([\w.-]+)'/g)) assert.ok(tables.en[`${key}.one`] && tables.en[`${key}.other`], `${file}: ${key}`);
  }
});

test('nothing an agent wrote can become markup, and no name is written in the texts', () => {
  for (const file of code) assert.doesNotMatch(web(file), /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(/, file);
  assert.match(web('hud/piece.js'), /sandbox: ''/);
  assert.doesNotMatch(web('hud/piece.js'), /allow-scripts|allow-same-origin/);
  for (const table of Object.values(tables)) assert.doesNotMatch(Object.values(table).join(" ").replace(/Claude Max|claude\.ai/g, ''), /\bboss\b|claude/i);
});

test('the page is served with its import map allowed and the header of its key', async (t) => {
  assert.ok(web('index.html').includes('<script type="importmap">'));
  const game = await startGame({ dir: tempDir(t), port: 0 });
  cleanup(t, () => game.close());
  const page = await request(game.port, { path: '/', headers: { [TOKEN_HEADER]: game.token } });
  assert.match(page.headers['content-security-policy'], /script-src 'self' 'sha256-/);
  assert.ok(page.text.includes(`content="${TOKEN_HEADER}"`) && !page.text.includes(game.token));
  const imports = [...code, 'i18n/en.json', 'i18n/fr.json', 'hud/style.css'];
  for (const file of imports) assert.equal((await request(game.port, { path: `/${file}`, headers: { [TOKEN_HEADER]: game.token } })).status, 200, file);
});

const state = () => ({
  company: { level: 1, xp: 75, xpNext: 150 },
  energy: { used: 0, max: 20 },
  rooms: [{ id: 'r', name: 'Studio' }],
  employees: [{ id: 'c', roomId: 'r', isChief: true }, { id: 'e', roomId: 'r', isChief: false }],
  missions: [
    { id: 'm1', employeeId: 'e', status: 'question' },
    { id: 'm2', employeeId: 'c', status: 'review', deliveryId: 'd2' },
    { id: 'm3', employeeId: 'e', status: 'working', startedAt: '2026-01-01T10:00:00Z' },
  ],
  questions: [{ id: 'q1', missionId: 'm1', employeeId: 'e', level: 'boss', answer: null, askedAt: '2026-01-01T10:00:02Z' }],
  deliveries: [
    { id: 'd1', missionId: 'm2', employeeId: 'c', version: 1, decision: 'fix', note: 'shorter', submittedAt: '2026-01-01T09:00:00Z' },
    { id: 'd2', missionId: 'm2', employeeId: 'c', version: 2, decision: null, submittedAt: '2026-01-01T10:00:01Z' },
  ],
});

test('the queue holds only what needs the player, oldest first, brought by the lead', () => {
  const items = waiting(state());
  assert.deepEqual(items.map((i) => i.key), ['delivery:d2', 'question:q1']);
  assert.ok(items.every((i) => i.chief.id === 'c'));
  const early = state();
  early.questions[0].level = 'chief';
  assert.deepEqual(waiting(early).map((i) => i.key), ['delivery:d2']);
  assert.equal(currentItem(items, 'question:q1').key, 'question:q1');
  assert.equal(currentItem(items, 'gone', ['delivery:d2']).key, 'question:q1');
  assert.equal(currentItem([], 'x'), null);
  assert.equal(previousNote(state(), state().deliveries[1]), 'shorter');
});

test('a person has one status', () => {
  const s = state();
  const now = Date.parse('2026-01-01T10:05:30Z');
  assert.deepEqual([personStatus(s, s.employees[1], now).kind, personStatus(s, s.employees[1], now).minutes], ['working', 5]);
  assert.equal(personStatus(s, s.employees[0], now).kind, 'forYou');
  s.missions = [{ id: 'm', employeeId: 'e', status: 'failed' }];
  assert.equal(personStatus(s, s.employees[1]).kind, 'stuck');
  assert.equal(personStatus(s, s.employees[0]).kind, 'free');
});

test('progress and mission text', () => {
  assert.equal(levelProgress({ xp: 100, xpFrom: 50, xpNext: 150 }), 0.5);
  assert.deepEqual(splitMission('  Write a note  '), { title: 'Write a note', brief: '' });
  const long = `${'word '.repeat(60)}end`;
  assert.ok(splitMission(long).title.length <= 140);
  assert.equal(splitMission(long).brief, long);
});

test('documents and tables are read as plain blocks', () => {
  const blocks = parseMarkdown('# T\n\n> q\n\n- a\n- b\n\n1. c\n\n```\n<x>\n```\ntext');
  assert.deepEqual(blocks.map((b) => b.type), ['heading', 'quote', 'ul', 'ol', 'code', 'p']);
  assert.equal(blocks[4].text, '<x>');
  assert.deepEqual(inline('a **b** `c`').map((p) => p.kind), ['text', 'b', 'text', 'code']);
  assert.deepEqual(parseCsv('a,"b,""c"""\r\n1,2\n'), [['a', 'b,"c"'], ['1', '2']]);
});

test('tables, rules and links of a real piece stay readable, and a link shows where it goes', () => {
  const [table, rule, last] = parseMarkdown('| A | B |\n|---|:-:|\n| 1 | **2** |\n\n---\n\nend');
  assert.deepEqual([table.type, table.rows], ['table', [['A', 'B'], ['1', '**2**']]]);
  assert.deepEqual([rule.type, last.type], ['rule', 'p']);
  assert.equal(inline('see [the page](https://example.test/a)').map((p) => p.text).join(''), 'see the page (https://example.test/a)');
  assert.doesNotMatch(inline('[x](javascript:alert(1))').map((p) => p.kind).join(), /link/);
});

test('a job that stopped waits for the player, a job on hold does not', () => {
  const base = { company: {}, settings: { engine: 'api' }, pause: { reason: 'network' }, questions: [], deliveries: [], rooms: [],
    employees: [{ id: 'e1', roomId: 'r', isChief: true }] };
  const mission = (id, status, more) => ({ id, employeeId: 'e1', engine: 'api', status, closedAt: '2026-01-01', ...more });
  const state = { ...base, missions: [mission('a', 'failed', { needsYou: true }), mission('b', 'failed', { needsYou: false }), mission('c', 'queued')] };
  assert.deepEqual(waiting(state).map((x) => [x.type, x.mission.id]), [['trouble', 'a']]);
  assert.deepEqual(onHold(state).map((m) => m.id), ['c']);
  assert.equal(personStatus({ ...state, missions: [mission('c', 'queued')] }, state.employees[0]).kind, 'onHold');
});

test('the money offered is enough to go on, and the price line says what matters first', () => {
  const settings = { missionBudgetUsd: 0.5 };
  assert.equal(moreMoney({ costUsd: 0.4, extraUsd: 0, needUsd: 0.2 }, settings), 0.5);
  const big = { costUsd: 0.4, extraUsd: 0, needUsd: 0.9 };
  const more = moreMoney(big, settings);
  assert.ok(0.5 + more - big.costUsd >= big.needUsd && more < 0.82, String(more));
  // Without its table, a text is its own key.
  const note = (usualUsd, leftTodayUsd, apiKeyPresent = true) => priceNote({ quote: { usualUsd, leftTodayUsd }, settings, apiKeyPresent });
  assert.deepEqual([note(0.1, 2), note(0.6, 2), note(0.1, 0.05), note(0.1, 2, false)], ['price.usual', 'price.cap', 'price.day', 'price.noKey']);
});

test('in Auto the price is a range, until the game knows the trade that takes the job', () => {
  const state = { employees: [
    { id: 'e1', roomId: 'hall', roleId: 'receptionist' }, { id: 'e3', roomId: 'studio', roleId: 'writer' }, { id: 'e9', roomId: 'lab', roleId: 'analyst' },
  ] };
  const quote = { usualUsd: 0.13, web: { usualUsd: 0.6 }, searchers: ['e9'], leftTodayUsd: 2 };
  const span = (who) => priceSpan(quote, takers(state, who));
  assert.deepEqual(span(), { low: 0.13, high: 0.6 });
  assert.deepEqual(span({ roomId: 'studio' }), { low: 0.13, high: 0.13 });
  assert.deepEqual(span({ roomId: 'lab' }), { low: 0.6, high: 0.6 });
  assert.deepEqual(span({ employeeId: 'e3', roomId: 'lab' }), { low: 0.13, high: 0.13 });
  assert.equal(usualPrice(quote, takers(state)), 'price.span');
  assert.doesNotMatch(usualPrice(quote, takers(state, { employeeId: 'e9' })), /span/);

  // The higher end is the one that warns.
  const settings = { missionBudgetUsd: 0.5 };
  const note = (who, leftTodayUsd = 2) => priceNote({ quote: { ...quote, leftTodayUsd }, settings, apiKeyPresent: true }, takers(state, who));
  assert.deepEqual([note(), note({ roomId: 'studio' }), note({}, 0.3), note({ employeeId: 'e3' }, 0.3)], ['price.cap', 'price.usual', 'price.day', 'price.usual']);
});

test('in French, no line starts with a closing mark', () => {
  assert.doesNotMatch(Object.values(glued(tables.fr)).join('\n'), / [»?!:;]|« /);
});

test('text colours keep a readable contrast in light and dark', () => {
  const css = web('hud/style.css');
  const read = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
  const [light, dark] = [...css.matchAll(/:root \{([\s\S]*?)\}/g)].map((m) => read(m[1]));
  const luminance = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const pairs = [['ink', 'paper'], ['ink', 'card'], ['ink', 'bg'], ['ink', 'note'], ['muted', 'paper'], ['muted', 'card'], ['muted', 'bg'],
    ['link', 'paper'], ['link', 'card'], ['bad', 'paper'], ['on-primary', 'primary'], ['on-ok', 'ok'], ['on-warn', 'warn'],
    // The bottom of the page is darker: the start screen writes there.
    ['muted', 'bg2'], ['muted', 'note'], ['bad', 'bg2'], ['bad', 'card'], ['bad', 'note'], ['link', 'note'], ['ok', 'card']];
  for (const theme of [light, dark]) {
    for (const [front, back] of pairs) {
      const [a, b] = [luminance(theme[front]), luminance(theme[back])].sort((x, y) => y - x);
      assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `${front} on ${back}: ${theme[front]} ${theme[back]}`);
    }
  }
});

test('a schedule reads like a sentence', () => {
  const en = JSON.parse(web('i18n/en.json'));
  const say = (days, at = '09:00', locale = 'en') => {
    const { key, params } = schedule(days, at, locale);
    return format(tables[locale][key], params);
  };
  assert.ok(en['schedule.every']);
  assert.equal(say(['fri', 'mon', 'tue', 'wed', 'thu']), 'every weekday at 9:00');
  assert.equal(say(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], '18:30'), 'every day at 18:30');
  assert.equal(say(['sat', 'sun']), 'every weekend at 9:00');
  assert.equal(say(['thu', 'mon']), 'every Monday and Thursday at 9:00');
  assert.equal(say(['mon'], '09:05', 'fr'), 'chaque lundi à 9 h 05');
  assert.equal(schedule([], '09:00', 'en').key, 'schedule.never');
});

test('every warning of the pack scan has a sentence in both languages', () => {
  const source = (file) => fs.readFileSync(new URL(`../src/packs/${file}`, import.meta.url), 'utf8');
  const codes = [
    ...[...source('patterns.js').matchAll(/\['(\w+)', '(?:block|warn)'/g)].map((m) => m[1]),
    ...[...source('scan.js').matchAll(/add\('(?:block|warn)', '(\w+)'|report\('\.'\)\('block', '(\w+)'/g)].map((m) => m[1] ?? m[2]),
    'web_access', 'invalid_pack',
  ];
  assert.ok(codes.includes('symlink') && codes.includes('sends_data'));
  for (const table of Object.values(tables)) for (const code of codes) assert.ok(table[`finding.${code}`], code);
});

test('the next run of a task skips a time that had already passed', () => {
  const monday = new Date(2030, 0, 7, 10, 0);
  const round = { active: true, days: ['mon', 'thu'], at: '09:00', since: monday.toISOString(), lastRunAt: null };
  assert.equal(nextRun(round, monday).day, 'thu');
  assert.equal(nextRun({ ...round, days: ['mon'] }, monday).day, 'mon');
  assert.equal(nextRun({ ...round, since: new Date(2030, 0, 7, 8, 0).toISOString() }, monday).day, 'mon');
  assert.equal(nextRun({ ...round, active: false }, monday), null);
  for (const table of Object.values(tables)) assert.ok(table['rounds.next']);
});

test('a job that has not started says what it is waiting for', () => {
  const mission = (id, employeeId, status, extra) => ({ id, employeeId, status, ...extra });
  const state = {
    energy: { used: 1, max: 20 }, settings: { concurrency: 2 },
    employees: [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bob' }, { id: 'c', name: 'Cy' }],
    missions: [mission('m1', 'a', 'review'), mission('m2', 'a', 'queued'), mission('m3', 'b', 'working'),
      mission('m4', 'b', 'queued'), mission('m5', 'c', 'queued'), mission('m6', 'c', 'queued', { startedAt: 'x' })],
  };
  const reasons = () => Object.fromEntries(notStarted(state).map((j) => [j.mission.id, j.why]));
  // m6 has started already: it is only paused, and it goes before m5.
  assert.deepEqual(reasons(), { m2: 'you', m4: 'other', m5: 'other' });
  state.missions.pop();
  assert.equal(reasons().m5, 'seat');
  state.energy.used = 20;
  assert.equal(reasons().m2, 'tomorrow');
});


test('the title of a job and its details stay on separate lines on the card', () => {
  const { title, brief } = splitMission('A poster for the Saturday bread club\nOrders until Thursday noon');
  assert.equal(title, 'A poster for the Saturday bread club');
  assert.equal(brief.split('\n').length, 2);
  // The card shows the whole brief as text: only this rule keeps the line break the player typed.
  assert.match(web('hud/style.css'), /\.asked span \{[^}]*white-space: pre-line/);
  for (const file of ['hud/queue.js', 'hud/trouble.js']) assert.match(web(file), /class: 'asked' \}, h\('b'[^\n]*, h\('span', \{ text: (entry\.)?mission\.brief/, file);
});

test('on a phone the visit sits in the row of the office, never over the answers', () => {
  for (const file of ['web/hud/style.css', 'play/style.css']) {
    const css = fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    const start = css.indexOf('@media (max-width: 820px) {');
    const phone = css.slice(start, css.indexOf('\n}', start));
    // Nothing placed by a number of pixels: screens have all heights.
    assert.doesNotMatch(phone, /\.at-(stage|desk|goal)[^{]*\{[^}]*(?<!margin-)(top|bottom): (auto|\d)/, file);
    if (file.startsWith('play')) assert.match(phone, /\.at-stage, \.at-desk, \.at-goal \{ margin-top: 0; \}/);
    else {
      assert.match(phone, /#overlay:has\(> \.bubble\) \{[^}]*grid-area: stage;/);
      assert.match(phone, /\.bubble \{[^}]*position: static;/);
      assert.match(phone, /body:has\(#overlay > \.bubble\) \{ grid-template-rows: auto minmax\(var\(--stage, 22dvh\), max-content\) minmax\(0, 1fr\) auto; \}/);
    }
  }
});

test('what was asked does not say the title a second time', () => {
  const asked = (value) => beyondTitle(splitMission(value));
  assert.equal(asked('A poster\nOrders until Thursday\nIn blue'), 'Orders until Thursday\nIn blue');
  assert.equal(asked('A poster\n\nIn blue'), 'In blue');
  assert.equal(asked('A poster'), '');
  // A title cut short is not the whole first line: the brief stays whole.
  const long = `${'word '.repeat(60)}end`;
  assert.equal(asked(long), long);
  assert.equal(beyondTitle({ title: 'A poster', brief: 'Make it blue' }), 'Make it blue');
});
