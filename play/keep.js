// Where the company is kept between two visits: the storage of this browser (IndexedDB), and nowhere else.
// A file is one record per piece added to it, so that a line of the journal costs a line and not the whole journal.
const NAME = 'company-in-this-browser';
const OPEN_MS = 4000;

const done = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const finished = (transaction) => new Promise((resolve, reject) => {
  transaction.oncomplete = () => resolve(true);
  transaction.onabort = () => reject(transaction.error ?? new Error('aborted'));
});
const partsOf = (name) => IDBKeyRange.bound([name, 0], [name, Infinity]);

function together(parts) {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  parts.reduce((from, part) => { all.set(part, from); return from + part.length; }, 0);
  return all;
}

function open(patience) {
  const request = indexedDB.open(NAME, 1);
  request.onupgradeneeded = () => { for (const store of ['files', 'about']) request.result.createObjectStore(store); };
  // Some browsers neither open nor refuse.
  return Promise.race([done(request), new Promise((_, reject) => { setTimeout(() => reject(new Error('no answer')), patience); })]);
}

// null when this browser keeps nothing: storage refused or missing. The game is then played without it.
export async function openKeep(patience = OPEN_MS) {
  let base;
  try {
    base = await open(patience);
  } catch (error) {
    console.warn(error);
    return null;
  }
  // The last tab that opened the company owns it. The check and the writing are one step for the browser:
  // a tab that lost the company can never write over the tab that has it.
  const me = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('');
  // Lets the other version of the page, or the eraser, change the base.
  base.onversionchange = () => base.close();

  return {
    async isEmpty() {
      return !await done(base.transaction('files').objectStore('files').count());
    },

    // -> [[name, bytes]], everything that was kept. From now on this tab owns it.
    async take() {
      const step = base.transaction(['files', 'about'], 'readwrite');
      const end = finished(step);
      step.objectStore('about').put(me, 'owner');
      const files = step.objectStore('files');
      const [keys, parts] = await Promise.all([done(files.getAllKeys()), done(files.getAll())]);
      await end;
      // The keys come sorted: by name, then by place in the file.
      const names = new Map();
      keys.forEach(([name], i) => (names.get(name) ?? names.set(name, []).get(name)).push(parts[i]));
      return [...names].map(([name, list]) => [name, together(list)]);
    },

    // changes: ['write', name, bytes] ['append', name, bytes, from] ['delete', name] ['check'].
    // False: another tab owns the company.
    async write(changes) {
      const step = base.transaction(['files', 'about'], 'readwrite');
      const end = finished(step);
      const files = step.objectStore('files');
      if (await done(step.objectStore('about').get('owner')) !== me) {
        await end;
        return false;
      }
      for (const [kind, name, bytes, from = 0] of changes) {
        if (kind === 'write' || kind === 'delete') files.delete(partsOf(name));
        // Plain bytes: the browser copies them as they are.
        if (kind === 'write' || kind === 'append') files.put(new Uint8Array(bytes), [name, from]);
      }
      return end;
    },

    async erase() {
      const step = base.transaction(['files', 'about'], 'readwrite');
      for (const store of ['files', 'about']) step.objectStore(store).clear();
      await finished(step);
    },
  };
}

// Writes what changes, in order and one batch at a time. `lost`: another tab took the company. `refused`: the browser did not write.
export function saver(keep, { lost, refused }) {
  let waiting = [];
  let running = null;
  let over = false;

  async function run() {
    while (waiting.length && !over) {
      const batch = waiting;
      waiting = [];
      try {
        if (!await keep.write(batch)) { over = true; lost(); }
      } catch {
        // Nothing of the batch was written. The rest would have a hole in it: stop there, and say so.
        over = true;
        refused();
      }
    }
    running = null;
  }

  return {
    add(change) {
      if (over) return;
      waiting.push(change);
      running ??= Promise.resolve().then(run);
    },
    settled: () => running ?? Promise.resolve(),
    stop() { over = true; },
  };
}
