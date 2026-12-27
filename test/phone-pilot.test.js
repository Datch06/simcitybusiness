// The telephone application that drives the office: its screen played with the real game, the local relay and a
// stand-in for the protected storage; then what the applications are built with, with and without a relay.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { secretOf } from '../phone/link.js';
import { manifest, prepare } from '../phone/prepare.js';
import { startRelay } from '../scripts/fake-relay.js';
import { openPage } from '../scripts/testing-page.js';
import { cleanup, request, tempDir, until } from '../scripts/testing.js';
import { APP_LINK, RELAY, TOKEN_HEADER } from '../src/config.js';
import { prepareDemo } from '../src/demo-setup.js';
import demo from '../src/engines/demo.js';
import { startGame } from '../src/game.js';
import { newSecret } from '../src/remote/protocol.js';
import { CODES } from '../web/languages.js';

demo.configure({ speed: 2000 });

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('the address pasted is read, whatever its shape, and only its code is taken', () => {
  const secret = newSecret();
  for (const text of [secret, `${APP_LINK}#${secret}`, ` https://elsewhere.invalid/page#${secret}\n`]) assert.equal(secretOf(text), secret);
  for (const text of ['', 'https://example.org/', `${APP_LINK}#short`]) assert.equal(secretOf(text), null);
});

test('in the application: a link asks first, the pasted address links, and the keys go to the protected storage', async (t) => {
  const relay = await startRelay({ limits: { waitMs: 200 } });
  cleanup(t, () => relay.close());
  const game = await startGame({
    dir: tempDir(t), port: 0, runner: { chiefDelayMs: 1 }, phone: { relay: relay.url, page: 'http://127.0.0.1:9/phone/' },
    prepare: (company) => { if (!company.state.company) prepareDemo(company, 'en'); },
  });
  cleanup(t, () => game.close());

  const network = globalThis.fetch;
  const page = openPage(t, game.company);
  const local = globalThis.fetch;
  globalThis.fetch = (target, options) => (String(target).startsWith(relay.url) ? network(target, options) : local(target, options));
  const before = ['window', 'location', 'history', 'Vault'].map((name) => [name, globalThis[name]]);
  t.after(() => before.forEach(([name, value]) => { globalThis[name] = value; }));
  // A browser and a phone always have it, Node only from 21.
  if (!('navigator' in globalThis)) {
    globalThis.navigator = { language: 'en', userAgent: 'try' };
    t.after(() => delete globalThis.navigator);
  }
  globalThis.window = { scrollTo() {} };
  globalThis.history = { replaceState() {} };
  for (const id of ['title', 'status', 'main']) page.box(id);
  const meta = page.box('relay', 'meta');
  meta.setAttribute('name', 'app-relay');
  meta.content = relay.url;

  // The computer switches the link on and shows a code.
  const headers = { origin: `http://127.0.0.1:${game.port}`, [TOKEN_HEADER]: game.token, 'content-type': 'application/json', [TOKEN_HEADER]: game.token };
  const computer = async (method, target, body) => JSON.parse((await request(game.port, { method, path: target, headers, body: body && JSON.stringify(body) })).text);
  await computer('PATCH', '/api/phone', { on: true });
  const code = () => computer('POST', '/api/phone/devices');

  let vault = '';
  // A phone whose protected storage refuses to write answers false.
  let refuses = true;
  globalThis.Vault = { load: () => vault, save: (text) => { if (!refuses) vault = text; return !refuses; } };
  const find = (name) => page.body.querySelector(`[data-f="${name}"]`);
  const unlink = async () => { await find('unlink').click(); await find('unlink').click(); };

  const first = await code();
  assert.ok(first.app.startsWith(`${APP_LINK}#`));
  globalThis.location = { hash: first.app.slice(first.app.indexOf('#')), pathname: '/remote/index.html', search: '' };
  await import('../phone/app.js?link');
  assert.ok(find('useIt'), 'asked, also when linked to nothing');
  // The computer waits at the relay on its own address, sooner or later: only what the phone sends counts here.
  const sent = relay.seen.filter(({ url }) => !/^\/v1\/[0-9a-f]+\/computer$/.test(url));
  assert.deepEqual(sent.map(({ url }) => url), [], 'and nothing sent before the answer');
  find('useIt').click();
  await until(() => find('give'), 8000);
  const alert = () => page.body.querySelector("[role='alert']");
  await until(alert);
  assert.match(alert().textContent, /refuse/);
  refuses = false;
  await find('refresh').click();
  await until(() => vault && !alert(), 8000);
  assert.ok(JSON.parse(vault).link.up, 'the keys are in the protected storage');
  // The look that was asked for is let to finish: a new link waits for what is on its way.
  await new Promise((next) => { setTimeout(next, 800); });

  await unlink();
  assert.equal(vault, '');
  assert.ok(find('paste') && find('home'));
  find('paste').value = (await code()).app;
  find('paste').form.fire('submit');
  await until(() => find('give'), 8000);
  assert.ok(vault);
  await unlink();
});

