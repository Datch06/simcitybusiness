// The end of the phone link on the computer (docs/PHONE.md). Off until the player switches it on. It keeps one file,
// phone.json, in the data folder, out of the journal and of saved companies, and calls out to the relay only while
// it is on and a phone is linked or being linked.
import fs from 'node:fs';
import path from 'node:path';
import { APP_LINK } from '../config.js';
import { diskError, diskReason } from '../core/disk.js';
import { GameError, notFound } from '../core/errors.js';
import { discard, rename } from '../core/held.js';
import { PRIVATE_DIR } from '../core/store.js';
import { act, CHANGES } from './actions.js';
import { derive, newExchange, newSecret, nextNumber, random, seal, toBytes, toText, unseal } from './protocol.js';
import { createRelay, PAUSE_MS, relayAddress } from './relay-client.js';

export const FILE = 'phone.json';
export const PAIRING_MS = 10 * 60_000;
export const STALE_MS = 10 * 60_000;
const DEVICES = 5;
// The last changes of each phone that are remembered, with what was answered.
const DONE = 20;
const RETRY_MS = 1000;
const RETRY_MAX_MS = 30_000;

function load(file) {
  try {
    const kept = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (typeof kept.on === 'boolean' && Array.isArray(kept.devices)) return kept;
  } catch { /* none, or one that cannot be read: off, with no phone */ }
  return { on: false, devices: [] };
}

