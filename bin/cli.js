#!/usr/bin/env node
import { spawn } from 'node:child_process';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { APP_NAME, DEFAULT_PORT, dataDir } from '../src/config.js';
import { startGame } from '../src/game.js';
import { startTrouble } from '../src/start-trouble.js';
import { prepareDemo } from '../src/demo-setup.js';
import demo from '../src/engines/demo.js';
import { LOCALES, readTexts, t } from '../src/i18n/index.js';
import { findLanguage, languageOfSystem } from '../web/languages.js';
const help = () => t(locale, 'cli.help', { languages: LOCALES.join('|') });
import { DEMO_DIR, keyCommand } from '../src/key-command.js';
import { browserCommand, browserTarget } from '../src/open-browser.js';
import { openSaveFile } from '../src/save-file.js';

let locale = languageOfSystem(Intl.DateTimeFormat().resolvedOptions().locale);

function openBrowser(url) {
  const { command, args, env } = browserCommand(url);
  // Failing to open a browser is harmless: the address is printed.
  spawn(command, args, { stdio: 'ignore', detached: true, env }).on('error', () => {}).unref();
}

// Why a saved file is refused, in the words of the settings of the game.
function whyRefused({ message, details }) {
  const said = (code) => readTexts(new URL(`../web/i18n/${code}.json`, import.meta.url))?.[`keep.bad.${details?.reason}`];
  return (said(locale) ?? said('en'))?.replace('{file}', () => details.file) ?? message;
}

// A company saved from the page that plays in the browser. It becomes the player's own, unless there is one already.
function openFile(file, dir) {
  try {
    console.log(t(locale, 'cli.open.done', { name: openSaveFile(file, dir) }));
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(t(locale, 'cli.open.missing', { file }));
    if (error.code === 'save_exists') throw new Error(t(locale, 'cli.open.exists', { dir }));
    throw error.code === 'bad_save' ? new Error(t(locale, 'cli.open.refused', { why: whyRefused(error) })) : error;
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      forget: { type: 'boolean' },
      demo: { type: 'boolean' }, port: { type: 'string' }, data: { type: 'string' }, lang: { type: 'string' },
      speed: { type: 'string' }, 'no-open': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.lang) {
    const wanted = findLanguage(values.lang);
    if (!wanted) throw new Error(help());
    locale = wanted;
  }
  if (values.help) return console.log(help());
  const opening = positionals[0] === 'open' && positionals.length === 2 && !values.forget ? positionals[1] : null;
  if (!opening && (positionals.length || values.forget)) {
    // A key typed after the command would stay in the shell history: it is never accepted there.
    if (positionals.length !== 1 || positionals[0] !== 'key') throw new Error(help());
    return keyCommand({ dir: dataDir(values.data), forget: values.forget, locale });
  }

  const port = Number(values.port ?? DEFAULT_PORT);
  const speed = Number(values.speed ?? 1);
  if (!Number.isInteger(port) || port < 0 || port > 65535 || !(speed > 0)) throw new Error(help());
  demo.configure({ speed });

  // The demo keeps its own folder, away from a real company.
  const base = dataDir(values.data);
  const dir = values.demo ? path.join(base, DEMO_DIR) : base;
  if (opening) openFile(opening, dir);
  const game = await startGame({
    dir,
    doorDir: base,
    port,
    runner: { chiefDelayMs: 3000 / speed },
    prepare: values.demo ? (company) => prepareDemo(company, locale) : undefined,
  });
  console.log(t(locale, 'cli.ready', { app: APP_NAME, url: game.link }));
  const { repaired } = game.company;
  if (repaired) console.log(t(locale, 'cli.repaired', { n: repaired.lost, file: path.join(dir, repaired.copy) }));
  if (!values['no-open']) openBrowser(browserTarget(game));

  let closing = false;
  const shutdown = async () => {
    if (closing) return process.exit(1);
    closing = true;
    await game.close();
    console.log(t(locale, 'cli.stopped', { app: APP_NAME }));
    return process.exit(0);
  };
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, shutdown);
  return undefined;
}

main().catch((error) => {
  const said = error.code === 'locked' ? t(locale, 'cli.locked', { app: APP_NAME, dir: error.dir }) : startTrouble(locale, error);
  console.error(`${APP_NAME}: ${said ?? error.message}`);
  process.exit(1);
});
