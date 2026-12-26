// One link of the relay: two sides, each with a short queue in memory. It never looks inside a message and writes
// nothing down. The Worker (worker.js) and the local stand-in (scripts/fake-relay.js) both run this very code.

export const LIMITS = {
  bytes: 192 * 1024, // one message
  queued: 16, // messages waiting for one side
  queuedBytes: 1024 * 1024,
  keepMs: 60_000, // a message nobody came for
  waitMs: 25_000, // how long a request for messages is held
  perMinute: 600, // requests of one side
  idleMs: 10 * 60_000, // a link nobody uses is emptied
};

export const PATH = /^\/v1\/([0-9a-f]{32})\/(computer|phone)$/;
const PASS = /^Bearer ([A-Za-z0-9_-]{43})$/;
const other = (side) => (side === 'computer' ? 'phone' : 'computer');

export function createRoom({ limits = LIMITS, now = Date.now } = {}) {
  // The first pass seen is the pass of the link. Only the two ends can work it out.
  let pass = null;
  let used = now();
  const sides = Object.fromEntries(['computer', 'phone'].map((side) => [side, { queue: [], waiter: null, since: 0, count: 0 }]));

  const fresh = (side) => {
    side.queue = side.queue.filter((m) => now() - m.at < limits.keepMs);
    return side.queue;
  };

  function admit(name, authorization) {
    if (now() - used > limits.idleMs) {
      pass = null;
      for (const side of Object.values(sides)) side.queue = [];
    }
    const given = PASS.exec(authorization ?? '')?.[1];
    if (!given || (pass !== null && given !== pass)) return 403;
    pass = given;
    used = now();
    const side = sides[name];
    if (now() - side.since >= 60_000) [side.since, side.count] = [now(), 0];
    side.count += 1;
    return side.count > limits.perMinute ? 429 : 0;
  }

  const hand = (side) => {
    const messages = fresh(side).map((m) => m.text);
    side.queue = [];
    return messages;
  };

  return {
    // A message from `from`, for the other side. -> status
    post(from, authorization, text) {
      const refused = admit(from, authorization);
      if (refused) return refused;
      if (!text || text.length > limits.bytes) return 413;
      const to = sides[other(from)];
      const queue = fresh(to);
      if (queue.length >= limits.queued || queue.reduce((n, m) => n + m.text.length, text.length) > limits.queuedBytes) return 429;
      queue.push({ text, at: now() });
      to.waiter?.();
      return 204;
    },
    // What waits for `name`, or what comes while the request is held. -> { status, messages }
    // signal: the request was given up, and nothing may be handed to it any more.
    async take(name, authorization, signal) {
      const refused = admit(name, authorization);
      if (refused) return { status: refused, messages: [] };
      const side = sides[name];
      // One reader for a side: the older request leaves empty handed.
      side.waiter?.(true);
      if (!fresh(side).length && !signal?.aborted) {
        const replaced = await new Promise((resolve) => {
          const done = (leave = false) => {
            clearTimeout(timer);
            signal?.removeEventListener('abort', gone);
            if (side.waiter === done) side.waiter = null;
            resolve(leave);
          };
          const gone = () => done(true);
          const timer = setTimeout(done, limits.waitMs);
          signal?.addEventListener('abort', gone);
          side.waiter = done;
        });
        if (replaced) return { status: 200, messages: [] };
      }
      return { status: 200, messages: signal?.aborted ? [] : hand(side) };
    },
    // Lets go of the requests being held.
    close() {
      for (const side of Object.values(sides)) side.waiter?.(true);
    },
  };
}

// The same answers for both hosts. -> { status, headers, body }
export const HEADERS = {
  // No cookie is used: the pass is a header the page writes itself, so any origin may ask.
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-max-age': '86400',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};
