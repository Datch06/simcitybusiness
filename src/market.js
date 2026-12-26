// The market: a server that lets the player take packs for credits (contract: docs/MARKET.md).
// Credits live there and nowhere else: what it says of them goes to the page and is forgotten.
// Nothing here writes a balance, a price or the list of what is owned.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { MARKET } from './config.js';
import { diskError, diskReason } from './core/disk.js';
import { GameError } from './core/errors.js';
import { remove } from './core/held.js';
import { isDevice, isPortable } from './core/names.js';
import { checkPack } from './packs/install.js';
import { ID } from './packs/role.js';
import { LIMITS } from './packs/scan.js';

export const KINDS = ['trade', 'knowhow'];
const TIMEOUT_MS = 15_000;
const ANSWER_BYTES = 512 * 1024;
// A pack travels as JSON, where one byte of text takes six at most.
const PACK_BYTES = 6 * LIMITS.totalBytes + 64 * 1024;
const ITEMS = 200;
// Plain http is for a market on this computer only: the one of the tests.
const LOOPBACK = ['127.0.0.1', 'localhost'];
// What a refusal of take means. Elsewhere, and after it, no refusal may say that nothing was spent.
const REFUSALS = { 402: 'not_enough_credits', 404: 'market_changed', 409: 'market_changed' };

const unreadable = () => new GameError('market_answer', 'The market sent something the game cannot read.', 502);
const unreachable = () => new GameError('market_unreachable', 'The market did not answer.', 502);

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const whole = (v) => Number.isSafeInteger(v) && v >= 0;
const words = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const isId = (v) => typeof v === 'string' && ID.test(v) && !isDevice(v);
const isPrint = (v) => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);

function parse(bytes) {
  try {
    const value = JSON.parse(bytes.toString('utf8'));
    if (isObject(value)) return value;
  } catch { /* told below */ }
  throw unreadable();
}

// Only what is named here reaches the page. A price is never shown without its price in euros.
function item(given) {
  if (!isObject(given)) throw unreadable();
  const { id, kind, name, about, details = '', author, version, price, sha256: print } = given;
  const fine = isId(id) && KINDS.includes(kind) && words(name, 60) && words(about, 200)
    && typeof details === 'string' && details.length <= 2000 && words(author, 80)
    && typeof version === 'string' && /^\d+\.\d+\.\d+$/.test(version)
    && isObject(price) && whole(price.credits) && whole(price.eurCents) && isPrint(print);
  if (!fine) throw unreadable();
  return { id, kind, name, about, details, author, version, price: { credits: price.credits, eurCents: price.eurCents }, sha256: print };
}

// One request, never followed elsewhere, given up as a whole after `timeoutMs`.
function exchange(url, { method, headers, body, limit, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const lost = (error) => { clearTimeout(timer); reject(error instanceof GameError ? error : unreachable()); };
    const req = (url.protocol === 'https:' ? https : http).request(url, { method, headers, agent: false }, (res) => {
      const chunks = [];
      let size = 0;
      res.on('data', (chunk) => {
        size += chunk.length;
        if (size > limit) req.destroy(unreadable());
        else chunks.push(chunk);
      });
      res.on('error', lost);
      res.on('end', () => { clearTimeout(timer); resolve({ status: res.statusCode, bytes: Buffer.concat(chunks) }); });
    });
    const timer = setTimeout(() => req.destroy(unreachable()), timeoutMs);
    req.on('error', lost);
    req.end(body);
  });
}

// The files of a downloaded pack: plain relative names only, so that none lands outside its folder.
function filesOf(bytes) {
  const { files } = parse(bytes);
  if (!isObject(files)) throw unreadable();
  const list = Object.entries(files);
  const plain = (name) => {
    const parts = name.split('/');
    return parts.length <= LIMITS.depth && parts.every((part) => /^[A-Za-z0-9][\w.-]*$/.test(part) && isPortable(part));
  };
  const twins = new Set(list.map(([name]) => name.toLowerCase())).size < list.length;
  if (!list.length || list.length > LIMITS.files || twins || !list.every(([name, text]) => plain(name) && typeof text === 'string')) throw unreadable();
  return list;
}

