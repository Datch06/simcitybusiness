#!/usr/bin/env node
// Looks for what must never be published: in the tracked files, in the whole history,
// and in the page made by scripts/build-web.js when it is there.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENV_PREFIX } from '../src/config.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const VENDOR = /(^|\/)web\/vendor\//;

const SECRETS = [
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY( BLOCK)?-----/],
  ['cloud key', /\b(AKIA|ASIA)[0-9A-Z]{16}\b|\bAIza[0-9A-Za-z_-]{35}\b/],
  ['api key', /\b(sk|rk)-[A-Za-z0-9_-]{20,}|\b[sr]k_live_[A-Za-z0-9]{16,}/],
  ['access token', /\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{50,}|\bxox[abprs]-[A-Za-z0-9-]{10,}|\bnpm_[A-Za-z0-9]{36}\b/],
  ['web token', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['bot token', /\b\d{8,10}:AA[A-Za-z0-9_-]{33}\b/],
  ['assigned secret', /\b(api[_-]?key|secret|passwd|password|token)\b["']?\s*[:=]\s*["'][A-Za-z0-9/+_=-]{16,}["']/i],
];

// Public by nature: documentation domains and the addresses git services give out.
const HARMLESS_MAIL = /@(example\.(com|org|net)|[\w.-]*\.invalid|users\.noreply\.github\.com)$|^noreply@/i;

const PERSONAL = [
  ['e-mail address', /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => !HARMLESS_MAIL.test(m)],
  ['IP address', /(?<![\w.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\w.])/g,
    (m) => !m.startsWith('127.') && m !== '0.0.0.0'],
  ['home path', /(\/Users\/|\/home\/|[A-Za-z]:\\+Users\\+)[A-Za-z0-9._-]+/g, () => true],
];

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

function privateWords() {
  const file = process.env[`${ENV_PREFIX}_PRIVATE_WORDS`];
  if (!file) return [];
  const relative = path.relative(ROOT, path.resolve(file));
  if (!relative.startsWith('..') && !path.isAbsolute(relative)) {
    console.error('The private word list must live outside the repository.');
    process.exit(2);
  }
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).map((w) => w.trim().toLowerCase()).filter((w) => w && !w.startsWith('#'));
}

const words = privateWords();
const hits = new Set();

// The value found is never printed: a scan log must not become a leak itself.
function inspect(line, where, vendored) {
  for (const [label, pattern] of SECRETS) if (pattern.test(line)) hits.add(`${where}: ${label}`);
  const lower = line.toLowerCase();
  words.forEach((word, i) => { if (lower.includes(word)) hits.add(`${where}: private word number ${i + 1}`); });
  // Third party code carries its authors' addresses.
  if (vendored) return;
  for (const [label, pattern, counts] of PERSONAL) {
    if ([...line.matchAll(pattern)].some((m) => counts(m[0]))) hits.add(`${where}: ${label}`);
  }
}

const made = path.join(ROOT, 'dist-web');
const built = fs.existsSync(made)
  ? fs.readdirSync(made, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
    .map((e) => path.relative(ROOT, path.join(e.parentPath ?? e.path, e.name)).replaceAll('\\', '/'))
  : [];

for (const file of [...git('ls-files', '-z').split('\0').filter(Boolean), ...built]) {
  inspect(file, `${file} (name)`, false);
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) continue;
  fs.readFileSync(full, 'utf8').split('\n').forEach((line, i) => inspect(line, `${file}:${i + 1}`, VENDOR.test(file)));
}

let commit = '';
let file = '';
const hasHistory = git('rev-list', '--all', '--count').trim() !== '0';
const log = hasHistory ? git('log', '--all', '-p', '--no-color', '--no-ext-diff', '--format=commit %H%n%an <%ae>%n%cn <%ce>%n%B') : '';
for (const line of log.split('\n')) {
  if (/^commit [0-9a-f]{40}$/.test(line)) [commit, file] = [line.slice(7, 17), ''];
  else if (line.startsWith('diff --git ')) file = line.split(' b/').pop();
  else inspect(line, `history ${commit} ${file || '(message)'}`, VENDOR.test(file));
}

// The words of a tag are public too.
for (const line of git('for-each-ref', 'refs/tags', '--format=%(refname) %(taggername) %(taggeremail)%0a%(contents)').split('\n')) inspect(line, 'a tag', false);

if (hits.size) {
  console.error([...hits].join('\n'));
  console.error(`${hits.size} problem(s) found.`);
  process.exit(1);
}
console.log(`Nothing found${words.length ? ` (${words.length} private words checked)` : ''}${built.length ? `, the ${built.length} files of dist-web/ included` : ''}.`);
