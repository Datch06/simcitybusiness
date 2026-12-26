// What the computer and the phone say to each other through the relay (docs/PHONE.md). WebCrypto only: the same file
// runs in Node and in the browser of the phone.

const SALT = 'phone-link/1';
const utf8 = new TextEncoder();
const subtle = () => globalThis.crypto.subtle;

export function toText(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export const toBytes = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

export const random = (length) => globalThis.crypto.getRandomValues(new Uint8Array(length));
export const SECRET = /^[A-Za-z0-9_-]{43}$/;
export const newSecret = () => toText(random(32));

// The channel on the relay, the pass it asks for, and one key for each way: all from one secret.
// -> a plain object, to be kept as it is
export async function derive(material) {
  const key = await subtle().importKey('raw', material, 'HKDF', false, ['deriveBits']);
  const part = async (info, length) => new Uint8Array(await subtle().deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: utf8.encode(SALT), info: utf8.encode(info) }, key, length * 8));
  const [channel, pass, up, down] = await Promise.all([part('channel', 16), part('pass', 32), part('up', 32), part('down', 32)]);
  return { channel: [...channel].map((b) => b.toString(16).padStart(2, '0')).join(''), pass: toText(pass), up: toText(up), down: toText(down) };
}

// The first meeting: each side makes a pair of keys, sends the public one, and both find the same secret. The secret
// of the QR code is mixed in: who has only that, later, finds nothing.
export async function newExchange() {
  const pair = await subtle().generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
  return {
    pub: toText(new Uint8Array(await subtle().exportKey('raw', pair.publicKey))),
    async link(theirs, secret) {
      const key = await subtle().importKey('raw', toBytes(theirs), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
      const shared = new Uint8Array(await subtle().deriveBits({ name: 'ECDH', public: key }, pair.privateKey, 256));
      return derive(new Uint8Array([...shared, ...toBytes(secret)]));
    },
  };
}

// A number that only grows, also when the last one was forgotten.
export const nextNumber = (last) => Math.max((last ?? 0) + 1, Date.now());

const aes = (raw, use) => subtle().importKey('raw', toBytes(raw), 'AES-GCM', false, [use]);
// Bound to the message: its link, its way and its number.
const bound = (link, way, number) => utf8.encode(`${SALT}|${link.channel}|${way}|${number}`);

// way: 'up' from the phone, 'down' from the computer. -> "number.iv.sealed"
export async function seal(link, way, number, message) {
  const iv = random(12);
  const sealed = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: bound(link, way, number) },
    await aes(link[way], 'encrypt'), utf8.encode(JSON.stringify(message)));
  return `${number}.${toText(iv)}.${toText(new Uint8Array(sealed))}`;
}

// -> { number, message }, or null: altered, of another link or way, or not newer than `after`.
export async function unseal(link, way, text, after = 0) {
  try {
    const found = /^(\d{1,16})\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]+)$/.exec(text);
    if (!found) return null;
    const number = Number(found[1]);
    if (!Number.isSafeInteger(number) || number <= after) return null;
    const plain = await subtle().decrypt({ name: 'AES-GCM', iv: toBytes(found[2]), additionalData: bound(link, way, number) },
      await aes(link[way], 'decrypt'), toBytes(found[3]));
    const message = JSON.parse(new TextDecoder().decode(plain));
    return message && typeof message === 'object' ? { number, message } : null;
  } catch {
    return null;
  }
}
