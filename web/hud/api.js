// The only door between the page and the game. Here the game is a server on this computer.
// The version that plays inside the page, without a server, has its own door: play/api.js.
const meta = (name) => globalThis.document?.querySelector?.(`meta[name="${name}"]`)?.content ?? '';

// What this edition can do. `light`: the 3D office waits to be asked for. `keeping`: how the company is kept, drawn in the settings.
// `saves`: the company goes into a file and another one takes its place. -> { name, text } and { name, copy }
// `keys`: the game can take a key pasted in the page. It never gives one back.
// `phone`: the screen of the phone link, fetched only by a game that has one (docs/PHONE.md).
export const edition = {
  realWork: true, ownPacks: true, light: false, keeping: null, keys: true, phone: () => import('./phone.js'),
  saves: { write: () => api('GET', '/api/save'), open: (text) => api('POST', '/api/save', text) },
};

// Never let in, or shut out since: the page of the server says what to do.
const shut = () => globalThis.location?.replace?.('/closed');

const offline = () => Object.assign(new Error('offline'), { code: 'offline' });
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
// Whether the program has once shown, to this page, that it knows its key.
let met = false;

// Another program can take the port once ours has stopped. Before each time the key leaves, whoever answers there
// has to show it knows it already: the print, made with the key, of a number drawn now (src/server/door.js).
async function proven(header, key) {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(32)));
  let said;
  try {
    const response = await fetch(`/api/proof?n=${nonce}`, { cache: 'no-store' });
    said = response.ok ? (await response.json()).proof : undefined;
  } catch {
    return false;
  }
  const bytes = new TextEncoder();
  const held = await crypto.subtle.importKey('raw', bytes.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  if (said === hex(await crypto.subtle.sign('HMAC', held, bytes.encode(`proof ${nonce}`)))) {
    met = true;
    return true;
  }
  // A page just opened with a key that is no longer good: forgotten, so that nothing can take it, and the closed
  // door says what to do. A page that was at work keeps it, and waits for its program.
  if (!met && typeof said === 'string') {
    localStorage.removeItem(header);
    shut();
  }
  return false;
}

// The key of this page, kept by the way in (src/server/door.js) in the storage of this port alone.
async function signed() {
  const header = meta('app-token-header');
  let key = null;
  try { key = localStorage.getItem(header); } catch { /* no storage: the door says what to do */ }
  if (!header || !key) return {};
  if (!await proven(header, key)) throw offline();
  return { [header]: key };
}

export async function api(method, path, body) {
  const headers = await signed();
  if (body) headers['content-type'] = 'application/json';
  let response;
  try {
    // A text is already what is to be sent: a saved company.
    response = await fetch(path, { method, headers, body: !body || typeof body === 'string' ? body : JSON.stringify(body) });
  } catch {
    throw offline();
  }
  if (response.status === 401) shut();
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.message ?? 'failed'), data, { code: data.error ?? 'internal' });
  return data;
}

// The seal of what the player is reading, computed here and not taken from the server.
export async function fingerprint(bytes) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...digest].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// The bytes of one file of a finished piece.
export async function readPiece(deliveryId, file) {
  const response = await fetch(`/api/deliveries/${deliveryId}/file?path=${encodeURIComponent(file)}`, { headers: await signed(), cache: 'no-store' });
  if (!response.ok) throw new Error('unreachable');
  return response.arrayBuffer();
}

const AGAIN_MS = 2000;

// The messages of a stream of events, until it ends.
async function hear(body, heard) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    text += value;
    const blocks = text.split('\n\n');
    text = blocks.pop();
    for (const block of blocks) {
      const name = /^event: (.*)$/m.exec(block)?.[1];
      const data = /^data: (.*)$/m.exec(block)?.[1];
      if (name && data) heard(name, data);
    }
  }
}

// change(state), activity({ employeeId, missionId, text, tool }), lost(), back(), reload({ name, copy })
// Read with fetch: an EventSource cannot send the key.
export async function listen({ change, activity, lost, back, reload }) {
  // reload: another company was opened, from this page or from another one.
  const said = { change: (data) => change(data.state), activity, reload };
  let away = false;
  for (;;) {
    try {
      const response = await fetch('/api/live', { headers: await signed(), cache: 'no-store' });
      if (response.status === 401) return shut();
      if (response.ok) {
        if (away) back();
        away = false;
        await hear(response.body, (name, data) => {
          // A message the page cannot use does not end the stream.
          try { said[name]?.(JSON.parse(data)); } catch (error) { console.error(error); }
        });
      }
    } catch { /* the app stopped, or the connection broke */ }
    if (!away) lost();
    away = true;
    await new Promise((next) => { setTimeout(next, AGAIN_MS); });
  }
}
