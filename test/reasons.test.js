import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PAUSES } from '../src/core/runner.js';

const root = new URL('../', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, root), 'utf8');
const sources = fs.readdirSync(new URL('src/', root), { recursive: true })
  .filter((f) => f.endsWith('.js')).map((f) => read(`src/${f}`));
const PATTERNS = [/\bfailed\('(\w+)'/g, /\breason: '(\w+)'/g, /\bfail\((?:\w+(?:\.id)?, )?'(\w+)'/g, /\? '(budget_mission)'/g, /: '(budget_day)'/g, /\? '(no_answer)'/g, /new ApiError\('(\w+)'/g,
  /mission\.failed', \{[^\n]*error: '(\w+)'/g, /\? error\.code : '(\w+)', waitMs/g];

function reasons() {
  const found = new Set();
  for (const source of sources) for (const p of PATTERNS) for (const m of source.matchAll(p)) found.add(m[1]);
  // The client turns an HTTP status into a code.
  const codeFor = /function codeFor[\s\S]*?\n}/.exec(read('src/engines/api/client.js'))[0];
  for (const [line] of codeFor.matchAll(/return [^;]+;/g)) for (const m of line.matchAll(/'(\w+)'/g)) found.add(m[1]);
  // These two are thrown, and the runner keeps their code.
  for (const file of ['src/core/delivery.js', 'src/engines/index.js']) {
    for (const m of read(file).matchAll(/GameError\('(\w+)'/g)) found.add(m[1]);
  }
  return found;
}

test('every reason a mission can fail for has a sentence in both languages', () => {
  const found = reasons();
  for (const known of ['key_missing', 'key_unsafe', 'key_invalid', 'key_refused', 'no_credit', 'budget_mission', 'budget_day', 'no_answer', 'rate_limited',
    'overloaded', 'api_error', 'network', 'bad_request', 'model_unavailable', 'too_long', 'refused', 'truncated',
    'too_many_steps', 'no_delivery', 'empty_delivery', 'engine_error', 'files_gone']) {
    assert.ok(found.has(known), `the scan no longer sees ${known}`);
  }
  for (const locale of ['en', 'fr']) {
    const table = JSON.parse(read(`web/i18n/${locale}.json`));
    // "budget" is only met in older journals.
    for (const reason of [...found, 'budget', 'other']) assert.ok(table[`fail.${reason}`], `${locale}: fail.${reason}`);
  }
});

test('everything that pauses real work is told in both languages, and nothing else is', () => {
  for (const locale of ['en', 'fr']) {
    const table = JSON.parse(read(`web/i18n/${locale}.json`));
    const told = Object.keys(table).filter((k) => k.startsWith('pause.why.')).map((k) => k.slice('pause.why.'.length));
    assert.deepEqual(told.sort(), [...PAUSES].sort(), locale);
  }
});
