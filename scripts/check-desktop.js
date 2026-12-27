#!/usr/bin/env node
// Installs what scripts/desktop.js made, as a player does, starts it, asks for the page, and takes pictures of the screen:
// node scripts/check-desktop.js <installer, disk image or .deb> <folder for the pictures>
// On Linux, under a virtual screen (xvfb-run): the tar.gz next to the .deb is tried too, and sudo is asked.
// For a computer that is thrown away afterwards, such as those of GitHub: it installs, and it opens windows.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { APP_NAME, DEFAULT_PORT, SLUG, VERSION, dataDir } from '../src/config.js';
import { DEMO_DIR } from '../src/key-command.js';

const windows = process.platform === 'win32';
const linux = process.platform === 'linux';
const company = path.join(dataDir(), DEMO_DIR);
const [file, pictures] = process.argv.slice(2);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const say = (line) => console.log(line);
const check = (what, right) => {
  if (!right) throw new Error(`Not so: ${what}`);
  say(`ok   ${what}`);
};
const powershell = (script) => execFileSync('powershell.exe', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).trim();

function picture(name) {
  const to = path.resolve(pictures, `${name}.png`);
  if (linux) return spawnSync('import', ['-window', 'root', to]);
  if (!windows) return spawnSync('screencapture', ['-x', to]);
  return powershell(`Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
    $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
    $i.Save('${to.replaceAll("'", "''")}')`);
}

const address = `http://127.0.0.1:${DEFAULT_PORT}/`;
// Only its owner gets in (src/server/door.js): with the secret of their folder, exchanged for a key sent in a header.
let signed = {};
const ask = (where = '') => fetch(`${address}${where}`, { redirect: 'manual', headers: signed, signal: AbortSignal.timeout(5000) });
async function enter() {
  const given = await ask(`enter/${fs.readFileSync(path.join(dataDir(), 'page-secret'), 'utf8')}`);
  const [, header, key] = /localStorage\.setItem\("([^"]+)","([0-9a-f]+)"\)/.exec(await given.text());
  signed = { [header]: key };
}

async function until(right, seconds, what) {
  for (let left = seconds * 4; left > 0; left -= 1) {
    if (await Promise.resolve().then(right).catch(() => false)) return;
    await wait(250);
  }
  throw new Error(`Too long: ${what}`);
}

async function played(begun, name = 'the-game') {
  // As a browser that was never let in.
  signed = {};
  await until(async () => (await ask('api/state')).status === 401, 60, 'the app answers, and lets nobody in');
  say(`ok   the app answers ${((Date.now() - begun) / 1000).toFixed(1)} s after the double-click`);
  await enter();
  const html = await (await ask()).text();
  check('its page is served', html.includes('<title>'));
  const options = await (await ask('api/options')).json();
  check('no command to type is shown', options.keyCommand === null);
  await wait(12000);
  picture(name);
}

