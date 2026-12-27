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
import { APP_NAME, REPOSITORY, SITE, SLUG, VERSION } from '../src/config.js';
import { contentType, resolveInside, send } from '../src/server/static.js';
import { glued } from '../web/hud/i18n.js';
import { CODES, TRANSLATIONS, language } from '../web/languages.js';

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
  'src/skills.js': 'play/no-skills.js',
  'web/hud/skills.js': 'play/no-skills.js',
  'web/hud/market.js': 'play/no-skills.js',
};
const GAME = ['play/start.js', 'play/api.js', 'web/app.js'];
const OFFICE = 'web/scene/index.js';
const there = (file) => fs.existsSync(path.join(ROOT, file));
// A language without its own picture or README shows the English one.
const own = (file, code) => (there(file(code)) ? file(code) : file('en'));
const cover = (code) => own((c) => `play/cover.${c}.webp`, code);
const EXTRAS = [...new Set(['web/hud/style.css', ...CODES.map((c) => own((l) => `web/i18n/${l}.json`, c)), 'play/style.css', ...CODES.map(cover),
  'web/vendor/three/LICENSE', 'web/vendor/three/LICENSE-earcut', 'LICENSE'])];
const PAGES = Object.fromEntries(CODES.map((c) => [c, c === 'en' ? 'index.html' : `${c.toLowerCase()}.html`]));
// A phone installs the page from these. One sheet of information per language: its name, and the page it opens.
const ICONS = ['play/icons/icon-192.png', 'play/icons/icon-512.png', 'play/icons/maskable-512.png', 'play/icons/apple-touch.png'];
const MANIFESTS = Object.fromEntries(CODES.map((c) => [c, c === 'en' ? 'manifest.webmanifest' : `manifest.${c.toLowerCase()}.webmanifest`]));
const WORKER = 'sw.js';
// The background of the page, in web/hud/style.css.
const PAPER = '#e9d9bf';
const PICTURES = Object.fromEntries(CODES.map((c) => [c, path.posix.basename(own((l) => `play/share.${l}.jpg`, c))]));
// The language of a file that only that language reads, or null.
export const onlyFor = (name) => TRANSLATIONS.find((c) => name.endsWith(`/${c}.json`) || new RegExp(`\\.${c}\\.(json|md|webp)$`).test(name)) ?? null;

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
const sha = (text, form = 'base64') => crypto.createHash('sha256').update(text).digest(form);
const escape = (value) => value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// The first section of a README says how to start: the page leads there.
function installLink(code) {
  const file = path.posix.basename(own((l) => (l === 'en' ? 'README.md' : `README.${l}.md`), code));
  // The part that says how to install is marked: what the software is for comes before it.
  const anchor = /^<!-- install -->\n## +(.+)$/m.exec(read(file))[1].trim().toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replaceAll(' ', '-');
  return file === 'README.md' ? `#${anchor}` : `/blob/main/${file}#${anchor}`;
}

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
// -> one file with what everybody reads, English included, and one more for each other language.
function gameFiles() {
  const list = (dir, keep) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const name = `${dir}/${entry.name}`;
    if (entry.name.startsWith('.')) return [];
    return entry.isDirectory() ? list(name, keep) : keep.test(name) ? [name] : [];
  });
  const names = [...list('src', /\.json$/), ...list('packs', /\.(json|md|txt)$/)].sort();
  const bundle = (code) => Buffer.from(JSON.stringify(Object.fromEntries(names.filter((name) => onlyFor(name) === code).map((name) => [name, read(name)]))));
  return [['game-files.json', bundle(null)], ...TRANSLATIONS.map((code) => [`game-files.${code}.json`, bundle(code)])];
}

// Scripts and data come from this page only, and nothing is sent anywhere else.
export const policy = (inline) => [
  "default-src 'none'", `script-src 'self' ${inline.map((text) => `'sha256-${sha(text)}'`).join(' ')}`,
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "connect-src 'self'",
  "base-uri 'none'", "form-action 'none'", "object-src 'none'", "worker-src 'self'", "manifest-src 'self'",
].join('; ');

