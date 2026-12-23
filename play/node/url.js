// node:url. The files of the game sit on the disk of fs.js under /game, as they sit in their folder here.
import path from './path.js';

const HOME = new URL('../../', import.meta.url).href;

export function fileURLToPath(url) {
  const { href } = new URL(url);
  if (!href.startsWith(HOME)) throw new Error('Not a file of the game.');
  const inside = decodeURIComponent(href.slice(HOME.length));
  return path.join('/game', inside) + (inside.endsWith('/') ? '/' : '');
}
