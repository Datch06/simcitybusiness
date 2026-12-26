// The start screen, then the game. Nothing of the game runs before the click.
import './node/process.js';
import { setUpPhone, whereAmI } from './install.js';
import { mount } from './node/fs.js';
import { openKeep } from './keep.js';
import { TRANSLATIONS } from '../web/languages.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const door = $('door');
const button = $('play');
let state = 'start';

// Early: the browser says only once that the page can be installed.
setUpPhone();

function show(next) {
  state = next;
  for (const part of door.querySelectorAll('[data-when]')) part.hidden = part.dataset.when !== next;
  button.disabled = next === 'opening';
  // It was off while the game opened, and let the keyboard go.
  if (['failed', 'damaged', 'newer'].includes(next)) button.focus();
}

// The texts, the pieces of work and the packs the local game reads from its folder, in one file.
const load = (name) => fetch(new URL(`../${name}`, import.meta.url)).then((answer) => {
  if (!answer.ok) throw new Error(name);
  return answer.json();
});
const parts = load('game-files.json');
parts.catch(() => {});

// The files of one more language, fetched when a player takes it. English is already there.
const spoken = new Map();
function speak(code) {
  if (!TRANSLATIONS.includes(code)) return Promise.resolve();
  if (!spoken.has(code)) {
    spoken.set(code, load(`game-files.${code}.json`).then((files) => mount('/game', Object.entries(files))).catch((error) => {
      // Without them the game speaks English, and asks again next time.
      console.warn(error);
      spoken.delete(code);
    }));
  }
  return spoken.get(code);
}

// The language of the start screen, and of a new company.
const choice = $('language');
choice.value = root.lang;
choice.addEventListener('change', () => { root.lang = choice.value; });
const kept = openKeep(whereAmI(navigator, location).packaged ? 30_000 : undefined);

// Open again without going through the start screen, once.
function again() {
  history.replaceState({ play: true }, '');
  location.reload();
}

function unsaved() {
  root.dataset.unsaved = '';
}

// Another tab took the company: this one stops for good.
function moved() {
  for (const part of document.body.children) part.inert = part.id !== 'moved';
  $('moved').hidden = false;
  $('here').focus();
}

async function play() {
  show('opening');
  let saved = [];
  let keep = await kept;
  try {
    saved = await keep?.take() ?? [];
  } catch (error) {
    console.warn(error);
    keep = null;
  }
  if (!keep) unsaved();
  try {
    mount('/game', Object.entries(await parts));
    const locale = root.lang;
    await speak(locale);
    const { begin, edition } = await import('./api.js');
    let game;
    try {
      game = await begin({ keep, saved, moved, unsaved, speak, locale });
    } catch (error) {
      if (!saved.length) throw error;
      console.error(error);
      // A company written by a later version is whole: nothing here may offer to erase it.
      return show(error.code === 'newer_journal' ? 'newer' : 'damaged');
    }
    tellOtherTabs(game);
    const { ready } = await import('../web/app.js');
    await ready;
    door.remove();
    // The 3D office comes last, all its files at once.
    if (!edition.light) for (const link of document.querySelectorAll('link[rel="office"]')) link.rel = 'modulepreload';
  } catch (error) {
    console.error(error);
    show('failed');
  }
  return undefined;
}

// The storage alone keeps two tabs apart. This only tells the other one sooner.
function tellOtherTabs(game) {
  if (!globalThis.BroadcastChannel) return;
  const channel = new BroadcastChannel('company-in-this-browser');
  channel.onmessage = () => game.check();
  channel.postMessage('opened');
}

button.addEventListener('click', async () => {
  if (state === 'opening') return;
  if (state === 'failed' || state === 'newer') again();
  else if (state === 'damaged') {
    await (await kept).erase();
    again();
  } else play();
});
$('here').addEventListener('click', again);

if (history.state?.play || 'early' in root.dataset) {
  history.replaceState(null, '');
  play();
} else {
  const keep = await kept;
  const empty = !keep || await keep.isEmpty().catch(() => true);
  $('door-free').hidden = !keep;
  $('door-no-keep').hidden = Boolean(keep);
  // The click may have come in the meantime.
  if (state === 'start' && !empty) show('resume');
}
