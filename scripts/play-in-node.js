// Run by test/play.test.js: plays the page made by build-web.js without a browser, with the very import map of the page.
// node scripts/play-in-node.js FOLDER [LANGUAGE [SAVED_FILE]] -> one line of JSON.
import fs from 'node:fs';
import { register } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { cutNetwork, memoryStorage } from './testing-browser.js';

const out = fs.realpathSync(path.resolve(process.argv[2]));
const page = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
const base = `${pathToFileURL(out).href}/`;
const { imports } = JSON.parse(/<script type="importmap">(.*?)<\/script>/.exec(page)[1]);
const map = Object.fromEntries(Object.entries(imports).map(([name, target]) =>
  [name.startsWith('./') ? new URL(name, base).href : name, new URL(target, base).href]));

// Inside the page there is no Node: what the import map does not name does not exist.
register(`data:text/javascript,${encodeURIComponent(`
  const map = ${JSON.stringify(map)};
  const base = ${JSON.stringify(base)};
  export async function resolve(name, context, next) {
    if (!context.parentURL?.startsWith(base)) return next(name, context);
    const url = map[name] ?? (/^\\.\\.?\\//.test(name) ? new URL(name, context.parentURL).href : null);
    if (!url) throw new Error('The page asks for ' + name);
    return next(map[url] ?? url, context);
  }`)}`);

const tried = cutNetwork();
const storage = memoryStorage();
Object.assign(globalThis, { indexedDB: storage.indexedDB, IDBKeyRange: storage.IDBKeyRange });

const folder = new URL(/href="(\.\/v-\w+\/)game-files\.json"/.exec(page)[1], base);
const load = (file) => import(new URL(file, folder).href);
const { mount } = await load('play/node/fs.js');
const mountFile = (name) => mount('/game', Object.entries(JSON.parse(fs.readFileSync(new URL(name, folder), 'utf8'))));
mountFile('game-files.json');
const { openKeep } = await load('play/keep.js');
const { begin, api, listen, readPiece, fingerprint } = await load('play/api.js');
const { packSave } = await load('src/save-file.js');
(await load('src/engines/demo.js')).default.configure({ speed: 400 });

const pace = { chiefDelayMs: 5, tickMs: 20 };
const state = () => api('GET', '/api/state');
const until = async (label, check) => {
  for (const end = Date.now() + 40_000; Date.now() < end;) {
    const found = check(await state());
    if (found) return found;
    await new Promise((resolve) => { setTimeout(resolve, 10); });
  }
  throw new Error(`Never happened: ${label}`);
};
const refusal = async (...call) => api(...call).then(() => null, (error) => error.code);

// The files of one more language come when a player takes it, as in start.js.
const spoken = [];
const speak = async (code) => {
  if (code === 'en' || spoken.includes(code)) return;
  spoken.push(code);
  mountFile(`game-files.${code}.json`);
};

const keep = await openKeep();
const [, , , language = 'fr', kept, scene] = process.argv;
await speak(language);

if (scene) {
  const { trouble } = await import('./page-trouble.js');
  const seen = await trouble(scene, { saved: fs.readFileSync(kept, 'utf8'), keep, load, language, page });
  await new Promise(() => { process.stdout.write(JSON.stringify(seen), () => process.exit(0)); });
}

// With a saved file: somebody comes back to the company it holds, on a computer in this language. Nothing is played.
if (kept) {
  const { files } = JSON.parse(fs.readFileSync(kept, 'utf8'));
  const game = await begin({ saved: Object.entries(files), locale: language, speak, pace });
  const found = await state();
  game.letGo();
  await new Promise(() => { process.stdout.write(JSON.stringify({ tried, spoken, state: found }), () => process.exit(0)); });
}

const first = await begin({ keep, saved: await keep.take(), locale: language, speak, pace });
let changes = 0;
listen({ change: () => { changes += 1; }, activity() {} });

const question = await until('a question', (s) => s.questions.find((q) => q.level === 'boss' && !q.answer));
await api('POST', `/api/questions/${question.id}/answer`, { text: question.options[0] });
const review = await until('a piece of work', (s) => s.deliveries.find((d) => !d.decision));
const [file] = review.files;
const seen = await fingerprint(await readPiece(review.id, file.path));
await api('POST', `/api/deliveries/${review.id}/decide`, { decision: 'approve', version: review.version, seal: review.seal });
await until('nobody at work', (s) => s.missions.every((m) => !['queued', 'working'].includes(m.status)) && s.deliveries.filter((d) => !d.decision).length);
const refused = { key: await refusal('PATCH', '/api/settings', { engine: 'api' }), address: await refusal('GET', '/api/nothing') };
// The language of the company is changed in the settings, then changed back.
await api('PATCH', '/api/settings', { locale: language === 'es' ? 'fr' : 'es' });
const switched = [...spoken];
await api('PATCH', '/api/settings', { locale: language });
const [shipped] = (await api('GET', '/api/packs/shipped')).packs;
await api('POST', '/api/packs/install', { path: shipped.path, addRounds: true });
// A job with a file, given to someone who has nothing on their desk.
const busy = (await state()).missions.filter((m) => !['approved', 'dropped', 'failed'].includes(m.status)).map((m) => m.employeeId);
const free = (await state()).employees.find((e) => e.roleId !== 'receptionist' && !busy.includes(e.id));
const given = await api('POST', '/api/missions', { title: 'Read my notes', employeeId: free.id, files: [{ name: 'notes.txt', text: 'Été: written in the page.' }] });
await until('the job with a file', (s) => {
  const asked = s.questions.find((q) => q.missionId === given.id && !q.answer && q.level === 'boss');
  if (asked) api('POST', `/api/questions/${asked.id}/answer`, { text: 'Yes' });
  return s.deliveries.find((d) => d.missionId === given.id);
});
await until('nobody at work again', (s) => s.missions.every((m) => !['queued', 'working'].includes(m.status)) && s.deliveries.length);
await first.settled();
first.letGo();

// Coming back later: everything is read again from the storage of the browser.
const again = await openKeep();
const second = await begin({ keep: again, saved: await again.take(), locale: 'en', speak, pace });
const back = await state();
const save = packSave('/company');
second.letGo();

// Leaves once all of it is written: a long answer goes out in several pieces.
process.stdout.write(JSON.stringify({ tried, changes, sealed: seen === file.sha256, refused, switched, spoken, state: back, save }), () => process.exit(0));