// company(): the company being played, or null while another one is being opened.
export function createRemote({ dir, relay: url, page, company, now = Date.now, log = console.error, retryMs = RETRY_MS }) {
  const relay = createRelay(url);
  relayAddress(page);
  const file = path.join(dir, FILE);
  let kept = load(file);
  const loops = new Map(); // "device channel" -> AbortController
  const queues = new Map(); // device -> its messages, one after the other
  let running = false;
  let sweeper = null;

  function keep() {
    fs.mkdirSync(dir, { recursive: true, mode: PRIVATE_DIR });
    fs.writeFileSync(`${file}.partial`, JSON.stringify(kept), { mode: 0o600 });
    rename(`${file}.partial`, file);
  }

  const find = (id) => kept.devices.find((d) => d.id === id);
  const expired = (device) => Boolean(device.secret) && now() > device.expiresAt;
  const linksOf = (device) => [device.link, device.next?.link].filter(Boolean);

  async function say(device, link, message) {
    device.tx = nextNumber(device.tx);
    keep();
    await relay.send(link, 'computer', await seal(link, 'down', device.tx, { ...message, now: now() }));
  }

  // What takes a right away must not come back at the next start: when the file cannot be written, it goes, with
  // every phone in it. A full disk still lets a file be removed.
  function keepTakenBack() {
    try {
      keep();
    } catch (error) {
      discard(file);
      throw diskReason(error) ? diskError(error) : error;
    } finally {
      sync();
    }
  }

  // Forgotten first: from then on nothing it says can be read. Told after, if it can be.
  async function remove(id, write = keep) {
    const device = find(id);
    if (!device) throw notFound('phone', id);
    kept.devices = kept.devices.filter((d) => d !== device);
    write();
    sync();
    if (running && kept.on && !device.secret) await say({ ...device }, device.link, { type: 'gone' }).catch(() => {});
  }

  // say() keeps the file: a device taken away meanwhile must not come back with it.
  const stillThere = (device) => kept.devices.includes(device);

  async function meet(device, message) {
    if (message.type !== 'hello' || typeof message.pub !== 'string') return;
    // The first phone to say hello is the one: another key is not listened to.
    if (device.next && device.next.theirs !== message.pub) return;
    if (!device.next) {
      const exchange = await newExchange();
      const link = await exchange.link(message.pub, device.secret);
      if (!stillThere(device)) return;
      device.next = { link, theirs: message.pub, mine: exchange.pub };
      device.name = String(message.name ?? '').replace(/\p{C}/gu, '').slice(0, 40);
      sync();
    }
    await say(device, device.link, { type: 'welcome', pub: device.next.mine });
  }

  function answer({ id, do: name, args, at }) {
    const open = company();
    try {
      if (!open) throw new GameError('phone_busy', 'A company is being opened.', 409);
      if (CHANGES.includes(name) && !(Math.abs(now() - at) <= STALE_MS)) {
        throw new GameError('phone_late', 'This came too late, nothing was done.', 409);
      }
      return { type: 'answer', id, ok: true, value: act(open, name, args) };
    } catch (error) {
      if (!(error instanceof GameError)) log(error);
      return { type: 'answer', id, ok: false, error: error.code ?? 'internal' };
    }
  }

  // A phone says its request again, under a new number, while no answer reaches it. A change is done once: its id is
  // in the file before the deed, and what was answered is said again.
  function once(device, message) {
    const { id } = message;
    if (!CHANGES.includes(message.do) || typeof id !== 'string' || id.length > 40) return answer(message);
    device.done ??= [];
    const before = device.done.find((d) => d.id === id);
    // Nothing answered: the computer stopped in the middle of it, and it is not done a second time.
    if (before) return before.said ?? { type: 'answer', id, ok: false, error: 'internal' };
    const entry = { id };
    device.done = [...device.done.slice(1 - DONE), entry];
    keep();
    entry.said = answer(message);
    return entry.said;
  }

  async function handle(id, channel, text) {
    const device = find(id);
    if (!device || !kept.on) return;
    if (expired(device)) return void await remove(id);
    const link = linksOf(device).find((l) => l.channel === channel);
    if (!link) return;
    const opened = await unseal(link, 'up', text, device.rx);
    if (!opened || !stillThere(device) || !kept.on) return;
    // Written down before anything is done: the same message never counts twice, even after a restart.
    device.rx = opened.number;
    device.seenAt = now();
    const { message } = opened;
    if (device.secret && link === device.link) {
      keep();
      return void await meet(device, message);
    }
    // The phone speaks on the new link: the secret of the QR code is thrown away.
    if (device.next && link === device.next.link) {
      device.link = link;
      delete device.next;
      delete device.secret;
      delete device.expiresAt;
    }
    keep();
    sync();
    if (message.type === 'ask') await say(device, device.link, once(device, message));
  }

  async function listen(id, link, signal) {
    let wait = retryMs;
    let asked = 0;
    while (!signal.aborted) {
      try {
        const rest = asked + PAUSE_MS - Date.now();
        if (rest > 0) await new Promise((next) => { setTimeout(next, rest); });
        if (signal.aborted) break;
        asked = Date.now();
        const texts = await relay.receive(link, 'computer', signal);
        wait = retryMs;
        for (const text of texts) {
          if (signal.aborted && !find(id)) break;
          const turn = (queues.get(id) ?? Promise.resolve()).then(() => handle(id, link.channel, text)).catch(log);
          queues.set(id, turn);
          await turn;
        }
      } catch {
        if (signal.aborted) break;
        // The relay is away, or talks nonsense: asked again, less and less often.
        await new Promise((next) => {
          const done = () => { clearTimeout(timer); signal.removeEventListener('abort', done); next(); };
          const timer = setTimeout(done, wait);
          signal.addEventListener('abort', done);
        });
        wait = Math.min(RETRY_MAX_MS, wait * 2);
      }
    }
  }

  // One request waiting for each link that should be heard, and no other.
  function sync() {
    const wanted = new Map();
    if (running && kept.on) {
      for (const device of kept.devices) for (const link of linksOf(device)) wanted.set(`${device.id} ${link.channel}`, [device.id, link]);
    }
    for (const [key, stop] of loops) {
      if (wanted.has(key)) continue;
      loops.delete(key);
      stop.abort();
    }
    for (const [key, [id, link]] of wanted) {
      if (loops.has(key)) continue;
      const stop = new AbortController();
      loops.set(key, stop);
      listen(id, link, stop.signal);
    }
  }

  function sweep() {
    for (const device of kept.devices.filter(expired)) remove(device.id).catch(log);
  }

  return {
    // What the settings show. No key, no secret, no address of a channel.
    status() {
      sweep();
      return {
        on: kept.on,
        devices: kept.devices.map((d) => ({ id: d.id, name: d.name ?? '', linked: !d.secret, addedAt: d.addedAt, seenAt: d.seenAt ?? null })),
      };
    },
    set({ on }) {
      if (typeof on !== 'boolean') throw new GameError('invalid', '"on" is true or false.');
      kept.on = on;
      // A code shown and not used does not wait for the next time.
      if (!on) kept.devices = kept.devices.filter((d) => !d.secret);
      if (on) keep();
      else keepTakenBack();
      sync();
      return this.status();
    },
    // A new QR code. -> { id, link, app }, for the browser of the phone or for its application: the only time the secret is given, to the page of this computer.
    async add() {
      if (!kept.on) throw new GameError('phone_off', 'Switch the phone link on first.', 409);
      sweep();
      const secret = newSecret();
      const link = await derive(toBytes(secret));
      // One code at a time: the one before stops working.
      kept.devices = kept.devices.filter((d) => !d.secret);
      if (kept.devices.length >= DEVICES) throw new GameError('phone_full', `At most ${DEVICES} phones.`, 409);
      const device = { id: toText(random(9)), addedAt: now(), secret, expiresAt: now() + PAIRING_MS, link, rx: 0, tx: 0 };
      kept.devices.push(device);
      keep();
      sync();
      return { id: device.id, link: `${page.replace(/#.*$/, '')}#${secret}`, app: `${APP_LINK}#${secret}` };
    },
    remove: async (id) => { await remove(id, keepTakenBack); return { ok: true }; },
    start() {
      running = true;
      sweeper = setInterval(sweep, 15_000);
      sweeper.unref();
      sync();
    },
    stop() {
      running = false;
      clearInterval(sweeper);
      sync();
    },
  };
}
