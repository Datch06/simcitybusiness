// Every link from one document of the project to another, to a picture or to a heading leads somewhere.
// Web addresses are not followed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
const markdown = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
  const name = path.posix.join(dir, entry.name);
  if (entry.isDirectory()) return ['docs', '.github'].includes(name) || name.startsWith('.github/') ? markdown(name) : [];
  return name.endsWith('.md') ? [name] : [];
});

// What a reader sees as text: an example in a code block or between backticks is not a link.
const prose = (source) => source.replace(/^```[\s\S]*?^```/gm, '').replace(/<!--[\s\S]*?-->/g, '');
const links = (file) => [...prose(read(file)).replace(/`[^`\n]*`/g, '').matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);

// The way GitHub names the place of a heading.
const anchors = (file) => [...prose(read(file)).matchAll(/^#{1,6} +(.+)$/gm)]
  .map(([, title]) => title.trim().toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replaceAll(' ', '-'));

// The capitals count, even on a disk that does not mind them.
const there = (file) => file.split('/').every((name, i, all) => fs.readdirSync(path.join(ROOT, ...all.slice(0, i))).includes(name));

function broken(from, link) {
  const [target, anchor] = link.split('#');
  const file = target ? path.posix.join(path.posix.dirname(from), target) : from;
  if (file.startsWith('..') || !there(file.replace(/\/$/, ''))) return true;
  return Boolean(anchor) && !anchors(file).includes(anchor);
}

test('the links between the documents lead somewhere', () => {
  const files = markdown('');
  for (const known of ['README.md', 'README.fr.md', 'CONTRIBUTING.md', 'SECURITY.md', 'docs/PACKS.md']) assert.ok(files.includes(known), known);
  const inside = files.flatMap((file) => links(file).filter((link) => !/^[a-z]+:/i.test(link)).map((link) => [file, link]));
  assert.ok(inside.length > 10, 'the links are no longer seen');
  assert.deepEqual(inside.filter(([file, link]) => broken(file, link)), []);
  // The check itself: a wrong capital, a missing heading and a way out are all seen.
  for (const wrong of ['readme.md', 'README.md#no-such-heading', '../README.md']) assert.ok(broken('README.md', wrong), wrong);
});

test('the headings the web page sends people to are in both READMEs', () => {
  const sent = /const README = \{ en: '#([^']+)', fr: '[^']*#([^']+)' \}/.exec(read('scripts/build-web.js'));
  assert.ok(sent, 'the addresses are no longer seen');
  assert.ok(anchors('README.md').includes(sent[1]), sent[1]);
  assert.ok(anchors('README.fr.md').includes(sent[2]), sent[2]);
});
