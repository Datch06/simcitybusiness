// What a finished web page may not do: reach another address, even before anybody clicks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TOKEN_HEADER } from '../src/config.js';
import { enclosedDrawing, enclosedPage } from '../web/hud/enclose.js';
import { unseenLinks } from '../src/engines/api/review.js';
import { contentType } from '../src/server/static.js';
import { createMission } from '../src/core/commands-missions.js';
import { foundCompany } from '../src/core/commands-world.js';
import { startGame } from '../src/game.js';
import { cleanup, request, scriptedEngine, tempDir, until } from '../scripts/testing.js';

test('nothing in a finished page makes the browser open a connection ahead of time', () => {
  const hostile = ['<link rel="prerender" href="//out.test/?m=1">', '<LINK\nrel=preconnect href=//out.test>', '<link/rel=dns-prefetch href=//out.test>',
    '<iframe src="//out.test"></iframe>', '<IFRAME src=/api/live>', '<frameset><frame src=//out.test></frameset>', '<object data=//out.test></object>',
    '<embed src=//out.test>', '<fencedframe></fencedframe>', '<svg><foreignObject><link rel=preconnect href=//out.test /></foreignObject></svg>',
    '<template shadowrootmode=open><link rel=preconnect href=//out.test></template>', '<li<link rel=preconnect href=//out.test>'];
  for (const source of hostile) assert.doesNotMatch(enclosedPage(source), /<\/?(link|i?frame|frameset|object|embed|fencedframe)\b(?!-)/i, source);
  // The rules come before anything the page says, and name no address: neither another site nor the game itself.
  const page = enclosedPage('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src *">');
  assert.ok(page.startsWith('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">'));
  assert.ok(page.indexOf('x-dns-prefetch-control" content="off"') < page.indexOf('<!doctype'));
});

test('a link of a finished page leads nowhere, and the page keeps its look', () => {
  const body = (source) => enclosedPage(source).split('content="off">')[1];
  assert.equal(body('<a href="https://out.test/?m=1">x</a>'), '<a href="#https://out.test/?m=1">x</a>');
  assert.equal(body("<a class=b HREF = '//out.test'>x</a>"), "<a class=b HREF = '#//out.test'>x</a>");
  assert.equal(body('<a href=" &#47;/out.test">x</a>'), '<a href=" #&#47;/out.test">x</a>');
  for (const kept of ['<a href="#prices">x</a>', '<use href="#leaf"/><use xlink:href="#leaf"/>', '<image href="data:image/png;base64,AA"/>',
    '<article><p>The link <b>and</b> the object</p></article>', '<style>a > b { color: red }</style>', '<link-card>x</link-card>']) assert.equal(body(kept), kept);
  assert.equal(body('<a href="data:text/html,x">x</a>'), '<a href="#data:text/html,x">x</a>');
});

// An animation can write the address of a link after the text was read: clicked, it would lead out.
test('nothing in a finished page gives a link an address later', () => {
  for (const source of ['<svg><a href="#x"><animate attributeName="href" values="//out.test"/></a></svg>',
    '<svg><a href="#x"><SET\nattributeName=xlink:href to=//out.test /></a></svg>']) assert.doesNotMatch(enclosedPage(source), /<(animate|set)(?![\w-])/i, source);
  const kept = '<svg><animateTransform/><animateMotion/></svg><settings>x</settings>';
  assert.ok(enclosedPage(kept).endsWith(kept));
});

test('a drawing is shown as a picture, in a frame of its own', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><text>é</text></svg>';
  const page = enclosedDrawing(new TextEncoder().encode(svg));
  assert.equal(Buffer.from(/base64,([^"]+)"/.exec(page)[1], 'base64').toString('utf8'), svg);
  assert.doesNotMatch(page, /<svg/);
  enclosedDrawing(new Uint8Array(300_000));
});

test('an address without its "https:" is told to the player like the others', (t) => {
  const dir = tempDir(t);
  fs.writeFileSync(path.join(dir, 'index.html'), '<link rel="prerender" href="//out/?m=1"><img src=//pix.test/a.png><style>b{background:url(//css.test/x)}</style>\n<script>// a note\n</script>');
  fs.writeFileSync(path.join(dir, 'notes.md'), 'Seen on https://known.test/page and [there](//known.test/page). 2 // 3');
  assert.deepEqual(unseenLinks(dir, 'https://known.test/page').sort(), ['//css.test/x', '//out/?m=1', '//pix.test/a.png']);
});

test('in a table, an address ends with its cell', (t) => {
  const dir = tempDir(t);
  fs.writeFileSync(path.join(dir, 'prices.csv'), 'name,source,kind\nA,https://known.test/a,Site\nB,"https://known.test/b,2",Site\nC,https://made.test/up;Site\n');
  fs.writeFileSync(path.join(dir, 'notes.md'), '|A|https://known.test/a|\n|---|---|\n\nSee **https://known.test/a**, please.');
  assert.deepEqual(unseenLinks(dir, 'https://known.test/a\nhttps://known.test/b,2'), ['https://made.test/up']);
});

test('a finished page opened by its address is shown as text, and the live stream only answers to the game', async (t) => {
  const game = await startGame({ dir: tempDir(t), port: 0, runner: { tickMs: 20, engines: () => scriptedEngine({
    run(ctx) {
      for (const name of ['index.html', 'drawing.svg']) fs.writeFileSync(path.join(ctx.dir, name), '<link rel="prerender" href="//out.test">');
      return { kind: 'delivery', title: 'x', summary: '', session: null };
    } }) } });
  cleanup(t, () => game.close());
  foundCompany(game.company, { name: 'Test' });
  createMission(game.company, { title: 'Page', employeeId: 'e3' });
  const { id } = await until(() => game.company.state.deliveries[0], { label: 'delivery' });
  for (const name of ['index.html', 'drawing.svg']) {
    const file = await request(game.port, { path: `/api/deliveries/${id}/file?path=${name}`, headers: { [TOKEN_HEADER]: game.token } });
    assert.equal(file.headers['content-type'], 'text/plain; charset=utf-8', name);
    assert.match(file.headers['content-security-policy'], /^sandbox;/);
  }
  assert.equal(contentType('index.html'), 'text/html; charset=utf-8');
  for (const dest of ['image', 'iframe', 'style']) {
    assert.equal((await request(game.port, { path: '/api/live', headers: { [TOKEN_HEADER]: game.token, 'sec-fetch-dest': dest } })).status, 403, dest);
  }
});
