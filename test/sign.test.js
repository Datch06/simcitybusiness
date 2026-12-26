// The signing of the programs, without any account: what is done with the variables, and what is never said.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildDesktop } from '../scripts/desktop.js';
import { innoSignTool, macSigning, signMac, signWindows, toSign, windowsSigning } from '../scripts/sign.js';
import { tempDir } from '../scripts/testing.js';

const MAC = { MAC_SIGN_IDENTITY: 'Developer ID Application: Someone (ABCDE12345)' };
const NOTARY = { MAC_NOTARY_KEY: 'the-p8-text', MAC_NOTARY_KEY_ID: 'KEYID', MAC_NOTARY_ISSUER: 'issuer' };
const CERTIFICATE = { MAC_CERTIFICATE_P12: Buffer.from('p12').toString('base64'), MAC_CERTIFICATE_PASSWORD: 'p12-password' };
const AZURE = { AZURE_SIGN_ENDPOINT: 'https://weu.codesigning.azure.net', AZURE_SIGN_ACCOUNT: 'account', AZURE_SIGN_PROFILE: 'profile', AZURE_SIGN_DLIB: 'C:\\tools\\Dlib.dll' };

test('empty variables change nothing', () => {
  const empty = Object.fromEntries(Object.keys({ ...MAC, ...NOTARY, ...CERTIFICATE, ...AZURE }).map((name) => [name, '']));
  for (const env of [{}, empty]) {
    assert.equal(macSigning(env), null);
    assert.equal(windowsSigning(env), null);
  }
});

test('half of what is needed stops before anything is downloaded, and says no value', async () => {
  const download = async () => assert.fail('downloaded');
  for (const [platform, system, env, missing] of [
    ['darwin', 'mac-arm64', { ...MAC, MAC_NOTARY_KEY: 'the-p8-text' }, /MAC_NOTARY_KEY_ID, MAC_NOTARY_ISSUER/],
    ['darwin', 'mac-arm64', NOTARY, /MAC_SIGN_IDENTITY/],
    ['win32', 'windows-x64', { AZURE_SIGN_ACCOUNT: 'account' }, /AZURE_SIGN_ENDPOINT/],
  ]) {
    await assert.rejects(buildDesktop(system, { platform, env, download }), (error) => {
      assert.match(error.message, missing);
      assert.doesNotMatch(error.message, /the-p8-text/);
      return true;
    });
  }
});

// A program of the Mac as Electron lays it out, with a few bytes where the real ones are.
function bundle(t) {
  const app = path.join(tempDir(t), 'Game.app');
  const program = Buffer.from('cffaedfe00000000', 'hex');
  const put = (file, data = program) => {
    fs.mkdirSync(path.dirname(path.join(app, file)), { recursive: true });
    fs.writeFileSync(path.join(app, file), data);
  };
  put('Contents/MacOS/Game');
  put('Contents/Resources/app/notes.txt', Buffer.from('text'));
  put('Contents/Frameworks/Game Helper.app/Contents/MacOS/Game Helper');
  put('Contents/Frameworks/Electron Framework.framework/Versions/A/Electron Framework');
  put('Contents/Frameworks/Electron Framework.framework/Versions/A/Libraries/libffmpeg.dylib');
  put('Contents/Frameworks/Electron Framework.framework/Versions/A/Helpers/chrome_crashpad_handler');
  return app;
}

test('everything inside is signed before what holds it', (t) => {
  const app = bundle(t);
  const order = toSign(app).map((file) => path.relative(app, file).replaceAll('\\', '/'));
  assert.deepEqual([...order].sort(), [
    '', 'Contents/Frameworks/Electron Framework.framework', 'Contents/Frameworks/Electron Framework.framework/Versions/A/Helpers/chrome_crashpad_handler',
    'Contents/Frameworks/Electron Framework.framework/Versions/A/Libraries/libffmpeg.dylib', 'Contents/Frameworks/Game Helper.app',
  ]);
  for (const [i, file] of order.entries()) {
    assert.ok(!order.slice(i + 1).some((later) => later.startsWith(`${file}/`)), `${file} before what it holds`);
  }
  assert.equal(order.at(-1), '');
});

