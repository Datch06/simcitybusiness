#!/usr/bin/env node
import { spawn } from 'node:child_process';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { APP_NAME, DEFAULT_PORT, dataDir } from '../src/config.js';
import { diskReason } from '../src/core/disk.js';
import { startGame } from '../src/game.js';
import { prepareDemo } from '../src/demo-setup.js';
import demo from '../src/engines/demo.js';
import { LOCALES, t } from '../src/i18n/index.js';
import { keyCommand } from '../src/key-command.js';
import { openSaveFile } from '../src/save-file.js';

const systemLocale = Intl.DateTimeFormat().resolvedOptions().locale.slice(0, 2);
let locale = LOCALES.includes(systemLocale) ? systemLocale : 'en';

function openBrowser(url) {
  const [command, args] = process.platform === 'darwin' ? ['open', [url]]
    : process.platform === 'win32' ? ['explorer.exe', [url]] : ['xdg-open', [url]];
  // The key is the business of the game alone, not of the programs it starts.
  const { ANTHROPIC_API_KEY: _, ...env } = process.env;
  // Failing to open a browser is harmless: the address is printed.
  spawn(command, args, { stdio: 'ignore', detached: true, env }).on('error', () => {}).unref();
}

// A company saved from the page that plays in the browser. It becomes the player's own, unless there is one already.
function openFile(file, dir) {
  try {
    console.log(t(locale, 'cli.open.done', { name: openSaveFile(file, dir) }));
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(t(locale, 'cli.open.missing', { file }));
    if (error.code === 'save_exists') throw new Error(t(locale, 'cli.open.exists', { dir }));
    throw error.code === 'bad_save' ? new Error(t(locale, 'cli.open.refused', { why: error.message })) : error;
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
    if (!LOCALES.includes(values.lang)) throw new Error(t(locale, 'cli.help'));
    locale = values.lang;
  }
  if (values.help) return console.log(t(locale, 'cli.help'));
  const opening = positionals[0] === 'open' && positionals.length === 2 && !values.forget ? positionals[1] : null;
  if (!opening && (positionals.length || values.forget)) {
    // A key typed after the command would stay in the shell history: it is never accepted there.
    if (positionals.length !== 1 || positionals[0] !== 'key') throw new Error(t(locale, 'cli.help'));
    return keyCommand({ dir: dataDir(values.data), forget: values.forget, locale });
  }

  const port = Number(values.port ?? DEFAULT_PORT);
  const speed = Number(values.speed ?? 1);
  if (!Number.isInteger(port) || port < 0 || port > 65535 || !(speed > 0)) throw new Error(t(locale, 'cli.help'));
  demo.configure({ speed });

  // The demo keeps its own folder, away from a real company.
  const base = dataDir(values.data);
  const dir = values.demo ? path.join(base, 'demo') : base;
  if (opening) openFile(opening, dir);
  const game = await startGame({
    dir,
    port,
    runner: { chiefDelayMs: 3000 / speed },
    prepare: values.demo ? (company) => prepareDemo(company, locale) : undefined,
  });
  console.log(t(locale, 'cli.ready', { app: APP_NAME, url: game.url }));
  const { repaired } = game.company;
  if (repaired) console.log(t(locale, 'cli.repaired', { n: repaired.lost, file: path.join(dir, repaired.copy) }));
  if (!values['no-open']) openBrowser(game.url);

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
  const disk = diskReason(error);
  console.error(`${APP_NAME}: ${disk ? t(locale, `cli.${disk}`) : error.message}`);
  process.exit(1);
});
