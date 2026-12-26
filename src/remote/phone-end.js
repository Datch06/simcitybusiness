// The end of the phone link on the phone. It listens only while it is waiting for an answer.
// store: { load() -> what was kept or null, save(value | null) }. The same file runs in the tests, under Node.
import { derive, newExchange, nextNumber, random, SECRET, seal, toBytes, toText, unseal } from './protocol.js';
import { createRelay, PAUSE_MS } from './relay-client.js';

const problem = (code) => Object.assign(new Error(code), { code });

export function createPhone({ relay: url, store, timeoutMs = 20_000, resendMs = 6000 }) {
  const relay = createRelay(url);
  let kept = store.load();
  // The clock of the computer, as last heard: a change that comes too long after is refused there.
  let ahead = 0;
  let line = Promise.resolve();
  const keep = () => store.save(kept);
  let waiting = null; // what stops the wait under way
  const forget = () => { kept = null; keep(); waiting?.abort(); };

  async function send(link, message) {
    kept.tx = nextNumber(kept.tx);
    keep();
    await relay.send(link, 'phone', await seal(link, 'up', kept.tx, message));
  }

  // Waits for the message `wanted` picks. resend: said again while nothing comes.
  async function wait(link, wanted, { say, every = Infinity } = {}) {
    const stop = new AbortController();
    waiting = stop;
    const timer = setTimeout(() => stop.abort(), timeoutMs);
    let said = Date.now();
    try {
      await say?.();
      while (!stop.signal.aborted) {
        const turn = new AbortController();
        const give = () => turn.abort();
        stop.signal.addEventListener('abort', give);
        const again = Number.isFinite(every) && setTimeout(give, Math.max(0, said + every - Date.now()));
        let texts = [];
        try {
          texts = await relay.receive(link, 'phone', turn.signal);
        } catch (error) {
          // Only a sealed word of the computer unlinks this phone: whatever the relay answers, it is asked again.
          if (!turn.signal.aborted) await new Promise((next) => { setTimeout(next, 500); });
        } finally {
          clearTimeout(again);
          stop.signal.removeEventListener('abort', give);
        }
        // Unlinked by hand while waiting: nothing of what comes is for this phone any more.
        if (!kept) break;
        for (const text of texts) {
          const opened = await unseal(link, 'down', text, kept.rx);
          if (!opened) continue;
          kept.rx = opened.number;
          keep();
          const { message } = opened;
          if (Number.isFinite(message.now)) ahead = message.now - Date.now();
          if (message.type === 'gone') {
            forget();
            throw problem('phone_removed');
          }
          if (wanted(message)) return message;
        }
        if (!texts.length) await new Promise((next) => { setTimeout(next, PAUSE_MS); });
        if (!stop.signal.aborted && Date.now() - said >= every) {
          said = Date.now();
          await say?.();
        }
      }
      throw problem(kept ? 'phone_no_answer' : 'phone_removed');
    } catch (error) {
      throw error.code ? error : problem('phone_no_relay');
    } finally {
      clearTimeout(timer);
    }
  }

  // One thing at a time: the numbers of the messages must arrive in order.
  const queued = (work) => {
    const next = line.then(work);
    line = next.catch(() => {});
    return next;
  };

  return {
    linked: () => Boolean(kept?.link),
    forget,
    // secret: what stood after the # of the address of the QR code.
    pair: (secret, name) => queued(async () => {
      if (!SECRET.test(secret)) throw problem('phone_bad_code');
      const first = await derive(toBytes(secret));
      const exchange = await newExchange();
      const before = kept;
      kept = { rx: 0, tx: before?.tx ?? 0 };
      try {
        const welcome = await wait(first, (m) => m.type === 'welcome', {
          say: () => send(first, { type: 'hello', pub: exchange.pub, name }), every: resendMs,
        });
        kept.link = await exchange.link(welcome.pub, secret);
        keep();
      } catch (error) {
        // A code that did not work leaves the link there was.
        kept = before;
        keep();
        throw error.code === 'phone_no_answer' ? problem('phone_bad_code') : error;
      }
    }),
    ask: (name, args) => queued(async () => {
      if (!kept?.link) throw problem('phone_removed');
      const id = toText(random(9));
      const { link } = kept;
      const answer = await wait(link, (m) => m.type === 'answer' && m.id === id, {
        say: () => send(link, { type: 'ask', id, do: name, args, at: Date.now() + ahead }),
      });
      if (!answer.ok) throw problem(answer.error);
      return answer.value;
    }),
  };
}
