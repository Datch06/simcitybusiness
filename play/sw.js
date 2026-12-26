// Keeps the whole demo on this device, so that it opens with no network. scripts/build-web.js fills the three blanks
// and writes this file next to the pages: a service worker only serves what sits under its own folder.
const PREFIX = '{{prefix}}';
const CACHE = `${PREFIX}{{version}}`;
const FILES = {{files}};

// A host may answer "fr.html" with a redirect to "fr": such an answer cannot be given back to a visit as it is.
const plain = (answer) => (answer.redirected ? new Response(answer.body, { headers: answer.headers }) : answer);

// All of it or nothing. A new version waits until no page of the old one is open, then takes its place.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(FILES.map(async (file) => {
    const answer = await fetch(new Request(file, { cache: 'reload' }));
    if (!answer.ok) throw new Error(file);
    await cache.put(file, plain(answer));
  }))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
});

const kept = async (address) => (await caches.open(CACHE)).match(address, { ignoreSearch: true, ignoreVary: true });

// A page: the one on the server when it answers quickly, so that a new version shows at once. Else the one kept.
async function page(request) {
  const name = new URL(request.url).pathname.slice(new URL(self.registration.scope).pathname.length).replace(/\.html$/, '');
  const mine = async () => await kept(`./${name || 'index'}.html`) ?? kept('./index.html');
  try {
    const answer = await fetch(request, { signal: AbortSignal.timeout?.(4000) });
    if (answer.ok || answer.type === 'opaqueredirect') return answer;
    return await mine() ?? answer;
  } catch (error) {
    const found = await mine();
    if (found) return found;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(request.mode === 'navigate' ? page(request) : kept(request).then((found) => found ?? fetch(request)));
});
