#!/usr/bin/env node
// Starts the demo from an unpacked package, by its start file, and asks for the page: node scripts/check-package.js <folder>
// The computer's Node.js is hidden from that start file, so only the one in runtime/ can answer.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const windows = process.platform === 'win32';
const START = { darwin: 'Start on Mac.command', win32: 'Start on Windows.bat' }[process.platform] ?? 'start.sh';

function launch(folder, stand) {
  // Stand-ins that fail, ahead of everything: for "node", and for what would open a browser.
  if (windows) fs.writeFileSync(path.join(stand, 'node.cmd'), '@exit /b 1\r\n');
  else for (const name of ['node', 'open', 'xdg-open']) fs.writeFileSync(path.join(stand, name), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toUpperCase() !== 'PATH'));
  env.PATH = windows ? `${stand};${path.join(process.env.SystemRoot, 'System32')}` : `${stand}:/usr/bin:/bin`;
  // A home of its own: the check never touches a real company.
  Object.assign(env, { HOME: stand, USERPROFILE: stand });
  const file = path.resolve(folder, START);
  const options = { cwd: stand, env, stdio: ['ignore', 'pipe', 'pipe'], detached: !windows };
  return windows
    ? spawn('cmd.exe', ['/d', '/s', '/c', `""${file}""`], { ...options, windowsVerbatimArguments: true })
    : spawn(file, [], options);
}

function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null || !child.pid) return Promise.resolve();
  // "close", not "exit": on Windows the game still holds its program until it is gone too.
  const gone = new Promise((resolve) => child.once('close', resolve));
  // The whole family: on Windows the game is a child of cmd.exe.
  if (windows) spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f']);
  else process.kill(-child.pid, 'SIGKILL');
  return gone;
}

export async function checkPackage(folder, { timeout = 60000 } = {}) {
  const stand = fs.mkdtempSync(path.join(os.tmpdir(), 'package-check-'));
  const child = launch(folder, stand);
  let said = '';
  let timer;
  try {
    const link = await new Promise((resolve, reject) => {
      const fail = (why) => reject(new Error(`${why}\n${said}`));
      const hear = (chunk) => {
        said += chunk;
        // The whole address, the secret of the page included: the line is read to its end.
        const address = /http:\/\/127\.0\.0\.1:\d+\/enter\/[0-9a-f]+(?=\r?\n)/.exec(said);
        if (address) resolve(address[0]);
      };
      child.stdout.setEncoding('utf8').on('data', hear);
      child.stderr.setEncoding('utf8').on('data', hear);
      child.on('error', (error) => fail(error.message));
      child.on('close', (code) => fail(`The app stopped (${code}) before giving its address.`));
      timer = setTimeout(() => fail('The app gave no address in time.'), timeout);
    });
    // In as a browser does it: the address gives the key its page sends back. Only the bare address is ever said.
    const url = new URL('/', link).href;
    const entry = await fetch(link, { redirect: 'manual', signal: AbortSignal.timeout(timeout) });
    const [, header, key] = /localStorage\.setItem\("([^"]+)","([0-9a-f]+)"\)/.exec(await entry.text()) ?? [];
    if (!key) throw new Error(`The address of ${url} let nobody in: ${entry.status}`);
    const headers = { [header]: key };
    const page = await fetch(url, { headers, signal: AbortSignal.timeout(timeout) });
    const html = await page.text();
    if (page.status !== 200 || !html.includes('<title>')) throw new Error(`No page at ${url}: ${page.status}`);
    const { keyCommand } = await (await fetch(`${url}api/options`, { headers, signal: AbortSignal.timeout(timeout) })).json();
    return { url, keyCommand };
  } finally {
    clearTimeout(timer);
    await stop(child);
    fs.rmSync(stand, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1] ?? '')).href) {
  try {
    const { url, keyCommand } = await checkPackage(process.argv[2] ?? '');
    // With no computer Node.js, the command the game shows has to name the one it carries.
    if (!keyCommand.includes('runtime')) throw new Error(`The app shows a command without its own Node.js: ${keyCommand}`);
    console.log(`The demo answered at ${url}, started from the package.`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
