// What installs the game on Linux, made with Node.js alone: a .deb for Debian, Ubuntu and the systems made from them,
// and a tar.gz for the others, with a file that starts the game and one that adds it to the menu of the player.
// scripts/desktop.js makes the program, then calls makeLinux. See docs/DESKTOP.md.
import fs from 'node:fs';
import path from 'node:path';
import { APP_NAME, REPOSITORY, SLUG, VERSION } from '../src/config.js';
import { CODES } from '../web/languages.js';
import { writeAr, writeTarGz, zipEntries } from './archive.js';

const DESKTOP = new URL('../desktop/', import.meta.url);
const WORDS = JSON.parse(fs.readFileSync(new URL('words.json', DESKTOP), 'utf8'));

// The libraries of the system the engine asks for: the list Chromium gives for Google Chrome on Debian
// (chrome/installer/linux/debian: dist_package_versions.json and additional_deps), without its version numbers and
// without what only Chrome uses (wget, libcurl). Written from memory of that list, not read again: see docs/DESKTOP.md.
// "a | b": the name in Debian 13 and Ubuntu 24.04, then the older one.
export const DEPENDS = [
  'ca-certificates', 'fonts-liberation', 'libasound2t64 | libasound2', 'libatk-bridge2.0-0t64 | libatk-bridge2.0-0',
  'libatk1.0-0t64 | libatk1.0-0', 'libatspi2.0-0t64 | libatspi2.0-0', 'libc6', 'libcairo2', 'libcups2t64 | libcups2',
  'libdbus-1-3', 'libexpat1', 'libgbm1', 'libglib2.0-0t64 | libglib2.0-0', 'libgtk-3-0t64 | libgtk-3-0', 'libnspr4',
  'libnss3', 'libpango-1.0-0', 'libudev1', 'libvulkan1', 'libx11-6', 'libxcb1', 'libxcomposite1', 'libxdamage1',
  'libxext6', 'libxfixes3', 'libxkbcommon0', 'libxrandr2', 'xdg-utils',
];
// What has to be in the archive of Electron for the program to start with its sandbox.
const HELPER = 'chrome-sandbox';

// Opens the archive of Electron, already checked. -> the names of the files that can be run
export function unpack(archive, to) {
  const runnable = new Set();
  for (const { name, mode, read } of zipEntries(archive)) {
    if (path.isAbsolute(name) || name.split('/').includes('..')) throw new Error(`A way out in the archive: ${name}`);
    if ((mode & 0o170000) === 0o120000) throw new Error(`A link in the archive: ${name}`);
    if (name.endsWith('/')) continue;
    const file = path.join(to, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, read());
    if (mode & 0o111) runnable.add(name);
  }
  return runnable;
}

// One line for English, then one for each other language.
const inEvery = (field, value) => CODES.map((code) => `${field}${code === 'en' ? '' : `[${code.replace('-', '_')}]`}=${value(WORDS[code])}`);

// The menu entry, without the two lines that say where the game is.
export const menuEntry = () => [
  '[Desktop Entry]', 'Type=Application',
  ...inEvery('Name', () => APP_NAME), ...inEvery('GenericName', (words) => words.generic), ...inEvery('Comment', (words) => words.comment),
  'Terminal=false', 'Categories=Office;ProjectManagement;', `StartupWMClass=${APP_NAME}`,
].join('\n');

const sh = (text) => `'${text.replaceAll("'", "'\\''")}'`;

// What the two files of the tar.gz say, in the language of the player, and how: a window too when nobody reads a terminal.
function said() {
  const name = sh(APP_NAME);
  const lines = (code) => ['sandbox', 'sandboxOther', 'added', 'removed']
    .map((key) => `    ${key}=${sh(WORDS[code][key].replaceAll('{app}', APP_NAME))}`).join('\n');
  // By the start of the name of the language: "pt" for pt-BR. English for all the others.
  const cases = [...CODES.filter((code) => code !== 'en'), 'en']
    .map((code) => `  ${code === 'en' ? '*' : `${code.slice(0, 2)}*`})\n${lines(code)} ;;`).join('\n');
  return `case "\${LC_ALL:-\${LC_MESSAGES:-$LANG}}" in
${cases}
esac
tell() {
  printf '%s\\n' "$2" >&2
  if [ -t 2 ] || [ -z "$DISPLAY$WAYLAND_DISPLAY" ]; then return; fi
  if command -v zenity >/dev/null; then zenity "--$1" --no-markup --width=560 --title=${name} --text="$2"
  elif command -v kdialog >/dev/null; then
    if [ "$1" = error ]; then kdialog --title ${name} --error "$2"; else kdialog --title ${name} --msgbox "$2"; fi
  elif command -v notify-send >/dev/null; then notify-send ${name} "$2"
  fi 2>/dev/null
}`;
}

