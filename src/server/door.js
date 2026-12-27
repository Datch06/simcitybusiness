// Who may see the company. The server answers on this computer only, but a computer can have several accounts: without
// this, any of them could read the company and spend with the key of its owner. The data folder holds a secret for its
// owner only. The address the app shows carries it, and its page keeps a key made from it in the storage of the
// browser: good for one port, read by no other (a cookie goes to every port), and still good after a restart.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { APP_NAME, SLUG, TOKEN_HEADER } from '../config.js';
import { patiently, remove } from '../core/held.js';
import { PRIVATE_DIR } from '../core/store.js';
import { t } from '../i18n/index.js';
import { CODES } from '../../web/languages.js';
import { newToken, sameText } from './security.js';
import { attribute } from './static.js';

const SECRET_FILE = 'page-secret';
const SECRET = /^[0-9a-f]{64}$/;
export const ENTER = '/enter/';
export const CLOSED = '/closed';

// null when it is of no use: not there, half written, or open to others. Windows has no permission bits to check.
function usable(file) {
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || (process.platform !== 'win32' && (stat.mode & 0o077))) return null;
    const found = fs.readFileSync(file, 'utf8').trim();
    return SECRET.test(found) ? found : null;
  } catch {
    return null;
  }
}

// The secret of this folder, made at the first start.
export function readSecret(folder) {
  const file = path.join(folder, SECRET_FILE);
  const make = () => {
    const made = newToken();
    fs.writeFileSync(file, made, { mode: 0o600, flag: 'wx' });
    return made;
  };
  fs.mkdirSync(folder, { recursive: true, mode: PRIVATE_DIR });
  try {
    // A file of no use may be one that another game of the same folder is writing right now: it gets a moment.
    return patiently(() => usable(file) ?? make(), ['EEXIST']);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    remove(file);
    return make();
  }
}

export function createDoor(secret) {
  const key = (port) => crypto.createHmac('sha256', secret).update(`page ${port}`).digest('hex');
  return {
    key,
    link: (port) => `http://127.0.0.1:${port}${ENTER}${secret}`,
    opens: (pathname) => sameText(pathname, `${ENTER}${secret}`),
    knows: (req, port) => sameText(String(req.headers[TOKEN_HEADER] ?? ''), key(port)),
    // What the page asks before it sends its key: only a holder of the key can answer, and the answer opens nothing.
    proof: (port, nonce) => crypto.createHmac('sha256', key(port)).update(`proof ${nonce}`).digest('hex'),
    way: (port) => wayIn(key(port), port),
  };
}

const page = (head, body) => Buffer.from(`<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${attribute(APP_NAME)}</title>
${head}
${body}
`);

// Where the secret leads: the key goes into the storage of this port, and the address with the secret leaves.
// The storage has the name of the header the page sends it back in (web/hud/api.js).
function wayIn(key, port) {
  const script = `try{localStorage.setItem(${JSON.stringify(TOKEN_HEADER)},${JSON.stringify(key)});location.replace('/')}catch{location.replace('${CLOSED}')}`;
  return {
    body: page('', `<script>${script}</script>`),
    headers: {
      'content-security-policy': `default-src 'none'; script-src 'sha256-${crypto.createHash('sha256').update(script).digest('base64')}'; frame-ancestors 'none'`,
      // What an earlier version left in the browser, sent to every port until it runs out.
      'set-cookie': `${SLUG}-${port}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict`,
    },
  };
}

// For whoever has no key. No script, nothing of the company.
export function closedPage() {
  const said = (code) => {
    const text = (key) => attribute(t(code, key, { app: APP_NAME }));
    return `<section lang="${code}"><h2>${text('door.title')}</h2><p>${text('door.text')}</p><p><a href="/">${attribute(APP_NAME)} →</a></p></section>`;
  };
  const style = '<style>body { font: 16px/1.5 system-ui, sans-serif; max-width: 34em; margin: 2em auto; padding: 0 1em } h2 { font-size: 1em; margin-bottom: 0 } p { margin-top: .2em }</style>';
  return page(style, CODES.map(said).join('\n'));
}
