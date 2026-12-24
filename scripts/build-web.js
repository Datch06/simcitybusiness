#!/usr/bin/env node
// Makes the page that plays the demo without a server: node scripts/build-web.js [--out DIR] [--repo URL] [--site URL] [--serve [--port N]]
// Nothing is translated or bundled: the files of the game are copied as they are, and an import map in the page
// puts the few files of play/ in the place of Node and of the server.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import zlib from 'node:zlib';
import { APP_NAME, REPOSITORY, SITE } from '../src/config.js';
import { contentType, resolveInside, send } from '../src/server/static.js';
import { glued } from '../web/hud/i18n.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// What stands for what in the page.
export const STAND_INS = {
  'node:crypto': 'play/node/crypto.js',
  'node:fs': 'play/node/fs.js',
  'node:os': 'play/node/os.js',
  'node:path': 'play/node/path.js',
  'node:timers/promises': 'play/node/timers.js',
  'node:url': 'play/node/url.js',
  'web/hud/api.js': 'play/api.js',
  'src/engines/index.js': 'play/engines.js',
};
const GAME = ['play/start.js', 'play/api.js', 'web/app.js'];
const OFFICE = 'web/scene/index.js';
const EXTRAS = ['web/hud/style.css', 'web/i18n/en.json', 'web/i18n/fr.json', 'play/style.css', 'play/cover.en.webp', 'play/cover.fr.webp', 'web/vendor/three/LICENSE', 'web/vendor/three/LICENSE-earcut', 'LICENSE'];
const PAGES = { en: 'index.html', fr: 'fr.html' };
const PICTURES = { en: 'share.en.jpg', fr: 'share.fr.jpg' };
const README = { en: '#start-in-two-minutes', fr: '/blob/main/README.fr.md#lancer-en-deux-minutes' };

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
const sha = (text, form = 'base64') => crypto.createHash('sha256').update(text).digest(form);
const escape = (value) => value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const STATIC = /^(?:import|export)\s+(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm;
const DYNAMIC = /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g;

// Every module the page can reach from these ones, and nothing else.
function reach(starts, stopAt = []) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file) || stopAt.includes(file)) return;
    seen.add(file);
    const source = read(file);
    for (const [, wanted] of [...source.matchAll(STATIC), ...source.matchAll(DYNAMIC)]) {
      const target = wanted.startsWith('.') ? path.posix.join(path.posix.dirname(file), wanted) : wanted;
      const real = STAND_INS[target] ?? target;
      if (!fs.existsSync(path.join(ROOT, real))) throw new Error(`${file} asks for ${wanted}, which the page does not have.`);
      visit(real);
    }
  };
  starts.forEach(visit);
  return [...seen];
}

// The 3D library is half comments. Whole comment lines go, the licence stays, the code is not touched.
export function lighter(source) {
  const out = [];
  let inside = null;
  for (const line of source.split('\n')) {
    if (!inside && /^\s*\/\*\*/.test(line)) inside = [];
    if (inside) {
      inside.push(line);
      if (!line.includes('*/')) continue;
      if (!/\*\/\s*$/.test(line) || inside.join('\n').includes('@license')) out.push(...inside);
      inside = null;
    } else if (!/^\s*\/\//.test(line) && line.trim()) out.push(line.replace(/^\t+/, ''));
  }
  return out.join('\n');
}

// The texts, the pieces of work and the packs: what the local game reads from its own folder.
function gameFiles() {
  const list = (dir, keep) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const name = `${dir}/${entry.name}`;
    if (entry.name.startsWith('.')) return [];
    return entry.isDirectory() ? list(name, keep) : keep.test(name) ? [name] : [];
  });
  const names = [...list('src', /\.json$/), ...list('packs', /\.(json|md|txt)$/)].sort();
  return JSON.stringify(Object.fromEntries(names.map((name) => [name, read(name)])));
}

// Scripts and data come from this page only, and nothing is sent anywhere else.
export const policy = (inline) => [
  "default-src 'none'", `script-src 'self' ${inline.map((text) => `'sha256-${sha(text)}'`).join(' ')}`,
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "connect-src 'self'",
  "base-uri 'none'", "form-action 'none'", "object-src 'none'", "worker-src 'none'",
].join('; ');

