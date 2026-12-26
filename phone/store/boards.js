#!/usr/bin/env node
// One sheet for each shop, to compare the name of the game and the other name at a glance: the icon, the name, the line
// under it, the first three pictures and the start of the text. node phone/store/boards.js PICTURES OUT "Another Name"
// PICTURES: a folder written by shoot.js. The screens show no name, so they serve both.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP_NAME } from '../../src/config.js';
import { checkShopName } from '../prepare.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const [pictures, out, other] = process.argv.slice(2);
if (!other) throw new Error('node phone/store/boards.js PICTURES OUT "Another Name"');
const names = [APP_NAME, checkShopName(other)];
const escape = (value) => value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const picture = (file) => {
  if (!fs.existsSync(file)) throw new Error(`Missing picture: ${file}`);
  return pathToFileURL(path.resolve(file)).href;
};

const SHOPS = {
  apple: { title: 'App Store', dir: 'apple/iphone', height: 2556 / 1179, line: (l) => l.apple.subtitle, text: (l) => l.apple.description },
  play: { title: 'Google Play', dir: 'play/phone', height: 1920 / 1080, line: (l) => l.play.shortDescription, text: (l) => l.play.fullDescription },
};

fs.mkdirSync(out, { recursive: true });
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'boards-'));
for (const [shop, { title, dir, height, line, text }] of Object.entries(SHOPS)) {
  const card = (name, lang) => {
    const listing = JSON.parse(fs.readFileSync(path.join(ROOT, `phone/store/listings/${lang}.json`), 'utf8').replaceAll('{app}', name));
    const shots = ['1-question', '2-piece', '3-approved'].map((n) => `<img class="shot" src="${picture(path.join(pictures, dir, lang, `${n}.jpg`))}">`).join('');
    return `<section><header><img src="${picture(path.join(ROOT, 'desktop/icon.png'))}"><div><h2>${escape(name)}</h2><p>${escape(line(listing))}</p></div></header>
      <div class="shots">${shots}</div><p class="text">${escape(`${text(listing).split('\n\n').slice(0, 2).join(' ').slice(0, 230).replace(/\s+\S*$/, '')} …`)}</p></section>`;
  };
  const shot = Math.round(236 * height);
  const size = { width: 1600, height: 110 + 2 * (shot + 250) };
  const html = `<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; width: ${size.width}px; height: ${size.height}px; overflow: hidden; background: #fff; color: #1c1c1e; font-family: -apple-system, system-ui, sans-serif; }
    h1 { font-size: 30px; margin: 0; padding: 28px 30px; height: 40px; }
    main { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; padding: 0 25px; }
    section { height: ${shot + 250}px; overflow: hidden; }
    header { display: flex; gap: 16px; align-items: center; height: 100px; }
    header img { width: 88px; height: 88px; } h2 { font-size: 30px; margin: 0; } header p { font-size: 20px; color: #6b6b70; margin: 4px 0 0; }
    .shots { display: flex; gap: 12px; } .shot { width: 236px; height: ${shot}px; border-radius: 18px; border: 1px solid #d8d8dc; }
    .text { font-size: 18px; line-height: 1.4; width: 732px; margin: 14px 0 0; }
  </style><h1>${title}: ${escape(names[0])} ou ${escape(names[1])} ?</h1><main>${['fr', 'en'].flatMap((lang) => names.map((name) => card(name, lang))).join('')}</main>`;
  const page = path.join(temporary, `${shop}.html`);
  fs.writeFileSync(page, html);
  const file = path.resolve(out, `planche-${shop}.png`);
  execFileSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--user-data-dir=${temporary}/profile`, '--no-first-run',
    '--hide-scrollbars', '--allow-file-access-from-files', `--window-size=${size.width},${size.height}`, `--screenshot=${file}`, pathToFileURL(page).href],
  { stdio: 'ignore', timeout: 120_000 });
  console.log(file);
}
fs.rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
