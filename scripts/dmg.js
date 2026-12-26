// The window of the disk image: the game on the left, an arrow, the Applications folder on the right, on a cream paper.
// No tool to install and no Finder to drive: the picture is drawn here, and the file where Finder keeps the look of a
// folder (.DS_Store) is written here. The image itself is made by hdiutil, which every Mac has.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export const WINDOW = { width: 660, height: 400, title: 28, icon: 128, text: 13, game: [170, 185], folder: [490, 185] };
// From the charter of the game: the cream paper and the brick of the one action.
const PAPER = [0xfd, 0xf8, 0xec];
const BRICK = [0xa4, 0x45, 0x2f];
const PICTURE = '.background';
const PICTURE_FILE = 'background.png';

// The arrow between the two icons, in points of the window.
const ARROW = [[268, 176], [352, 176], [352, 157], [398, 185], [352, 213], [352, 194], [268, 194]];

function inside(x, y, shape) {
  let odd = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [xi, yi] = shape[i];
    const [xj, yj] = shape[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(zlib.crc32 ? zlib.crc32(body) : crc32(body), out.length - 4);
  return out;
}

// zlib.crc32 came after Node 20.
function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Twice the points of the window, and said to be 144 dots per inch: sharp on a Retina screen, the right size on any.
export function background(scale = 2) {
  const width = WINDOW.width * scale;
  const height = WINDOW.height * scale;
  const rows = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    const row = y * (1 + width * 3);
    for (let x = 0; x < width; x++) {
      let part = 0;
      // Sixteen points in each pixel near the arrow, for a smooth edge.
      const px = x / scale;
      const py = y / scale;
      if (px > 260 && px < 406 && py > 150 && py < 220) {
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) part += inside((x + (i + 0.5) / 4) / scale, (y + (j + 0.5) / 4) / scale, ARROW) ? 1 / 16 : 0;
      }
      for (let c = 0; c < 3; c++) rows[row + 1 + x * 3 + c] = Math.round(PAPER[c] + (BRICK[c] - PAPER[c]) * part);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const dots = Buffer.alloc(9);
  dots.writeUInt32BE(Math.round((72 * scale) / 0.0254), 0);
  dots.writeUInt32BE(Math.round((72 * scale) / 0.0254), 4);
  dots[8] = 1;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('pHYs', dots), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// Apple's binary property list, for what .DS_Store holds: dictionaries, texts, data, numbers and yes or no.
// A number is whole unless it is given as { real }.
export function bplist(value) {
  const objects = [];
  const sized = (kind, length) => {
    if (length < 15) return Buffer.from([kind | length]);
    const more = Buffer.alloc(6);
    more.set([kind | 15, 0x12], 0);
    more.writeUInt32BE(length, 2);
    return more;
  };
  const add = (v) => {
    const at = objects.push(null) - 1;
    if (typeof v === 'boolean') objects[at] = Buffer.from([v ? 9 : 8]);
    else if (typeof v === 'number') {
      objects[at] = Buffer.alloc(9);
      objects[at][0] = 0x13;
      objects[at].writeBigInt64BE(BigInt(v), 1);
    } else if (typeof v === 'string') {
      const ascii = /^[\x00-\x7f]*$/.test(v);
      objects[at] = Buffer.concat([sized(ascii ? 0x50 : 0x60, v.length), ascii ? Buffer.from(v, 'ascii') : Buffer.from(v, 'utf16le').swap16()]);
    } else if (Buffer.isBuffer(v)) objects[at] = Buffer.concat([sized(0x40, v.length), v]);
    else if ('real' in v) {
      objects[at] = Buffer.alloc(9);
      objects[at][0] = 0x23;
      objects[at].writeDoubleBE(v.real, 1);
    } else {
      const keys = Object.keys(v);
      const refs = [...keys.map(add), ...keys.map((key) => add(v[key]))];
      const list = Buffer.alloc(refs.length * 2);
      refs.forEach((ref, i) => list.writeUInt16BE(ref, i * 2));
      objects[at] = Buffer.concat([sized(0xd0, keys.length), list]);
    }
    return at;
  };
  add(value);
  const head = Buffer.from('bplist00', 'ascii');
  let at = head.length;
  const offsets = Buffer.alloc(objects.length * 4);
  objects.forEach((object, i) => {
    offsets.writeUInt32BE(at, i * 4);
    at += object.length;
  });
  const tail = Buffer.alloc(32);
  tail.set([4, 2], 6);
  tail.writeBigUInt64BE(BigInt(objects.length), 8);
  tail.writeBigUInt64BE(BigInt(at), 24);
  return Buffer.concat([head, ...objects, offsets, tail]);
}

// The old "alias" of a Mac, which is how .DS_Store says where the picture is: inside the same disk.
export function alias({ volume, born, folder, file }) {
  const seconds = born / 1000 + 2082844800;
  const pascal = (text, size) => {
    const out = Buffer.alloc(size);
    out[0] = Math.min(Buffer.byteLength(text), size - 1);
    out.write(text, 1, size - 1, 'utf8');
    return out;
  };
  const head = Buffer.alloc(150);
  head.writeUInt16BE(2, 6);
  head.writeUInt16BE(0, 8);
  pascal(volume, 28).copy(head, 10);
  head.writeUInt32BE(Math.floor(seconds), 38);
  head.write('H+', 42);
  head.writeUInt16BE(5, 44);
  head.writeUInt32BE(folder, 46);
  pascal(PICTURE_FILE, 64).copy(head, 50);
  head.writeUInt32BE(file, 114);
  head.writeInt16BE(-1, 130);
  head.writeInt16BE(-1, 132);
  const tags = [];
  const tag = (number, data) => {
    const top = Buffer.alloc(4);
    top.writeInt16BE(number, 0);
    top.writeUInt16BE(data.length, 2);
    tags.push(top, data, Buffer.alloc(data.length % 2));
  };
  const number = (size, value) => {
    const out = Buffer.alloc(size);
    if (size === 8) out.writeBigUInt64BE(BigInt(Math.floor(value)));
    else out.writeUInt32BE(value);
    return out;
  };
  const wide = (text) => {
    const length = Buffer.alloc(2);
    length.writeUInt16BE(text.length);
    return Buffer.concat([length, Buffer.from(text, 'utf16le').swap16()]);
  };
  tag(0, Buffer.from(PICTURE, 'utf8'));
  tag(1, number(4, folder));
  tag(2, Buffer.from(`${volume}:${PICTURE}:\0${PICTURE_FILE}`, 'utf8'));
  tag(14, wide(PICTURE_FILE));
  tag(15, wide(volume));
  tag(16, number(8, seconds * 65536));
  tag(18, Buffer.from(`/${PICTURE}/${PICTURE_FILE}`, 'utf8'));
  tag(19, Buffer.from(`/Volumes/${volume}`, 'utf8'));
  const end = Buffer.from([0xff, 0xff, 0, 0]);
  const out = Buffer.concat([head, ...tags, end]);
  out.writeUInt16BE(out.length, 4);
  return out;
}

// .DS_Store: a small store of records, one per file and per question, in one page of a tree.
export function dsStore(records) {
  const sorted = [...records].sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase(), 'en') || (a.code < b.code ? -1 : 1));
  const u32 = (...values) => {
    const out = Buffer.alloc(values.length * 4);
    values.forEach((value, i) => out.writeUInt32BE(value >>> 0, i * 4));
    return out;
  };
  const node = Buffer.concat([u32(0, sorted.length), ...sorted.flatMap(({ name, code, type, value }) => [
    u32(name.length), Buffer.from(name, 'utf16le').swap16(), Buffer.from(code + type, 'ascii'),
    type === 'blob' ? Buffer.concat([u32(value.length), value]) : type === 'long' ? u32(value) : Buffer.from(value, 'ascii'),
  ])]);
  if (node.length > 4096) throw new Error('The look of the window does not fit in one page.');

  // Where each block is, counted after the first four bytes; the low bits of an address are its size, as a power of two.
  const [BOOK, DSDB, NODE] = [0x800, 0x20, 0x1000];
  const addresses = Buffer.alloc(256 * 4);
  [BOOK | 11, DSDB | 5, NODE | 12].forEach((address, i) => addresses.writeUInt32BE(address, i * 4));
  // What is left of the two gigabytes the format counts on.
  const free = Array.from({ length: 32 }, (_, power) => {
    const left = (power >= 6 && power <= 10) || (power >= 13 && power <= 30);
    return left ? u32(1, 2 ** power) : u32(0);
  });
  const book = Buffer.concat([u32(3, 0), addresses, u32(1), Buffer.from('\x04DSDB', 'latin1'), u32(1), ...free]);

  const out = Buffer.alloc(4 + 0x2000);
  out.set(u32(1), 0);
  out.write('Bud1', 4, 'ascii');
  out.set(u32(BOOK, 0x800, BOOK), 8);
  book.copy(out, 4 + BOOK);
  u32(2, 0, sorted.length, 1, 0x1000).copy(out, 4 + DSDB);
  node.copy(out, 4 + NODE);
  return out;
}

