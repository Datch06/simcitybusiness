// What to start to show the game in the player's browser.
import path from 'node:path';
import { KEY_ENV } from './engines/api/key.js';

export function browserCommand(url, { platform = process.platform, env = process.env } = {}) {
  // By its full path: Windows looks for a bare name in the current folder first.
  const explorer = env.SystemRoot ? path.win32.join(env.SystemRoot, 'explorer.exe') : 'explorer.exe';
  const command = platform === 'darwin' ? 'open' : platform === 'win32' ? explorer : 'xdg-open';
  // The key is the business of the game alone. Windows ignores the case of these names: every spelling goes.
  const kept = Object.entries(env).filter(([name]) => name.toUpperCase() !== KEY_ENV);
  return { command, args: [url], env: Object.fromEntries(kept) };
}
