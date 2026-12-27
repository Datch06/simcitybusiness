// What can be checked of the phone screens without a browser: the rules are there, with their sizes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const css = read('web/hud/style.css');
const START = '@media (max-width: 700px) {';
const from = css.indexOf(START);
const phone = css.slice(from + START.length, css.indexOf('\n}', from));
const wider = css.slice(0, from);
const rules = (text) => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selectors: m[1].trim().split(/,\s*(?![^()]*\))/), body: m[2] }));
const bodyOf = (selector) => rules(phone).filter((r) => r.selectors.includes(selector)).map((r) => r.body).join(' ');
const heightOf = (selector) => Number(/min-height: (\d+)px/.exec(bodyOf(selector))?.[1]);

test('on a phone, what a finger presses is at least 44 pixels high', () => {
  assert.ok(from > css.indexOf('@media (max-width: 820px) {'), 'these rules come last, so that they win');
  for (const selector of ['button', '.link', 'select', 'textarea', 'input[type="text"]', 'input[type="time"]', '.check', 'summary']) {
    assert.ok(heightOf(selector) >= 44, selector);
  }
  // A smaller size given anywhere to a button or a box to tick is taken back on a phone, by the same selector.
  const small = rules(wider).filter((r) => Number(/min-height: (\d+)/.exec(r.body)?.[1] ?? 44) < 44)
    .flatMap((r) => r.selectors).filter((s) => /button|\.link|\.icon|\.check/.test(s));
  assert.ok(small.includes('.tools button') && small.includes('.bubble button'));
  for (const selector of small) assert.ok(heightOf(selector) >= 44, selector);
  for (const { body } of rules(phone)) assert.ok(Number(/min-height: (\d+)/.exec(body)?.[1] ?? 44) >= 44, body);
});

test('on a phone, the rows that could be too wide wrap', () => {
  assert.match(bodyOf('.count'), /flex-wrap: wrap/);
  assert.match(bodyOf('.decide'), /flex-wrap: wrap/);
  assert.match(bodyOf('#composer form'), /flex-wrap: wrap/);
  assert.match(bodyOf('.roomchip'), /white-space: normal/);
  assert.match(bodyOf('.doc'), /minmax\(0, 1fr\)/);
  assert.match(bodyOf('select'), /font-size: max\(16px, 1em\)/);
});

test('on a phone, the goal takes one row and a finished piece comes first', () => {
  assert.match(bodyOf('.goal:has(button) p'), /display: none/);
  assert.match(bodyOf('.goal .what'), /flex: 1 1 0;/);
  assert.match(bodyOf('.card.delivery .body > :is(.asked, .muted, .checks)'), /order: 1/);
  // What the player must know before approving stays above the piece.
  assert.doesNotMatch(phone, /\.advice|\.warning/);
});

test('on a short screen a question has all the height, except while the visit or a look at the office needs the office', () => {
  const short = /@media \(max-width: 820px\) and \(max-height: 800px\) \{([\s\S]*?)\n\}/.exec(css)[1];
  assert.match(short, /body:is\(\[data-card="question"\], \[data-card="trouble"\]\):where\(:not\(\[data-look\]\):not\(:has\(#overlay > \.bubble\)\)\) \{ --stage: 0px; \}/);
  // The narrowest phones keep level, coins and money on one line.
  assert.match(css, /@media \(max-width: 379px\) \{\s*#top \.day \{ display: none; \}\s*\}/);
});

test('on a phone, an empty job box says what it is for on one line', () => {
  // The placeholder has a wrapping rule of its own in some browsers: both are told.
  for (const selector of ['#composer textarea:placeholder-shown', '#composer textarea::placeholder']) {
    for (const rule of [/white-space: nowrap/, /overflow: hidden/, /text-overflow: ellipsis/]) assert.match(bodyOf(selector), rule, selector);
  }
});

test('on a phone, the pills of the top bar are as high as the one a finger presses', () => {
  assert.equal(heightOf('#top:has(button.stat) .stat'), heightOf('button.stat'));
});

test('the screen keeps clear of a notch and of rounded corners', () => {
  for (const selector of ['#top', '#desk', '#composer form', '.queue.full', '.welcome']) {
    assert.match(bodyOf(selector), /safe-area-inset/, selector);
  }
  assert.match(fs.readFileSync(new URL('../web/index.html', import.meta.url), 'utf8'), /viewport-fit=cover/);
  assert.match(read('play/style.css'), /#strip \{ padding-top: env\(safe-area-inset-top\); \}/);
});