export function look({ app, volume, born, folder, file }) {
  const place = ([x, y]) => {
    const out = Buffer.alloc(16, 0xff);
    out.writeUInt32BE(x, 0);
    out.writeUInt32BE(y, 4);
    out.writeUInt16BE(0, 14);
    return out;
  };
  const window = {
    ContainerShowSidebar: false, ShowPathbar: false, ShowSidebar: false, ShowStatusBar: false, ShowTabView: false, ShowToolbar: false,
    SidebarWidth: 0, WindowBounds: `{{200, 140}, {${WINDOW.width}, ${WINDOW.height + WINDOW.title}}}`,
  };
  const icons = {
    viewOptionsVersion: 1, backgroundType: 2, backgroundImageAlias: alias({ volume, born, folder, file }),
    backgroundColorRed: { real: 1 }, backgroundColorGreen: { real: 1 }, backgroundColorBlue: { real: 1 },
    iconSize: { real: WINDOW.icon }, textSize: { real: WINDOW.text }, gridSpacing: { real: 100 }, gridOffsetX: { real: 0 }, gridOffsetY: { real: 0 },
    arrangeBy: 'none', labelOnBottom: true, showIconPreview: true, showItemInfo: false,
  };
  return dsStore([
    { name: '.', code: 'bwsp', type: 'blob', value: bplist(window) },
    { name: '.', code: 'icvl', type: 'type', value: 'icnv' },
    { name: '.', code: 'icvp', type: 'blob', value: bplist(icons) },
    { name: '.', code: 'vSrn', type: 'long', value: 1 },
    { name: app, code: 'Iloc', type: 'blob', value: place(WINDOW.game) },
    { name: 'Applications', code: 'Iloc', type: 'blob', value: place(WINDOW.folder) },
  ]);
}

