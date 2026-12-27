#!/usr/bin/env node
// Renames the game everywhere: node scripts/set-name.js "Display Name" identifier [--repo URL] [--site URL]
// The code reads the name from src/config.js. A few static files cannot, so they are rewritten here.
// --repo: where the source code is published. --site: where the page that plays in the browser is.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const SKIP = new Set(['.git', 'node_modules', 'vendor', 'dist-web', 'dist-package']);
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} .'’-]{0,39}$/u;
const ID = /^[a-z][a-z0-9-]{1,39}$/;

// The name as it is written in the files a player downloads: no space and no apostrophe, so that their address stays
// the one that was said.
export const fileStem = (name) => name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

const envPrefix = (id) => id.toUpperCase().replaceAll('-', '_');
const quoted = (value) => `'${value.replaceAll("'", "\\'")}'`;
const escaped = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function markdownFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(full);
    return entry.name.endsWith('.md') ? [full] : [];
  });
}

function webAddress(value) {
  const { protocol, href } = new URL(value);
  if (protocol !== 'https:') throw new Error(`Not an https address: ${value}`);
  return href.replace(/\/$/, '');
}

export function setName(root, name, id, { repo, site } = {}) {
  if (!NAME.test(name ?? '')) throw new Error('The name: 1 to 40 letters, digits, spaces, dots, dashes or apostrophes.');
  if (!ID.test(id ?? '')) throw new Error('The identifier: 2 to 40 lower case letters, digits and dashes, starting with a letter.');
  const config = path.join(root, 'src/config.js');
  const settings = fs.readFileSync(config, 'utf8');
  const found = /export const SLUG = '([^']+)';/.exec(settings);
  const published = /export const REPOSITORY = '([^']+)';/.exec(settings)?.[1];
  if (!found) throw new Error('SLUG not found in src/config.js.');
  const old = found[1];
  const changed = [];
  const edit = (file, ...replacements) => {
    if (!fs.existsSync(file)) return;
    const before = fs.readFileSync(file, 'utf8');
    const after = replacements.reduce((text, [pattern, value]) => text.replace(pattern, () => value), before);
    if (after === before) return;
    fs.writeFileSync(file, after);
    changed.push(path.relative(root, file));
  };
  const was = escaped(old);

  edit(config,
    [/(?<=export const APP_NAME = ).*(?=;)/, quoted(name)],
    [/(?<=export const SLUG = ).*(?=;)/, quoted(id)],
    ...(repo ? [[/(?<=export const REPOSITORY = ).*(?=;)/, quoted(webAddress(repo))]] : []),
    ...(site ? [[/(?<=export const SITE = ).*(?=;)/, quoted(webAddress(site))]] : []));
  edit(path.join(root, 'package.json'),
    [new RegExp(`(?<="name": ")${was}(?=")`), id],
    [new RegExp(`(?<="bin": \\{ ")${was}(?=")`), id]);
  edit(path.join(root, '.gitignore'), [new RegExp(`(?<=^/\\.)${was}(?=/$)`, 'm'), id]);
  const called = /export const APP_NAME = '((?:\\.|[^'\\])*)';/.exec(settings)?.[1].replaceAll("\\'", "'");
  // In documents the displayed name sits between two comments, invisible once rendered. Between backticks, where
  // a comment would show, it is the name of a file or a folder of the program.
  // The identifier is only replaced where it can be nothing else: the word alone may mean something.
  for (const file of markdownFiles(root)) {
    edit(file,
      [/(?<=<!-- name -->).*?(?=<!-- \/name -->)/g, name],
      [/ ?<!-- working -->.*?<!-- \/working -->/g, ''],
      ...(called ? [
        [new RegExp(`(?<=\`[^\`\n]*)${escaped(fileStem(called))}(?=-(?:mac|windows|linux)\\b[^\`\n]*\`)`, 'g'), fileStem(name)],
        [new RegExp(`(?<=\`[^\`\n]*)${escaped(called)}(?!-(?:mac|windows|linux)\\b)(?=[^\`\n]*\`)`, 'g'), name],
      ] : []),
      ...(repo && published ? [[new RegExp(`${escaped(published)}(?=\\.git\\b|/releases\\b)`, 'g'), webAddress(repo)]] : []),
      [new RegExp(`(?<=~/\\.|\\bcd |[\`\\\\]\\.|\\bapt remove )${was}(?![\\w-])`, 'g'), id],
      [new RegExp(`(?<![A-Z0-9_])${envPrefix(old)}(?=_(DATA|PRIVATE_WORDS)\\b)`, 'g'), envPrefix(id)],
      [new RegExp(`x-${was}-token`, 'g'), `x-${id}-token`]);
  }
  return changed;
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1] ?? '')).href) {
  try {
    const { positionals, values } = parseArgs({ allowPositionals: true, options: { repo: { type: 'string' }, site: { type: 'string' } } });
    const changed = setName(fileURLToPath(new URL('..', import.meta.url)), positionals[0], positionals[1], values);
    console.log(changed.length ? `Changed:\n  ${changed.join('\n  ')}` : 'Nothing to change.');
    console.log('Now run: node --test');
    console.log('The page that plays in the browser holds a copy of the name. Make it again: node scripts/build-web.js');
  } catch (error) {
    console.error(`${error.message}\nUsage: node scripts/set-name.js "Display Name" identifier [--repo URL] [--site URL]`);
    process.exit(1);
  }
}
