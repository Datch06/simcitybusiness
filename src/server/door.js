// Who may see the game. It answers on this computer only, but a computer can have several accounts: without this,
// any of them could load the page, read its token and spend with the key of the player.
// The data folder holds a secret for its owner only. The address the game shows carries it, and the browser gets
// a cookie in exchange: good for one port, and still good after a restart.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { APP_NAME, SLUG } from '../config.js';
import { patiently, remove } from '../core/held.js';
import { PRIVATE_DIR } from '../core/store.js';
import { t } from '../i18n/index.js';
import { CODES } from '../../web/languages.js';
import { newToken, sameText } from './security.js';
import { attribute } from './static.js';

const SECRET_FILE = 'page-secret';
const SECRET = /^[0-9a-f]{64}$/;
// The longest a browser keeps a cookie. Each opening of the page starts it again.
const KEPT_SECONDS = 400 * 24 * 60 * 60;
export const ENTER = '/enter';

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
  // Cookies do not tell ports apart: the name does, and the value is good nowhere else.
  const cookie = (port) => `${SLUG}-${port}=${crypto.createHmac('sha256', secret).update(`session ${port}`).digest('hex')}`;
  return {
    cookie,
    link: (port) => `http://127.0.0.1:${port}${ENTER}/${secret}`,
    opens: (pathname) => sameText(pathname, `${ENTER}/${secret}`),
    knows: (req, port) => String(req.headers.cookie ?? '').split(';').some((pair) => sameText(pair.trim(), cookie(port))),
    keep: (port) => `${cookie(port)}; Path=/; Max-Age=${KEPT_SECONDS}; HttpOnly; SameSite=Strict`,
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

// Where the secret leads, before the bare address. A browser does not send a Strict cookie at the end of a
// journey begun elsewhere (a file, another program): this page of the game itself goes the last step.
export const stepPage = () => page('<meta http-equiv="refresh" content="0;url=/">', '<p><a href="/">→</a></p>');

// For whoever has no cookie. No script, nothing of the game.
export function closedPage() {
  const said = (code) => {
    const text = (key) => attribute(t(code, key, { app: APP_NAME }));
    return `<section lang="${code}"><h2>${text('door.title')}</h2><p>${text('door.text')}</p></section>`;
  };
  const style = '<style>body { font: 16px/1.5 system-ui, sans-serif; max-width: 34em; margin: 2em auto; padding: 0 1em } h2 { font-size: 1em; margin-bottom: 0 } p { margin-top: .2em }</style>';
  return page(style, CODES.map(said).join('\n'));
}
