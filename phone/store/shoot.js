#!/usr/bin/env node
// The pictures and the texts of the two shops, ready to send, in a folder outside the repository:
//   node phone/store/shoot.js DIR [--chrome PATH] [--lang fr] [--shop-name "Another Name"]
// The pages are those the applications carry (node phone/prepare.js), opened in a Chrome with no window at the sizes
// the shops ask for. They are not taken on a phone: fonts may differ a little. Node 22 or later, nothing to install.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { serveWeb } from '../../scripts/build-web.js';
import { APP_NAME } from '../../src/config.js';
import { CODES } from '../../web/languages.js';
import { checkShopName, prepare } from '../prepare.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  chrome: { type: 'string', default: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }, lang: { type: 'string' }, 'shop-name': { type: 'string' },
} });
if (!positionals[0]) throw new Error('Where to write? node phone/store/shoot.js DIR');
const out = path.resolve(positionals[0]);
const NAME = values['shop-name'] ? checkShopName(values['shop-name']) : APP_NAME;
// Pictures already there are not taken again: those of another name must not pass for these.
const named = path.join(out, 'name.txt');
if (fs.existsSync(named) && fs.readFileSync(named, 'utf8').trim() !== NAME) throw new Error(`${out} holds the pictures of another name. Choose another folder.`);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(named, `${NAME}\n`);

// width and height as the page sees them, times the scale: the pixels the shop asks for.
const SIZES = [
  { dir: 'apple/iphone', width: 393, height: 852, scale: 3 }, // 1179 x 2556
  { dir: 'apple/iphone-6.9', width: 440, height: 956, scale: 3 }, // 1320 x 2868
  { dir: 'apple/ipad-13', width: 1032, height: 1376, scale: 2 }, // 2064 x 2752
  { dir: 'play/phone', width: 432, height: 768, scale: 2.5 }, // 1080 x 1920
  { dir: 'play/tablet-10', width: 1280, height: 720, scale: 1.5 }, // 1920 x 1080, 16:9 as Play asks
];
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

prepare(['ios'], { relay: '', shopName: NAME });
const web = path.join(ROOT, 'dist-package/phone/ios/web');
const { server, url } = await serveWeb(web, 0);
// The scale of the screen is given when Chrome starts, and the page is not declared a phone: otherwise a web page shut
// in a frame of its own (a piece of work) is painted in one corner only. So one Chrome per scale, one at a time.
let browser = null;
async function close() {
  if (!browser) return;
  const { chrome, socket, profile } = browser;
  browser = null;
  socket.close();
  const gone = new Promise((done) => { chrome.once('exit', done); });
  chrome.kill();
  await gone;
  // Its profile weighs more than the pictures.
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

let next = 0;
const waiting = new Map();
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  waiting.set(next += 1, [resolve, reject]);
  browser.socket.send(JSON.stringify({ id: next, method, params, sessionId }));
});

async function launch(scale) {
  if (browser?.scale === scale) return;
  await close();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'shoot-'));
  const chrome = spawn(values.chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--mute-audio', '--hide-scrollbars', `--force-device-scale-factor=${scale}`,
    // The graphics card draws the 3D office: in software it is slow enough for the game to fall back to its flat view.
    '--use-angle=metal', '--enable-gpu'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const socket = new WebSocket(await new Promise((resolve, reject) => {
    let said = '';
    chrome.stderr.on('data', (data) => { said += data; const found = /ws:\/\/\S+/.exec(said); if (found) resolve(found[0]); });
    chrome.on('exit', () => reject(new Error(`Chrome stopped: ${said.slice(-400)}`)));
  }));
  await new Promise((resolve) => { socket.onopen = resolve; });
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    if (!waiting.has(id)) return;
    const [resolve, reject] = waiting.get(id);
    waiting.delete(id);
    if (error) reject(new Error(error.message));
    else resolve(result);
  };
  browser = { scale, chrome, socket, profile };
}

