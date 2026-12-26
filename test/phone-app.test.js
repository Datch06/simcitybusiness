// The page installed on a phone: what a browser needs to install it and to play it with no network, the invitation,
// and a saved company brought from one place to the other.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildWeb } from '../scripts/build-web.js';
import { tempDir } from '../scripts/testing.js';
import { whereAmI } from '../play/install.js';
import { APP_NAME, SLUG, VERSION } from '../src/config.js';
import { CODES } from '../web/languages.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

function build(t) {
  const made = buildWeb({ out: path.join(tempDir(t), 'site'), repo: '', site: '' });
  const read = (file) => fs.readFileSync(path.join(made.out, file));
  return { ...made, read };
}
// The width and the height written in the head of a PNG, and whether it can be seen through.
const png = (bytes) => ({ width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), clear: bytes[25] !== 2 });

test('every language of the page can be installed, from a sub folder, with its icons', (t) => {
  const { read, folder } = build(t);
  for (const code of CODES) {
    const page = code === 'en' ? 'index.html' : `${code.toLowerCase()}.html`;
    const html = read(page).toString();
    const sheet = /<link rel="manifest" href="\.\/([^"]+)">/.exec(html)[1];
    const manifest = JSON.parse(read(sheet));
    assert.equal(manifest.name, APP_NAME);
    assert.equal(manifest.lang, code);
    assert.equal(manifest.display, 'standalone');
    const at = (address) => new URL(address, `https://host.example/sub/play/${sheet}`).pathname;
    assert.equal(at(manifest.scope), '/sub/play/');
    assert.equal(at(manifest.start_url), code === 'en' ? '/sub/play/' : `/sub/play/${page}`);
    for (const icon of manifest.icons) {
      const file = `${folder}/${icon.src}`;
      assert.equal(`${png(read(file)).width}x${png(read(file)).height}`, icon.sizes, file);
    }
    assert.deepEqual(manifest.icons.map((i) => `${i.sizes} ${i.purpose}`), ['192x192 any', '512x512 any', '512x512 maskable']);
    const touch = png(read(/<link rel="apple-touch-icon" href="\.\/([^"]+)">/.exec(html)[1]));
    // An iPhone paints black behind what can be seen through.
    assert.deepEqual(touch, { width: 180, height: 180, clear: false });
    for (const wanted of ['apple-mobile-web-app-capable', 'theme-color', 'viewport-fit=cover', 'worker-src \'self\'']) assert.match(html, new RegExp(wanted), wanted);
  }
});

// The service worker run aside, with a browser that keeps what it is told.
function worker(source, { offline = () => false } = {}) {
  const listeners = {};
  const stores = new Map([[`${SLUG}-play-old`, new Map()], ['somebody-else', new Map()]]);
  const scope = 'https://host.example/play/';
  const address = (given) => new URL(given.url ?? given, scope).href;
  const fetched = [];
  const context = {
    URL, Response, AbortSignal,
    Request: class { constructor(url) { this.url = new URL(url, scope).href; } },
    fetch: async (request) => {
      if (offline()) throw new TypeError('offline');
      fetched.push(address(request));
      return new Response(`from the server: ${address(request)}`);
    },
    caches: {
      open: async (name) => {
        const store = stores.get(name) ?? stores.set(name, new Map()).get(name);
        return {
          put: async (key, value) => store.set(address(key), value),
          match: async (key) => store.get(address(key).split('?')[0])?.clone(),
        };
      },
      keys: async () => [...stores.keys()],
      delete: async (name) => stores.delete(name),
    },
    self: { registration: { scope }, clients: { claim: async () => {} }, addEventListener: (type, run) => { listeners[type] = run; } },
  };
  vm.runInNewContext(source, context);
  const fire = async (type) => {
    let wait;
    listeners[type]({ waitUntil: (promise) => { wait = promise; } });
    await wait;
  };
  const ask = async (url, mode = 'no-cors') => {
    let answer;
    listeners.fetch({ request: { url: new URL(url, scope).href, method: 'GET', mode }, respondWith: (promise) => { answer = promise; } });
    return answer && (await answer).text();
  };
  return { fire, ask, stores, fetched };
}

