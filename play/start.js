// The start screen, then the game. Nothing of the game runs before the click.
import './node/process.js';
import { mount } from './node/fs.js';
import { openKeep } from './keep.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const door = $('door');
const button = $('play');
let state = 'start';

function show(next) {
  state = next;
  for (const part of door.querySelectorAll('[data-when]')) part.hidden = part.dataset.when !== next;
  button.disabled = next === 'opening';
  // It was off while the game opened, and let the keyboard go.
  if (next === 'failed' || next === 'damaged') button.focus();
}

// The texts, the pieces of work and the packs the local game reads from its folder, in one file.
const parts = fetch(new URL('../game-files.json', import.meta.url)).then((answer) => {
  if (!answer.ok) throw new Error('game-files.json');
  return answer.json();
});
parts.catch(() => {});
const kept = openKeep();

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
    const { begin, edition } = await import('./api.js');
    let game;
    try {
      game = begin({ keep, saved, moved, unsaved, locale: root.lang });
    } catch (error) {
      if (!saved.length) throw error;
      console.error(error);
      return show('damaged');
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
  if (state === 'failed') again();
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
