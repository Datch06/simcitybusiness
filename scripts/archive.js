// Just enough of ZIP, tar.gz and ar to read the archives of Node.js and Electron, and to make ours: packaging needs nothing installed,
// and keeps the right to run a file even on a system that has no such right.
// An entry to write is { name, data, mode }; in a tar, a name ending with a slash is a folder.
// A reader by names gives back a Map of the wanted ones that were found.
import zlib from 'node:zlib';

const u16 = (value) => { const b = Buffer.alloc(2); b.writeUInt16LE(value); return b; };
const u32 = (value) => { const b = Buffer.alloc(4); b.writeUInt32LE(value >>> 0); return b; };
const [LOCAL, CENTRAL, END] = [0x04034b50, 0x02014b50, 0x06054b50];

// gzip is a 10 byte header, the deflated data, then the CRC-32 and the size: ZIP wants the two in the middle.
function deflate(data) {
  const gz = zlib.gzipSync(data);
  return { body: gz.subarray(10, -8), crc: gz.readUInt32LE(gz.length - 8) };
}

export function writeZip(entries, date = new Date()) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const files = [];
  const index = [];
  let offset = 0;
  for (const { name, data, mode } of entries) {
    const path = Buffer.from(name);
    const { body, crc } = deflate(data);
    // In both headers of a file: version needed, names in UTF-8, deflate, date, CRC, sizes, length of the name.
    const common = Buffer.concat([u16(20), u16(0x800), u16(8), u16(time), u16(day),
      u32(crc), u32(body.length), u32(data.length), u16(path.length), u16(0)]);
    const local = Buffer.concat([u32(LOCAL), common, path, body]);
    // "Made on Unix" is what makes the permissions, in the high half of the attributes, count.
    index.push(Buffer.concat([u32(CENTRAL), u16(0x031e), common, u16(0), u16(0), u16(0),
      u32((0o100000 | mode) * 0x10000), u32(offset), path]));
    files.push(local);
    offset += local.length;
  }
  const directory = Buffer.concat(index);
  return Buffer.concat([...files, directory, u32(END), u16(0), u16(0), u16(index.length), u16(index.length),
    u32(directory.length), u32(offset), u16(0)]);
}

// Every entry, with the Unix mode it was stored with: 0 from a system that has none.
export function* zipEntries(archive) {
  const end = archive.lastIndexOf(u32(END));
  if (end < 0) throw new Error('Not a ZIP archive.');
  let at = archive.readUInt32LE(end + 16);
  for (let left = archive.readUInt16LE(end + 10); left > 0; left -= 1) {
    const method = archive.readUInt16LE(at + 10);
    const size = archive.readUInt32LE(at + 20);
    const length = archive.readUInt16LE(at + 28);
    const name = archive.toString('utf8', at + 46, at + 46 + length);
    const mode = archive.readUInt32LE(at + 38) >>> 16;
    const local = archive.readUInt32LE(at + 42);
    const read = () => {
      if (method !== 0 && method !== 8) throw new Error(`Unknown compression in the ZIP: ${name}`);
      const start = local + 30 + archive.readUInt16LE(local + 26) + archive.readUInt16LE(local + 28);
      const body = archive.subarray(start, start + size);
      return method === 8 ? zlib.inflateRawSync(body) : Buffer.from(body);
    };
    yield { name, mode, read };
    at += 46 + length + archive.readUInt16LE(at + 30) + archive.readUInt16LE(at + 32);
  }
}

export function readZip(archive, wanted) {
  const found = new Map();
  for (const { name, read } of zipEntries(archive)) if (wanted.includes(name)) found.set(name, read());
  return found;
}

function tarHeader(name, size, mode, seconds) {
  // A name over 100 bytes is cut at a slash, and its start goes in a field of its own.
  const folder = name.endsWith('/');
  const cut = Buffer.byteLength(name) > 100 ? name.slice(0, folder ? -1 : undefined).indexOf('/', name.length - 101) : -1;
  const [prefix, short] = cut < 0 ? ['', name] : [name.slice(0, cut), name.slice(cut + 1)];
  if (Buffer.byteLength(short) > 100 || Buffer.byteLength(prefix) > 155) throw new Error(`Name too long for tar: ${name}`);
  const header = Buffer.alloc(512);
  const octal = (value, at, width) => header.write(value.toString(8).padStart(width - 1, '0'), at);
  header.write(short, 0);
  octal(mode, 100, 8);
  octal(0, 108, 8);
  octal(0, 116, 8);
  octal(size, 124, 12);
  octal(seconds, 136, 12);
  header.fill(' ', 148, 156);
  header.write(folder ? '5' : '0', 156);
  header.write('ustar\u000000', 257);
  header.write(prefix, 345);
  octal(header.reduce((sum, byte) => sum + byte, 0), 148, 7);
  return header;
}

const padding = (size) => (512 - (size % 512)) % 512;

export function writeTarGz(entries, date = new Date()) {
  const seconds = Math.floor(date.getTime() / 1000);
  const blocks = entries.flatMap(({ name, data, mode }) =>
    [tarHeader(name, data.length, mode, seconds), data, Buffer.alloc(padding(data.length))]);
  return zlib.gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]));
}

// The outer box of a .deb. Members of an odd length are followed by one byte that does not count.
export function writeAr(members, date = new Date()) {
  const seconds = Math.floor(date.getTime() / 1000);
  return Buffer.concat([Buffer.from('!<arch>\n'), ...members.flatMap(({ name, data }) => {
    if (name.length > 16) throw new Error(`Name too long for ar: ${name}`);
    const fields = [[name, 16], [seconds, 12], [0, 6], [0, 6], [100644, 8], [data.length, 10]];
    // Each header ends with a backquote and a new line.
    const header = `${fields.map(([value, width]) => String(value).padEnd(width)).join('')}\x60\n`;
    return [Buffer.from(header), data, Buffer.from(data.length % 2 ? '\n' : '')];
  })]);
}

export function readTarGz(archive, wanted) {
  const tar = zlib.gunzipSync(archive);
  const found = new Map();
  for (let at = 0; at + 512 <= tar.length && tar[at];) {
    const text = (from, length) => tar.toString('utf8', at + from, at + from + length).split('\0')[0];
    const size = parseInt(text(124, 12), 8) || 0;
    // Only the POSIX form keeps the start of a long name apart: the GNU form has other things there.
    const prefix = text(257, 6) === 'ustar' ? text(345, 155) : '';
    const name = prefix ? `${prefix}/${text(0, 100)}` : text(0, 100);
    const file = ['0', ''].includes(text(156, 1));
    if (file && wanted.includes(name)) found.set(name, Buffer.from(tar.subarray(at + 512, at + 512 + size)));
    at += 512 + size + padding(size);
  }
  return found;
}
