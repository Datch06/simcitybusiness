import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { WINDOW, background, bplist, look, makeDisk } from '../scripts/dmg.js';
import { tempDir } from '../scripts/testing.js';

const mac = { skip: process.platform !== 'darwin' && 'the tools of a Mac' };
const given = { app: 'Game.app', volume: 'Game', born: Date.UTC(2026, 0, 1), folder: 20, file: 21 };

test('the picture of the window is its size twice, cream, with the arrow in the middle', () => {
  const png = background();
  assert.equal(png.readUInt32BE(16), WINDOW.width * 2);
  assert.equal(png.readUInt32BE(20), WINDOW.height * 2);
  const data = png.subarray(png.indexOf('IDAT') + 4, png.indexOf('IEND') - 8);
  const rows = zlib.inflateSync(data);
  // Asked in points of the window.
  const at = (x, y) => [...rows.subarray(2 * y * (1 + WINDOW.width * 6) + 1 + x * 6, 2 * y * (1 + WINDOW.width * 6) + 4 + x * 6)];
  assert.deepEqual(at(10, 10), [0xfd, 0xf8, 0xec]);
  assert.deepEqual(at(330, WINDOW.game[1]), [0xa4, 0x45, 0x2f]);
});

test('the look of the window names the two icons and the picture', () => {
  const store = look(given);
  assert.equal(store.subarray(4, 8).toString('ascii'), 'Bud1');
  for (const name of ['Game.app', 'Applications']) assert.ok(store.includes(Buffer.from(name, 'utf16le').swap16()), name);
  assert.ok(store.includes('/.background/background.png'));
  assert.ok(store.includes('/Volumes/Game'));
});

test('a Mac reads the property lists as they are meant', mac, (t) => {
  const file = path.join(tempDir(t), 'list.plist');
  fs.writeFileSync(file, bplist({ yes: true, count: 1, size: { real: 128 }, name: 'été', long: 'x'.repeat(40) }));
  const read = JSON.parse(execFileSync('plutil', ['-convert', 'json', '-o', '-', file], { encoding: 'utf8' }));
  assert.deepEqual(read, { yes: true, count: 1, size: 128, name: 'été', long: 'x'.repeat(40) });
});

test('the disk a Mac makes carries the look, the picture and both icons', mac, (t) => {
  const work = tempDir(t);
  const stage = path.join(work, 'disk');
  fs.mkdirSync(path.join(stage, 'Game.app'), { recursive: true });
  fs.symlinkSync('/Applications', path.join(stage, 'Applications'));
  const image = makeDisk(stage, path.join(work, 'Game.dmg'), { volume: 'Game', app: 'Game.app', work });
  const mounted = path.join(work, 'read');
  execFileSync('hdiutil', ['attach', '-quiet', '-nobrowse', '-readonly', '-mountpoint', mounted, image]);
  try {
    assert.equal(fs.readlinkSync(path.join(mounted, 'Applications')), '/Applications');
    assert.ok(fs.statSync(path.join(mounted, '.background', 'background.png')).size > 1000);
    // The picture is found by its numbers on this very disk.
    const store = fs.readFileSync(path.join(mounted, '.DS_Store'));
    const number = Buffer.alloc(4);
    number.writeUInt32BE(fs.statSync(path.join(mounted, '.background', 'background.png')).ino);
    assert.ok(store.includes(number));
  } finally {
    execFileSync('hdiutil', ['detach', '-quiet', '-force', mounted]);
  }
});
