// What a browser gives to the page of play/, for the tests: a storage in memory, and no way out to the network.

const turn = () => new Promise((resolve) => { setImmediate(resolve); });
const order = (a, b) => (Array.isArray(a) ? order(a[0], b[0]) || order(a[1], b[1]) : a < b ? -1 : a > b ? 1 : 0);

// IndexedDB, only what play/keep.js uses. One transaction runs at a time and is written whole or not at all, as in a browser.
export function memoryStorage({ full = false } = {}) {
  const stores = new Map();
  let line = Promise.resolve();
  const it = { full, stores };

  function transaction() {
    const asked = [];
    const step = {};
    const ask = (work) => {
      const request = {};
      asked.push([work, request]);
      return request;
    };
    step.objectStore = (name) => {
      const sorted = () => [...stores.get(name).values()].sort((a, b) => order(a.key, b.key));
      const own = () => stores.get(name);
      return {
        get: (key) => ask(() => own().get(JSON.stringify(key))?.value),
        count: () => ask(() => own().size),
        getAll: () => ask(() => sorted().map((r) => structuredClone(r.value))),
        getAllKeys: () => ask(() => sorted().map((r) => r.key)),
        put: (value, key) => ask(() => {
          if (it.full) throw new Error('QuotaExceededError');
          own().set(JSON.stringify(key), { key, value: structuredClone(value) });
        }),
        delete: (range) => ask(() => { for (const [id, { key }] of own()) if (range.has(key)) own().delete(id); }),
        clear: () => ask(() => own().clear()),
      };
    };
    line = line.then(async () => {
      const before = new Map([...stores].map(([name, rows]) => [name, new Map(rows)]));
      await turn();
      while (asked.length) {
        const [work, request] = asked.shift();
        try {
          request.result = work();
        } catch (error) {
          for (const [name, rows] of before) stores.set(name, rows);
          step.error = error;
          request.error = error;
          request.onerror?.();
          step.onabort?.();
          return;
        }
        request.onsuccess?.();
        await turn();
      }
      step.oncomplete?.();
    });
    return step;
  }

  it.indexedDB = {
    open() {
      const request = { result: { transaction, close() {}, createObjectStore: (name) => stores.set(name, new Map()) } };
      setImmediate(() => {
        if (!stores.size) request.onupgradeneeded?.();
        request.onsuccess?.();
      });
      return request;
    },
  };
  it.IDBKeyRange = { bound: (low, high) => ({ has: (key) => order(low, key) <= 0 && order(key, high) <= 0 }) };
  return it;
}

// Anything that could speak to the outside. Each attempt is written down, then refused.
export function cutNetwork(tried = []) {
  for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport', 'RTCPeerConnection']) {
    globalThis[name] = function refused(target) {
      tried.push(`${name} ${target}`);
      throw new Error(`No network here: ${name}`);
    };
  }
  return tried;
}
