// One call to the Messages API. Errors become short codes: no text sent by the server or built from
// the request headers ever leaves this file.
// https://platform.claude.com/docs/en/api/overview , /api/errors , /api/rate-limits (read 2026-12-23)
import http from 'node:http';
import https from 'node:https';
import { setTimeout as delay } from 'node:timers/promises';
import { HELD } from '../../core/budget.js';

export const API_URL = 'https://api.anthropic.com';
export const API_VERSION = '2026-10-21';

const RETRIES = 3;
const MAX_WAIT_MS = 60_000;
const CONNECT_MS = 15_000;
const TIMEOUT_MS = 10 * 60_000;
const KEEP_ALIVE_MS = 30_000;
const RETRYABLE = new Set([408, 409, 429, 500, 502, 503, 504, 529]);

export class ApiError extends Error {
  constructor(code, { sent = false, waitMs } = {}) {
    super(code);
    this.code = code;
    // true when the request may have been billed although no answer could be read
    this.sent = sent;
    // how long the service asked to wait
    this.waitMs = waitMs;
  }
}

function codeFor(status, error) {
  const message = String(error?.message ?? '');
  if (status === 401 || status === 403) return 'key_refused';
  if (status === 402 || error?.details?.error_code === 'enforced_spend_limit_reached'
    || /credit balance|specified (workspace )?API usage limits/i.test(message)) return 'no_credit';
  if (status === 404) return 'model_unavailable';
  if (status === 413) return 'too_long';
  if (status === 429) return 'rate_limited';
  if (status > 500) return 'overloaded';
  // A redirect is never followed: it would carry the key to another address. The usual cause is the page of a hotel network.
  if (status < 400) return 'network';
  return status >= 500 ? 'api_error' : 'bad_request';
}

// Plain fetch gives up when an answer takes more than five minutes to begin, and a long piece can. This does not.
function post(url, { headers, body, signal }) {
  return new Promise((resolve, reject) => {
    const secure = url.protocol === 'https:';
    let sent = false;
    let timer = null;
    const lasting = (ms, code, billed) => {
      clearTimeout(timer);
      timer = setTimeout(() => req.destroy(new ApiError(code, { sent: billed })), ms);
    };
    const lost = (error) => {
      clearTimeout(timer);
      if (signal.aborted) return reject(new ApiError('aborted', { sent }));
      if (error instanceof ApiError) return reject(error);
      // Never connected: nothing left this computer, trying again is free. Afterwards, nobody knows.
      return reject(new ApiError(sent ? 'no_answer' : 'network', { sent }));
    };
    const req = (secure ? https : http).request(url, { method: 'POST', agent: false, signal, headers: { ...headers, 'content-length': Buffer.byteLength(body) } }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('error', lost);
      res.on('end', () => {
        clearTimeout(timer);
        let data = null;
        try {
          data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch { /* told by the status alone */ }
        resolve({ status: res.statusCode, headers: res.headers, data });
      });
    });
    lasting(CONNECT_MS, 'network', false);
    req.on('socket', (socket) => socket.once(secure ? 'secureConnect' : 'connect', () => {
      sent = true;
      lasting(TIMEOUT_MS, 'no_answer', true);
    }));
    req.setSocketKeepAlive(true, KEEP_ALIVE_MS);
    req.on('error', lost);
    req.end(body);
  });
}

// `onWait(seconds)` is told before each pause, so that the player knows why nothing moves.
export function createClient({ baseUrl = API_URL, sleep, retryBaseMs = 1000 } = {}) {
  const wait = sleep ?? ((ms, signal) => delay(ms, undefined, { signal }));
  const url = new URL('/v1/messages', baseUrl);

  // `recheck()` is called before each try: after a wait, part of the body may no longer be allowed to leave.
  // `onFlight` is told when a request leaves and when it is over: between two, a stopped job owes nothing.
  return async function send({ key, body, signal, onWait = () => {}, halted = () => false, recheck = () => {}, onFlight = () => {} }) {
    const signed = { 'x-api-key': key, 'anthropic-version': API_VERSION, 'content-type': 'application/json' };
    for (let tries = 0; ; tries += 1) {
      let answer = null;
      recheck();
      onFlight(true);
      try {
        answer = await post(url, { headers: signed, body: JSON.stringify(body), signal });
        onFlight(false);
      } catch (error) {
        // Not after a stop: the request that was out stays counted.
        if (!signal.aborted) onFlight(false);
        if (error.code !== 'network') throw error;
      }
      const { status, headers, data } = answer ?? {};
      if (status >= 200 && status < 300) {
        if (!Array.isArray(data?.content)) throw new ApiError('api_error', { sent: true });
        return data;
      }
      const code = answer ? codeFor(status, data?.error) : 'network';
      const advice = headers?.['x-should-retry'];
      const retry = code !== 'no_credit' && advice !== 'false' && (!answer || advice === 'true' || RETRYABLE.has(status));
      const after = Number(headers?.['retry-after'] ?? NaN);
      const asked = Number.isFinite(after) && after >= 0 ? after * 1000 : null;
      const pause = asked ?? retryBaseMs * 2 ** tries;
      if (!retry || tries >= RETRIES || pause > MAX_WAIT_MS) throw new ApiError(code, { waitMs: asked ?? undefined });
      onWait(Math.max(1, Math.round(pause / 1000)));
      try {
        await wait(pause, signal);
      } catch {
        throw new ApiError('aborted');
      }
      // Another job paused all real work meanwhile: this one does not try again.
      if (halted()) throw new ApiError(HELD);
    }
  };
}
