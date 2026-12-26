#!/usr/bin/env node
// Puts in dist-package/phone/ what the two phone applications are built from: node phone/prepare.js [android] [ios]
// The page of scripts/build-web.js, the icons made from desktop/icon.png, and the name, identifier and version
// read in src/config.js. Nothing here is written by hand, and nothing of it is kept in git.
// With a relay (RELAY in src/config.js), the applications also carry the page of the phone link, a first screen with
// the two choices, and the right to the network, towards that address only. --relay URL is for the tries.
// --shop-name "Another Name" changes the name players see in the two applications, and nothing else: not the name of
// the game, not the address that opens the application (APP_LINK).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { buildPhone } from '../scripts/build-phone.js';
import { buildWeb } from '../scripts/build-web.js';
import { APP_NAME, RELAY, SLUG, VERSION } from '../src/config.js';
import { relayAddress } from '../src/remote/relay-client.js';
import { CODES } from '../web/languages.js';
import { information, privacy, project } from './ios/project.js';
import { decode, encode, place } from './png.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WORDS = JSON.parse(fs.readFileSync(path.join(ROOT, 'phone/words.json'), 'utf8'));

// The identifier of both applications. It can never change after a first upload, and Google Play shows it: it names
// the publisher, not the game, and stays the same under any name.
export const APP_ID = 'com.datchsolutions.office';
// A name the shops take: 30 characters at most, no price, nothing that says it is not the whole thing.
export function checkShopName(name) {
  if (!/^[\p{L}\p{N}][\p{L}\p{N} .-]{0,29}$/u.test(name) || /\b(free|gratis|gratuit|demo|trial|beta)\b/i.test(name)) {
    throw new Error(`The shops do not take this name: "${name}". 30 letters, digits, spaces, dots or dashes at most.`);
  }
  return name;
}
// 1.2.3 -> 10203: the shops want a whole number that only grows.
export const versionCode = (version = VERSION) => version.split(/[.-]/).slice(0, 3).reduce((all, part) => all * 100 + Number(part), 0);

const escape = (value) => value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function write(file, body) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
}

const inEvery = (key) => `<span class="both">${CODES.map((code) => `<span lang="${code}">${escape((WORDS[code] ?? WORDS.en)[key])}</span>`).join('')}</span>`;

// The application says what a phone does, in its own words: a shop takes no "demonstration".
export function sayWhatAPhoneDoes(page, linked = false) {
  const said = inEvery(linked ? 'linked' : 'phone');
  const strip = page.replace(/(<span id="strip-demo">)<span class="both">(?:<span lang="[^"]+">[^<]*<\/span>)+<\/span>/, (_, start) => `${start}${inEvery('noai')}`);
  // "Nothing to install" and "this page" mean nothing in an application. True with a link or without: the game of the
  // phone needs no network.
  const door = strip.replace(/(<p class="muted" id="door-free">)[\s\S]*?(<\/p>)/, (_, start, end) => `${start}${inEvery('free')}${end}`);
  if (/class="[^"]*phone-note"/.test(door)) return door.replace(/(<p class="[^"]*phone-note">)[\s\S]*?(<\/p>)/, (_, start, end) => `${start}${said}${end}`);
  return door.replace('</main>', () => `  <p class="muted phone-note">${said}</p>\n  </main>`);
}

// -> what the network is allowed to reach, '' for nothing. Plain http only reaches this computer: the tries.
export const originOf = (relay) => (relay ? new URL(relayAddress(relay)).origin : '');

// Every place the page writes the name, the settings it carries included. Addresses are in lower case: they stay.
function renamePages(dir, name) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) renamePages(file, name);
    else if (/\.(html|js|json|webmanifest|md|txt)$/.test(entry.name)) {
      const text = fs.readFileSync(file, 'utf8');
      if (text.includes(APP_NAME)) fs.writeFileSync(file, text.replaceAll(APP_NAME, name));
    }
  }
}

