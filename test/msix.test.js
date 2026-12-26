// The package of the Microsoft Store, without Windows: its paper, its pictures, and what is asked of the tools.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildDesktop } from '../scripts/desktop.js';
import { LOGOS, identity, makeMsix, manifest, storeVersion } from '../scripts/msix.js';
import { tempDir } from '../scripts/testing.js';
import { APP_NAME, VERSION } from '../src/config.js';
import { CODES } from '../web/languages.js';

const GIVEN = { MSIX_IDENTITY_NAME: '12345Someone.Game', MSIX_PUBLISHER: 'CN=0000-1111', MSIX_PUBLISHER_NAME: 'Some & "One"' };

test('the identity is the one Microsoft gave, or a stand-in that says so', () => {
  assert.deepEqual(identity(GIVEN), { name: '12345Someone.Game', publisher: 'CN=0000-1111', publisherName: 'Some & "One"', standIn: false });
  assert.equal(identity({}).standIn, true);
  assert.throws(() => identity({ MSIX_PUBLISHER: 'CN=x' }), /MSIX_IDENTITY_NAME, MSIX_PUBLISHER_NAME/);
});

test('versions for the Store: the first number above 0, the last 0, always going up', () => {
  const four = (...numbers) => numbers.join('.');
  assert.deepEqual(['0.1.0', '0.2.3', '1.0.0'].map(storeVersion), [four(1, 1, 0, 0), four(1, 2, 3, 0), four(2, 0, 0, 0)]);
});

test('the paper of the package', () => {
  const paper = manifest(identity(GIVEN), false);
  assert.match(paper, /<Identity Name="12345Someone\.Game" Publisher="CN=0000-1111" Version="[1-9]\d*\.\d+\.\d+\.0" ProcessorArchitecture="x64" \/>/);
  assert.ok(paper.includes('<PublisherDisplayName>Some &#38; &#34;One&#34;</PublisherDisplayName>'));
  assert.ok(paper.includes(`Executable="${APP_NAME}.exe"`) && paper.includes('Name="runFullTrust"'));
  assert.equal(paper.match(/<Resource Language="/g).length, CODES.length);
  for (const logo of Object.keys(LOGOS)) assert.ok(paper.includes(`Assets\\${logo}`), logo);
  assert.match(manifest(identity({}), true), /ProcessorArchitecture="arm64"/);
});

test('the pictures are made, then the package', (t) => {
  const folder = tempDir(t);
  const done = [];
  const made = makeMsix(folder, path.join(folder, `Game-${VERSION}`), {
    icon: "a player's/icon.png", arm: false, who: identity({}), env: {}, run: (...call) => done.push(call), tool: (name) => name,
  });
  assert.equal(made, path.join(folder, `Game-${VERSION}.msix`));
  assert.equal(done[0][0], 'powershell.exe');
  assert.ok(done[0][1].at(-1).includes("a player''s/icon.png"), 'an apostrophe does not break the script');
  assert.deepEqual(done[1], ['makeappx.exe', ['pack', '/o', '/d', folder, '/p', made]]);
  assert.ok(fs.existsSync(path.join(folder, 'AppxManifest.xml')));
});

test('a Mac has no package of the Store', async () => {
  const download = async () => assert.fail('downloaded');
  await assert.rejects(buildDesktop('mac-arm64', { platform: 'darwin', env: {}, msix: true, download }), /Windows only/);
});