function script(file) {
  const places = { '# @SAID@': said(), '# @ENTRY@': menuEntry(), '@PROGRAM@': SLUG };
  return Object.entries(places).reduce((text, [place, value]) => text.replaceAll(place, () => value),
    fs.readFileSync(new URL(file, DESKTOP), 'utf8').replace(/\r\n/g, '\n'));
}

// Every file of a folder, by its name with slashes.
const filesOf = (dir, under = '') => fs.readdirSync(path.join(dir, under), { withFileTypes: true })
  .flatMap((entry) => (entry.isDirectory() ? filesOf(dir, `${under}${entry.name}/`) : [`${under}${entry.name}`]))
  .sort();

// A tar with its folders, each before what it holds: dpkg makes none that is not there.
function tree(files) {
  const folders = new Set();
  for (const { name } of files) {
    for (let at = name.indexOf('/'); at >= 0; at = name.indexOf('/', at + 1)) folders.add(name.slice(0, at + 1));
  }
  return [...[...folders].map((name) => ({ name, data: Buffer.alloc(0), mode: 0o755 })), ...files]
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}

function control(arm, bytes) {
  // The package manager has no other language than the one written here: each is given a paragraph.
  const about = CODES.map((code) => ` ${APP_NAME}: ${WORDS[code].comment}.`).join('\n .\n');
  return `Package: ${SLUG}
Version: ${VERSION}
Architecture: ${arm ? 'arm64' : 'amd64'}
Maintainer: ${APP_NAME} <noreply@${SLUG}.invalid>
Installed-Size: ${Math.ceil(bytes / 1024)}
Depends: ${DEPENDS.join(', ')}
Section: misc
Priority: optional
Homepage: ${REPOSITORY}
Description: ${WORDS.en.generic}: your employees are AI agents
${about}
`;
}

// Only files under /opt, the menu entry and the icon, and no script run as root: removing the package removes them,
// and the company of the player, in their own folder, is never touched.
function deb(program, icon, arm) {
  const files = [
    ...program.map((file) => ({ ...file, name: `opt/${SLUG}/${file.name}`, mode: file.name === HELPER ? 0o4755 : file.mode })),
    { name: `usr/share/applications/${SLUG}.desktop`, data: Buffer.from(`${menuEntry()}\nExec=/opt/${SLUG}/${SLUG}\nIcon=${SLUG}\n`), mode: 0o644 },
    { name: `usr/share/pixmaps/${SLUG}.png`, data: icon, mode: 0o644 },
  ];
  const bytes = files.reduce((sum, file) => sum + file.data.length, 0);
  const inside = (entries) => writeTarGz(tree(entries.map((entry) => ({ ...entry, name: `./${entry.name}` }))));
  return writeAr([
    { name: 'debian-binary', data: Buffer.from('2.0\n') },
    { name: 'control.tar.gz', data: inside([{ name: 'control', data: Buffer.from(control(arm, bytes)), mode: 0o644 }]) },
    { name: 'data.tar.gz', data: inside(files) },
  ]);
}

// Nothing in it belongs to root: the player unpacks it and runs it as it is.
function tarball(program, icon, system) {
  const top = `${SLUG}-${VERSION}-${system}`;
  const files = [
    ...program.map((file) => ({ ...file, name: `program/${file.name}` })),
    { name: 'start.sh', data: Buffer.from(script('linux-start.sh')), mode: 0o755 },
    { name: 'add-to-menu.sh', data: Buffer.from(script('linux-add-to-menu.sh')), mode: 0o755 },
    { name: 'icon.png', data: icon, mode: 0o644 },
  ];
  return writeTarGz(tree(files.map((file) => ({ ...file, name: `${top}/${file.name}` }))));
}

// `folder` holds the program with the game inside, `runnable` the names unpack gave. -> the two files made
export function makeLinux(folder, out, { icon, system, runnable }) {
  const executable = new Set([...runnable, SLUG, HELPER]);
  const program = filesOf(folder).map((name) => ({ name, data: fs.readFileSync(path.join(folder, name)), mode: executable.has(name) ? 0o755 : 0o644 }));
  if (!program.some((file) => file.name === HELPER)) throw new Error(`Not in the archive of Electron: ${HELPER}`);
  const picture = fs.readFileSync(icon);
  fs.writeFileSync(`${out}.deb`, deb(program, picture, system.endsWith('arm64')));
  fs.writeFileSync(`${out}.tar.gz`, tarball(program, picture, system));
  return [`${out}.deb`, `${out}.tar.gz`];
}