export function prepareWeb(out, web = path.join(ROOT, 'dist-web'), relay = RELAY, name = APP_NAME) {
  buildWeb({ out: web });
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(web, out, { recursive: true });
  for (const file of fs.readdirSync(out).filter((n) => n.endsWith('.html'))) {
    write(path.join(out, file), sayWhatAPhoneDoes(fs.readFileSync(path.join(out, file), 'utf8'), Boolean(relay)));
  }
  if (relay) {
    // The page of the link travels inside the application: nobody can change it on the way.
    buildPhone({ out: path.join(out, 'remote'), relay });
    write(path.join(out, 'home.html'), fs.readFileSync(path.join(ROOT, 'phone/home.html'), 'utf8').replaceAll('{name}', escape(APP_NAME)));
    for (const file of ['home.js', 'words.json']) fs.copyFileSync(path.join(ROOT, 'phone', file), path.join(out, file));
  }
  if (name !== APP_NAME) renamePages(out, name);
}

// The manifest of phone/android asks for nothing. Only with a relay: the network, and the address that opens the app.
export function manifest(source, relay) {
  if (!relay) return source;
  const link = `<intent-filter>
        <action android:name="android.intent.action.VIEW"/>
        <category android:name="android.intent.category.DEFAULT"/>
        <category android:name="android.intent.category.BROWSABLE"/>
        <data android:scheme="${SLUG}" android:host="link"/>
      </intent-filter>`;
  const made = source
    .replace('<!-- network -->', '<uses-permission android:name="android.permission.INTERNET"/>')
    .replace('<!-- link -->', link);
  return originOf(relay).startsWith('http:') ? made.replace('usesCleartextTraffic="false"', 'usesCleartextTraffic="true"') : made;
}

// The icon is a rounded square on nothing. Its colour, under the middle of its top edge.
export function iconSource() {
  const picture = decode(fs.readFileSync(path.join(ROOT, 'desktop/icon.png')));
  const at = (Math.round(picture.height * 0.15) * picture.width + picture.width / 2) * 4;
  return { picture, colour: [...picture.data.subarray(at, at + 3)] };
}

// The part of desktop/icon.png the rounded square takes, of its width.
export const SQUARE = 824 / 1024;

function android(out, web, relay, shopName) {
  const dir = path.join(out, 'android');
  prepareWeb(path.join(dir, 'assets/web'), web, relay, shopName);
  write(path.join(dir, 'AndroidManifest.xml'), manifest(fs.readFileSync(path.join(ROOT, 'phone/android/app/src/main/AndroidManifest.xml'), 'utf8'), relay));
  write(path.join(dir, 'res/values/link.xml'), '<resources>\n'
    + `  <string name="relay" translatable="false">${originOf(relay)}</string>\n  <string name="scheme" translatable="false">${SLUG}</string>\n</resources>\n`);
  fs.copyFileSync(path.join(ROOT, 'phone/android/saving.js'), path.join(dir, 'assets/saving.js'));
  const { picture, colour } = iconSource();
  const res = path.join(dir, 'res');
  // An icon of Android is 108 units wide, and only the middle 66 are sure to show.
  write(path.join(res, 'drawable-xxxhdpi/ic_front.png'), encode(place(picture, 432, Math.round((72 * 4) / SQUARE))));
  const hex = `#${colour.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
  write(path.join(res, 'values/ic_back.xml'), `<resources><color name="ic_back">${hex}</color></resources>\n`);
  write(path.join(res, 'mipmap-anydpi-v26/ic_launcher.xml'), '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
    + '  <background android:drawable="@color/ic_back"/>\n  <foreground android:drawable="@drawable/ic_front"/>\n</adaptive-icon>\n');
  for (const code of CODES) {
    const folder = code === 'en' ? 'values' : `values-${code.replace('-', '-r')}`;
    const strings = [['not_saved', 'notSaved'], ['slow', 'slow'], ['retry', 'retry']]
      .map(([name, key]) => `<string name="${name}">${escape((WORDS[code] ?? WORDS.en)[key]).replaceAll("'", "\\'")}</string>`);
    write(path.join(res, folder, 'words.xml'), `<resources>${strings.join('')}</resources>\n`);
  }
  // Read by app/build.gradle. The name is written as Java reads a property file.
  const name = [...shopName].map((c) => (c.codePointAt(0) < 128 ? c : `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)).join('');
  write(path.join(dir, 'app.properties'), `id=${APP_ID}\nname=${name}\nversion=${VERSION}\ncode=${versionCode()}\n`);
  // The shop asks for its own icon of 512, sent by hand with the listing.
  write(path.join(out, 'store/play-icon-512.png'), encode(place(picture, 512, Math.round(512 / SQUARE), colour), { alpha: false }));
}