async function onWindows() {
  const home = path.join(process.env.LOCALAPPDATA, 'Programs', APP_NAME);
  const program = path.join(home, `${APP_NAME}.exe`);
  const seen = spawn(path.resolve(file), ['/LANG=fr'], { stdio: 'ignore' });
  await wait(6000);
  picture('the-installer');
  spawnSync('taskkill', ['/pid', String(seen.pid), '/t', '/f']);
  const install = (log) => execFileSync(path.resolve(file), ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/LANG=fr', '/TASKS=desktopicon', `/LOG=${path.resolve(pictures, log)}`]);
  install('installer.txt');
  check('installed for this person, with no administrator', fs.existsSync(program));
  const [menu, desktop] = powershell("[Environment]::GetFolderPath('Programs'); [Environment]::GetFolderPath('Desktop')").split(/\r?\n/);
  const links = [menu, desktop].map((where) => path.join(where, `${APP_NAME}.lnk`));
  check('in the start menu and on the desktop', links.every((link) => fs.existsSync(link)));
  say(`     signature: ${powershell(`(Get-AuthenticodeSignature '${program}').Status`)}`);
  check('it says its version', powershell(`(Get-Item '${program}').VersionInfo.ProductVersion`).startsWith(VERSION));
  // Started by its link, then closed as with the cross.
  const playOnce = async () => {
    const begun = Date.now();
    powershell(`Start-Process '${links[1]}'`);
    await played(begun);
    spawnSync('taskkill', ['/im', `${APP_NAME}.exe`]);
    await until(() => ask().then(() => false, () => true), 20, 'the app stops');
    await until(() => !powershell(`(Get-Process | Where-Object ProcessName -eq '${APP_NAME}').Count`).replace('0', ''), 20, 'nothing keeps running');
  };
  await playOnce();
  const before = journal();
  // Installed again over itself, as a newer version is over an older one, with a file the older one would have left.
  const left = path.join(home, 'resources', 'app', 'from-an-older-version.txt');
  fs.writeFileSync(left, '');
  install('installer-again.txt');
  check('nothing of the older app is left', !fs.existsSync(left));
  await playOnce();
  kept(before);
  shut(program);
  execFileSync(path.join(home, 'unins000.exe'), ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART']);
  await until(() => !fs.existsSync(program) && links.every((link) => !fs.existsSync(link)), 30, 'everything is removed');
  check('removed, with its two links', true);
}

// Finder may write the names of the icons in white when the Mac is dark: the second picture of the disk shows it.
async function inTheDark(where) {
  const quietly = (command, ...args) => spawnSync(command, args, { encoding: 'utf8', timeout: 30000 });
  const dark = (on) => {
    const asked = quietly('osascript', '-e', `tell application "System Events" to tell appearance preferences to set dark mode to ${on}`);
    if (asked.status !== 0) {
      say(`     System Events did not change the appearance: ${asked.stderr?.trim() || asked.signal}`);
      if (on) quietly('defaults', 'write', '-g', 'AppleInterfaceStyle', 'Dark');
      else quietly('defaults', 'delete', '-g', 'AppleInterfaceStyle');
    }
  };
  // Finder is started again, so that its window is drawn anew.
  const shownAgain = async () => {
    quietly('killall', 'Finder');
    await wait(5000);
    quietly('open', where);
    await wait(5000);
  };
  dark(true);
  await shownAgain();
  say(`     appearance for the second picture of the disk: ${quietly('defaults', 'read', '-g', 'AppleInterfaceStyle').stdout?.trim() || 'Light'}`);
  picture('the-disk-dark');
  dark(false);
  await shownAgain();
}

async function onMac() {
  const bundle = `/Applications/${APP_NAME}.app`;
  // As a player who drags the program to Applications, and says "Replace" when one is there.
  const install = async (shown) => {
    const where = execFileSync('hdiutil', ['attach', '-nobrowse', '-readonly', file], { encoding: 'utf8' }).match(/\/Volumes\/.*/)[0];
    try {
      if (shown) {
        spawnSync('open', [where]);
        await wait(4000);
        picture('the-disk');
        // Only on a machine of GitHub: the look of a person's own Mac is never touched.
        if (process.env.GITHUB_ACTIONS === 'true') await inTheDark(where);
      }
      fs.rmSync(bundle, { recursive: true, force: true });
      execFileSync('ditto', [path.join(where, `${APP_NAME}.app`), bundle]);
    } finally {
      spawnSync('hdiutil', ['detach', where, '-force']);
    }
  };
  await install(true);
  check('it says its version', execFileSync('plutil', ['-extract', 'CFBundleShortVersionString', 'raw', path.join(bundle, 'Contents/Info.plist')], { encoding: 'utf8' }).trim() === VERSION);
  const judged = spawnSync('spctl', ['--assess', '--type', 'execute', '-v', bundle], { encoding: 'utf8' });
  say(`     what macOS thinks of it: ${judged.stderr.trim()}`);
  const playOnce = async () => {
    const begun = Date.now();
    const opened = spawnSync('open', [bundle], { encoding: 'utf8' });
    if (opened.status) {
      // Why, in the words of the program itself.
      const alone = spawnSync(path.join(bundle, 'Contents/MacOS', APP_NAME), [], { encoding: 'utf8', timeout: 8000 });
      throw new Error(`The Mac did not open it: ${opened.stderr}\n${alone.signal ?? alone.status}\n${alone.stderr}`);
    }
    await played(begun);
    spawnSync('pkill', ['-TERM', '-f', `${bundle}/Contents/MacOS/${APP_NAME}`]);
    await until(() => ask().then(() => false, () => true), 20, 'the app stops');
    await until(() => spawnSync('pgrep', ['-f', `${bundle}/Contents/MacOS/${APP_NAME}`]).status === 1, 20, 'nothing keeps running');
  };
  await playOnce();
  const before = journal();
  await install(false);
  await playOnce();
  kept(before);
  shut(path.join(bundle, 'Contents/MacOS', APP_NAME));
  // Last, as if a browser had brought it: the warning a player sees.
  execFileSync('xattr', ['-w', 'com.apple.quarantine', '0083;00000000;Safari;', bundle]);
  spawnSync('open', [bundle], { timeout: 5000 });
  await wait(6000);
  picture('the-warning');
}

// What happened in the company so far, once the game is closed.
const journal = () => fs.readFileSync(path.join(company, 'events.jsonl'));
const kept = (before) => check('the company is the same after installing over it', before.length > 0 && journal().subarray(0, before.length).equals(before));

const sudo = (...args) => execFileSync('sudo', args, { stdio: 'inherit' });
const output = (command, args) => execFileSync(command, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
// "1" on a recent Ubuntu: a program may not make its own sandbox there without a right given by an administrator.
const RESTRICTION = '/proc/sys/kernel/apparmor_restrict_unprivileged_userns';
const restriction = () => (fs.existsSync(RESTRICTION) ? fs.readFileSync(RESTRICTION, 'utf8').trim() : 'none');
const FRENCH = { ...process.env, LANG: 'fr_FR.UTF-8', LC_ALL: 'fr_FR.UTF-8' };

// What runs of the program of this folder, its helpers included.
const processes = (folder) => fs.readdirSync('/proc').filter((pid) => /^\d+$/.test(pid)).flatMap((pid) => {
  try {
    const args = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').split(/[\0 ]/);
    // Some helpers of the engine name themselves by the link the system gives to their own program.
    const helper = args[0] === '/proc/self/exe' && args.some((arg) => arg.startsWith('--type='));
    if (!args[0].startsWith(folder) && !helper) return [];
    return [{ args, status: fs.readFileSync(`/proc/${pid}/status`, 'utf8') }];
  } catch {
    return [];
  }
});

// Starts it, plays, looks at its sandbox, and closes it.
async function playedOnLinux(command, folder, name) {
  const log = fs.openSync(path.join(pictures, `${name}.txt`), 'w');
  const begun = Date.now();
  const child = spawn(command, [], { stdio: ['ignore', log, log], env: FRENCH });
  await played(begun, name);
  const running = processes(folder);
  const pages = running.filter(({ args }) => args.includes('--type=renderer'));
  const main = running.filter(({ args }) => !args.some((arg) => arg.startsWith('--type=')));
  check('neither the program nor its page was started with the sandbox switched off',
    [...main, ...pages].every(({ args }) => !args.includes('--no-sandbox')));
  // 2: the calls to the system are filtered.
  check('the page runs inside the sandbox of the engine', pages.length > 0 && pages.every(({ status }) => /^Seccomp:\s+2$/m.test(status)));
  // What the desktop matches with the menu entry, to show its icon on the window.
  const windows = output('xwininfo', ['-root', '-tree']).split('\n').filter((line) => line.toLowerCase().includes(APP_NAME.toLowerCase()));
  say(`${windows.some((line) => line.includes(`"${APP_NAME}")`)) ? 'ok  ' : '??  '} class of the window, as in the menu entry:\n${windows.join('\n')}`);
  child.kill('SIGTERM');
  await until(() => ask().then(() => false, () => true), 20, 'the app stops');
  await until(() => processes(folder).length === 0, 20, 'nothing keeps running');
}

// The libraries the files of the engine are linked with that no package named in Depends would bring.
function notBrought(home) {
  const installed = (name) => spawnSync('dpkg-query', ['-W', '-f=${Status}', name], { encoding: 'utf8' }).stdout.includes('ok installed');
  const named = output('dpkg-query', ['-W', '-f=${Depends}', SLUG]).split(/[,|]/).map((name) => name.trim()).filter(installed);
  const brought = new Set(output('apt-cache', ['depends', '--recurse', '--no-recommends', '--no-suggests', '--no-conflicts',
    '--no-breaks', '--no-replaces', '--no-enhances', ...named]).split('\n').filter((line) => /^\w/.test(line)).map((line) => line.split(':')[0].trim()));
  // The same file may be known by its path with or without "/usr".
  const owner = (file) => [file, fs.realpathSync(file)].flatMap((at) => [at, at.replace(/^\/usr\//, '/'), `/usr${at}`])
    .map((at) => spawnSync('dpkg', ['-S', at], { encoding: 'utf8' })).find((found) => found.status === 0)?.stdout.split(':')[0];
  const missing = new Set();
  const programs = fs.readdirSync(home).map((name) => path.join(home, name))
    .filter((at) => fs.statSync(at).isFile() && fs.readFileSync(at).subarray(0, 4).toString('latin1') === '\x7fELF');
  for (const program of programs) {
    const linked = spawnSync('ldd', [program], { encoding: 'utf8' }).stdout;
    for (const [, library] of output('readelf', ['-d', program]).matchAll(/\(NEEDED\).*\[(.+)\]/g)) {
      const at = linked.split('\n').map((line) => line.trim().split(' ')).find((words) => words[0] === library)?.[2];
      // The loader of the system itself has no arrow, and comes with the C library.
      if (library.startsWith('ld-linux') || at?.startsWith(`${home}/`)) continue;
      const from = at?.startsWith('/') ? owner(at) : undefined;
      if (!from || !brought.has(from)) missing.add(`${library} (${from ?? 'no package found'})`);
    }
  }
  return [...missing];
}

// The tar.gz, as a player with no administrator: the menu entry, then the start, and what it says when the system refuses.
async function fromTheArchive(archive) {
  const where = fs.mkdtempSync(path.join(os.tmpdir(), 'unpacked-'));
  execFileSync('tar', ['-xzf', archive, '-C', where]);
  const folder = path.join(where, fs.readdirSync(where)[0]);
  const share = path.join(where, 'share');
  const menu = (...args) => execFileSync(path.join(folder, 'add-to-menu.sh'), args, { stdio: 'inherit', env: { ...FRENCH, XDG_DATA_HOME: share, DISPLAY: '' } });
  const entry = path.join(share, 'applications', `${SLUG}.desktop`);
  menu();
  execFileSync('desktop-file-validate', [entry], { stdio: 'inherit' });
  check('the menu entry of the tar.gz is added', fs.existsSync(entry));
  menu('--remove');
  check('and taken out again', !fs.existsSync(entry));

  const start = path.join(folder, 'start.sh');
  const helper = path.join(folder, 'program', 'chrome-sandbox');
  if (restriction() === '1') {
    const said = path.join(pictures, 'the-refusal.txt');
    const log = fs.openSync(said, 'w');
    // In a group of its own: the window with the words, when there is one, has to be closed with it.
    const child = spawn(start, [], { detached: true, stdio: ['ignore', log, log], env: FRENCH });
    await until(() => fs.readFileSync(said, 'utf8').includes('sudo chmod 4755'), 60, 'the tar.gz says what to do');
    await wait(3000);
    picture('the-refusal');
    try { process.kill(-child.pid); } catch { /* it has ended by itself: no window could be shown */ }
    check('refused rather than run without its sandbox, with what to do', await ask().then(() => false, () => true));
    // The two lines it gives.
    sudo('chown', 'root:root', helper);
    sudo('chmod', '4755', helper);
  } else say('??   this system lets the sandbox be made: the refusal of the tar.gz is not tried');
  await playedOnLinux(start, `${folder}/program/`, 'the-game-from-the-archive');
  sudo('rm', '-rf', where);
}

async function onLinux() {
  const home = `/opt/${SLUG}`;
  const program = `${home}/${SLUG}`;
  const entry = `/usr/share/applications/${SLUG}.desktop`;
  const icon = `/usr/share/pixmaps/${SLUG}.png`;
  say(`     kernel.apparmor_restrict_unprivileged_userns: ${restriction()}`);
  sudo('apt-get', 'install', '-y', '--no-install-recommends', path.resolve(file));
  check('installed in /opt, with its menu entry and its icon', [program, entry, icon].every((at) => fs.existsSync(at)));
  const helper = fs.statSync(`${home}/chrome-sandbox`);
  check('the helper of the sandbox is setuid root', helper.uid === 0 && (helper.mode & 0o7777) === 0o4755);
  execFileSync('desktop-file-validate', [entry], { stdio: 'inherit' });
  check('the menu entry is right', true);
  const command = /^Exec=(.*)$/m.exec(fs.readFileSync(entry, 'utf8'))[1];
  check('it says its version', output('dpkg-query', ['-W', '-f=${Version}', SLUG]) === VERSION);
  await playedOnLinux(command, `${home}/`, 'the-game');
  const before = journal();
  // Installed again over itself, as a newer version is over an older one.
  sudo('apt-get', 'install', '-y', '--no-install-recommends', '--reinstall', path.resolve(file));
  await playedOnLinux(command, `${home}/`, 'the-game-after-installing-again');
  kept(before);
  shut(program);
  await until(() => processes(`${home}/`).length === 0, 20, 'nothing keeps running');
  const missing = notBrought(home);
  await fromTheArchive(path.resolve(file).replace(/\.deb$/, '.tar.gz'));
  sudo('apt-get', 'remove', '-y', SLUG);
  check('removed, with its menu entry and its icon', [home, entry, icon].every((at) => !fs.existsSync(at)));
  // Last, so that a library left out of the list hides nothing of what comes before.
  check(`Depends brings every library the engine is linked with ${missing.join(', ')}`, missing.length === 0);
}

// The company was closed properly, then the program is not a Node.js for whoever finds it. In that order: what is tried
// here starts the game again, and cuts it short.
function shut(program) {
  check('the company is written and closed', fs.existsSync(company) && !fs.existsSync(path.join(company, 'lock')));
  const mark = path.join(os.tmpdir(), 'door-open.txt');
  spawnSync(program, ['-e', `require('fs').writeFileSync(${JSON.stringify(mark)}, '')`], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, timeout: 8000 });
  check('it does not run scripts for others', !fs.existsSync(mark));
}

try {
  if (!process.env.CI) throw new Error('This installs and opens windows: it runs on the machines of GitHub only.');
  fs.mkdirSync(pictures, { recursive: true });
  await (windows ? onWindows() : linux ? onLinux() : onMac());
  check('the company of the person is still there', fs.existsSync(company));
} catch (error) {
  try { picture('when-it-failed'); } catch { /* the reason is said below */ }
  console.error(error.message);
  process.exit(1);
}
process.exit(0);
