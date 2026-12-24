// A drawing or a page can take for ever to lay out, and hold the whole game with it. The first piece of the queue
// opens by itself: without this, opening the game again would only freeze it again, with no way to refuse the piece.
// So a piece is written down before it is drawn, and crossed out once the page still answers after it.
const KEY = 'pieces-being-drawn';
const MANY = 20;

// Some browsers refuse even to be asked. Nothing is kept then, and the piece is drawn.
const shelfOf = () => { try { return globalThis.localStorage; } catch { return undefined; } };

function read(shelf) {
  try {
    const list = JSON.parse(shelf.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function write(shelf, list) {
  try {
    if (list.length) shelf.setItem(KEY, JSON.stringify(list.slice(-MANY)));
    else shelf.removeItem(KEY);
  } catch { /* nothing is kept here */ }
}

export const mayDraw = (id, shelf = shelfOf()) => !read(shelf).includes(id);

export function beginDrawing(id, shelf = shelfOf()) {
  const others = () => read(shelf).filter((x) => x !== id);
  write(shelf, [...others(), id]);
  return { done: () => write(shelf, others()) };
}
