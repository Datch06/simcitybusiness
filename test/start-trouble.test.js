// What the two ways to start the game say when they cannot: the program with its window, and a start file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tempDir } from '../scripts/testing.js';
import { APP_NAME, DATA_ENV } from '../src/config.js';
import { foundCompany } from '../src/core/commands-world.js';
import { openCompany } from '../src/core/company.js';
import { t as said } from '../src/i18n/index.js';
import { DEMO_DIR } from '../src/key-command.js';
import { openSave, packSave } from '../src/save-file.js';
import { CODES } from '../web/languages.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/words.json'), 'utf8'));

// desktop/main.js on the stand-in for Electron, as in desktop.test.js.
function program(data, locale, load = '') {
  const hooks = `export const resolve = (name, context, next) => name === 'electron'
    ? { url: ${JSON.stringify(pathToFileURL(path.join(ROOT, 'scripts/fake-electron.js')).href)}, shortCircuit: true } : next(name, context);`;
  const register = `import { register } from 'node:module'; register(${JSON.stringify(`data:text/javascript,${encodeURIComponent(hooks)}`)});`;
  const run = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(register)}`, path.join(ROOT, 'scripts/play-desktop.js'), 'broken'], {
    encoding: 'utf8', timeout: 30000, env: { ...process.env, [DATA_ENV]: data, STAND_IN_LOCALE: locale, STAND_IN_LOAD: load },
  });
  const line = run.stdout.split('\n').find((each) => each.startsWith('SEEN '));
  assert.ok(line, `${run.status} ${run.stderr}\n${run.stdout}`);
  return JSON.parse(line.slice(5));
}

// What a double-click on a start file runs.
const startFile = (data, code) => spawnSync(process.execPath, [path.join(ROOT, 'bin/cli.js'), '--demo', '--no-open', '--port', '0', '--lang', code], {
  encoding: 'utf8', timeout: 20000, env: { ...process.env, [DATA_ENV]: data },
});

// The same words in every language, and none of them left in English. Processes are started for one language only:
// a whole set of them would slow the other tests past their patience.
function inEvery(key, params) {
  return CODES.map((code) => {
    if (code !== 'en') assert.notEqual(said(code, key, params), said('en', key, params), `${code} ${key}`);
    return [code, said(code, key, params)];
  }).filter(([code]) => code === 'fr');
}

test('a page that does not come is said without the address, which carries the secret', (t) => {
  for (const code of ['fr', 'pt-BR']) {
    const { errors, exit } = program(tempDir(t), code, 'fails');
    assert.equal(exit, 1);
    assert.doesNotMatch(errors[0].text, /[0-9a-f]{64}|enter\/|127\.0\.0\.1/, code);
    assert.equal(errors[0].text, words[code].noPage.replaceAll('{app}', APP_NAME).replace('{code}', 'ERR_FAILED'), code);
  }
});

test('a window closed before its page came is not a failure', (t) => {
  assert.deepEqual(program(tempDir(t), 'en', 'closed'), { errors: [], exit: null, windows: 1 });
});

// The journal of a company, with one line that a later version of the game would write.
function fromLater(dir) {
  const company = openCompany({ dir });
  foundCompany(company, { name: 'Later' });
  const { seq } = company.state;
  company.close();
  fs.rmSync(path.join(dir, 'snapshot.json'), { force: true });
  fs.appendFileSync(path.join(dir, 'events.jsonl'), `${JSON.stringify({ seq: seq + 1, at: new Date().toISOString(), type: 'thing.from.later', data: {} })}\n`);
}

test('a company of a later version is left as it is, and both ways to start say why', (t) => {
  for (const [code, text] of inEvery('cli.newer', { app: APP_NAME })) {
    const data = tempDir(t);
    const dir = path.join(data, DEMO_DIR);
    fromLater(dir);
    const journal = fs.readFileSync(path.join(dir, 'events.jsonl'), 'utf8');
    assert.equal(program(data, code).errors[0].text, text, code);
    assert.equal(startFile(data, code).stderr.trim(), `${APP_NAME}: ${text}`, code);
    assert.equal(fs.readFileSync(path.join(dir, 'events.jsonl'), 'utf8'), journal, 'not a letter changed');
  }
});

test('a saved company of a later version is called newer, not damaged', (t) => {
  const dir = tempDir(t);
  fromLater(dir);
  assert.throws(() => openSave(packSave(dir), tempDir(t)), (error) => error.details.reason === 'newer');
});

test('a start file run while the program is open says so in the language of the player', (t) => {
  const data = tempDir(t);
  const dir = path.join(data, DEMO_DIR);
  const company = openCompany({ dir });
  try {
    for (const [code, text] of inEvery('cli.locked', { app: APP_NAME, dir })) {
      const { status, stderr } = startFile(data, code);
      assert.equal(status, 1);
      assert.equal(stderr.trim(), `${APP_NAME}: ${text}`, code);
      assert.ok(stderr.includes(dir), code);
    }
  } finally {
    company.close();
  }
});

// Root writes where it likes, and Windows has no such rights.
const noRights = process.platform === 'win32' || process.getuid() === 0;

test('a folder the account may not write is said in the language of the player', { skip: noRights }, (t) => {
  const data = tempDir(t);
  fs.chmodSync(data, 0o500);
  try {
    for (const [code, text] of inEvery('cli.denied', { app: APP_NAME, path: path.join(data, 'page-secret') })) {
      assert.equal(startFile(data, code).stderr.trim(), `${APP_NAME}: ${text}`, code);
      assert.equal(program(data, code).errors[0].text, text, code);
    }
  } finally {
    fs.chmodSync(data, 0o700);
  }
});
