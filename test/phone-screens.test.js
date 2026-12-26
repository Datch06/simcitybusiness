// The screens of the phone link: the code to scan (read back by a reader written apart), the box of the settings,
// and the folder of the phone page.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildWeb } from '../scripts/build-web.js';
import { buildPhone, FILES } from '../scripts/build-phone.js';
import { openPage } from '../scripts/testing-page.js';
import { setup, tempDir, until } from '../scripts/testing.js';
import { APP_NAME } from '../src/config.js';
import { prepareDemo } from '../src/demo-setup.js';
import { capacity, qrCode, times } from '../web/hud/qr.js';
import { addTexts, setLocale } from '../web/hud/i18n.js';
import { createPhoneBox } from '../web/hud/phone.js';

const BLOCKS = [[10, 1], [16, 1], [26, 1], [18, 2], [24, 2], [16, 4], [18, 4], [22, 4], [22, 5], [26, 5], [30, 5], [22, 8], [22, 9], [24, 9], [24, 10]];
const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2,
  (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];

// Reads a code as a camera would, after it found the squares: format, mask, columns, blocks, correction, text.
function readCode(grid) {
  const size = grid.length;
  const version = (size - 17) / 4;
  const at = (x, y) => (grid[y][x] ? 1 : 0);
  const format = [...Array(6).keys()].map((i) => [8, i]).concat([[8, 7], [8, 8], [7, 8]], [...Array(6).keys()].map((i) => [5 - i, 8]));
  const bits = format.reduce((n, [x, y], i) => n | (at(x, y) << i), 0) ^ 0x5412;
  assert.equal(bits >> 13, 0, 'medium level');
  const mask = (bits >> 10) & 7;
  const align = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] }[version];
  const taken = (x, y) => (x < 9 && y < 9) || (x >= size - 8 && y < 9) || (x < 9 && y >= size - 8) || x === 6 || y === 6
    || (version >= 7 && ((x >= size - 11 && y < 6) || (y >= size - 11 && x < 6)))
    || align.some((cx) => align.some((cy) => Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2
      && !((cx === 6 && cy === 6) || (cx === 6 && cy === align.at(-1)) || (cy === 6 && cx === align.at(-1)))));
  const stream = [];
  let upward = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right -= 1;
    for (let step = 0; step < size; step += 1) {
      const y = upward ? size - 1 - step : step;
      for (const x of [right, right - 1]) if (!taken(x, y)) stream.push(at(x, y) ^ (MASK[mask](x, y) === 0 ? 1 : 0));
    }
    upward = !upward;
  }
  const bytes = Array.from({ length: capacity(version) }, (_, i) => Number.parseInt(stream.slice(i * 8, i * 8 + 8).join(''), 2));
  const [check, count] = BLOCKS[version - 1];
  const room = bytes.length - check * count;
  const sizes = Array.from({ length: count }, (_, i) => Math.floor(room / count) + (i >= count - (room % count) ? 1 : 0));
  const blocks = sizes.map(() => []);
  let next = 0;
  for (let i = 0; i <= Math.floor(room / count); i += 1) sizes.forEach((n, b) => { if (i < n) blocks[b].push(bytes[next++]); });
  const data = blocks.flatMap((b) => [...b]);
  for (let i = 0; i < check; i += 1) blocks.forEach((b) => b.push(bytes[next++]));
  // A block with its correction, read as a number, is zero at each root: otherwise a camera would see damage.
  for (const block of blocks) {
    for (let i = 0, root = 1; i < check; i += 1, root = times(root, 2)) assert.equal(block.reduce((sum, byte) => times(sum, root) ^ byte, 0), 0);
  }
  const text = data.map((b) => b.toString(2).padStart(8, '0')).join('');
  assert.equal(text.slice(0, 4), '0100', 'bytes');
  const wide = version <= 9 ? 8 : 16;
  const length = Number.parseInt(text.slice(4, 4 + wide), 2);
  return new TextDecoder().decode(Uint8Array.from({ length }, (_, i) => Number.parseInt(text.slice(4 + wide + i * 8, 12 + wide + i * 8), 2)));
}

