// Read by play-in-node.js for test/play.test.js: what the page does when the company of a file cannot be taken.
// "door": the start screen itself, with that company kept in this browser already, then its button.
// "full": that file opened from the settings, when the browser refuses to write.
import fs from 'node:fs';
import { Element } from './testing-page.js';

export async function trouble(scene, { saved, keep, load, language, page }) {
  const { files } = JSON.parse(saved);
  const screen = { focused: null, documentElement: { lang: language, dataset: {} } };
  screen.createElement = (tag) => new Element(tag, screen);
  screen.createElementNS = (_, tag) => new Element(tag, screen);
  screen.body = new Element('body', screen);
  screen.getElementById = (id) => screen.body.all().find((n) => n.attrs.id === id) ?? null;
  const add = (parent, tag, name, value) => {
    const node = new Element(tag, screen);
    node.setAttribute(name, value);
    parent.append(node);
    return node;
  };
  const told = { reloaded: 0, alerts: [] };
  Object.assign(globalThis, {
    document: screen, Node: Element, alert: (text) => told.alerts.push(text), addEventListener() {},
    location: { protocol: 'https:', hostname: 'host.example', reload: () => { told.reloaded += 1; } },
    history: { state: { play: true }, replaceState() {} },
    matchMedia: () => ({ matches: false }),
    fetch: async (url) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(url, 'utf8')) }),
  });
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: '' }, configurable: true });

  if (scene === 'door') {
    await keep.take();
    await keep.write(Object.entries(files).map(([name, body]) => ['write', name, new TextEncoder().encode(body)]));
    const door = add(screen.body, 'main', 'id', 'door');
    // The sentences and the button words the built page holds, one for each state of the door.
    for (const [, when] of page.matchAll(/data-when="(\w+)"/g)) add(door, 'span', 'data-when', when).hidden = when !== 'start';
    for (const id of ['play', 'language', 'here', 'door-free', 'door-no-keep', 'moved', 'phone', 'invite', 'invite-no']) add(screen.body, 'button', 'id', id);
    await load('play/start.js');
    const shown = () => door.children.find((n) => !n.hidden && !['start', 'opening'].includes(n.dataset.when))?.dataset.when;
    for (const end = Date.now() + 20_000; !shown() && Date.now() < end;) await new Promise((next) => { setTimeout(next, 10); });
    const state = shown();
    await screen.getElementById('play').click();
    return { shown: state, kept: !await keep.isEmpty(), reloaded: told.reloaded };
  }

  await (await load('web/hud/i18n.js')).setLocale(language);
  const { createKeeping } = await load('play/keeping.js');
  const full = { ...keep, write: async () => { throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }); } };
  let letGo = 0;
  const game = { company: { state: { company: { name: 'Mine' } } }, letGo: () => { letGo += 1; }, settled: async () => {} };
  const draw = createKeeping({ game, keep: full, dir: '/company', speakAll: async () => {} });
  let box;
  const redraw = () => { box = draw({}, redraw); };
  redraw();
  await box.querySelector('[data-f="keepFile"]').fire('change', { target: { files: [{ name: 'a.json', size: 1, text: async () => saved }] } });
  await box.querySelector('[data-f="keepReplace"]').click();
  return { letGo, ...told };
}