test('the service worker keeps the whole demonstration, and plays it with no network', async (t) => {
  const { read, folder, out } = build(t);
  let offline = false;
  const source = read('sw.js').toString();
  const it = worker(source, { offline: () => offline });
  await it.fire('install');
  await it.fire('activate');
  const name = new RegExp(`${SLUG}-play-${VERSION.replaceAll('.', '\\.')}-[0-9a-f]{10}`);
  // The old version of this page goes, what belongs to another page of the same site stays.
  assert.deepEqual([...it.stores.keys()].filter((key) => !name.test(key)), ['somebody-else']);
  const kept = [...it.stores].find(([key]) => name.test(key))[1];
  // All that a page asks for, and every file of its folder.
  const inFolder = fs.readdirSync(path.join(out, folder), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;
  assert.equal(kept.size, inFolder + CODES.length);
  offline = true;
  for (const [asked, page] of [['', 'index.html'], ['?from=home', 'index.html'], ['fr.html', 'fr.html'], ['fr', 'fr.html'], ['nothing', 'index.html']]) {
    assert.match(await it.ask(asked, 'navigate'), new RegExp(`from the server: .*/play/${page.replace('.', '\\.')}$`), asked);
  }
  assert.match(await it.ask(`${folder}/web/app.js`), /app\.js$/);
  assert.equal(await it.ask('https://host.example/elsewhere'), undefined);
});

test('another version of the page has another cache', (t) => {
  const name = (site) => /const CACHE = `\$\{PREFIX\}([^`]+)`/.exec(fs.readFileSync(path.join(buildWeb({ out: path.join(tempDir(t), 'site'), repo: '', site }).out, 'sw.js'), 'utf8'))[1];
  assert.equal(name(''), name(''));
  assert.notEqual(name(''), name('https://play.example.org/'));
});

const PHONES = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  inApp: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  android: 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36',
};

test('who is offered the installation, and how', () => {
  const site = { protocol: 'https:', hostname: 'host.example' };
  const see = (userAgent, more, location = site) => whereAmI({ userAgent, ...more }, location);
  assert.deepEqual(see(PHONES.iphone, { standalone: false, maxTouchPoints: 5 }), { system: 'ios', safari: true, installed: false, packaged: false });
  assert.equal(see(PHONES.iphone, { standalone: true }).installed, true);
  assert.equal(see(PHONES.inApp).safari, false);
  assert.equal(see(PHONES.ipad, { maxTouchPoints: 5 }).system, 'ios');
  assert.equal(see(PHONES.ipad, { maxTouchPoints: 0 }).system, null);
  assert.equal(see(PHONES.android).system, 'android');
  assert.equal(whereAmI({ userAgent: PHONES.android }, site, true).installed, true);
  for (const location of [{ protocol: 'https:', hostname: 'appassets.androidplatform.net' }, { protocol: 'app:', hostname: 'game' }]) {
    assert.deepEqual([see(PHONES.android, {}, location).packaged, see(PHONES.android, {}, location).installed], [true, true]);
  }
});

test('the installed game of a computer has none of this', () => {
  const page = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8');
  assert.doesNotMatch(page, /manifest|apple-|serviceWorker/);
  for (const file of fs.readdirSync(path.join(ROOT, 'web'), { recursive: true }).filter((f) => f.endsWith('.js') && !f.startsWith('vendor'))) {
    assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'web', file), 'utf8'), /serviceWorker|beforeinstallprompt|play\/install/, file);
  }
});

test('a phone is told what it can do, in every language', (t) => {
  const { read } = build(t);
  const html = read('index.html').toString();
  const note = /<p class="phone-note"><span class="both">(.*?)<\/span><\/p>/.exec(html)[1];
  for (const code of CODES) assert.match(note, new RegExp(`<span lang="${code}">[^<]{80,}</span>`), code);
});