test('the code to scan reads back, from a short address to a long one', () => {
  for (const length of [1, 14, 40, 62, 84, 95, 106, 122, 150, 180, 213]) {
    const text = `https://example.org/#${'Ab9_-'.repeat(60)}`.slice(0, length);
    assert.equal(readCode(qrCode(text)), text, `${length} characters`);
  }
  assert.throws(() => qrCode('x'.repeat(500)));
});

test('the box of the settings: the switch, the code, the phones and Remove', async (t) => {
  const { company } = setup(t);
  prepareDemo(company, 'en');
  const page = openPage(t, company);
  let phones = [];
  let on = false;
  let full = false;
  const calls = [];
  const game = globalThis.fetch;
  globalThis.fetch = async (target, options = {}) => {
    if (target instanceof URL || !String(target).startsWith('/api/phone')) return game(target, options);
    const method = options.method ?? 'GET';
    calls.push(`${method} ${target}`);
    if (method === 'PATCH') on = JSON.parse(options.body).on;
    if (method === 'POST') phones = [{ id: 'p1', name: '', linked: false, addedAt: 0, seenAt: null }];
    if (method === 'DELETE' && full) return { ok: false, json: async () => ({ error: 'disk_full' }) };
    if (method === 'DELETE') phones = [];
    const answer = method === 'POST' ? { id: 'p1', link: 'https://phone.invalid/#abc', app: 'theapp://link#abc' } : { on, devices: phones };
    return { ok: true, json: async () => answer };
  };
  await setLocale('en');
  await addTexts('phone');
  const box = createPhoneBox(() => {});
  const draw = () => {
    const node = box.draw();
    if (node) page.body.replaceChildren(node);
    return node;
  };
  const find = (name) => draw().querySelector(`[data-f="${name}"]`);
  await until(draw);
  assert.equal(find('phone-add'), null, 'off: nothing to add');
  assert.ok(page.body.textContent.includes('No phone is linked.'));
  await find('phone-on').fire('change', { target: { checked: true } });
  await find('phone-add').click();
  draw();
  assert.ok(page.body.querySelector('.qr'));
  assert.ok(page.body.textContent.includes('https://phone.invalid/#abc'));
  // The other code opens the application.
  await find('phone-app').fire('change', { target: { checked: true } });
  draw();
  assert.ok(page.body.textContent.includes('theapp://link#abc'));
  // A refusal is said for what it is.
  full = true;
  await find('phone-remove-p1').click();
  draw();
  assert.ok(page.body.textContent.includes('The disk is full.'));
  full = false;
  await find('phone-remove-p1').click();
  draw();
  assert.equal(page.body.querySelector('.qr'), null);
  assert.ok(calls.includes('DELETE /api/phone/devices/p1'));
  box.reset();
});

test('the phone page is a folder of copies that speaks to one relay, and the demo page has no trace of it', (t) => {
  const out = buildPhone({ out: path.join(tempDir(t), 'page'), relay: 'https://relay.example.org' });
  const page = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.ok(page.includes("connect-src 'self' https://relay.example.org;"));
  assert.ok(page.includes(`<title>${APP_NAME}</title>`));
  assert.ok(!page.includes('{'), 'every blank is filled');
  // Every module the page asks for is in the folder.
  for (const file of FILES.filter((f) => f.endsWith('.js'))) {
    for (const [, wanted] of fs.readFileSync(path.join(out, file), 'utf8').matchAll(/^import [^'"]*['"]([^'"]+)['"]/gm)) {
      assert.ok(FILES.includes(path.posix.join(path.posix.dirname(file), wanted)), `${file} asks for ${wanted}`);
    }
  }
  assert.throws(() => buildPhone({ out: path.join(tempDir(t), 'x'), relay: '' }));
  assert.throws(() => buildPhone({ out: path.join(tempDir(t), 'x'), relay: 'http://relay.example.org' }));
  const { game } = buildWeb({ out: path.join(tempDir(t), 'site'), repo: '', site: '' });
  assert.deepEqual(game.filter((f) => /phone|qr\.js|remote/.test(f)), []);
});
