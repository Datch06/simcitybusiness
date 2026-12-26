import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { APP_NAME, TOKEN_HEADER } from '../config.js';
import { GameError } from '../core/errors.js';

const TYPES = {
  '.html': 'text/html', '.htm': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.md': 'text/markdown', '.txt': 'text/plain',
  '.csv': 'text/csv', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};
const TEXTUAL = /^(text\/|application\/(manifest\+)?json|image\/svg)/;

export function contentType(file) {
  const type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
  return TEXTUAL.test(type) ? `${type}; charset=utf-8` : type;
}

const missing = () => new GameError('not_found', 'No such file.', 404);

// Refuses anything that could leave the folder, then checks where links really lead.
export function resolveInside(root, relative) {
  const parts = relative.split('/');
  // Windows drops a dot or a space at the end: "key." would be the file "key".
  if (/[\\\0:]/.test(relative) || parts.some((p) => !p || p.startsWith('.') || /[ .]$/.test(p))) throw missing();
  try {
    const base = fs.realpathSync(root);
    const file = fs.realpathSync(path.resolve(base, ...parts));
    if (!file.startsWith(base + path.sep) || !fs.statSync(file).isFile()) throw missing();
    return file;
  } catch {
    throw missing();
  }
}

export function send(req, res, { body, type, headers = {}, status = 200 }) {
  const out = { 'content-type': type, 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache', ...headers };
  if (status === 200 && req.method === 'GET') {
    out.etag = `"${crypto.createHash('sha1').update(body).digest('base64url')}"`;
    if (req.headers['if-none-match'] === out.etag) {
      res.writeHead(304, out);
      return res.end();
    }
  }
  let payload = body;
  if (TEXTUAL.test(type) && body.length > 1024 && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    payload = zlib.gzipSync(body);
    out['content-encoding'] = 'gzip';
    out.vary = 'accept-encoding';
  }
  out['content-length'] = Buffer.byteLength(payload);
  res.writeHead(status, out);
  return res.end(req.method === 'HEAD' ? undefined : payload);
}

// An inline import map is allowed by its hash, so that "script-src" never needs 'unsafe-inline'.
function pagePolicy(html) {
  const hashes = [...html.matchAll(/<script type="importmap">([\s\S]*?)<\/script>/g)]
    .map((m) => `'sha256-${crypto.createHash('sha256').update(m[1].replace(/\r\n/g, '\n')).digest('base64')}'`);
  return [
    "default-src 'self'", `script-src 'self' ${hashes.join(' ')}`.trim(), "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:", "connect-src 'self'", "object-src 'none'", "base-uri 'none'",
    "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
}

export const attribute = (value) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// The page learns the token, the name of the game and the token header from here, and nowhere else.
function fillPage(html, token) {
  const metas = [['app-token', token], ['app-token-header', TOKEN_HEADER], ['app-name', APP_NAME]]
    .map(([name, content]) => `<meta name="${name}" content="${attribute(content)}">\n`).join('');
  return html.replace('<title></title>', () => `<title>${attribute(APP_NAME)}</title>`).replace('</head>', () => `${metas}</head>`);
}

export function serveStatic(req, res, { webRoot, pathname, token }) {
  const file = resolveInside(webRoot, pathname === '/' ? 'index.html' : pathname.slice(1));
  let body = fs.readFileSync(file);
  const headers = { 'referrer-policy': 'no-referrer' };
  // Whatever the case of the letters: Windows finds "index.html" under "INDEX.HTML" too.
  if (/\.html?$/i.test(file)) {
    const html = fillPage(body.toString('utf8').replace(/\r\n/g, '\n'), token);
    headers['content-security-policy'] = pagePolicy(html);
    body = Buffer.from(html);
  }
  return send(req, res, { body, type: contentType(file), headers });
}
