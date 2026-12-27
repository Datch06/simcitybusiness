// The project is software to organize AI agents and run a business: no text a person reads calls it a game, or calls
// them a player. Code, file names and addresses keep their words: only what is shown or read is looked at.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
const under = (dir, ends) => fs.readdirSync(path.join(ROOT, dir), { recursive: true }).map((f) => `${dir}/${f.split(path.sep).join('/')}`).filter((f) => ends.test(f));

const words = (list) => new RegExp(`(?<![\\p{L}_])(?:${list})(?![\\p{L}_])`, 'iu');
// Of the words for "a round of a game", only the forms that meant the saved company: "une partie" is also a part.
const WORDS = [
  words('games?|gaming|gameplay|players?'),
  words('jeux?|joueurs?|joueuses?|jouer|jouez|jouable|(?:ta|sa) partie|ouvrir une partie'),
  words('juegos?|jugar|jugador(?:es|a)?|(?:tu|su) partida|abrir una partida'),
  words('spiel|spiele|spiels|spielen|spielst|gespielt|spieler\\w*|spielstand\\w*|spielordner|\\w+spiel(?<!beispiel)'),
  words('gioco|giochi|giocare|giocatore|giocatori|(?:tua|sua) partita|apri una partita'),
  words('jogos?|jogar(?![^.]* fora)|jogador(?:es|a)?|(?:sua|tua) partida'),
];
const found = (where, text) => WORDS.map((re) => re.exec(text)).filter(Boolean).map((m) => `${where}: "${m[0]}" in "${text.slice(Math.max(0, m.index - 40), m.index + 60)}"`);

// A sample piece of work about party games for a garden: games in the other sense of the word.
const OTHER_SENSE = 'garden-games';
const texts = (value) => {
  if (typeof value === 'string') return [value];
  if (!value || typeof value !== 'object' || value.id === OTHER_SENSE) return [];
  return Object.values(value).flatMap(texts);
};

// In a document, what is set as code (a command, the name of a file) and the addresses are not words said to a reader.
const prose = (markdown) => markdown.replace(/^```[\s\S]*?^```$/gm, '').replace(/`[^`\n]*`/g, '').replace(/\]\([^)]*\)/g, ']').replace(/https?:\/\/\S+|simcitybusiness\.com\S*|Google Play|Play App Signing/g, '');

test('no translated text calls it a game', () => {
  const files = [...under('web/i18n', /\.json$/), ...under('src/i18n', /\.json$/), ...under('src/templates', /\.json$/), ...under('src/engines/demo', /\.json$/),
    ...under('phone/store/listings', /\.json$/), ...under('packs', /pack\.json$/), ...under('skills', /\.json$/), 'desktop/words.json', 'phone/words.json'];
  assert.deepEqual(files.flatMap((f) => texts(JSON.parse(read(f))).flatMap((text) => found(f, text))), []);
  // The button that said "Play" is the one that would come back.
  for (const f of ['web/i18n/en.json', 'web/i18n/phone/en.json', 'web/i18n/market/en.json']) {
    assert.deepEqual(Object.entries(JSON.parse(read(f))).filter(([, text]) => /\bplay(s|ing|ed)?\b/i.test(text)), [], f);
  }
});

test('no document and no sheet calls it a game', () => {
  const files = [...under('docs', /\.md$/), ...under('.github/ISSUE_TEMPLATE', /\.(md|yml)$/), ...under('phone/store/privacy', /\.md$/), ...under('packs', /\.md$/),
    ...under('skills', /\.md$/), ...fs.readdirSync(ROOT).filter((f) => /^(README(\.[\w-]+)?|SECURITY|CONTRIBUTING)\.md$/.test(f)), 'phone/STORES.md'];
  assert.deepEqual(files.flatMap((f) => found(f, prose(read(f)))), []);
});

// Inside a piece of code, not said to anyone: a variable of a shell or of a template, and an identifier of Windows.
const NOT_SAID = /\$\{[^}]*\}|\$\w+|\bId="Game"/g;

test('no sentence written in the code calls it a game', () => {
  const code = [...['src', 'bin', 'web/hud', 'web/scene', 'play', 'desktop', 'phone', 'scripts'].flatMap((d) => under(d, /\.(js|java|swift|sh|html|iss)$/)),
    'web/app.js', 'web/index.html', 'start.sh', 'Start on Mac.command', 'Start on Windows.bat'];
  const said = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`|^echo .*$|<(p|noscript|title)\b[^\n]*/gm;
  const wrong = code.flatMap((f) => read(f).split('\n').filter((line) => !/^\s*(\/\/|\*|\/\*|#|rem |;)/i.test(line)).join('\n').match(said)
    ?.filter((s) => /\s/.test(s) && !/^["'`]\.{0,2}\//.test(s)).flatMap((s) => found(f, s.replace(NOT_SAID, ''))) ?? []);
  assert.deepEqual(wrong, []);
  assert.match(JSON.parse(read('package.json')).description, /AI agents/);
  assert.deepEqual(found('package.json', JSON.parse(read('package.json')).description), []);
});

test('the computers and the shops file it with the programs for work', () => {
  assert.doesNotMatch(read('scripts/linux.js'), /Categories=Game|Section: games/);
  assert.doesNotMatch(read('scripts/desktop.js'), /app-category\.\w*games/);
});

test('a hidden mistake is not said to be something the agents do on purpose', () => {
  // Outside the demonstration an AI can get things wrong; only the demonstration hides mistakes to be found.
  const demo = { fr: /démonstration/, en: /demonstration/, de: /Demo/, es: /demostración/, it: /dimostrazione/, 'pt-BR': /demonstração/ };
  for (const [locale, said] of Object.entries(demo)) {
    const table = JSON.parse(read(`web/i18n/${locale}.json`));
    assert.match(table['goal.how.spotted-2'], said, locale);
    assert.doesNotMatch(table['tour.desk'], /certains|some pieces|Manche|algunos|qualcuno|alguns/, locale);
  }
});

test('in French a room is a "salle": "pièces" are the coins', () => {
  const [web, core] = ['web/i18n/fr.json', 'src/i18n/fr.json'].map((f) => JSON.parse(read(f)));
  assert.equal(web['hire.room'], 'Salle');
  assert.match(web['goal.how.first-pack'], /sa salle/);
  assert.match(core['journal.room.added'], /^Nouvelle salle/);
});

test('no screen speaks of quests, in any language: they are goals', () => {
  const quest = words('quests?|quêtes?|misión(?:es)? secundarias?|missão secundária');
  const files = [...under('web/i18n', /\.json$/), ...under('src/i18n', /\.json$/), ...under('src/templates', /\.json$/), ...under('packs', /pack\.json$/), 'desktop/words.json', 'phone/words.json'];
  const wrong = files.flatMap((f) => texts(JSON.parse(read(f))).filter((text) => quest.test(text)).map((text) => `${f}: ${text}`));
  assert.deepEqual(wrong, []);
});