function drawPage({ lang, folder, game, office, repo, site }) {
  const tables = { en: JSON.parse(read('web/i18n/en.json')), fr: glued(JSON.parse(read('web/i18n/fr.json'))) };
  const say = (locale, key) => {
    if (!tables[locale][key]) throw new Error(`No text "${key}" in ${locale}.`);
    return escape(tables[locale][key].replaceAll('{app}', APP_NAME));
  };
  const both = (key) => `<span class="both">${Object.keys(tables).map((l) => `<span lang="${l}">${say(l, key)}</span>`).join('')}</span>`;
  const local = read('web/index.html');
  const first = read('play/first.js').trim();
  const imports = JSON.stringify({
    imports: Object.fromEntries([
      ['three', 'web/vendor/three/three.module.js'], ...Object.entries(STAND_INS),
    ].map(([name, file]) => [name.includes('/') && !name.startsWith('node:') ? `./${folder}/${name}` : name, `./${folder}/${file}`])),
  });
  const address = site && new URL(site.endsWith('/') ? site : `${site}/`).href;
  const own = address + (lang === 'en' ? '' : PAGES[lang]);
  const blanks = {
    lang, folder, first, imports, name: escape(APP_NAME),
    auto: lang === 'en' ? ' data-lang="auto"' : '',
    policy: policy([first, imports]),
    icon: /^\s*<link rel="icon".*$/m.exec(local)[0],
    // The shell of the local page, without its own scripts.
    shell: /<body>\n([\s\S]*?)\s*<\/body>/.exec(local)[1].replace(/\n\s*<noscript>.*<\/noscript>/, ''),
    addresses: address ? [
      `<link rel="canonical" href="${escape(own)}">`,
      ...Object.keys(PAGES).map((l) => `<link rel="alternate" hreflang="${l === 'en' ? 'x-default' : l}" href="${escape(address + (l === 'en' ? '' : PAGES[l]))}">`),
      `<meta property="og:url" content="${escape(own)}">`,
      `<meta property="og:image" content="${escape(address)}${PICTURES[lang]}">`,
      '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
    ].map((line) => `  ${line}`).join('\n') : '',
    links: [...game.map((file) => ['modulepreload', file]), ...office.map((file) => ['office', file])]
      .map(([rel, file]) => `  <link rel="${rel}" href="./${folder}/${file}">`).join('\n'),
    install: repo ? Object.keys(tables).map((l) =>
      `    <a class="install" lang="${l}" href="${escape(repo + README[l])}" target="_blank" rel="noopener noreferrer">${say(l, 'play.install')}</a>`).join('\n') : '',
  };
  return read('play/index.html').replace(/\{\{(=?)([\w.]+)\}\}/g, (all, plain, name) => {
    if (name.startsWith('play.')) return plain ? say(lang, name) : both(name);
    if (blanks[name] === undefined) throw new Error(`play/index.html: ${all} means nothing.`);
    return blanks[name];
  }).replace(/\n(?:[ \t]*\n)+/g, '\n');
}

const weigh = (list) => list.reduce((sum, body) => sum + zlib.gzipSync(body).length, 0);

export function buildWeb({ out = path.join(ROOT, 'dist-web'), repo = REPOSITORY, site = SITE } = {}) {
  const address = repo.replace(/\/+$/, '');
  for (const given of [address, site]) if (given && new URL(given).protocol !== 'https:') throw new Error(`Not an https address: ${given}`);
  const game = reach(GAME, [OFFICE]);
  const office = reach([OFFICE], game);
  const files = new Map([['game-files.json', Buffer.from(gameFiles())]]);
  for (const file of [...game, ...office, ...EXTRAS]) {
    files.set(file, file.includes('/three/three.') ? Buffer.from(lighter(read(file))) : fs.readFileSync(path.join(ROOT, file)));
  }
  // A new version has a new folder: a browser never mixes the files of two versions.
  const print = [...files].map(([name, body]) => `${name} ${sha(body, 'hex')}`).sort().join('\n');
  const folder = `v-${sha(print, 'hex').slice(0, 10)}`;

  const pages = Object.fromEntries(Object.entries(PAGES).map(([lang, name]) =>
    [name, drawPage({ lang, folder, game, office, repo: address, site })]));
  clear(out);
  const write = (name, body) => {
    const target = path.join(out, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, body);
  };
  for (const [name, body] of files) write(`${folder}/${name}`, body);
  for (const name of Object.values(PICTURES)) write(name, fs.readFileSync(path.join(ROOT, 'play', name)));
  // The page itself comes last.
  for (const [name, body] of Object.entries(pages)) write(name, body);

  const first = [Buffer.from(pages[PAGES.en]), ...[...game, 'game-files.json', ...EXTRAS.filter((f) => !/LICENSE|\.fr\.webp|fr\.json/.test(f))].map((f) => files.get(f))];
  return { out, folder, game, office, first: { files: first.length, bytes: weigh(first) }, later: { files: office.length, bytes: weigh(office.map((f) => files.get(f))) } };
}

// Only what an earlier build made may be removed: a wrong --out must not empty somebody's folder.
function clear(out) {
  if (!fs.existsSync(out)) return;
  const strange = fs.readdirSync(out).filter((name) => ![...Object.values(PAGES), ...Object.values(PICTURES), '.DS_Store'].includes(name) && !/^v-[0-9a-f]{10}$/.test(name));
  if (strange.length) throw new Error(`${out} holds something else (${strange[0]}). Choose another folder.`);
  fs.rmSync(out, { recursive: true, force: true });
}

// To look at the result here. A real host sends the files the same way: as they are, compressed.
export function serveWeb(out, port) {
  const server = http.createServer((req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://127.0.0.1');
      const file = resolveInside(out, pathname === '/' ? PAGES.en : decodeURIComponent(pathname.slice(1)));
      send(req, res, { body: fs.readFileSync(file), type: contentType(file) });
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` }));
  });
}

async function main() {
  const { values } = parseArgs({ options: {
    out: { type: 'string' }, repo: { type: 'string' }, site: { type: 'string' }, serve: { type: 'boolean' }, port: { type: 'string', default: '4880' },
  } });
  const made = buildWeb({
    ...(values.out && { out: path.resolve(values.out) }), ...(values.repo && { repo: values.repo }), ...(values.site && { site: values.site }),
  });
  const size = ({ files, bytes }) => `${Math.round(bytes / 1024)} KB compressed, ${files} files`;
  console.log(`Made ${made.out}\n  before the first decision: ${size(made.first)}\n  the 3D office, after: ${size(made.later)}`);
  if (!(values.repo ?? REPOSITORY)) console.log('  REPOSITORY is empty in src/config.js: the page does not link to the installation.');
  if (!(values.site ?? SITE)) console.log('  SITE is empty in src/config.js: networks will not find the picture to share.');
  if (values.serve) console.log(`Open ${(await serveWeb(made.out, Number(values.port))).url} (Ctrl+C to stop)`);
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1] ?? '')).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