const hdiutil = (...args) => execFileSync('hdiutil', args, { stdio: ['ignore', 'ignore', 'inherit'] });

// `stage` holds the program and the link to Applications. The disk is first made writable: what Finder needs to find the
// picture (the numbers of the files, the date of the disk) only exists once it is there.
export function makeDisk(stage, image, { volume, app, work }) {
  fs.mkdirSync(path.join(stage, PICTURE));
  fs.writeFileSync(path.join(stage, PICTURE, PICTURE_FILE), background());
  const draft = path.join(work, 'draft.dmg');
  const mounted = path.join(work, 'mounted');
  hdiutil('create', '-quiet', '-volname', volume, '-srcfolder', stage, '-fs', 'HFS+', '-format', 'UDRW', draft);
  hdiutil('attach', '-quiet', '-nobrowse', '-noautoopen', '-mountpoint', mounted, draft);
  try {
    const picture = path.join(mounted, PICTURE);
    fs.writeFileSync(path.join(mounted, '.DS_Store'), look({
      app, volume, born: fs.statSync(mounted).birthtimeMs, folder: fs.statSync(picture).ino, file: fs.statSync(path.join(picture, PICTURE_FILE)).ino,
    }));
  } finally {
    try {
      hdiutil('detach', '-quiet', mounted);
    } catch {
      // Something of the system was still reading it.
      hdiutil('detach', '-quiet', '-force', mounted);
    }
  }
  fs.rmSync(image, { force: true });
  hdiutil('convert', '-quiet', draft, '-format', 'UDZO', '-imagekey', 'zlib-level=9', '-o', image);
  return image;
}