function drawPage({ lang, folder, game, office, repo, site }) {
  const tables = Object.fromEntries(CODES.map((code) => {
    const table = JSON.parse(read(own((l) => `web/i18n/${l}.json`, code)));
    return [code, language(code).spaced ? glued(table) : table];
  }));
  const say = (locale, key) => {
    const text = tables[locale][key] ?? tables.en[key];
    if (!text) throw new Error(`No text "${key}" in ${locale}.`);
    return escape(text.replaceAll('{app}', APP_NAME));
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
  // As a host serves it, without .html: an address that sends elsewhere is ignored by search engines.
  const at = (l) => address + (l === 'en' ? '' : PAGES[l].replace(/\.html$/, ''));
  const here = at(lang);
  const blanks = {
    lang, folder, first, imports, name: escape(APP_NAME), manifest: MANIFESTS[lang],
    auto: lang === 'en' ? ` data-lang="auto" data-langs="${CODES.join(' ')}"` : '',
    // Every language is written in the page before any code: one is shown.
    shown: CODES.map((c) => `html[lang="${c}"] :is(.both, #strip) > [lang]:not([lang="${c}"]) { display: none; }`).join(' '),
    covers: CODES.map((c) => `      <img lang="${c}" src="./${folder}/${cover(c)}" width="1200" height="675" loading="lazy" alt="">`).join('\n'),
    choices: CODES.map((c) => `<option value="${c}" lang="${c}">${escape(language(c).name)}</option>`).join(''),
    label: both('language'),
    policy: policy([first, imports]),
    icon: /^\s*<link rel="icon".*$/m.exec(local)[0],
    // The shell of the local page, without its own scripts.
    shell: /<body>\n([\s\S]*?)\s*<\/body>/.exec(local)[1].replace(/\n\s*<noscript>.*<\/noscript>/, ''),
    addresses: address ? [
      `<link rel="canonical" href="${escape(here)}">`,
      ...Object.keys(PAGES).map((l) => `<link rel="alternate" hreflang="${l === 'en' ? 'x-default' : l}" href="${escape(at(l))}">`),
      `<meta property="og:url" content="${escape(here)}">`,
      `<meta property="og:image" content="${escape(address)}${PICTURES[lang]}">`,
      '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
    ].map((line) => `  ${line}`).join('\n') : '',
    links: [...game.map((file) => ['modulepreload', file]), ...office.map((file) => ['office', file])]
      .map(([rel, file]) => `  <link rel="${rel}" href="./${folder}/${file}">`).join('\n'),
    install: repo ? CODES.map((l) =>
      `    <a class="install" lang="${l}" href="${escape(repo + installLink(l))}" target="_blank" rel="noopener noreferrer">${say(l, 'play.install')}</a>`).join('\n') : '',
  };
  return read('play/index.html').replace(/\{\{(=?)([\w.]+)\}\}/g, (all, plain, name) => {
    if (name.startsWith('play.')) return plain ? say(lang, name) : both(name);
    if (blanks[name] === undefined) throw new Error(`play/index.html: ${all} means nothing.`);
    return blanks[name];
  }).replace(/\n(?:[ \t]*\n)+/g, '\n');
}

// Everything is relative to the folder the sheet sits in: the site may be published anywhere.
function manifest(lang) {
  const table = JSON.parse(read(own((l) => `web/i18n/${l}.json`, lang)));
  const icon = (file, size, purpose) => ({ src: file, sizes: `${size}x${size}`, type: 'image/png', purpose });
  return Buffer.from(JSON.stringify({
    name: APP_NAME, short_name: APP_NAME, description: table['play.about'].replaceAll('{app}', APP_NAME), lang,
    start_url: lang === 'en' ? '../' : `../${PAGES[lang]}`, scope: '../', display: 'standalone',
    background_color: PAPER, theme_color: PAPER,
    icons: [icon(ICONS[0], 192, 'any'), icon(ICONS[1], 512, 'any'), icon(ICONS[2], 512, 'maskable')],
  }));
}

// The service worker keeps the pages and all they ask for. Another page or another file gives another cache.
function worker(pages, folder, files) {
  const print = sha(Object.entries(pages).map(([name, body]) => `${name} ${sha(body, 'hex')}`).join('\n') + folder, 'hex').slice(0, 10);
  const kept = [...Object.keys(pages), ...[...files.keys()].map((name) => `${folder}/${name}`)].map((name) => `./${name}`);
  const blanks = { prefix: `${SLUG}-play-`, version: `${VERSION}-${print}`, files: JSON.stringify(kept) };
  return read('play/sw.js').replace(/\{\{(\w+)\}\}/g, (_, name) => blanks[name]);
}

const weigh = (list) => list.reduce((sum, body) => sum + zlib.gzipSync(body).length, 0);

export function buildWeb({ out = path.join(ROOT, 'dist-web'), repo = REPOSITORY, site = SITE } = {}) {
  const address = repo.replace(/\/+$/, '');
  for (const given of [address, site]) if (given && new URL(given).protocol !== 'https:') throw new Error(`Not an https address: ${given}`);
  const game = reach(GAME, [OFFICE]);
  const office = reach([OFFICE], game);
  const bundles = gameFiles();
  const files = new Map(bundles);
  for (const file of [...game, ...office, ...EXTRAS]) {
    files.set(file, file.includes('/three/three.') ? Buffer.from(lighter(read(file))) : fs.readFileSync(path.join(ROOT, file)));
  }
  for (const file of ICONS) files.set(file, fs.readFileSync(path.join(ROOT, file)));
  for (const code of CODES) files.set(MANIFESTS[code], manifest(code));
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
  for (const name of new Set(Object.values(PICTURES))) write(name, fs.readFileSync(path.join(ROOT, 'play', name)));
  write(WORKER, worker(pages, folder, files));
  // The page itself comes last.
  for (const [name, body] of Object.entries(pages)) write(name, body);

  // What an English reader downloads: another language adds its own files of texts to it.
  const first = [Buffer.from(pages[PAGES.en]), ...[...game, 'game-files.json', ...EXTRAS.filter((f) => !/LICENSE/.test(f) && !onlyFor(f))].map((f) => files.get(f))];
  return { out, folder, game, office, first: { files: first.length, bytes: weigh(first) }, later: { files: office.length, bytes: weigh(office.map((f) => files.get(f))) } };
}

// Only what an earlier build made may be removed: a wrong --out must not empty somebody's folder.
function clear(out) {
  if (!fs.existsSync(out)) return;
  const strange = fs.readdirSync(out).filter((name) => ![...Object.values(PAGES), ...Object.values(PICTURES), WORKER, '.DS_Store'].includes(name) && !/^v-[0-9a-f]{10}$/.test(name));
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
