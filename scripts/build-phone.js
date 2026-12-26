#!/usr/bin/env node
// Makes the page the phone opens (docs/PHONE.md): node scripts/build-phone.js [--out DIR] [--relay URL] [--serve [--port N]]
// The files of the game are copied as they are. The address of the relay is written in the page and nowhere else.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { APP_NAME, RELAY } from '../src/config.js';
import { relayAddress } from '../src/remote/relay-client.js';
import { contentType, resolveInside, send } from '../src/server/static.js';
import { CODES } from '../web/languages.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const FILES = ['phone/app.js', 'phone/fingerprint.js', 'phone/link.js', 'phone/style.css', 'src/remote/phone-end.js', 'src/remote/protocol.js',
  'src/remote/relay-client.js', 'web/hud/dom.js', 'web/hud/enclose.js', 'web/hud/i18n.js', 'web/hud/text.js', 'web/languages.js', 'LICENSE',
  ...CODES.flatMap((code) => [`web/i18n/${code}.json`, `web/i18n/phone/${code}.json`])];
const MARK = 'phone-page';

export function buildPhone({ out = path.join(ROOT, 'dist-phone'), relay = RELAY } = {}) {
  if (!relay) throw new Error('No relay: write RELAY in src/config.js, or give --relay URL.');
  const origin = new URL(relayAddress(relay)).origin;
  if (fs.existsSync(out) && fs.readdirSync(out).length && !fs.existsSync(path.join(out, `.${MARK}`))) {
    throw new Error(`${out} holds something else. Choose another folder.`);
  }
  fs.rmSync(out, { recursive: true, force: true });
  for (const file of FILES) {
    fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, file), path.join(out, file));
  }
  const attribute = (value) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const page = fs.readFileSync(path.join(ROOT, 'phone/index.html'), 'utf8')
    .replace(/content="default-src[^"]*"/, (policy) => policy.replace('{relay}', origin))
    .replaceAll('{relay}', attribute(relayAddress(relay))).replaceAll('{name}', attribute(APP_NAME));
  fs.writeFileSync(path.join(out, 'index.html'), page);
  fs.writeFileSync(path.join(out, `.${MARK}`), '');
  return out;
}

// To try it on this computer.
export function servePhone(out, port = 0) {
  const server = http.createServer((req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://127.0.0.1');
      const file = resolveInside(out, pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1)));
      send(req, res, { body: fs.readFileSync(file), type: contentType(file) });
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` }));
  });
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1] ?? '')).href) {
  const { values } = parseArgs({ options: { out: { type: 'string' }, relay: { type: 'string' }, serve: { type: 'boolean' }, port: { type: 'string', default: '4892' } } });
  try {
    const out = buildPhone({ ...(values.out && { out: path.resolve(values.out) }), ...(values.relay && { relay: values.relay }) });
    console.log(`Made ${out}`);
    if (values.serve) console.log(`Open ${(await servePhone(out, Number(values.port))).url} (Ctrl+C to stop)`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