function ios(out, web, relay, shopName) {
  const dir = path.join(out, 'ios');
  prepareWeb(path.join(dir, 'web'), web, relay, shopName);
  const { picture, colour } = iconSource();
  // One picture of 1024, full to its corners and without transparency: the system rounds it.
  const icons = path.join(dir, 'Assets.xcassets/AppIcon.appiconset');
  write(path.join(dir, 'Assets.xcassets/Contents.json'), JSON.stringify({ info: { author: 'xcode', version: 1 } }));
  write(path.join(icons, 'icon.png'), encode(place(picture, 1024, Math.round(1024 / SQUARE), colour), { alpha: false }));
  write(path.join(icons, 'Contents.json'), JSON.stringify({
    images: [{ filename: 'icon.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }], info: { author: 'xcode', version: 1 },
  }));
  // The paper of the page, light and dark, as in GameViewController.swift.
  const tone = (hex, appearance) => ({ idiom: 'universal', ...appearance, color: { 'color-space': 'srgb',
    components: { red: `0x${hex.slice(0, 2)}`, green: `0x${hex.slice(2, 4)}`, blue: `0x${hex.slice(4)}`, alpha: '1.000' } } });
  write(path.join(dir, 'Assets.xcassets/Paper.colorset/Contents.json'), JSON.stringify({
    colors: [tone('e9d9bf'), tone('241a14', { appearances: [{ appearance: 'luminosity', value: 'dark' }] })], info: { author: 'xcode', version: 1 },
  }));
  // The icon of the launch screen, and of the screen that waits for the page.
  const splash = path.join(dir, 'Assets.xcassets/Splash.imageset');
  write(path.join(splash, 'icon.png'), encode(place(picture, 288)));
  write(path.join(splash, 'Contents.json'), JSON.stringify({
    images: [{ filename: 'icon.png', idiom: 'universal', scale: '3x' }], info: { author: 'xcode', version: 1 },
  }));
  const waiting = Object.fromEntries(CODES.map((c) => [c, { slow: (WORDS[c] ?? WORDS.en).slow, retry: (WORDS[c] ?? WORDS.en).retry }]));
  write(path.join(dir, 'Info.plist'), information({ waiting, name: shopName, languages: CODES, appId: APP_ID, scheme: SLUG, relay: originOf(relay) }));
  write(path.join(dir, 'PrivacyInfo.xcprivacy'), privacy());
  const sources = path.join(ROOT, 'phone/ios/App');
  write(path.join(dir, 'App.xcodeproj/project.pbxproj'), project({
    appId: APP_ID, version: VERSION, build: versionCode(),
    sources: path.relative(dir, sources).replaceAll('\\', '/'),
    swift: fs.readdirSync(sources).filter((name) => name.endsWith('.swift')).sort(),
  }));
}

export const MAKERS = { android, ios };

export function prepare(systems = Object.keys(MAKERS), { out = path.join(ROOT, 'dist-package/phone'), web, relay = RELAY, shopName = APP_NAME } = {}) {
  if (shopName !== APP_NAME) checkShopName(shopName);
  for (const system of systems) {
    if (!MAKERS[system]) throw new Error(`Unknown system: ${system}`);
    MAKERS[system](out, web, relay, shopName);
  }
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1] ?? '')).href) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { relay: { type: 'string' }, 'shop-name': { type: 'string' } } });
  const relay = values.relay ?? RELAY;
  const shopName = values['shop-name'] ?? APP_NAME;
  prepare(positionals.length ? positionals : undefined, { relay, shopName });
  console.log(`Ready in dist-package/phone/: ${shopName} ${VERSION} (${APP_ID}, build ${versionCode()}). ${relay ? `Network: ${originOf(relay)} only.` : 'No network.'}`);
}
