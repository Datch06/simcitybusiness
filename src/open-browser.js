// What to start to show the game in the player's browser, and the settings of a Mac.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { APP_NAME } from './config.js';
import { KEY_ENV } from './engines/api/key.js';

// The key is the business of the game alone. Windows ignores the case of these names: every spelling goes.
const withoutKey = (env) => Object.fromEntries(Object.entries(env).filter(([name]) => name.toUpperCase() !== KEY_ENV));

export function browserCommand(url, { platform = process.platform, env = process.env } = {}) {
  // By its full path: Windows looks for a bare name in the current folder first.
  const explorer = env.SystemRoot ? path.win32.join(env.SystemRoot, 'explorer.exe') : 'explorer.exe';
  const command = platform === 'darwin' ? 'open' : platform === 'win32' ? explorer : 'xdg-open';
  return { command, args: [url], env: withoutKey(env) };
}

// A browser installed as a "snap", as Ubuntu does with Firefox, reads no hidden folder.
function snapBrowser() {
  const asked = spawnSync('xdg-settings', ['get', 'default-web-browser'], { encoding: 'utf8', timeout: 3000, env: withoutKey(process.env) });
  const name = asked.stdout?.trim();
  return Boolean(name) && fs.existsSync(path.join('/var/lib/snapd/desktop/applications', name));
}

// What to hand to the browser of the player. `link` carries the secret of the page, and on Mac and Linux every
// account of the computer can read the command line of a program: the link goes into a file for its owner only,
// and the command names the file. Windows does not show one account the command lines of another.
export function browserTarget({ link, url, opener }, { platform = process.platform, snap = snapBrowser } = {}) {
  if (platform === 'win32') return link;
  // The bare address opens the game where the browser has its cookie, and elsewhere says what to do.
  if (platform === 'linux' && snap()) return url;
  try {
    fs.rmSync(opener, { force: true });
    fs.writeFileSync(opener, `<!doctype html>
<meta charset="utf-8">
<meta http-equiv="refresh" content="0;url=${link}">
<p><a href="${link}">${APP_NAME}</a></p>
`, { mode: 0o600, flag: 'wx' });
    return opener;
  } catch {
    return url;
  }
}

// Where a Mac says which programs may read Documents, Desktop and Downloads. A fixed address, nothing typed by anyone.
const MAC_FOLDERS = 'x-apple.systempreferences:com.apple.preference.security?Privacy_FilesAndFolders';

export function privacyCommand({ platform = process.platform, env = process.env } = {}) {
  return platform === 'darwin' ? browserCommand(MAC_FOLDERS, { platform, env }) : null;
}
