import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { decode } from '../phone/png.js';
import { APP_ID, checkShopName, prepare, sayWhatAPhoneDoes, versionCode } from '../phone/prepare.js';
import { APP_NAME, SLUG, VERSION } from '../src/config.js';
import { CODES } from '../web/languages.js';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('the identifier names no game, and the build number comes from the settings', () => {
  assert.ok(!APP_ID.includes(SLUG.replaceAll('-', '')));
  assert.equal(versionCode('1.2.3'), 10203);
  assert.ok(versionCode('0.10.0') > versionCode('0.9.9'));
});

test('what a phone does is said in every language of the game', () => {
  const words = JSON.parse(read('phone/words.json'));
  assert.deepEqual(Object.keys(words).sort(), [...CODES].sort());
  for (const code of CODES) assert.ok(words[code].phone && words[code].notSaved, code);
  const page = sayWhatAPhoneDoes('<main>\n  </main>');
  for (const code of CODES) assert.ok(page.includes(`<span lang="${code}">`), code);
  assert.equal(sayWhatAPhoneDoes(page), page);
});

test('the Android application is ready to build', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const out = path.join(dir, 'build');
  prepare(['android'], { out, web: path.join(dir, 'web') });
  const made = (file) => fs.readFileSync(path.join(out, file));
  assert.match(made('android/app.properties').toString(), new RegExp(`^id=${APP_ID}\nname=${APP_NAME}\nversion=${VERSION}\n`));
  assert.match(made('android/assets/web/index.html').toString(), /class="[^"]*phone-note"/);
  assert.equal(decode(made('android/res/drawable-xxxhdpi/ic_front.png')).width, 432);
  assert.equal(decode(made('store/play-icon-512.png')).width, 512);
});

test('the Android application asks for no permission and has no library', () => {
  assert.doesNotMatch(read('phone/android/app/src/main/AndroidManifest.xml'), /uses-permission/);
  const gradle = read('phone/android/app/build.gradle');
  assert.doesNotMatch(gradle, /dependencies\s*\{|implementation/);
  assert.match(gradle, /minSdk 26/);
});

test('a file the page hands over goes to the application', () => {
  let click = null;
  const saved = [];
  let number = 0;
  const window = { addEventListener: (_, listener) => { click = listener; }, Files: { save: (...args) => saved.push(args) } };
  const URL = { createObjectURL: () => `blob:${number += 1}`, revokeObjectURL() {} };
  class FileReader {
    readAsDataURL(blob) {
      this.result = `data:application/json;base64,${Buffer.from(blob).toString('base64')}`;
      this.onload();
    }
  }
  vm.runInNewContext(read('phone/android/saving.js'), { window, URL, FileReader });
  const press = (href) => {
    let stopped = false;
    const link = { href, getAttribute: () => 'company.json' };
    click({ target: { closest: () => link }, preventDefault: () => { stopped = true; } });
    return stopped;
  };
  const address = URL.createObjectURL('{}');
  assert.equal(press(address), true);
  assert.deepEqual(saved, [['company.json', Buffer.from('{}').toString('base64')]]);
  URL.revokeObjectURL(address);
  assert.equal(press(address), false);
  assert.equal(press('https://example.com/a'), false);
});

test('the workflow of the phones only reads, and runs pinned actions within a limit of time', () => {
  const workflow = read('.github/workflows/phone.yml');
  assert.match(workflow, /permissions:\n {2}contents: read\n/);
  for (const [, used] of workflow.matchAll(/uses: (\S+)/g)) assert.match(used, /^actions\/[\w-]+@[0-9a-f]{40}$/);
  assert.equal(workflow.match(/timeout-minutes: \d+/g).length, 2);
});

test('another name for the shops changes what the applications show, and nothing of the link', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const out = path.join(dir, 'build');
  const other = 'Quiet Desk Company';
  prepare(undefined, { out, web: path.join(dir, 'web'), relay: 'https://relay.example.org', shopName: other });
  const made = (file) => fs.readFileSync(path.join(out, file), 'utf8');
  const all = (folder) => fs.readdirSync(path.join(out, folder), { recursive: true }).filter((f) => /\.(html|js|json|webmanifest)$/.test(f));
  for (const web of ['android/assets/web', 'ios/web']) {
    for (const file of all(web)) assert.ok(!made(`${web}/${file}`).includes(APP_NAME), `${web}/${file}`);
    for (const page of ['index.html', 'home.html', 'remote/index.html']) assert.ok(made(`${web}/${page}`).includes(other), page);
    assert.doesNotMatch(/<p id="strip">[\s\S]*?<\/p>/.exec(made(`${web}/index.html`))[0].replace(/id="[^"]*"|href="[^"]*"/g, ''), /demo\b|démonstration/i);
  }
  assert.match(made('android/app.properties'), new RegExp(`^id=${APP_ID}\nname=${other}\n`));
  assert.match(made('android/AndroidManifest.xml'), new RegExp(`android:scheme="${SLUG}"`));
  assert.ok(made('ios/Info.plist').includes(`<string>${other}</string>`));
  assert.ok(made('ios/Info.plist').includes(`<array><string>${SLUG}</string></array>`));
  for (const name of ['x'.repeat(31), 'Free Office', 'Office Demo', 'Office 2€', "Bob's", '']) assert.throws(() => checkShopName(name), name);
});

test('until the page shows, both applications say something true, in every language, and the try measures it', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const out = path.join(dir, 'build');
  prepare(undefined, { out, web: path.join(dir, 'web') });
  const info = fs.readFileSync(path.join(out, 'ios/Info.plist'), 'utf8');
  const words = JSON.parse(read('phone/words.json'));
  for (const code of CODES) {
    const folder = code === 'en' ? 'values' : `values-${code.replace('-', '-r')}`;
    assert.match(fs.readFileSync(path.join(out, 'android/res', folder, 'words.xml'), 'utf8'), /name="slow">[^<]+<[\s\S]*name="retry">[^<]+</, code);
    assert.ok(words[code].slow && words[code].retry && info.includes(`<string>${words[code].retry}</string>`), code);
  }
  assert.ok(fs.existsSync(path.join(out, 'ios/Assets.xcassets/Splash.imageset/icon.png')));
  assert.match(read('phone/android/app/src/main/java/app/shell/MainActivity.java'), /postDelayed\(late, 20_000\)/);
  assert.match(read('phone/ios/App/GameViewController.swift'), /\.now\(\) \+ 20, execute/);
  for (const script of ['phone/try-ios.sh', 'phone/try-android.sh']) assert.match(read(script), /-lt 90 \]/, script);
});

test('the first screen of the application speaks of an application, not of a page', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const words = JSON.parse(read('phone/words.json'));
  for (const relay of ['', 'https://relay.example.org']) {
    const out = path.join(dir, relay ? 'linked' : 'alone');
    prepare(undefined, { out, web: path.join(dir, 'web'), relay });
    for (const web of ['android/assets/web', 'ios/web']) {
      const page = fs.readFileSync(path.join(out, web, 'fr.html'), 'utf8');
      const free = /<p class="muted" id="door-free">[\s\S]*?<\/p>/.exec(page)[0];
      for (const code of CODES) assert.ok(free.includes(words[code].free), `${code} ${web}`);
      assert.ok(!free.includes(JSON.parse(read('web/i18n/fr.json'))['play.free']), web);
    }
  }
  // The page of the web keeps its own sentence.
  assert.doesNotMatch(read('play/index.html'), /words\.json/);
});
