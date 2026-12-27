// Starts desktop/main.js on the stand-in for Electron, plays one scene, and says what was seen on a line "SEEN {...}".
import fs from 'node:fs';
import path from 'node:path';
import { app, seen } from 'electron';
import { dataDir } from '../src/config.js';
import { DEMO_DIR } from '../src/key-command.js';

const scene = process.argv[2];
const once = (name) => new Promise((resolve) => app.once(name, resolve));
const tell = (what) => console.log(`SEEN ${JSON.stringify(what)}`);

const shown = once('shown');
const ended = once('ended');
await import('../desktop/main.js');
await Promise.race([shown, ended]);
const [window] = seen.windows;

if (scene === 'window') {
  const atStart = seen.outside.length;
  const { opener } = window.webContents;
  for (const url of ['https://example.org/a', 'http://example.org/plain', 'file:///etc/hosts', `${window.url}page`]) opener({ url });
  const moved = [window.url, `${window.url}api/x`, 'file:///etc/hosts', `${window.url}y`].map((url) => {
    let left = false;
    window.webContents.emit('will-navigate', { url, preventDefault: () => { left = true; } });
    return left ? 'left' : 'stayed';
  });
  const permissions = {};
  for (const asked of ['media', 'notifications', 'geolocation', 'clipboard-sanitized-write']) {
    seen.permission(null, asked, (answer) => { permissions[asked] = answer; });
  }
  const menu = seen.menu.template.flatMap((entry) => (entry.submenu ?? []).map((item) => item.label)).filter(Boolean);
  const answered = [...seen.outside];
  seen.menu.template.flatMap((entry) => entry.submenu).find((item) => item.click)?.click();
  const looked = seen.outside.slice(answered.length);
  // Two turns of the clock: the key is put back once the browser has started.
  await new Promise((resolve) => { setTimeout(resolve, 20); });
  const key = { given: seen.given, after: process.env.ANTHROPIC_API_KEY };
  app.quit();
  await ended;
  tell({ atStart, looked, key, web: window.options.webPreferences, loaded: window.url, outside: answered, moved, permissions, menu, lock: fs.existsSync(path.join(dataDir(), DEMO_DIR, 'lock')) });
} else if (scene === 'twice') {
  app.emit('second-instance');
  tell({ windows: seen.windows.length, restored: window.restored, focused: window.focused });
  app.quit();
  await ended;
} else {
  tell({ errors: seen.errors, exit: seen.exit, windows: seen.windows.length });
}
process.exit(0);
