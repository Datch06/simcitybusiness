// The way to the privacy page: the page of the site in the language of the person, in every edition.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE } from '../src/config.js';
import { CODES, privacyPage } from '../web/languages.js';

const read = (file) => fs.readFileSync(path.join(fileURLToPath(new URL('..', import.meta.url)), file), 'utf8');

test('each language has its own privacy page, on the site', () => {
  const at = new URL('/', SITE).href;
  assert.deepEqual(CODES.map(privacyPage), ['privacy/', 'fr/privacy/', 'es/privacy/', 'de/privacy/', 'it/privacy/', 'pt-br/privacy/'].map((p) => at + p));
  assert.equal(privacyPage('xx'), `${at}privacy/`);
});

test('the settings and the phone link open it outside the window, with words of their own', () => {
  for (const file of ['web/hud/settings.js', 'phone/app.js']) assert.match(read(file), /href: privacyPage\([^)]*\), target: '_blank', rel: 'noopener noreferrer'/, file);
  for (const code of CODES) {
    assert.ok(JSON.parse(read(`web/i18n/${code}.json`))['settings.privacy'], code);
    assert.ok(JSON.parse(read(`web/i18n/phone/${code}.json`))['phone.privacy'], code);
  }
});