// The downloaded pack is put in a folder of its own, to be looked at and installed like any other.
function unpack(folder, id, list) {
  try {
    remove(folder);
    for (const [name, text] of list) {
      fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
      fs.writeFileSync(path.join(folder, name), text);
    }
    // Whatever was taken must not pass for another pack, and replace it.
    const { manifest } = checkPack(folder);
    if (manifest && manifest.id !== id) throw unreadable();
  } catch (error) {
    remove(folder);
    if (diskReason(error)) throw diskError(error);
    // Two files that cannot both be kept: "a" and "a/b".
    throw error instanceof GameError ? error : unreadable();
  }
}

// -> null when no market is named: the game then has no market at all.
export function createMarket(dataDir, { url = MARKET, timeoutMs = TIMEOUT_MS } = {}) {
  if (!url) return null;
  const base = new URL(url.endsWith('/') ? url : `${url}/`);
  if (base.protocol !== 'https:' && !(base.protocol === 'http:' && LOOPBACK.includes(base.hostname))) {
    throw new Error(`The market is an https address: ${url}`);
  }

  // A random number that stands for this folder of data: no name, no address. Made at the first need.
  function holder() {
    const file = path.join(dataDir, 'market-id');
    try {
      if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o600 });
      const id = fs.readFileSync(file, 'utf8').trim();
      // A damaged one is not replaced: what was taken goes with it.
      if (!isPrint(id)) throw new GameError('market_id', `${file} is damaged.`, 500);
      return id;
    } catch (error) {
      throw diskReason(error) ? diskError(error) : error;
    }
  }

  // known: the request says who asks. The catalogue is the same for everybody.
  async function ask(target, { method = 'GET', body, known = true, limit = ANSWER_BYTES, refusals = {} } = {}) {
    const headers = {
      ...(known && { authorization: `Bearer ${holder()}` }),
      ...(body && { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) }),
    };
    const { status, bytes } = await exchange(new URL(target, base), { method, headers, body, limit, timeoutMs });
    if (status === 200) return bytes;
    if (Object.hasOwn(refusals, status)) throw new GameError(refusals[status], 'The market said no.', status);
    throw unreadable();
  }

  const balanceOf = (answer) => {
    if (!whole(answer.credits)) throw unreadable();
    return answer.credits;
  };

  return {
    // -> { items, credits, owned: [id] }
    async look(locale = 'en') {
      const [catalogue, balance, mine] = await Promise.all([
        ask(`catalogue?lang=${encodeURIComponent(locale)}`, { known: false }), ask('balance'), ask('owned'),
      ].map(async (answer) => parse(await answer)));
      if (!Array.isArray(catalogue.items) || catalogue.items.length > ITEMS || !Array.isArray(mine.items)) throw unreadable();
      const items = catalogue.items.map(item);
      if (new Set(items.map((i) => i.id)).size !== items.length) throw unreadable();
      return { items, credits: balanceOf(balance), owned: mine.items.filter(isId) };
    },

    // The player said yes to this price and this fingerprint. An item already owned costs nothing again.
    // -> { path, credits }: the folder to look into and install, and what is left
    async take(id, { credits, sha256: print } = {}) {
      if (!isId(id) || !whole(credits) || !isPrint(print)) throw new GameError('invalid', 'An item, its price and its fingerprint.');
      const yes = { method: 'POST', body: JSON.stringify({ credits, sha256: print }), refusals: REFUSALS };
      const left = balanceOf(parse(await ask(`items/${id}/take`, yes)));
      const bytes = await ask(`items/${id}/pack`, { limit: PACK_BYTES });
      if (sha256(bytes) !== print) throw new GameError('market_fingerprint', 'The pack does not have the fingerprint announced. Nothing was installed.', 502);
      const folder = path.join(dataDir, 'market', id);
      unpack(folder, id, filesOf(bytes));
      return { path: folder, credits: left };
    },
  };
}
