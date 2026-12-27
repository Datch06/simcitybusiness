// The words of the program: its menu, the one of the right click, and why it cannot start. Without the first, a Mac has no copy and no paste.
import { Menu } from 'electron';
import fs from 'node:fs';
import { APP_NAME, REPOSITORY } from '../src/config.js';

const WORDS = JSON.parse(fs.readFileSync(new URL('./words.json', import.meta.url), 'utf8'));
const line = { type: 'separator' };
const say = (locale) => (role, word = role) => ({ role, label: (WORDS[locale] ?? WORDS.en)[word].replace('{app}', APP_NAME) });

// The folder of the player is held by another game: the terminal or a start file, on the same folder.
export const alreadyRunning = (locale, dir) => (WORDS[locale] ?? WORDS.en).locked.replaceAll('{app}', APP_NAME).replace('{dir}', () => dir);

// The window could not show the page. `code`: the word of the engine for it, never the address.
export const noPage = (locale, code) => (WORDS[locale] ?? WORDS.en).noPage.replaceAll('{app}', APP_NAME).replace('{code}', () => code);

// `open` shows a page in the browser of the player. The game itself asks nothing of anybody: the player looks.
export function menuBar(locale, open) {
  const item = say(locale);
  const words = WORDS[locale] ?? WORDS.en;
  const mac = process.platform === 'darwin';
  // The package of the Microsoft Store is brought up to date by the Store: nothing leads elsewhere for it.
  const update = REPOSITORY && !process.windowsStore ? [{ label: words.update, click: () => open(`${REPOSITORY}/releases`) }] : [];
  return Menu.buildFromTemplate([
    ...(mac ? [{ label: APP_NAME, submenu: [item('about'), ...update, line, item('hide'), item('hideOthers'), item('unhide'), line, item('quit')] }] : []),
    { label: words.edit, submenu: [item('undo'), item('redo'), line, item('cut'), item('copy'), item('paste'), item('selectAll')] },
    { label: words.view, submenu: [item('reload'), line, item('resetZoom'), item('zoomIn'), item('zoomOut'), line, item('togglefullscreen')] },
    { label: words.window, submenu: [item('minimize'), item('close'), ...(mac ? [] : [line, ...update, item('quit')])] },
  ]);
}

export function editMenu(locale, { isEditable, selectionText, editFlags }) {
  const item = say(locale);
  const wanted = isEditable ? ['cut', 'copy', 'paste', 'selectAll'] : selectionText.trim() ? ['copy'] : [];
  const can = { cut: editFlags.canCut, copy: editFlags.canCopy, paste: editFlags.canPaste, selectAll: editFlags.canSelectAll };
  return wanted.length ? Menu.buildFromTemplate(wanted.map((role) => ({ ...item(role), enabled: can[role] }))) : null;
}
