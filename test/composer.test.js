// The box where a mission is written takes files too. No browser here: just enough of a page to run it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ATTACH } from '../src/core/attach.js';
import { createComposer } from '../web/hud/composer.js';
import { setLocale } from '../web/hud/i18n.js';
import { ATTACH as IN_THE_PAGE, attachRefusal, decodeText } from '../web/hud/model.js';
import { until } from '../scripts/testing.js';

class Element {
  constructor(tag) {
    const classes = new Set();
    Object.assign(this, { tag, attrs: {}, listeners: {}, children: [], style: {}, dataset: {}, value: '', textContent: '', hidden: false });
    this.classList = {
      add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c),
      toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
    };
  }

  setAttribute(name, value) {
    this.attrs[name] = value;
    if (name === 'hidden') this.hidden = true;
  }

  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }

  append(...children) {
    for (const child of children) {
      if (child instanceof Element) child.parent = this;
      this.children.push(child);
    }
  }

  replaceChildren(...children) {
    this.children = [];
    this.append(...children);
  }

  get form() { return this.parent?.tag === 'form' ? this.parent : this.parent?.form; }

  contains(other) { return this.all().includes(other); }

  all() { return [this, ...this.children.filter((c) => c instanceof Element).flatMap((c) => c.all())]; }

  focus() {}

  click() {}

  // -> whether the browser was told not to do what it does by itself
  fire(type, event = {}) {
    let prevented = false;
    for (const listener of this.listeners[type] ?? []) listener({ preventDefault: () => { prevented = true; }, ...event });
    return prevented;
  }
}

const table = (name) => JSON.parse(fs.readFileSync(new URL(`../web/i18n/${name}.json`, import.meta.url), 'utf8'));

