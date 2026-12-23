// One call to the Messages API, with plain fetch. Errors become short codes: no text sent by the
// server or built from the request headers ever leaves this file.
// https://platform.claude.com/docs/en/api/overview , /api/errors , /api/rate-limits (read 2026-12-23)
import { setTimeout as delay } from 'node:timers/promises';

export const API_URL = 'https://api.anthropic.com';
export const API_VERSION = '2026-10-21';

const RETRIES = 3;
const MAX_WAIT_MS = 60_000;
const TIMEOUT_MS = 10 * 60_000;
const RETRYABLE = new Set([408, 409, 429, 500, 502, 503, 504, 529]);

export class ApiError extends Error {
  constructor(code, { sent = false } = {}) {
    super(code);
    this.code = code;
    // true when the request may have been billed although no answer could be read
    this.sent = sent;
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
  if (status === 529) return 'overloaded';
  return status >= 500 ? 'api_error' : 'bad_request';
}

export function createClient({ baseUrl = API_URL, sleep, retryBaseMs = 1000 } = {}) {
  const wait = sleep ?? ((ms, signal) => delay(ms, undefined, { signal }));

  async function attempt(key, body, signal) {
    const response = await fetch(`${baseUrl}/v1/messages`, {
      method: 'POST',
      // A redirect would carry the key to another address.
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      headers: { 'x-api-key': key, 'anthropic-version': API_VERSION, 'content-type': 'application/json' },
      body,
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      if (response.ok) throw new ApiError('api_error', { sent: true });
    }
    return { response, data };
  }

  return async function send({ key, body, signal }) {
    const payload = JSON.stringify(body);
    for (let tries = 0; ; tries += 1) {
      let outcome;
      try {
        outcome = await attempt(key, payload, signal);
      } catch (error) {
        if (signal.aborted) throw new ApiError('aborted', { sent: true });
        if (error instanceof ApiError) throw error;
        if (error.name === 'TimeoutError') throw new ApiError('network', { sent: true });
        outcome = null;
      }
      if (outcome?.response.ok) {
        if (!Array.isArray(outcome.data?.content)) throw new ApiError('api_error', { sent: true });
        return outcome.data;
      }
      const status = outcome?.response.status;
      const code = outcome ? codeFor(status, outcome.data?.error) : 'network';
      const advice = outcome?.response.headers.get('x-should-retry');
      const retry = code !== 'no_credit' && advice !== 'false' && (!outcome || advice === 'true' || RETRYABLE.has(status));
      const after = Number(outcome?.response.headers.get('retry-after') ?? NaN);
      const pause = Number.isFinite(after) ? after * 1000 : retryBaseMs * 2 ** tries;
      if (!retry || tries >= RETRIES || pause > MAX_WAIT_MS) throw new ApiError(code);
      try {
        await wait(pause, signal);
      } catch {
        throw new ApiError('aborted');
      }
    }
  };
}
