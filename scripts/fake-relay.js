#!/usr/bin/env node
// The relay of relay/ on this computer, for the tests and to try the phone link: node scripts/fake-relay.js [--port 4891]
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createRoom, HEADERS, LIMITS, PATH } from '../relay/room.js';

// -> { url, seen, rooms, close() }. `seen` is everything a relay gets to see. Set `tamper` to make it lie:
// tamper(text, side) -> the texts handed over in its place, and `down` to make it fail.
export async function startRelay({ port = 0, limits } = {}) {
  const relay = { seen: [], rooms: new Map(), tamper: null, down: false };
  const roomOf = (channel) => {
    if (!relay.rooms.has(channel)) relay.rooms.set(channel, createRoom({ limits: { ...LIMITS, ...limits } }));
    return relay.rooms.get(channel);
  };
  const server = http.createServer((req, res) => {
    const answer = (status, body) => {
      if (res.writableEnded || res.destroyed) return;
      res.writeHead(status, { ...HEADERS, ...(body && { 'content-type': 'application/json' }) });
      res.end(body);
    };
    const found = PATH.exec(req.url);
    if (relay.down) return req.socket.destroy();
    if (!found) return answer(404);
    if (req.method === 'OPTIONS') return answer(204);
    const [, channel, side] = found;
    const room = roomOf(channel);
    const gone = new AbortController();
    res.on('close', () => gone.abort());
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size <= LIMITS.bytes) chunks.push(chunk);
    });
    req.on('end', async () => {
      const body = Buffer.concat(chunks).toString('utf8');
      relay.seen.push({ method: req.method, url: req.url, headers: req.headers, body });
      if (req.method === 'POST') {
        if (size > LIMITS.bytes) return answer(413);
        const texts = relay.tamper ? relay.tamper(body, side) : [body];
        let status = 204;
        for (const text of texts) status = room.post(side, req.headers.authorization, text);
        return answer(status);
      }
      if (req.method !== 'GET') return answer(405);
      const { status, messages } = await room.take(side, req.headers.authorization, gone.signal);
      return answer(status, status === 200 ? JSON.stringify({ messages }) : undefined);
    });
    return undefined;
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  relay.url = `http://127.0.0.1:${server.address().port}`;
  relay.close = async () => {
    for (const room of relay.rooms.values()) room.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  };
  return relay;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { values } = parseArgs({ options: { port: { type: 'string', default: '4891' } } });
  console.log(`Relay on ${(await startRelay({ port: Number(values.port) })).url} (Ctrl+C to stop)`);
}