async function open(size) {
  await launch(size.scale);
  // A context of its own: a new company each time, nothing kept from the one before.
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const tab = (method, params) => send(method, params, sessionId);
  const run = async (expression) => {
    const { result, exceptionDetails } = await tab('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const until = async (expression, ms = 60_000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(300)) if (await run(expression).catch(() => false)) return;
    const seen = await run("document.body.innerText.slice(0, 600)").catch(() => '');
    throw new Error(`Never came at ${size.dir}: ${expression.slice(0, 80)}\nThe page said: ${seen}`);
  };
  await tab('Page.enable');
  const off = ((11 - new Date().getUTCHours() + 36) % 24) - 12;
  await tab('Emulation.setTimezoneOverride', { timezoneId: off ? `Etc/GMT${off > 0 ? '-' : '+'}${Math.abs(off)}` : 'UTC' });
  await tab('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: size.scale, mobile: false });
  await tab('Emulation.setTouchEmulationEnabled', { enabled: true });
  return { tab, run, until, close: () => send('Target.disposeBrowserContext', { browserContextId }) };
}

// Still: every animation that has an end is over, twice in a row. A busy computer draws them late.
const STILL = "document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity)";

async function picture(page, file) {
  await wait(3000);
  if (page.until) {
    await page.until(STILL);
    await wait(1500);
    await page.until(STILL);
  }
  const { data } = await page.tab('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
}

const API = "(await import(document.querySelector('script[type=module]').src.replace('start.js', 'api.js'))).api";

// Four moments: a question of the team, a piece to read, the office after a yes, the book of the office.
async function office(size, lang) {
  const page = await open(size);
  const at = (name) => path.join(out, size.dir, lang, `${name}.jpg`);
  // The short visit of the first minute would cover the office.
  // Two things would leave the 3D office aside in the pictures: Chrome sometimes takes this computer for a slow line,
  // and a window with no screen draws slowly. The game only measures its pace while the page has the focus.
  await page.tab('Page.addScriptToEvaluateOnNewDocument', {
    source: "localStorage.setItem('tour-done', '1'); Object.defineProperty(navigator, 'connection', { get: () => undefined }); document.hasFocus = () => false",
  });
  await page.tab('Page.navigate', { url });
  await page.until("document.readyState === 'complete' && !!document.getElementById('play')");
  await page.run(`(() => { const s = document.getElementById('language'); s.value = '${lang}'; s.dispatchEvent(new Event('change')); document.getElementById('play').click(); })()`);
  // The team asks within a few seconds; the 3D office may come a little later.
  await page.until(`!document.getElementById('door') && !!document.querySelector('canvas') && document.getElementById('flat').hidden && (async () => (await ${API}('GET', '/api/state')).questions.some((q) => q.level === 'boss' && !q.answer))()`, 120_000);
  await picture(page, at('1-question'));
  // Answered until a piece waits.
  await page.until(`(async () => { const api = ${API}; const s = await api('GET', '/api/state');
    for (const q of s.questions.filter((q) => q.level === 'boss' && !q.answer)) await api('POST', '/api/questions/' + q.id + '/answer', { text: q.suggestion ?? q.options[0] });
    return !!document.querySelector('[data-f=approve]:not([disabled])'); })()`, 180_000);
  await picture(page, at('2-piece'));
  await page.run("document.querySelector('[data-f=approve]').click()");
  await picture(page, at('3-approved'));
  await page.run(`(() => { const word = ${JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, `web/i18n/${lang}.json`), 'utf8'))['top.office'])};
    [...document.querySelectorAll('button')].find((b) => word && b.textContent.trim() === word || b.title === word || b.getAttribute('aria-label') === word)?.click(); })()`);
  await page.until("!!document.querySelector('[data-f=tabpacks]')", 10_000);
  await page.run("document.querySelector('[data-f=tabpacks]').click()");
  await picture(page, at('4-book'));
  await page.close();
}

// The banner of Google Play, 1024 x 500: the icon, the name, the line of the listing and the office.
async function banner(lang, listing) {
  const page = await open({ width: 1024, height: 500, scale: 1 });
  const jpeg = (file) => `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}`;
  const icon = `data:image/png;base64,${fs.readFileSync(path.join(ROOT, 'desktop/icon.png')).toString('base64')}`;
  const cover = `data:image/webp;base64,${fs.readFileSync(path.join(ROOT, `play/cover.${lang}.webp`)).toString('base64')}`;
  const html = `<body style="margin:0;width:1024px;height:500px;overflow:hidden;background:#e9d9bf;color:#3d281b;font-family:'Nunito',system-ui,sans-serif">
    <div style="position:absolute;left:48px;top:96px;width:400px"><img src="${icon}" width="112" alt="">
    <h1 style="font-size:42px;margin:14px 0 10px">${NAME}</h1><p style="font-size:26px;margin:0;line-height:1.3">${listing.apple.subtitle}</p></div>
    <img src="${cover}" style="position:absolute;left:484px;top:109px;width:500px;border-radius:18px;box-shadow:0 12px 40px rgba(61,40,27,.3)" alt=""></body>`;
  const { frameTree } = await page.tab('Page.getFrameTree');
  await page.tab('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
  await picture(page, path.join(out, 'play/banner', `${lang}.jpg`));
  await page.close();
  return jpeg;
}

try {
  for (const lang of values.lang ? [values.lang] : CODES) {
    const listing = JSON.parse(fs.readFileSync(path.join(ROOT, `phone/store/listings/${lang}.json`), 'utf8').replaceAll('{app}', NAME));
    for (const size of SIZES) {
      // Four pictures already there are not taken again: a run that stopped goes on.
      const done = () => ['1-question', '2-piece', '3-approved', '4-book'].every((n) => fs.existsSync(path.join(out, size.dir, lang, `${n}.jpg`)));
      // The demonstration runs in real time and a busy computer can miss a step: tried again, then said.
      for (let attempt = 1; !done(); attempt += 1) {
        try {
          await office(size, lang);
        } catch (error) {
          if (attempt === 3) throw error;
          console.log(`${size.dir} ${lang}: again (${error.message.split('\n')[0].slice(0, 120)})`);
        }
      }
    }
    await banner(lang, listing);
    fs.mkdirSync(path.join(out, 'texts'), { recursive: true });
    fs.writeFileSync(path.join(out, 'texts', `${lang}.json`), `${JSON.stringify(listing, null, 2)}\n`);
    const privacy = fs.readFileSync(path.join(ROOT, `phone/store/privacy/${lang}.md`), 'utf8');
    fs.writeFileSync(path.join(out, 'texts', `privacy.${lang}.md`), privacy.replace(/<!-- name -->.*?<!-- \/name -->/g, NAME));
    console.log(`${lang} done`);
  }
  prepare(['android'], { relay: '', shopName: NAME });
  fs.copyFileSync(path.join(ROOT, 'dist-package/phone/store/play-icon-512.png'), path.join(out, 'play/icon-512.png'));
} finally {
  await close();
  server.close();
}
