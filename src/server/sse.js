const HEARTBEAT_MS = 15000;
const MAX_CLIENTS = 32;

export function createLive() {
  const clients = new Set();
  const write = (chunk) => {
    for (const res of clients) {
      // A reader that stopped reading must not make the server grow without end.
      if (res.writableLength > 4 * 1024 * 1024) res.destroy();
      else res.write(chunk);
    }
  };
  const beat = setInterval(() => write(': beat\n\n'), HEARTBEAT_MS);
  beat.unref();

  return {
    connect(req, res) {
      if (clients.size >= MAX_CLIENTS) clients.values().next().value.destroy();
      res.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache',
        'x-content-type-options': 'nosniff', connection: 'keep-alive',
      });
      res.write('retry: 2000\n\n');
      clients.add(res);
      res.on('close', () => clients.delete(res));
    },
    send(name, data) {
      if (clients.size) write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
    },
    close() {
      clearInterval(beat);
      for (const res of clients) res.end();
      clients.clear();
    },
  };
}
