// The relay on Cloudflare: one Durable Object for each link, and nothing stored. See docs/PHONE.md.
import { createRoom, HEADERS, LIMITS, PATH } from './room.js';

const answer = (status, body) => new Response(body, { status, headers: { ...HEADERS, ...(body && { 'content-type': 'application/json' }) } });

export default {
  async fetch(request, env) {
    const found = PATH.exec(new URL(request.url).pathname);
    if (!found) return answer(404);
    if (request.method === 'OPTIONS') return answer(204);
    if (request.method !== 'GET' && request.method !== 'POST') return answer(405);
    return env.LINKS.get(env.LINKS.idFromName(found[1])).fetch(request);
  },
};

// Reads no more than one message, whatever the request claims to hold.
async function bounded(request) {
  if (Number(request.headers.get('content-length')) > LIMITS.bytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    text += decoder.decode(value, { stream: true });
    if (text.length > LIMITS.bytes) {
      await reader.cancel();
      return null;
    }
  }
}

export class Link {
  constructor() {
    this.room = createRoom();
  }

  async fetch(request) {
    const [, , side] = PATH.exec(new URL(request.url).pathname);
    const authorization = request.headers.get('authorization');
    if (request.method === 'POST') {
      const text = await bounded(request);
      return answer(text === null ? 413 : this.room.post(side, authorization, text));
    }
    const { status, messages } = await this.room.take(side, authorization, request.signal);
    return answer(status, status === 200 ? JSON.stringify({ messages }) : undefined);
  }
}
