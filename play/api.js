// Stands for web/hud/api.js when there is no server: the whole game runs in the page.
// The commands, the reducer, the team of the demo and the packs are the files of the local game, unchanged.
import { sha256 } from './node/crypto.js';
import path from './node/path.js';
import fs, { mount, onWrite } from './node/fs.js';
import { saver } from './keep.js';
import { createKeeping } from './keeping.js';
import { openCompany } from '../src/core/company.js';
import { CODES } from '../web/languages.js';
import { pieceDir } from '../src/core/delivery.js';
import { GameError, notFound } from '../src/core/errors.js';
import { createRunner } from '../src/core/runner.js';
import { prepareDemo } from '../src/demo-setup.js';
import { findRoute } from '../src/server/routes.js';

export const DATA = '/company';

const line = globalThis.navigator?.connection;

export const edition = {
  realWork: false,
  ownPacks: false,
  light: Boolean(line?.saveData || /2g$/.test(line?.effectiveType ?? '')),
  keeping: null,
};

let company = null;
let onActivity = () => {};
let speak = async () => {};

// What crosses the door is a copy, as it is between a page and a server.
const copy = (value) => (value === undefined ? {} : JSON.parse(JSON.stringify(value)));

// The journal is told again as it is read, and a job under way is known by its title: every language the company
// has spoken is needed before that, not only the one of this browser.
function spokenBefore(dir) {
  const log = path.join(dir, 'events.jsonl');
  if (!fs.existsSync(log)) return [];
  return fs.readFileSync(log, 'utf8').split('\n').filter((line) => line.includes('"locale"')).flatMap((line) => {
    try {
      const { data } = JSON.parse(line);
      return [data.locale, data.patch?.locale].filter(Boolean);
    } catch {
      return [];
    }
  });
}

// keep: where the company is kept, or null. saved: the files that were there. moved(): another tab has the company now.
// unsaved(): from now on nothing is kept. speak(code): brings the files of a language, before they are read.
export async function begin({ keep = null, saved = [], locale = 'en', moved = () => {}, unsaved = () => {}, pace = {}, ...page }) {
  speak = page.speak ?? (async () => {});
  mount(DATA, saved);
  await Promise.all(spokenBefore(DATA).map(speak));
  const keeper = keep && saver(keep, {
    refused: unsaved,
    lost() {
      close();
      moved();
    },
  });
  // Only the company is kept: a file being checked before it is opened lies elsewhere on the disk.
  onWrite(keeper && (([kind, name, ...rest]) => {
    if (name.startsWith(`${DATA}/`)) keeper.add([kind, name.slice(DATA.length + 1), ...rest]);
  }));
  company = openCompany({ dir: DATA });
  const runner = createRunner(company, { ...pace, onActivity: (data) => onActivity(data) });
  prepareDemo(company, locale);
  runner.start();

  function close() {
    runner.stop();
    company.close();
  }

  const game = {
    company,
    close,
    settled: () => keeper?.settled(),
    // Asks whether another tab took the company, without waiting for something to write.
    check: () => keeper?.add(['check']),
    // Nothing more is written by this tab.
    letGo() {
      keeper?.stop();
      close();
    },
  };
  edition.keeping = createKeeping({ game, keep, dir: DATA, speakAll: () => Promise.all(CODES.map(speak)) });
  return game;
}

export async function api(method, route, body) {
  try {
    const found = findRoute(method, route);
    if (!found) throw notFound('address', route);
    if (route === '/api/settings' && body?.locale) await speak(body.locale);
    // A pack is copied with all it holds, whichever language the company speaks today.
    if (method === 'POST' && route.startsWith('/api/packs/')) await Promise.all(CODES.map(speak));
    return copy(found.run(company, copy(body), found.id));
  } catch (error) {
    if (error instanceof GameError) throw error;
    console.error(error);
    throw Object.assign(new Error('Something went wrong.'), { code: 'internal' });
  }
}

export const fingerprint = async (bytes) => sha256(bytes);

export async function readPiece(deliveryId, file) {
  return new Uint8Array(fs.readFileSync(path.join(pieceDir(company, deliveryId, file), file)));
}

export function listen({ change, activity }) {
  company.on(() => {
    const state = copy(company.view());
    queueMicrotask(() => change(state));
  });
  onActivity = (data) => queueMicrotask(() => activity(data));
}
