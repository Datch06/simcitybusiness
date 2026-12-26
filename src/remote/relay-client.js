// The two requests both ends make to the relay (relay/): leave a message, wait for some. Nothing it answers is trusted.
const ANSWER_CHARS = 2 * 1024 * 1024;
const TIMEOUT_MS = 40_000;
// Both ends wait this long between two requests for messages, at least: a relay that answers at once, again and
// again, must not turn them into a busy loop.
export const PAUSE_MS = 150;
// Plain http is for a relay on this computer only: the one of the tests.
const LOOPBACK = ['127.0.0.1', 'localhost'];

export function relayAddress(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && LOOPBACK.includes(parsed.hostname))) {
    throw new Error('The relay is reached over https.');
  }
  return parsed.href.replace(/\/$/, '');
}

async function bounded(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    text += decoder.decode(value, { stream: true });
    if (text.length > ANSWER_CHARS) {
      await reader.cancel();
      throw new Error('The relay says too much.');
    }
  }
}

export function createRelay(url) {
  const base = relayAddress(url);
  async function ask(link, side, { body, signal } = {}) {
    const stop = new AbortController();
    const give = () => stop.abort();
    const timer = setTimeout(give, TIMEOUT_MS);
    if (signal?.aborted) give();
    signal?.addEventListener('abort', give);
    try {
      const response = await fetch(`${base}/v1/${link.channel}/${side}`, {
        method: body === undefined ? 'GET' : 'POST', body, signal: stop.signal, redirect: 'error', cache: 'no-store',
        headers: { authorization: `Bearer ${link.pass}`, ...(body !== undefined && { 'content-type': 'text/plain' }) },
      });
      if (!response.ok) throw Object.assign(new Error(`The relay answered ${response.status}.`), { status: response.status });
      return response.status === 204 ? '' : await bounded(response);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', give);
    }
  }
  return {
    send: async (link, side, text, signal) => { await ask(link, side, { body: text, signal }); },
    // -> the messages waiting for `side`, maybe none
    async receive(link, side, signal) {
      const list = JSON.parse(await ask(link, side, { signal }) || '{}').messages;
      return Array.isArray(list) ? list.filter((m) => typeof m === 'string').slice(0, 64) : [];
    },
  };
}