test('with no relay the applications have no network, no link and no first screen', (t) => {
  assert.equal(RELAY, '', 'the game is published with the phone link off');
  const out = path.join(tempDir(t), 'build');
  prepare(undefined, { out, web: path.join(tempDir(t), 'web') });
  const made = (file) => fs.readFileSync(path.join(out, file), 'utf8');
  for (const web of ['android/assets/web', 'ios/web']) {
    for (const absent of ['remote', 'home.html']) assert.ok(!fs.existsSync(path.join(out, web, absent)), `${web}/${absent}`);
  }
  assert.doesNotMatch(made('android/AndroidManifest.xml'), /uses-permission|android\.intent\.action\.VIEW/);
  assert.match(made('android/res/values/link.xml'), /name="relay" translatable="false"><\/string>/);
  assert.doesNotMatch(made('ios/Info.plist'), /GameRelay|CFBundleURLTypes/);
});

test('with a relay they carry the page of the link, and reach that address only', (t) => {
  const out = path.join(tempDir(t), 'build');
  prepare(undefined, { out, web: path.join(tempDir(t), 'web'), relay: 'https://relay.example.org' });
  const made = (file) => fs.readFileSync(path.join(out, file), 'utf8');
  for (const web of ['android/assets/web', 'ios/web']) {
    assert.match(made(`${web}/remote/index.html`), /connect-src 'self' https:\/\/relay\.example\.org;/);
    assert.match(made(`${web}/home.html`), /id="link"[\s\S]*id="demo"/);
    assert.match(made(`${web}/index.html`), /connect-src 'self';/);
    assert.doesNotMatch(made(`${web}/index.html`), /Linking the two comes next/);
  }
  const android = made('android/AndroidManifest.xml');
  assert.deepEqual(android.match(/uses-permission [^>]*/g), ['uses-permission android:name="android.permission.INTERNET"/']);
  assert.match(android, /android:host="link"/);
  assert.match(android, /usesCleartextTraffic="false"/);
  const ios = made('ios/Info.plist');
  assert.match(ios, /<key>GameRelay<\/key><string>https:\/\/relay\.example\.org<\/string>/);
  assert.doesNotMatch(ios, /UsageDescription|NSAppTransportSecurity/);
  const words = JSON.parse(read('phone/words.json'));
  for (const code of CODES) for (const key of ['link', 'demo', 'linked']) assert.ok(words[code][key], `${code} ${key}`);
  assert.throws(() => prepare(['android'], { out, web: path.join(tempDir(t), 'w'), relay: 'http://relay.example.org' }), /https/);
  assert.match(manifest('<!-- network --> android:usesCleartextTraffic="false"', 'http://127.0.0.1:4891'), /usesCleartextTraffic="true"/);
});

test('the storage of both phones answers when it refuses, and the warning is written in every language', () => {
  assert.match(read('phone/android/app/src/main/java/app/shell/Vault.java'), /public synchronized boolean save/);
  assert.match(read('phone/ios/App/Vault.swift'), /return \(save\(.*\), nil\)[\s\S]*return status == errSecSuccess/);
  for (const code of CODES) assert.ok(JSON.parse(read(`web/i18n/phone/${code}.json`))['phone.notKept'], code);
});

test('the keys stay out of the backups of the system', () => {
  assert.match(read('phone/android/app/src/main/java/app/shell/Vault.java'), /getNoBackupFilesDir[\s\S]*AndroidKeyStore|AndroidKeyStore[\s\S]*getNoBackupFilesDir/);
  assert.match(read('phone/ios/App/Vault.swift'), /kSecAttrAccessibleWhenUnlockedThisDeviceOnly/);
});
