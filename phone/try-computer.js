#!/usr/bin/env node
// For the automatic try of the phone applications: the computer of a player, on this machine only. The demonstration,
// the local relay, and a code to link a phone, written in the file given. node phone/try-computer.js FILE
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startRelay } from '../scripts/fake-relay.js';
import { TOKEN_HEADER } from '../src/config.js';
import { prepareDemo } from '../src/demo-setup.js';
import { startGame } from '../src/game.js';

const relay = await startRelay({ port: 4891 });
const game = await startGame({
  dir: fs.mkdtempSync(path.join(os.tmpdir(), 'try-')), port: 0, phone: { relay: relay.url, page: 'http://127.0.0.1:9/phone/' },
  prepare: (company) => { if (!company.state.company) prepareDemo(company, 'en'); },
});
const origin = `http://127.0.0.1:${game.port}`;
const headers = { origin, cookie: game.cookie, [TOKEN_HEADER]: game.token, 'content-type': 'application/json' };
const ask = async (method, route, body) => (await fetch(`${origin}${route}`, { method, headers, body: body && JSON.stringify(body) })).json();
await ask('PATCH', '/api/phone', { on: true });
const { app } = await ask('POST', '/api/phone/devices');
fs.writeFileSync(process.argv[2], app);
console.log('The computer waits for the phone.');
