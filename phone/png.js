// Just enough PNG to make the icons of the phone applications from desktop/icon.png, with nothing to install:
// 8 bits per channel, no interlacing.
import zlib from 'node:zlib';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

// -> { width, height, data }  data: RGBA, row after row
export function decode(file) {
  if (!file.subarray(0, 8).equals(SIGNATURE)) throw new Error('Not a PNG picture.');
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  const [depth, colour, , , interlace] = file.subarray(24, 29);
  const size = { 2: 3, 6: 4 }[colour];
  if (depth !== 8 || !size || interlace) throw new Error('This PNG picture is of a kind the icons are not made from.');
  const packed = [];
  for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at)) {
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT') packed.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)));
  }
  const raw = zlib.inflateSync(Buffer.concat(packed));
  const line = width * size;
  const plain = Buffer.alloc(line * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (line + 1)];
    for (let x = 0; x < line; x += 1) {
      const left = x >= size ? plain[y * line + x - size] : 0;
      const up = y ? plain[(y - 1) * line + x] : 0;
      const corner = y && x >= size ? plain[(y - 1) * line + x - size] : 0;
      const guess = left + up - corner;
      const [a, b, c] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
      const added = [0, left, up, (left + up) >> 1, a <= b && a <= c ? left : b <= c ? up : corner][filter];
      plain[y * line + x] = raw[y * (line + 1) + 1 + x] + added;
    }
  }
  const data = Buffer.alloc(width * height * 4, 255);
  for (let i = 0; i < width * height; i += 1) plain.copy(data, i * 4, i * size, i * size + size);
  return { width, height, data };
}

const chunk = (name, body) => {
  const all = Buffer.alloc(body.length + 12);
  all.writeUInt32BE(body.length, 0);
  all.write(name, 4, 'latin1');
  body.copy(all, 8);
  all.writeUInt32BE(zlib.crc32 ? zlib.crc32(all.subarray(4, body.length + 8)) : crc32(all.subarray(4, body.length + 8)), body.length + 8);
  return all;
};

// Node 20 has no zlib.crc32.
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// alpha: false writes a picture without transparency, as the App Store asks for.
export function encode({ width, height, data }, { alpha = true } = {}) {
  const size = alpha ? 4 : 3;
  const raw = Buffer.alloc((width * size + 1) * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) data.copy(raw, y * (width * size + 1) + 1 + x * size, (y * width + x) * 4, (y * width + x) * 4 + size);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, alpha ? 6 : 2], 8);
  return Buffer.concat([SIGNATURE, chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// The picture drawn `drawn` pixels wide in the middle of a square of `canvas` pixels, on a colour or on nothing.
export function place(picture, canvas, drawn = canvas, under = null) {
  const data = Buffer.alloc(canvas * canvas * 4);
  const edge = (canvas - drawn) / 2;
  const step = picture.width / drawn;
  for (let y = 0; y < canvas; y += 1) {
    for (let x = 0; x < canvas; x += 1) {
      // The mean of the pixels this one stands for, their colours weighed by what they cover.
      let [red, green, blue, cover, count] = [0, 0, 0, 0, 0];
      const fromX = Math.floor((x - edge) * step);
      const fromY = Math.floor((y - edge) * step);
      const toX = Math.max(fromX + 1, Math.floor((x + 1 - edge) * step));
      const toY = Math.max(fromY + 1, Math.floor((y + 1 - edge) * step));
      for (let v = fromY; v < toY; v += 1) {
        for (let u = fromX; u < toX; u += 1) {
          count += 1;
          if (u < 0 || v < 0 || u >= picture.width || v >= picture.height) continue;
          const i = (v * picture.width + u) * 4;
          const a = picture.data[i + 3];
          red += picture.data[i] * a;
          green += picture.data[i + 1] * a;
          blue += picture.data[i + 2] * a;
          cover += a;
        }
      }
      const colour = cover ? [red / cover, green / cover, blue / cover] : [0, 0, 0];
      const alpha = cover / count / 255;
      data.set(under
        ? [...colour.map((c, k) => Math.round(c * alpha + under[k] * (1 - alpha))), 255]
        : [...colour.map(Math.round), Math.round(alpha * 255)], (y * canvas + x) * 4);
    }
  }
  return { width: canvas, height: canvas, data };
}
