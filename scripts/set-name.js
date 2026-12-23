#!/usr/bin/env node
// Renames the game everywhere: node scripts/set-name.js "Display Name" identifier
// The code reads the name from src/config.js. A few static files cannot, so they are rewritten here.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SKIP = new Set(['.git', 'node_modules', 'vendor']);
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} .'’-]{0,39}$/u;
const ID = /^[a-z][a-z0-9-]{1,39}$/;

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

export function setName(root, name, id) {
  if (!NAME.test(name ?? '')) throw new Error('The name: 1 to 40 letters, digits, spaces, dots, dashes or apostrophes.');
  if (!ID.test(id ?? '')) throw new Error('The identifier: 2 to 40 lower case letters, digits and dashes, starting with a letter.');
  const config = path.join(root, 'src/config.js');
  const found = /export const SLUG = '([^']+)';/.exec(fs.readFileSync(config, 'utf8'));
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
    [/(?<=export const SLUG = ).*(?=;)/, quoted(id)]);
  edit(path.join(root, 'package.json'),
    [new RegExp(`(?<="name": ")${was}(?=")`), id],
    [new RegExp(`(?<="bin": \\{ ")${was}(?=")`), id]);
  edit(path.join(root, '.gitignore'), [new RegExp(`(?<=^/\\.)${was}(?=/$)`, 'm'), id]);
  // In documents the displayed name sits between two comments, invisible once rendered.
  // The identifier is only replaced where it can be nothing else: the word alone may mean something.
  for (const file of markdownFiles(root)) {
    edit(file,
      [/(?<=<!-- name -->).*?(?=<!-- \/name -->)/g, name],
      [/ ?<!-- working -->.*?<!-- \/working -->/g, ''],
      [new RegExp(`(?<=~/\\.|\\bcd |\\bREPOSITORY_ADDRESS )${was}(?![\\w-])`, 'g'), id],
      [new RegExp(`(?<![A-Z0-9_])${envPrefix(old)}(?=_(DATA|PRIVATE_WORDS)\\b)`, 'g'), envPrefix(id)],
      [new RegExp(`x-${was}-token`, 'g'), `x-${id}-token`]);
  }
  return changed;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    const changed = setName(fileURLToPath(new URL('..', import.meta.url)), process.argv[2], process.argv[3]);
    console.log(changed.length ? `Changed:\n  ${changed.join('\n  ')}` : 'Nothing to change.');
    console.log('Now run: node --test');
  } catch (error) {
    console.error(`${error.message}\nUsage: node scripts/set-name.js "Display Name" identifier`);
    process.exit(1);
  }
}
