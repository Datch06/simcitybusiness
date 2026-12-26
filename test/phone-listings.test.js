// The texts of the two shops: every language of the game, within what each shop takes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { APP_NAME } from '../src/config.js';
import { CODES } from '../web/languages.js';

const read = (file) => fs.readFileSync(new URL(`../phone/store/${file}`, import.meta.url), 'utf8');

test('each language has its listing and its page of privacy, within the limits of the shops', () => {
  for (const code of CODES) {
    // The name is written in src/config.js alone: {app} stands for it.
    const { play, apple } = JSON.parse(read(`listings/${code}.json`).replaceAll('{app}', APP_NAME));
    for (const [text, most] of [[play.title, 30], [play.shortDescription, 80], [play.fullDescription, 4000],
      [apple.name, 30], [apple.subtitle, 30], [apple.promotionalText, 170], [apple.description, 4000]]) {
      assert.ok(text.length > 0 && text.length <= most, `${code}: ${text.length} over ${most}: ${text.slice(0, 40)}`);
      assert.doesNotMatch(text, /[\u2013\u2014]/, code);
    }
    assert.ok(Buffer.byteLength(apple.keywords) <= 100, `${code}: ${Buffer.byteLength(apple.keywords)} bytes of keywords`);
    assert.equal(play.title, APP_NAME);
    // App Store review 2.2 takes no demonstration and no trial.
    assert.doesNotMatch(Object.values(apple).join(' '), /\b(demo|démo|démonstration|demostración|demonstração|dimostrazione|trial|beta|try|essaie|essai|prueba|probiere|prova|experimente|teste)\b|Testversion/i, code);
    assert.ok(read(`privacy/${code}.md`).includes('https://'), code);
  }
});
