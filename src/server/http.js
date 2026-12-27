import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { GameError } from '../core/errors.js';
import { SAVE_BYTES } from '../save-file.js';
import { CLOSED, closedPage, createDoor, ENTER } from './door.js';
import { checkHost, checkOrigin, KEY_BODY_LIMIT, MISSION_BODY_LIMIT, newToken, readBody, readText } from './security.js';
import { FILE_ROUTE, serveDeliveryFile } from './piece.js';
import { findRoute } from './routes.js';
import { send, serveStatic } from './static.js';
import { createLive } from './sse.js';

const WEB_ROOT = fileURLToPath(new URL('../../web/', import.meta.url));
const json = (req, res, status, value) =>
  send(req, res, { status, body: Buffer.from(JSON.stringify(value)), type: 'application/json; charset=utf-8' });

// Only the installed game has these, and without them there is no such address:
// saves: { write(), open(text) }, to keep the company in a file and take one back.
// keys: { save(body), remove() }, for the key pasted in the page. Nothing reads it back.
// phone: the phone link (src/remote/computer.js), when addresses are written for it. Only this page can manage it.
// openPrivacy(): shows the settings of the system where reading a folder is allowed.
// door: who gets in (door.js). Without one, a secret nobody else knows: never open to all.
export function createServer(first, { webRoot = WEB_ROOT, door = createDoor(newToken()), log = console.error, saves, keys, openPrivacy, phone } = {}) {
  const live = createLive();
  let company;
  let unsubscribe;
  const follow = (next) => {
    company = next;
    unsubscribe = company.on((event) => {
      if (!event) return live.send('change', { seq: company.state.seq, event, state: company.view() });
      // Neither the engine's own notes nor a mistake it knows about leave the server.
      const { session, flaw, ...data } = event.data;
      return live.send('change', { seq: event.seq, event: { ...event, data }, state: company.view() });
    });
  };
  follow(first);

  // A small page of the server itself, that no browser keeps.
  const plain = (req, res, status, body, headers) => send(req, res, {
    status, body, type: 'text/html; charset=utf-8',
    headers: {
      'cache-control': 'no-store', 'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'", ...headers,
    },
  });

  async function handle(req, res) {
    const { port } = server.address();
    checkHost(req, port);
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    const read = req.method === 'GET' || req.method === 'HEAD';
    // A page of another port of this computer is the same "site" for a browser: it must not use an answer.
    res.setHeader('cross-origin-resource-policy', 'same-origin');
    // The secret is exchanged for the key of the page, and leaves the address at once.
    if (read && door.opens(url.pathname)) {
      const { body, headers } = door.way(port);
      return plain(req, res, 200, body, headers);
    }
    if (read && (url.pathname === CLOSED || url.pathname.startsWith(ENTER))) return plain(req, res, 401, closedPage());
    if (read && url.pathname === '/api/proof') {
      const nonce = url.searchParams.get('n') ?? '';
      if (!/^[0-9a-f]{64}$/.test(nonce)) throw new GameError('invalid', '"n" is 64 hexadecimal digits.');
      return json(req, res, 200, { proof: door.proof(port, nonce) });
    }
    // The files of the page are the same for everybody. All the rest asks for the key.
    if (!read || url.pathname.startsWith('/api/')) {
      if (!door.knows(req, port)) throw new GameError('bad_token', 'Missing or wrong session. Reload the page.', 401);
      if (!read) checkOrigin(req);
    }

    if (url.pathname.startsWith('/api/')) {
      if (read && url.pathname === '/api/live') {
        // This answer never ends: asked for as a picture or a frame, it would only hold the connections of the browser.
        if ((req.headers['sec-fetch-dest'] ?? 'empty') !== 'empty') throw new GameError('not_live', 'This address only serves the page of the app.', 403);
        return live.connect(req, res);
      }
      if (saves && url.pathname === '/api/save') {
        if (read) return json(req, res, 200, saves.write());
        return json(req, res, 200, await saves.open(await readText(req, SAVE_BYTES)));
      }
      if (keys && url.pathname === '/api/key' && req.method === 'POST') return json(req, res, 200, keys.save(await readBody(req, KEY_BODY_LIMIT)));
      if (keys && url.pathname === '/api/key' && req.method === 'DELETE') return json(req, res, 200, keys.remove());
      if (phone && url.pathname.startsWith('/api/phone')) {
        const body = read ? {} : await readBody(req);
        if (url.pathname === '/api/phone' && read) return json(req, res, 200, phone.status());
        if (url.pathname === '/api/phone' && req.method === 'PATCH') return json(req, res, 200, phone.set(body));
        if (url.pathname === '/api/phone/devices' && req.method === 'POST') return json(req, res, 200, await phone.add());
        const device = req.method === 'DELETE' && /^\/api\/phone\/devices\/([\w-]+)$/.exec(url.pathname);
        if (device) return json(req, res, 200, await phone.remove(device[1]));
        throw new GameError('not_found', 'No such address.', 404);
      }
      if (openPrivacy && url.pathname === '/api/privacy' && req.method === 'POST') {
        openPrivacy();
        return json(req, res, 200, { ok: true });
      }
      const file = read && FILE_ROUTE.exec(url.pathname);
      if (file) return serveDeliveryFile(req, res, company, file[1], url.searchParams.get('path') ?? '');
      const route = findRoute(read ? 'GET' : req.method, url.pathname);
      if (!route) throw new GameError('not_found', 'No such address.', 404);
      const body = read ? {} : await readBody(req, url.pathname === '/api/missions' ? MISSION_BODY_LIMIT : undefined);
      return json(req, res, 200, await route.run(company, body, route.id));
    }
    if (!read) throw new GameError('method', 'Method not allowed.', 405);
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      throw new GameError('not_found', 'No such file.', 404);
    }
    return serveStatic(req, res, { webRoot, pathname });
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((error) => {
      const known = error instanceof GameError;
      if (!known) log(error);
      if (res.headersSent) return res.destroy();
      if (error.status === 413) res.setHeader('connection', 'close');
      return json(req, res, known ? error.status : 500, {
        error: known ? error.code : 'internal',
        message: known ? error.message : 'Something went wrong. See the terminal.',
        ...(known && error.details),
      });
    });
  });

  return {
    server,
    // The key of the page, once the port is known.
    get token() { return door.key(server.address().port); },
    activity: (data) => live.send('activity', data),
    // Another company from now on. opened: told to every page, which then starts over.
    replaced(next, opened) {
      unsubscribe();
      follow(next);
      if (opened) live.send('reload', opened);
    },
    listen(port) {
      return new Promise((resolve, reject) => {
        const done = () => {
          server.off('error', failed);
          resolve(server.address().port);
        };
        // A refused try leaves nothing behind for the next one.
        const failed = (error) => {
          server.off('listening', done);
          reject(error);
        };
        server.once('error', failed);
        server.listen(port, '127.0.0.1', done);
      });
    },
    async close() {
      unsubscribe();
      live.close();
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
