// The game as a program with its own window. The same server as in a terminal answers to this computer alone,
// and the window shows its page: no terminal, no browser, nothing else to install.
import { app, BrowserWindow, Menu, dialog, session, shell } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_NAME, DEFAULT_PORT, dataDir } from '../src/config.js';
import { prepareDemo } from '../src/demo-setup.js';
import { KEY_ENV } from '../src/engines/api/key.js';
import { startGame } from '../src/game.js';
import { DEMO_DIR } from '../src/key-command.js';
import { startTrouble } from '../src/start-trouble.js';
import { languageOfSystem } from '../web/languages.js';
import { alreadyRunning, editMenu, menuBar, noPage } from './menu.js';

const ICON = fileURLToPath(new URL('./icon.png', import.meta.url));
let game = null;
let window = null;
let locale = 'en';

// Only the pages of the web, in the browser of the player. Never a file, never another program.
// That browser starts with our environment: an API key set there is put away until it has started.
function outside(url) {
  if (!/^https:\/\//i.test(url)) return;
  const key = process.env[KEY_ENV];
  delete process.env[KEY_ENV];
  shell.openExternal(url).catch(() => {}).finally(() => { if (key !== undefined) process.env[KEY_ENV] = key; });
}

function openWindow() {
  window = new BrowserWindow({
    width: 1360, height: 860, minWidth: 360, minHeight: 480, title: APP_NAME, backgroundColor: '#f6ead6', autoHideMenuBar: true,
    ...(process.platform !== 'darwin' && { icon: ICON }),
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, spellcheck: false },
  });
  const { webContents } = window;
  const inside = (url) => url.startsWith(game.url);
  webContents.setWindowOpenHandler(({ url }) => {
    if (!inside(url)) outside(url);
    return { action: 'deny' };
  });
  webContents.on('will-navigate', (event) => {
    if (inside(event.url)) return;
    event.preventDefault();
    outside(event.url);
  });
  webContents.on('context-menu', (_, what) => editMenu(locale, what)?.popup({ window }));
  window.on('closed', () => { window = null; });
  // Through the door of the page: only this window and the browsers of this player get in.
  // The words of an error of loadURL quote the whole address, secret included: only its code goes further.
  return window.loadURL(game.link).catch((error) => {
    // Closed or reloaded before the page came: nothing failed.
    if (window && error.code !== 'ERR_ABORTED') throw new Error(noPage(locale, error.code));
  });
}

const companyDir = () => path.join(dataDir(), DEMO_DIR);

function whyNot(error) {
  if (error.code === 'locked') return alreadyRunning(locale, companyDir());
  return startTrouble(locale, error) ?? error.message;
}

async function begin() {
  await app.whenReady();
  locale = languageOfSystem(app.getPreferredSystemLanguages()[0] ?? app.getLocale());
  Menu.setApplicationMenu(menuBar(locale, outside));
  // The page needs none of what a site may ask for: camera, place, notifications.
  session.defaultSession.setPermissionRequestHandler((_, asked, answer) => answer(asked === 'clipboard-sanitized-write'));
  // The same folder as the start files: a company begun with one goes on with the other.
  game = await startGame({
    dir: companyDir(), doorDir: dataDir(), port: DEFAULT_PORT,
    runner: { chiefDelayMs: 3000 }, prepare: (company) => prepareDemo(company, locale),
  });
  await openWindow();
}

function front() {
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.focus();
}

// A second double-click shows the window that is there.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', front);
  app.on('window-all-closed', () => app.quit());
  // What is on its way is stopped and written down before the program goes.
  app.on('before-quit', (event) => {
    if (!game) return;
    event.preventDefault();
    const ending = game;
    game = null;
    ending.close().catch(() => {}).finally(() => app.quit());
  });
  begin().catch((error) => {
    dialog.showErrorBox(APP_NAME, whyNot(error));
    app.exit(1);
  });
}
