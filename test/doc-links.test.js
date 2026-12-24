// Every link from one document of the project to another, to a picture or to a heading leads somewhere.
// Web addresses are not followed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWeb } from '../scripts/build-web.js';
import { tempDir } from '../scripts/testing.js';
import { CODES } from '../web/languages.js';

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

test('the headings the web page sends people to are in every README', (t) => {
  const out = path.join(tempDir(t), 'site');
  buildWeb({ out, repo: 'https://git.example.org/someone/game', site: '' });
  const page = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  for (const code of CODES) {
    const file = code === 'en' ? 'README.md' : `README.${code}.md`;
    const sent = new RegExp(`class="install" lang="${code}" href="[^"]*#([^"]+)"`).exec(page);
    assert.ok(sent, `${code}: the address is no longer seen`);
    assert.ok(there(file) && anchors(file).includes(sent[1]), `${file}#${sent[1]}`);
  }
});

test('every README leads to the others', () => {
  const readmes = CODES.map((code) => (code === 'en' ? 'README.md' : `README.${code}.md`));
  for (const file of readmes) {
    const top = read(file).split('\n').slice(0, 5).join('\n');
    for (const other of readmes.filter((name) => name !== file)) assert.ok(top.includes(`](${other})`), `${file} -> ${other}`);
  }
});
