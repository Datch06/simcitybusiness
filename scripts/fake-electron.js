// What desktop/main.js takes from Electron, noting what it is asked. Read by test/desktop.test.js only.
import { EventEmitter } from 'node:events';

export const seen = { outside: [], given: [], errors: [], exit: null, windows: [], menu: null, permission: null };

class Contents extends EventEmitter {
  setWindowOpenHandler(handler) { this.opener = handler; }
}

export class BrowserWindow extends EventEmitter {
  constructor(options) {
    super();
    Object.assign(this, { options, webContents: new Contents(), restored: 0, focused: 0 });
    seen.windows.push(this);
  }
  async loadURL(url) {
    this.url = url;
    const fails = process.env.STAND_IN_LOAD;
    if (fails) {
      // The player closes the window before the page has come.
      if (fails === 'closed') { this.emit('closed'); app.emit('window-all-closed'); }
      // As Electron does: the whole address is in the words of the error.
      throw Object.assign(new Error(`ERR_FAILED (-2) loading '${url}'`), { errno: -2, code: 'ERR_FAILED', url });
    }
    this.emit('loaded');
    app.emit('shown');
  }
  isMinimized() { return true; }
  restore() { this.restored += 1; }
  focus() { this.focused += 1; }
}

// Electron says so in the package of the Microsoft Store.
if (process.env.STAND_IN_STORE) process.windowsStore = true;

export const app = Object.assign(new EventEmitter(), {
  whenReady: async () => {},
  getLocale: () => process.env.STAND_IN_LOCALE,
  getPreferredSystemLanguages: () => [process.env.STAND_IN_LOCALE],
  requestSingleInstanceLock: () => true,
  // As Electron does: the program may still hold the end back.
  quit() {
    let held = false;
    app.emit('before-quit', { preventDefault: () => { held = true; } });
    if (!held) app.emit('ended');
  },
  exit(code) { seen.exit = code; app.emit('ended'); },
});

export const Menu = {
  buildFromTemplate: (template) => ({ template, popup() {} }),
  setApplicationMenu: (menu) => { seen.menu = menu; },
};
export const dialog = { showErrorBox: (title, text) => seen.errors.push({ title, text }) };
export const shell = { openExternal: async (url) => { seen.outside.push(url); seen.given.push('ANTHROPIC_API_KEY' in process.env); } };
export const session = { defaultSession: { setPermissionRequestHandler: (handler) => { seen.permission = handler; } } };
