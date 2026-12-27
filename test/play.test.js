// The page that plays without a server: the same files as the local game, nothing sent, and a company that is not lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import nodeCrypto from 'node:crypto';
import nodeFs from 'node:fs';
import nodePath from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildWeb, lighter, policy, serveWeb } from '../scripts/build-web.js';
import { cleanup, request, tempDir } from '../scripts/testing.js';
import { memoryStorage } from '../scripts/testing-browser.js';
import { openCompany } from '../src/core/company.js';
import { foundCompany } from '../src/core/commands-world.js';
import { openSave, packSave } from '../src/save-file.js';
import fs, { mount, onWrite } from '../play/node/fs.js';
import path from '../play/node/path.js';
import { sha256 } from '../play/node/crypto.js';
import { setTimeout as sleep } from '../play/node/timers.js';
import { openKeep, saver } from '../play/keep.js';
import { CODES, TRANSLATIONS, PRIVACY_PAGES } from '../web/languages.js';
import { ISSUES } from '../web/hud/report.js';
import { REPOSITORY, SITE } from '../src/config.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const REPO = 'https://git.example.org/someone/game';

function build(t, options = {}) {
  const made = buildWeb({ out: nodePath.join(tempDir(t), 'site'), repo: '', site: '', ...options });
  const files = nodeFs.readdirSync(made.out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
    .map((e) => nodePath.relative(made.out, nodePath.join(e.parentPath ?? e.path, e.name)).replaceAll('\\', '/'));
  const read = (file) => nodeFs.readFileSync(nodePath.join(made.out, file), 'utf8');
  return { ...made, files, read };
}

test('the page holds everything it asks for, by relative addresses, and nothing of the server', (t) => {
  const { files, read, folder, out } = build(t);
  for (const page of ['index.html', 'fr.html', 'es.html', 'de.html', 'it.html', 'pt-br.html']) {
    const html = read(page);
    assert.doesNotMatch(html, /\{\{/, 'a blank was not filled');
    const { imports } = JSON.parse(/<script type="importmap">(.*?)<\/script>/.exec(html)[1]);
    const asked = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((m) => m[1]).filter((a) => !a.startsWith('data:'));
    assert.ok(asked.length > 80);
    for (const address of [...asked, ...Object.values(imports)]) {
      assert.match(address, new RegExp(`^\\./${folder}/`), 'the page must also work in a sub folder');
      assert.ok(files.includes(address.slice(2)), address);
    }
  }
  const shipped = files.map((f) => f.replace(`${folder}/`, ''));
  // The code that speaks to an AI service, holds a key or opens a port is not even there.
  assert.deepEqual(shipped.filter((f) => /^src\/(engines\/api\/(?!key|pricing)|engines\/index|server\/(?!routes)|game|key-command)|^web\/hud\/api\.js|^bin\//.test(f)), []);
  assert.ok(['web/app.js', 'src/core/reducer.js', 'src/engines/demo.js', 'web/scene/index.js', 'web/vendor/three/LICENSE', 'web/vendor/three/LICENSE-earcut'].every((f) => shipped.includes(f)));
  // The same files as the local game, to the byte. Only the comments of the 3D library are left out.
  for (const file of shipped.filter((f) => /^(src|web|play)\//.test(f) && !f.includes('/three/three.'))) {
    assert.ok(nodeFs.readFileSync(nodePath.join(out, folder, file)).equals(nodeFs.readFileSync(nodePath.join(ROOT, file))), file);
  }
});

test('the page may only speak to itself', (t) => {
  const { files, read } = build(t, { repo: REPO });
  const html = read('index.html');
  const rules = Object.fromEntries(/http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1].split('; ').map((rule) => [rule.split(' ')[0], rule.split(' ').slice(1).join(' ')]));
  assert.equal(rules['default-src'], "'none'");
  assert.equal(rules['connect-src'], "'self'");
  assert.equal(rules['form-action'], "'none'");
  assert.doesNotMatch(Object.entries(rules).filter(([name]) => name !== 'style-src').join(), /unsafe|\*|https?:/);
  // Both inline scripts are allowed by their exact content, and by nothing else.
  const inline = [...html.matchAll(/<script(?: type="importmap")?>(.*?)<\/script>/gs)].map((m) => m[1]);
  assert.equal(inline.length, 2);
  assert.equal(policy(inline).match(/script-src [^;]+/)[0], `script-src ${rules['script-src']}`);
  assert.doesNotMatch(html, /\son\w+=/);
  // No other address in the code than names of formats, pages to read, and where the game itself is published.
  const ours = [REPO, REPOSITORY, SITE, ...Object.values(PRIVACY_PAGES), ISSUES].filter(Boolean);
  const known = /^https?:\/\/(www\.w3\.org|www\.khronos\.org|stackoverflow\.com|ideone\.com|www\.apache\.org|platform\.claude\.com\/docs)\//;
  for (const file of files.filter((f) => /\.(js|css|json|html)$/.test(f))) {
    for (const [address] of read(file).matchAll(/https?:\/\/[^\s"'`)<>]+/g)) assert.ok(known.test(address) || ours.some((own) => address.startsWith(own)), `${file}: ${address}`);
  }
});

test('a page to share, in every language, that leads to the installation', (t) => {
  const { files, read, folder } = build(t, { repo: `${REPO}/`, site: 'https://play.example.org/office' });
  const [en, fr] = [read('index.html'), read('fr.html')];
  assert.match(en, /<html lang="en" data-lang="auto" data-langs="en fr es de it pt-BR">/);
  assert.match(read('pt-br.html'), /<html lang="pt-BR">/);
  const es = read('es.html');
  assert.match(es, /<html lang="es">/);
  assert.match(es, /<title>[^<]*empresa/);
  // Each language shows the game in its own words.
  assert.ok(es.includes('property="og:image" content="https://play.example.org/office/share.es.jpg"'));
  for (const code of ['en', 'fr', 'es', 'de', 'it', 'pt-BR']) assert.ok(en.includes(`<img lang="${code}" src="./${folder}/play/cover.${code}.webp"`), code);
  for (const name of ['English', 'Français', 'Español', 'Deutsch', 'Italiano', 'Português (Brasil)']) assert.ok(en.includes(`>${name}</option>`), name);
  assert.match(fr, /<html lang="fr">/);
  assert.match(fr, /<title>[^<]*entreprise/);
  for (const [html, picture] of [[en, 'share.en.jpg'], [fr, 'share.fr.jpg']]) {
    assert.ok(html.includes(`property="og:image" content="https://play.example.org/office/${picture}"`));
    assert.ok(files.includes(picture));
    for (const wanted of ['name="description"', 'property="og:title"', 'property="og:description"', 'twitter:card']) assert.ok(html.includes(wanted), wanted);
    assert.ok(html.includes('Demo: nobody uses AI here.') && html.includes('Démonstration'));
  }
  // The addresses given to search engines are those a host serves: with .html, it sends elsewhere.
  assert.ok(en.includes('<link rel="canonical" href="https://play.example.org/office/">'));
  assert.ok(fr.includes('<link rel="canonical" href="https://play.example.org/office/fr">'));
  assert.ok(en.includes('hreflang="pt-BR" href="https://play.example.org/office/pt-br">'));
  assert.doesNotMatch(en + fr, /https:\/\/play\.example\.org[^"]*\.html/);
  // The links lead to a title that exists.
  const slug = (title) => title.toLowerCase().replace(/[^\p{L}\p{N} -]/gu, '').replaceAll(' ', '-');
  for (const [file, link] of [['README.md', `${REPO}#`], ['README.fr.md', `${REPO}/blob/main/README.fr.md#`], ['README.es.md', `${REPO}/blob/main/README.es.md#`], ['README.de.md', `${REPO}/blob/main/README.de.md#`], ['README.it.md', `${REPO}/blob/main/README.it.md#`], ['README.pt-BR.md', `${REPO}/blob/main/README.pt-BR.md#`]]) {
    const anchor = new RegExp(`href="${link.replace(/[.?]/g, '\\$&')}([^"]+)"`).exec(en)?.[1];
    const titles = nodeFs.readFileSync(nodePath.join(ROOT, file), 'utf8').split('\n').filter((l) => l.startsWith('## ')).map((l) => slug(l.slice(3)));
    assert.ok(titles.includes(anchor), `${file}#${anchor}`);
  }
  // Every language is in the page, and the style shows one: every text that carries a language sits where the rule looks.
  const twice = [...en.matchAll(/^.*<(?:span|a|img)[^>]* lang="(?:en|fr|es|de|it|pt-BR)".*$/gm)].map((m) => m[0]);
  assert.ok(twice.length > 6);
  assert.deepEqual(twice.filter((l) => !/class="both"|^ +<img lang=|class="install"/.test(l)), []);
  for (const code of CODES) assert.ok(en.includes(`html[lang="${code}"] :is(.both, #strip) > [lang]:not([lang="${code}"]) { display: none; }`), code);
  // Nothing is published yet: no link, and no address made up.
  const bare = build(t).read('index.html');
  assert.doesNotMatch(bare, /class="install"|og:image|canonical/);
  assert.throws(() => buildWeb({ out: nodePath.join(tempDir(t), 'x'), repo: 'javascript:alert(1)', site: '' }), /https/);
});

test('the page is light, and the 3D office comes after the first decision', (t) => {
  const { first, later, game, office, out } = build(t);
  // The zlib of the system, which some builds of Node use, weighs a little more than the one Node brings.
  assert.ok(first.bytes < 274 * 1024, `${first.bytes} bytes before the first decision`);
  assert.ok(first.bytes + later.bytes < 600 * 1024, `${later.bytes} more for the 3D`);
  assert.deepEqual(game.filter((f) => /vendor|scene\/index/.test(f)), []);
  assert.ok(office.some((f) => f.includes('vendor/three')));
  // A folder that holds something else is never emptied.
  nodeFs.writeFileSync(nodePath.join(out, 'mine.txt'), 'x');
  assert.throws(() => buildWeb({ out, repo: '', site: '' }), /mine\.txt/);
  assert.ok(nodeFs.existsSync(nodePath.join(out, 'mine.txt')));
});

test('leaving comments out of the 3D library changes no code', () => {
  const source = '/**\n * @license\n * MIT\n */\n/** gone\n * all */\nconst a = `x\n\ty`;\n// gone\n\tif ( a ) { /* kept */ }\n/** short */ const b = 1;\n\n';
  assert.equal(lighter(source), '/**\n * @license\n * MIT\n */\nconst a = `x\ny`;\nif ( a ) { /* kept */ }\n/** short */ const b = 1;');
});

test('what stands for Node gives the answers of Node', async (t) => {
  for (const text of ['', 'abc', 'é'.repeat(100), 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'x'.repeat(100_000)]) {
    assert.equal(sha256(text), nodeCrypto.createHash('sha256').update(text).digest('hex'), `${text.length} letters`);
  }
  const { posix } = nodePath;
  for (const value of ['/a/b.c', '/a/b/', '/a/.hidden', '/a/x.tar.gz', '/a/noext', '/']) {
    for (const name of ['basename', 'dirname', 'extname', 'resolve']) assert.equal(path[name](value), posix[name](value), `${name} ${value}`);
  }
  for (const parts of [['/a', '../b', './c'], ['/a/b', '../../../c'], ['/a', 'b//c']]) assert.equal(path.join(...parts), posix.join(...parts));

  // The same steps on a real disk and on the one in memory.
  const steps = (disk, dir, join) => {
    const seen = [];
    const look = (work) => { try { seen.push(work()); } catch (error) { seen.push(error.code); } };
    const names = (folder) => disk.readdirSync(folder, { withFileTypes: true }).map((e) => [e.name, e.isDirectory()]);
    look(() => disk.readFileSync(join(dir, 'none'), 'utf8'));
    look(() => disk.writeFileSync(join(dir, 'no/folder.txt'), 'x'));
    disk.mkdirSync(join(dir, 'a/b'), { recursive: true });
    look(() => disk.mkdirSync(join(dir, 'a')));
    disk.writeFileSync(join(dir, 'a/b/two.txt'), 'été');
    disk.writeFileSync(join(dir, 'a/one.txt'), '1');
    look(() => disk.writeFileSync(join(dir, 'a/one.txt'), '2', { flag: 'wx' }));
    look(() => names(join(dir, 'a')));
    look(() => disk.statSync(join(dir, 'a/b/two.txt')).size);
    look(() => disk.readdirSync(join(dir, 'a/one.txt')));
    const handle = disk.openSync(join(dir, 'log'), 'a');
    for (const line of ['one\n', 'deux é\n', 'cut']) disk.writeSync(handle, line);
    disk.closeSync(handle);
    look(() => disk.readFileSync(join(dir, 'log'), 'utf8'));
    disk.truncateSync(join(dir, 'log'), 4);
    look(() => disk.readFileSync(join(dir, 'log')).toString('utf8'));
    disk.renameSync(join(dir, 'a'), join(dir, 'c'));
    look(() => [disk.existsSync(join(dir, 'a')), disk.readFileSync(join(dir, 'c/b/two.txt'), 'utf8')]);
    look(() => disk.rmSync(join(dir, 'gone')));
    disk.rmSync(join(dir, 'gone'), { force: true });
    disk.rmSync(join(dir, 'c'), { recursive: true });
    look(() => names(dir));
    return seen;
  };
  fs.mkdirSync('/steps');
  assert.deepEqual(steps(fs, '/steps', path.join), steps(nodeFs, tempDir(t), nodePath.join));

  const stop = new AbortController();
  const waiting = sleep(10_000, undefined, { signal: stop.signal });
  stop.abort();
  await assert.rejects(waiting, { name: 'AbortError' });
  await sleep(1);
});

// One storage, as many tabs as wanted.
function browser(t, options) {
  const storage = memoryStorage(options);
  const before = [globalThis.indexedDB, globalThis.IDBKeyRange];
  Object.assign(globalThis, { indexedDB: storage.indexedDB, IDBKeyRange: storage.IDBKeyRange });
  cleanup(t, () => { [globalThis.indexedDB, globalThis.IDBKeyRange] = before; });
  return storage;
}
const text = (saved) => Object.fromEntries(saved.map(([name, bytes]) => [name, new TextDecoder().decode(bytes)]));
const line = (value) => new TextEncoder().encode(value);

test('two tabs never damage the company: the last one opened has it, the other one stops', async (t) => {
  browser(t);
  const [one, two] = [await openKeep(), await openKeep()];
  assert.equal(await one.isEmpty(), true);
  assert.deepEqual(await one.take(), []);
  const told = [];
  const first = saver(one, { lost: () => told.push('lost'), refused: () => told.push('refused') });
  first.add(['write', 'log', line('a\n')]);
  first.add(['append', 'log', line('b\n'), 2]);
  await first.settled();
  first.add(['append', 'log', line('c\n'), 4]);
  await first.settled();
  first.add(['write', 'other', line('x')]);
  first.add(['delete', 'other']);
  await first.settled();

  assert.deepEqual(text(await two.take()), { log: 'a\nb\nc\n' });
  const second = saver(two, { lost: () => told.push('second lost'), refused: () => {} });
  // Both go on at the same moment, each one believing the company is its own.
  first.add(['append', 'log', line('from the old tab\n'), 6]);
  second.add(['append', 'log', line('d\n'), 6]);
  await Promise.all([first.settled(), second.settled()]);
  first.add(['write', 'log', line('')]);
  await first.settled();
  assert.deepEqual(told, ['lost']);
  assert.deepEqual(text(await (await openKeep()).take()), { log: 'a\nb\nc\nd\n' });
  // Asking is enough to know.
  second.add(['check']);
  await second.settled();
  assert.deepEqual(told, ['lost', 'second lost']);
});

test('a browser that keeps nothing, or that is full, says so once and the game goes on', async (t) => {
  const storage = browser(t);
  const keep = await openKeep();
  await keep.take();
  const told = [];
  const writer = saver(keep, { lost: () => told.push('lost'), refused: () => told.push('refused') });
  writer.add(['write', 'log', line('a\n')]);
  await writer.settled();
  storage.full = true;
  writer.add(['write', 'log', line('b\n')]);
  await writer.settled();
  writer.add(['append', 'log', line('c\n'), 2]);
  await writer.settled();
  assert.deepEqual(told, ['refused']);
  storage.full = false;
  assert.deepEqual(text(await keep.take()), { log: 'a\n' }, 'what was kept before is whole');
  await keep.erase();
  assert.equal(await keep.isEmpty(), true);

  globalThis.indexedDB = { open() { throw new Error('SecurityError'); } };
  assert.equal(await openKeep(), null);
  delete globalThis.indexedDB;
  assert.equal(await openKeep(), null);
});

test('the disk of the page tells every change, and not what it was given to start with', () => {
  const told = [];
  onWrite(([kind, name]) => told.push(`${kind} ${name}`));
  mount('/given', [['deep/file.txt', 'x']]);
  assert.equal(fs.readFileSync('/given/deep/file.txt', 'utf8'), 'x');
  fs.renameSync('/given/deep', '/given/moved');
  onWrite(null);
  assert.deepEqual(told, ['write /given/moved/file.txt', 'delete /given/deep/file.txt']);
});

const withoutClock = ({ energy, daily, ...state }) => ({ ...state, employees: state.employees.map(({ activity, ...e }) => e) });

test('a whole visit in the page: nothing sent, no key, found again later, then opened by the local game', async (t) => {
  const { out } = build(t);
  const played = spawnSync(process.execPath, [nodePath.join(ROOT, 'scripts/play-in-node.js'), out], { encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(played.status, 0, played.stderr);
  const { tried, changes, sealed, refused, switched, spoken, state, save } = JSON.parse(played.stdout);
  // French from the start, Spanish when the settings ask for it, and each of them once.
  assert.deepEqual(switched, ['fr', 'es']);
  // A pack installed later brings every other language.
  assert.deepEqual(spoken, ['fr', 'es', ...TRANSLATIONS.filter((c) => c !== 'fr' && c !== 'es')]);
  assert.deepEqual(tried, []);
  assert.ok(changes > 5);
  assert.equal(sealed, true);
  assert.deepEqual(refused, { key: 'invalid', address: 'not_found' });
  assert.equal(state.company.locale, 'fr');
  assert.equal(state.packs.length, 1);
  assert.equal(state.apiKeyPresent, false);
  // The file given in the page is kept with the company, and the demonstration says it received it.
  const given = state.missions.find((m) => m.attached);
  assert.equal(JSON.parse(save).files[`missions/${given.id}/attached/notes.txt`], 'Été: written in the page.');
  assert.match(state.deliveries.find((d) => d.missionId === given.id).summary, /notes\.txt/);

  const dir = tempDir(t);
  assert.equal(openSave(save, dir), state.company.name);
  const company = openCompany({ dir });
  cleanup(t, () => company.close());
  assert.deepEqual(withoutClock(JSON.parse(JSON.stringify(company.view()))), withoutClock(state));
  const delivery = company.state.deliveries.find((d) => d.decision === 'approve');
  const kept = nodeFs.readFileSync(nodePath.join(dir, 'missions', delivery.missionId, delivery.files[0].path));
  assert.equal(sha256(kept), delivery.files[0].sha256);
  assert.throws(() => openSave(save, dir), { code: 'save_exists' });
});

test('the page can be looked at from here', async (t) => {
  const { out, folder } = build(t);
  const { server } = await serveWeb(out, 0);
  cleanup(t, () => new Promise((resolve) => { server.close(resolve); }));
  const get = (target) => request(server.address().port, { path: target });
  assert.equal((await get('/')).status, 200);
  assert.match((await get(`/${folder}/play/start.js`)).headers['content-type'], /javascript/);
  assert.equal((await get('/../package.json')).status, 404);
  assert.equal((await get('/%2e%2e/%2e%2e/package.json')).status, 404);
});

test('a visit in Spanish: its texts come when asked for, and the whole visit is in them', (t) => {
  const { out } = build(t);
  const played = spawnSync(process.execPath, [nodePath.join(ROOT, 'scripts/play-in-node.js'), out, 'es'], { encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(played.status, 0, played.stderr);
  const { tried, spoken, state } = JSON.parse(played.stdout);
  assert.deepEqual(tried, []);
  assert.deepEqual(spoken, ['es', 'fr', ...TRANSLATIONS.filter((c) => c !== 'fr' && c !== 'es')]);
  assert.equal(state.company.locale, 'es');
  assert.equal(state.rooms[0].name, 'Recepción');
  assert.match(state.deliveries[0].summary, /[ñ¿áéíóú]|La /);
  assert.ok(state.journal.some((line) => line.text.startsWith('Encargo nuevo: ')));
  // The pack installed during the visit carries its name in every language it has.
  for (const code of TRANSLATIONS) assert.ok(state.packs[0][code].name, code);
});

test('the start screen takes the language of the browser, and Brazilian Portuguese for any Portuguese', () => {
  const script = new Function('document', 'navigator', 'addEventListener', nodeFs.readFileSync(nodePath.join(ROOT, 'play/first.js'), 'utf8'));
  for (const [language, taken] of [['pt', 'pt-BR'], ['pt-PT', 'pt-BR'], ['pt-BR', 'pt-BR'], ['es-MX', 'es'], ['nl-NL', 'en']]) {
    const root = { dataset: { lang: 'auto', langs: CODES.join(' ') }, lang: 'en' };
    script({ documentElement: root }, { language }, () => {});
    assert.equal(root.lang, taken, language);
  }
});

test('a visit in Brazilian Portuguese: a code with a region finds its texts and its pieces', (t) => {
  const { out } = build(t);
  const played = spawnSync(process.execPath, [nodePath.join(ROOT, 'scripts/play-in-node.js'), out, 'pt-BR'], { encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(played.status, 0, played.stderr);
  const { tried, spoken, state } = JSON.parse(played.stdout);
  assert.deepEqual(tried, []);
  assert.equal(spoken[0], 'pt-BR');
  assert.equal(state.company.locale, 'pt-BR');
  assert.equal(state.rooms[0].name, 'Recepção');
  assert.ok(state.journal.some((line) => line.text.startsWith('Nova missão: ')));
});

test('a company in Spanish opened again on a computer in German is still told in Spanish', (t) => {
  const { out } = build(t);
  const visit = (...args) => {
    const run = spawnSync(process.execPath, [nodePath.join(ROOT, 'scripts/play-in-node.js'), out, ...args], { encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(run.stdout);
  };
  const first = visit('es');
  const save = JSON.parse(first.save);
  const comeBack = (log) => {
    const file = nodePath.join(tempDir(t), 'save.json');
    nodeFs.writeFileSync(file, JSON.stringify({ ...save, files: { ...save.files, 'events.jsonl': log } }));
    return visit('de', file);
  };
  const told = (state) => state.journal.map((line) => line.text);
  const log = save.files['events.jsonl'];

  const back = comeBack(log);
  assert.equal(back.state.company.locale, 'es');
  assert.deepEqual(told(back.state), told(first.state));
  assert.deepEqual(back.tried, []);

  // What was said before the language was changed stays in the language of that time.
  const last = JSON.parse(log.trimEnd().split('\n').at(-1));
  const changed = { ...last, seq: last.seq + 1, type: 'settings.changed', data: { patch: { locale: 'it' } } };
  const later = comeBack(`${log}${JSON.stringify(changed)}\n`);
  assert.equal(later.state.company.locale, 'it');
  assert.deepEqual(told(later.state), told(first.state));
});

// A company saved to a file, and what the page does with it when something is wrong (scripts/page-trouble.js).
function troubled(t, scene, { language = 'en', later = false } = {}) {
  const dir = tempDir(t);
  const company = openCompany({ dir });
  foundCompany(company, { name: 'Kept' });
  const { seq } = company.state;
  company.close();
  if (later) {
    // One line that a later version of the game would write.
    nodeFs.rmSync(nodePath.join(dir, 'snapshot.json'), { force: true });
    nodeFs.appendFileSync(nodePath.join(dir, 'events.jsonl'), `${JSON.stringify({ seq: seq + 1, at: new Date().toISOString(), type: 'thing.from.later', data: {} })}\n`);
  }
  const file = nodePath.join(dir, 'kept.json');
  nodeFs.writeFileSync(file, packSave(dir));
  const { out } = build(t);
  const run = spawnSync(process.execPath, [nodePath.join(ROOT, 'scripts/play-in-node.js'), out, language, file, scene], { encoding: 'utf8', timeout: 60_000 });
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(run.stdout);
}

test('a company of a later version is not taken for a damaged one, and the button erases nothing', (t) => {
  // As after a new version was played, when the page then comes from an older copy kept on the device.
  assert.deepEqual(troubled(t, 'door', { later: true }), { shown: 'newer', kept: true, reloaded: 1 });
});

test('a browser that refuses to write while a file is opened: said, and the company that was there comes back', (t) => {
  const seen = troubled(t, 'full', { language: 'fr' });
  const texts = JSON.parse(nodeFs.readFileSync(nodePath.join(ROOT, 'web/i18n/fr.json'), 'utf8'));
  // The game of the page was let go to write: only starting again gives a game that keeps what is done.
  assert.deepEqual({ letGo: seen.letGo, reloaded: seen.reloaded, alerts: seen.alerts.length }, { letGo: 1, reloaded: 1, alerts: 1 });
  // French keeps its punctuation with the word before it: spaces are compared as one kind.
  const plain = (text) => text.replace(/\s+/g, ' ');
  assert.equal(plain(seen.alerts[0]), plain(texts['keep.notOpened'].replace('{why}', texts['error.disk_full'])));
});

test('each language has its own file of texts in the page, and English is in the one everybody fetches', (t) => {
  const { read, folder } = build(t);
  const names = (file) => Object.keys(JSON.parse(read(`${folder}/${file}`)));
  for (const code of CODES.slice(1)) {
    assert.ok(names(`game-files.${code}.json`).includes(`src/i18n/${code}.json`), code);
    assert.ok(names(`game-files.${code}.json`).includes(`packs/small-shop/roles/shop-numbers.${code}.md`), code);
    assert.deepEqual(names('game-files.json').filter((name) => name.endsWith(`/${code}.json`) || name.includes(`.${code}.`)), [], code);
  }
});

// The page has no process of its own: what the code asks of one has to be there, or the lists of the office never come.
test('the process the page stands in for answers what the lists of the office ask', () => {
  const page = {};
  vm.runInNewContext(nodeFs.readFileSync(new URL('../play/node/process.js', import.meta.url), 'utf8'), page);
  assert.equal(page.process.versions.electron, undefined);
});
