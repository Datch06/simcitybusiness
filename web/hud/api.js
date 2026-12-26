// The only door between the page and the game. Here the game is a server on this computer.
// The version that plays inside the page, without a server, has its own door: play/api.js.
const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.content ?? '';

// What this edition can do. `light`: the 3D office waits to be asked for. `keeping`: how the company is kept, drawn in the settings.
// `saves`: the company goes into a file and another one takes its place. -> { name, text } and { name, copy }
// `keys`: the game can take a key pasted in the page. It never gives one back.
// `phone`: the screen of the phone link, fetched only by a game that has one (docs/PHONE.md).
export const edition = {
  realWork: true, ownPacks: true, light: false, keeping: null, keys: true, phone: () => import('./phone.js'),
  saves: { write: () => api('GET', '/api/save'), open: (text) => api('POST', '/api/save', text) },
};

export async function api(method, path, body) {
  const headers = {};
  if (method !== 'GET') headers[meta('app-token-header')] = meta('app-token');
  if (body) headers['content-type'] = 'application/json';
  let response;
  try {
    // A text is already what is to be sent: a saved company.
    response = await fetch(path, { method, headers, body: !body || typeof body === 'string' ? body : JSON.stringify(body) });
  } catch {
    throw Object.assign(new Error('offline'), { code: 'offline' });
  }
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
  const response = await fetch(`/api/deliveries/${deliveryId}/file?path=${encodeURIComponent(file)}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('unreachable');
  return response.arrayBuffer();
}

// change(state), activity({ employeeId, missionId, text, tool }), lost(), back(), reload({ name, copy })
export function listen({ change, activity, lost, back, reload }) {
  const live = new EventSource('/api/live');
  let away = false;
  live.addEventListener('change', (event) => change(JSON.parse(event.data).state));
  live.addEventListener('activity', (event) => activity(JSON.parse(event.data)));
  // Another company was opened, from this page or from another one.
  live.addEventListener('reload', (event) => reload(JSON.parse(event.data)));
  live.addEventListener('open', () => { if (away) back(); away = false; });
  live.addEventListener('error', () => { if (!away) lost(); away = true; });
}
