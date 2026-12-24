import crypto from 'node:crypto';
import { GameError } from '../core/errors.js';
import { TOKEN_HEADER } from '../config.js';

export const BODY_LIMIT = 256 * 1024;

export const newToken = () => crypto.randomBytes(32).toString('hex');

const allowedHosts = (port) => [`127.0.0.1:${port}`, `localhost:${port}`];

// A page of another site can point its own name at 127.0.0.1: the Host header gives it away.
export function checkHost(req, port) {
  const host = req.headers.host?.toLowerCase();
  if (!allowedHosts(port).includes(host)) throw new GameError('bad_host', 'This server only answers to 127.0.0.1 and localhost.', 403);
}

export function checkWrite(req, token) {
  if (req.headers.origin?.toLowerCase() !== `http://${req.headers.host.toLowerCase()}`) {
    throw new GameError('bad_origin', 'Writes are only accepted from the game page.', 403);
  }
  const given = Buffer.from(String(req.headers[TOKEN_HEADER] ?? ''));
  const wanted = Buffer.from(token);
  if (given.length !== wanted.length || !crypto.timingSafeEqual(given, wanted)) {
    throw new GameError('bad_token', 'Missing or wrong token. Reload the page.', 403);
  }
}

export function readText(req, limit = BODY_LIMIT) {
  return new Promise((resolve, reject) => {
    const tooBig = () => new GameError('too_large', `The request body is limited to ${limit / 1024} KB.`, 413);
    if (Number(req.headers['content-length']) > limit) return reject(tooBig());
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size <= limit) chunks.push(chunk);
      else reject(tooBig());
    });
    req.on('error', reject);
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    return undefined;
  });
}

export async function readBody(req) {
  const text = await readText(req);
  if (!text) return {};
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) {
    throw new GameError('bad_type', 'Send JSON (content-type: application/json).', 415);
  }
  try {
    const body = JSON.parse(text);
    if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new Error('not an object');
    return body;
  } catch {
    throw new GameError('bad_json', 'The body must be a JSON object.');
  }
}
