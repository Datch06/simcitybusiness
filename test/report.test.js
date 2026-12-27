// A work of the AI can be reported (Microsoft Store policy 11.16). Nothing of the work leaves with the report.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPOSITORY } from '../src/config.js';
import { ISSUES, reportAddress } from '../web/hud/report.js';
import { CODES } from '../web/languages.js';

const read = (file) => fs.readFileSync(path.join(fileURLToPath(new URL('..', import.meta.url)), file), 'utf8');

test('the report goes to the requests of the project, with nothing but words written ahead', () => {
  assert.equal(ISSUES, `${REPOSITORY}/issues/new`);
  const address = new URL(reportAddress());
  assert.deepEqual([...address.searchParams.keys()], ['title', 'body']);
  // Built from no argument: there is nothing of a work it could carry.
  assert.equal(reportAddress.length, 0);
});

test('the card of a real work offers it, a simulated one does not', () => {
  assert.match(read('web/hud/queue.js'), /engine !== 'api'\) \{\n {4}return \{ before: [^\n]*delivery\.simulated[^\n]*\};\n {2}\}[\s\S]*after: \[[^\]]*reportLine\(\)\]/);
  assert.match(read('web/hud/work.js'), /engine === 'api' && reportLine\(\)/);
  for (const code of CODES) {
    const words = JSON.parse(read(`web/i18n/${code}.json`));
    for (const key of ['report.link', 'report.public', 'report.subject', 'report.body']) assert.ok(words[key], `${code} ${key}`);
  }
});
