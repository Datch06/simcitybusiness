import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { GameError } from '../core/errors.js';
import { SAVE_BYTES } from '../save-file.js';
import { checkHost, checkWrite, MISSION_BODY_LIMIT, newToken, readBody, readText } from './security.js';
import { FILE_ROUTE, serveDeliveryFile } from './piece.js';
import { findRoute } from './routes.js';
import { send, serveStatic } from './static.js';
import { createLive } from './sse.js';

const WEB_ROOT = fileURLToPath(new URL('../../web/', import.meta.url));
const json = (req, res, status, value) =>
  send(req, res, { status, body: Buffer.from(JSON.stringify(value)), type: 'application/json; charset=utf-8' });

// saves: { write(), open(text) }, to keep the company in a file and take one back. Without it there is no such address.
export function createServer(first, { webRoot = WEB_ROOT, token = newToken(), log = console.error, saves } = {}) {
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

  async function handle(req, res) {
    const { port } = server.address();
    checkHost(req, port);
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    const read = req.method === 'GET' || req.method === 'HEAD';
    if (!read) checkWrite(req, token);

    if (url.pathname.startsWith('/api/')) {
      if (read && url.pathname === '/api/live') {
        // This answer never ends: asked for as a picture or a frame, it would only hold the connections of the browser.
        if ((req.headers['sec-fetch-dest'] ?? 'empty') !== 'empty') throw new GameError('not_live', 'This address only serves the page of the game.', 403);
        return live.connect(req, res);
      }
      if (saves && url.pathname === '/api/save') {
        if (read) return json(req, res, 200, saves.write());
        return json(req, res, 200, await saves.open(await readText(req, SAVE_BYTES)));
      }
      const file = read && FILE_ROUTE.exec(url.pathname);
      if (file) return serveDeliveryFile(req, res, company, file[1], url.searchParams.get('path') ?? '');
      const route = findRoute(read ? 'GET' : req.method, url.pathname);
      if (!route) throw new GameError('not_found', 'No such address.', 404);
      const body = read ? {} : await readBody(req, url.pathname === '/api/missions' ? MISSION_BODY_LIMIT : undefined);
      return json(req, res, 200, route.run(company, body, route.id));
    }
    if (!read) throw new GameError('method', 'Method not allowed.', 405);
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      throw new GameError('not_found', 'No such file.', 404);
    }
    return serveStatic(req, res, { webRoot, pathname, token });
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
    token,
    activity: (data) => live.send('activity', data),
    // Another company from now on. opened: told to every page, which then starts over.
    replaced(next, opened) {
      unsubscribe();
      follow(next);
      if (opened) live.send('reload', opened);
    },
    listen(port) {
      return new Promise((resolve, reject) => {
        const failed = (error) => reject(error);
        server.once('error', failed);
        server.listen(port, '127.0.0.1', () => {
          server.off('error', failed);
          resolve(server.address().port);
        });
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