// Stands in for codesign, security and xcrun.
function recorder(status = 'Accepted') {
  const done = [];
  const run = (command, args) => {
    done.push([command, ...args]);
    if (args[0] === 'list-keychains') return '    "login.keychain-db"\n';
    return args[0] === 'notarytool' ? JSON.stringify({ status, id: 'submission' }) : '';
  };
  return { done, run };
}

test('a Mac: hardened, the one right for the programs alone, then Apple, then the ticket', (t) => {
  const app = bundle(t);
  const work = tempDir(t);
  const { done, run } = recorder();
  const image = path.join(work, 'game.dmg');
  assert.equal(signMac(macSigning({ ...MAC, ...NOTARY, ...CERTIFICATE }), app, work, () => image, run), image);
  const signed = done.filter((call) => call[0] === 'codesign' && call.includes('--sign'));
  assert.equal(signed.length, toSign(app).length + 1);
  for (const call of signed) {
    const target = call.at(-1);
    assert.equal(call.includes('runtime'), target !== image, target);
    assert.equal(call.includes('--entitlements'), target.endsWith('.app'), target);
    assert.ok(call.includes('--keychain') && call.includes('--timestamp') && !call.includes('--deep'), target);
  }
  const words = done.map((call) => `${call[0]} ${call[1]}`);
  assert.ok(words.indexOf('xcrun notarytool') < words.indexOf('xcrun stapler'));
  // The keychains of the machine are put back, and nothing secret is left on the disk.
  assert.deepEqual(done.at(-2), ['security', 'list-keychains', '-d', 'user', '-s', 'login.keychain-db']);
  assert.equal(done.at(-1)[1], 'delete-keychain');
  assert.deepEqual(fs.readdirSync(work), []);
});

test('a refusal of Apple stops everything, and the key is taken back', (t) => {
  const work = tempDir(t);
  const { done, run } = recorder('Invalid');
  assert.throws(() => signMac(macSigning({ ...MAC, ...NOTARY }), bundle(t), work, () => path.join(work, 'game.dmg'), run), /Invalid/);
  assert.ok(!done.some((call) => call[1] === 'stapler'));
  assert.deepEqual(fs.readdirSync(work), []);
});

test('the one right asked of a Mac', () => {
  const rights = fs.readFileSync(new URL('../desktop/entitlements.mac.plist', import.meta.url), 'utf8');
  assert.deepEqual([...rights.matchAll(/<key>(.*)<\/key>/g)].map((found) => found[1]), ['com.apple.security.cs.allow-jit']);
});

test('a tool that fails says its name, never what it was given', (t) => {
  assert.throws(() => signWindows(windowsSigning(AZURE), '/no/such/signtool', 'file.exe', tempDir(t)), { message: 'signtool sign failed.' });
});

test('Windows: Azure Artifact Signing, for the program, the installer and what removes it', (t) => {
  const work = tempDir(t);
  const { done, run } = recorder();
  signWindows(windowsSigning(AZURE), 'C:\\kit\\signtool.exe', 'game.exe', work, run);
  assert.deepEqual(done[0].slice(0, 4), ['C:\\kit\\signtool.exe', 'sign', '/fd', 'SHA256']);
  assert.equal(done[0].at(-1), 'game.exe');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(work, 'signing.json'), 'utf8')), {
    Endpoint: AZURE.AZURE_SIGN_ENDPOINT, CodeSigningAccountName: 'account', CertificateProfileName: 'profile',
  });
  const inno = innoSignTool(windowsSigning(AZURE), 'C:\\Program Files\\signtool.exe', work);
  assert.ok(inno.startsWith('$qC:\\Program Files\\signtool.exe$q sign /fd SHA256 /tr $qhttp://'), inno);
  assert.ok(inno.endsWith('$q $f') && !inno.includes('"'), inno);
  assert.match(fs.readFileSync(new URL('../desktop/installer.iss', import.meta.url), 'utf8').replace(/\r/g, ''), /#ifdef Sign\n(;.*\n)?SignTool=game\n#endif/);
});
