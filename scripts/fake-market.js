#!/usr/bin/env node
// A local stand-in for the market of docs/MARKET.md, for the tests and to try the screen:
//   node scripts/fake-market.js [--port 4890] [--credits 100]
// Its items, prices and balance are made up. It keeps everything in memory and takes no payment.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');

// A pack as it travels: { files: { path: text } }. Its fingerprint is that of these very bytes.
export const packBytes = (files) => Buffer.from(JSON.stringify({ files }));

// One trade or one piece of know-how, as a small pack of one role.
export function fakeItem({ id, kind = 'trade', credits = 30, eurCents = 300, name, about, fr, files }) {
  const role = `---\nid: ${id}-helper\ntitle: ${name}\nroom: office\ndescription: ${about}\ntools: read, write\n---\nWrite what is asked, in short sentences.\n`;
  const manifest = { id, version: '1.0.0', name, author: 'A made-up maker', license: 'Apache-2.0', kinds: ['roles'], roles: ['roles/helper.md'] };
  const body = packBytes(files ?? { 'pack.json': JSON.stringify(manifest), 'roles/helper.md': role });
  return {
    id, kind, name, about, fr, details: 'Made up, to try the market.', author: manifest.author, version: manifest.version,
    price: { credits, eurCents }, body, sha256: sha256(body),
  };
}

export const sampleItems = () => [
  fakeItem({ id: 'flower-shop', name: 'Flower shop', about: 'Writes the cards that go with the bouquets.',
    fr: { name: 'Fleuriste', about: 'Écrit les cartes qui accompagnent les bouquets.' } }),
  fakeItem({ id: 'clear-letters', kind: 'knowhow', credits: 10, eurCents: 100, name: 'Clear letters', about: 'Says a hard thing simply.',
    fr: { name: 'Lettres claires', about: 'Dit simplement une chose difficile.' } }),
];

// -> { url, items, requests, wallets, mute, close() }. Change `items` or `mute` to make it misbehave.
export async function startFakeMarket({ items = sampleItems(), credits = 100, port = 0 } = {}) {
  const market = { items, requests: [], wallets: new Map(), mute: false };
  // Everybody who shows up starts with the same made-up balance.
  const walletOf = (holder) => {
    if (!market.wallets.has(holder)) market.wallets.set(holder, { credits, owned: new Set() });
    return market.wallets.get(holder);
  };
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const url = new URL(req.url, 'http://127.0.0.1');
      const text = Buffer.concat(chunks).toString('utf8');
      market.requests.push({ method: req.method, path: url.pathname, headers: req.headers, body: text });
      if (market.mute) return;
      const send = (status, value) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(Buffer.isBuffer(value) ? value : JSON.stringify(value));
      };
      if (req.method === 'GET' && url.pathname === '/catalogue') {
        const french = url.searchParams.get('lang') === 'fr';
        return send(200, { items: market.items.map(({ body, fr, ...shown }) => ({ ...shown, ...(french && fr) })) });
      }
      const holder = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization ?? '')?.[1];
      if (!holder) return send(401, { error: 'who' });
      const wallet = walletOf(holder);
      if (req.method === 'GET' && url.pathname === '/balance') return send(200, { credits: wallet.credits });
      if (req.method === 'GET' && url.pathname === '/owned') return send(200, { items: [...wallet.owned] });
      const [, id, what] = /^\/items\/([a-z0-9-]+)\/(take|pack)$/.exec(url.pathname) ?? [];
      const found = market.items.find((each) => each.id === id);
      if (!found) return send(404, { error: 'not_found' });
      if (req.method === 'POST' && what === 'take') {
        // Owned already: nothing is paid twice.
        if (!wallet.owned.has(id)) {
          let said;
          try {
            said = JSON.parse(text);
          } catch {
            return send(400, { error: 'bad_request' });
          }
          if (said.credits !== found.price.credits || said.sha256 !== found.sha256) return send(409, { error: 'changed' });
          if (wallet.credits < found.price.credits) return send(402, { error: 'not_enough_credits' });
          wallet.credits -= found.price.credits;
          wallet.owned.add(id);
        }
        return send(200, { credits: wallet.credits });
      }
      if (req.method === 'GET' && what === 'pack' && found.body) return wallet.owned.has(id) ? send(200, found.body) : send(403, { error: 'not_owned' });
      return send(404, { error: 'not_found' });
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  market.url = `http://127.0.0.1:${server.address().port}`;
  market.close = () => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); });
  return market;
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1] ?? '')).href) {
  const { values } = parseArgs({ options: { port: { type: 'string', default: '4890' }, credits: { type: 'string', default: '100' } } });
  startFakeMarket({ port: Number(values.port), credits: Number(values.credits) }).then(({ url }) => {
    console.log(`Fake market on ${url}. Write it in MARKET, in src/config.js, to try the screen. Do not keep it there.`);
  }).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