test('the page and the game agree on what may be given, and every refusal has its sentence', async () => {
  assert.deepEqual(IN_THE_PAGE, ATTACH);
  const source = fs.readFileSync(new URL('../src/core/attach.js', import.meta.url), 'utf8');
  const codes = [...source.matchAll(/refuse\('(file_\w+)'/g)].map((m) => m[1]);
  assert.ok(codes.length >= 5);
  for (const locale of ['en', 'fr']) for (const code of codes) assert.ok(table(locale)[`error.${code}`], `${locale}: ${code}`);

  assert.equal(attachRefusal({ name: 'a.CSV', size: 200 * 1024 }, 4), null);
  assert.equal(attachRefusal({ name: 'a.csv', size: 1 }, 5), 'file_count');
  assert.equal(attachRefusal({ name: '.env.txt', size: 1 }, 0), 'file_name');
  assert.equal(attachRefusal({ name: 'a.pdf', size: 1 }, 0), 'file_type');
  assert.equal(attachRefusal({ name: 'a.txt', size: 200 * 1024 + 1 }, 0), 'file_size');
  assert.equal(decodeText(new Uint8Array([0xef, 0xbb, 0xbf, 0xc3, 0xa9])), 'é', 'without the mark some programs put first');
  assert.equal(decodeText(new Uint8Array([0xe9, 0x74, 0xe9])), 'été', 'a table saved in the older Windows alphabet');
  assert.equal(decodeText(new Uint8Array([0x50, 0x4b, 0, 1])), null);
});

test('files are chosen or dropped, listed, taken off, and leave with the mission', async (t) => {
  const before = [globalThis.document, globalThis.Node, globalThis.fetch];
  t.after(() => { [globalThis.document, globalThis.Node, globalThis.fetch] = before; });
  globalThis.Node = Element;
  globalThis.document = {
    documentElement: {}, activeElement: null,
    createElement: (tag) => new Element(tag), createElementNS: (_, tag) => new Element(tag),
  };
  globalThis.fetch = async (url) => ({ json: async () => JSON.parse(fs.readFileSync(url, 'utf8')) });
  await setLocale('en');

  const box = new Element('div');
  const sent = [];
  const refused = [];
  let takes = false;
  const composer = createComposer(box, {
    create: async (mission) => { sent.push(mission); return takes; },
    toast: (text) => refused.push(text),
  });
  composer.update({ locale: 'en', state: { employees: [], rooms: [], energy: { used: 0, max: 20 }, settings: { engine: 'demo' } } });
  const find = (test) => box.all().find(test);
  const input = find((e) => e.attrs.id === 'mission');
  const picker = find((e) => e.attrs.type === 'file');
  const button = find((e) => e.attrs['aria-label'] === 'Attach text files');
  const list = find((e) => e.attrs.class === 'attached');
  const names = () => list.children.map((li) => li.children[0].children[0]);
  assert.ok(button && picker.hidden && list.hidden);
  assert.equal(picker.attrs.accept, '.txt,.md,.csv,.json,.html');

  picker.files = [new File(['one'], 'one.txt'), new File(['x'], 'photo.png')];
  picker.fire('change');
  await until(() => names().length === 1, { label: 'the chosen file' });
  assert.deepEqual(refused, ['photo.png: Only .txt, .md, .csv, .json and .html files.']);

  const dataTransfer = { types: ['Files'], files: [2, 3, 4, 5, 6].map((n) => new File([`${n}`], `${n}.md`)) };
  assert.equal(box.fire('dragover', { dataTransfer }), true);
  assert.equal(box.fire('drop', { dataTransfer }), true, 'the browser does not leave the game to show the file');
  await until(() => names().length === 5, { label: 'the dropped files' });
  assert.match(refused.at(-1), /^6\.md: Five files at most/);
  // Words dragged into the text are left to the browser.
  assert.equal(box.fire('drop', { dataTransfer: { types: ['text/plain'] } }), false);

  list.children[1].children[0].fire('click');
  assert.deepEqual(names(), ['one.txt', '3.md', '4.md', '5.md']);

  input.value = 'Sum these up';
  const submit = async () => {
    const count = sent.length;
    input.form.fire('submit');
    await until(() => sent.length > count, { label: 'sent' });
    await new Promise((next) => { setImmediate(next); });
  };
  await submit();
  assert.deepEqual(sent[0].files[0], { name: 'one.txt', text: 'one' });
  assert.equal(names().length, 4, 'a refused mission keeps its files');
  takes = true;
  await submit();
  assert.deepEqual([names(), list.hidden, input.value], [[], true, '']);
});

test("a file let go beside the box is not shown by the browser in place of the game", async () => {
  const { holdFiles } = await import("../web/hud/composer.js");
  const page = new Element("window");
  holdFiles(page);
  const dataTransfer = { types: ["Files"], dropEffect: "copy" };
  assert.equal(page.fire("dragover", { dataTransfer }), true);
  assert.equal(dataTransfer.dropEffect, "none", "the pointer says it cannot go there");
  assert.equal(page.fire("drop", { dataTransfer }), true);
  // Over the box, which has already taken it, nothing is changed.
  const taken = { types: ["Files"], dropEffect: "copy" };
  page.fire("dragover", { dataTransfer: taken, defaultPrevented: true });
  assert.equal(taken.dropEffect, "copy");
  assert.equal(page.fire("drop", { dataTransfer: { types: ["text/plain"] } }), false, "words are left to the browser");
  assert.match(fs.readFileSync(new URL("../web/app.js", import.meta.url), "utf8"), /holdFiles\(window\);/);
});

test('the empty box says one word when its words do not fit, takes the whole width when that is still too long, and is measured again in another language', async (t) => {
  const before = [globalThis.document, globalThis.Node, globalThis.fetch, globalThis.getComputedStyle];
  t.after(() => { [globalThis.document, globalThis.Node, globalThis.fetch, globalThis.getComputedStyle] = before; });
  globalThis.Node = Element;
  globalThis.document = {
    documentElement: {}, activeElement: null, createElementNS: (_, tag) => new Element(tag),
    // A pen that counts ten points a letter.
    createElement: (tag) => Object.assign(new Element(tag), tag === 'canvas' ? { getContext: () => ({ measureText: (text) => ({ width: text.length * 10 }) }) } : {}),
  };
  globalThis.getComputedStyle = () => ({ paddingLeft: '8px', paddingRight: '8px' });
  globalThis.fetch = async (url) => ({ json: async () => JSON.parse(fs.readFileSync(url, 'utf8')) });
  const words = (code) => table(code)['compose.placeholder'].length * 10;
  assert.ok(words('en') < words('fr'), 'French is the longer one');

  const box = new Element('div');
  const composer = createComposer(box, {});
  const input = box.all().find((e) => e.attrs.id === 'mission');
  input.clientWidth = words('en') + 16;
  const seen = async (locale) => {
    await setLocale(locale);
    composer.update({ locale, state: { employees: [], rooms: [], energy: { used: 0, max: 20 }, settings: { engine: 'demo' } } });
    return [input.placeholder, input.form.classList.contains('long')];
  };
  const [en, fr] = [table('en'), table('fr')];
  assert.deepEqual(await seen('en'), [en['compose.placeholder'], false]);
  assert.deepEqual(await seen('fr'), [fr['compose.short'], false]);
  assert.deepEqual(await seen('en'), [en['compose.placeholder'], false]);
  // Large letters on a narrow screen: even one word would be cut, so the whole width and the whole words.
  input.clientWidth = fr['compose.short'].length * 10 + 6;
  assert.deepEqual(await seen('fr'), [fr['compose.placeholder'], true]);
});
