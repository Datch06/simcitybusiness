// A small face, drawn from the same look as the person in the office when the scene is there.
import { s } from './dom.js';

const SKIN = ['#f7d3b5', '#efbe98', '#dca27b', '#bd825c', '#97603f'];
const HAIR = ['#2e211c', '#4b2f21', '#7a4a2a', '#b06c34', '#dfb45f'];
const SHIRT = ['#e0705a', '#4f9a94', '#e2a93f', '#7d6aa6', '#7fa066', '#5b84ba'];

let makeLook = (seed) => ({
  skin: SKIN[seed % SKIN.length], hair: HAIR[(seed >>> 3) % HAIR.length], shirt: SHIRT[(seed >>> 6) % SHIRT.length],
  style: seed % 8, scarf: null, glasses: false, beard: false, bald: false,
});

export const loadLooks = () => import('../scene/look.js').then((m) => { makeLook = m.makeLook; }).catch(() => {});

export function avatar(employee, room, size = 44) {
  const look = makeLook((employee?.look?.seed ?? 1) >>> 0);
  const long = [2, 3, 4, 7].includes(look.style);
  return s('svg', { class: 'face', width: size, height: size, viewBox: '0 0 48 48', 'aria-hidden': 'true' },
    s('circle', { cx: 24, cy: 24, r: 23, fill: room?.color ?? '#b98a5e', opacity: 0.35 }),
    long && s('rect', { x: 11, y: 12, width: 26, height: 27, rx: 12, fill: look.hair }),
    s('path', { d: 'M8 46c2-11 30-11 32 0z', fill: look.shirt }),
    s('circle', { cx: 24, cy: 23, r: 11.5, fill: look.skin }),
    look.scarf
      ? s('path', { d: 'M12 26c-4-24 28-24 24 0l-3 6c3-18-21-18-18 0z', fill: look.scarf })
      : !look.bald && s('path', { d: 'M12.5 22c-1-17 24-17 23 0-4-2-5-6-6-7-3 4-10 6-17 7z', fill: look.hair }),
    look.beard && s('path', { d: 'M15 27c2 13 16 13 18 0-4 3-14 3-18 0z', fill: look.hair }),
    s('circle', { cx: 20, cy: 24, r: 1.5, fill: '#2b1d17' }),
    s('circle', { cx: 28, cy: 24, r: 1.5, fill: '#2b1d17' }),
    look.glasses && s('path', { d: 'M16 24a4 4 0 108 0 4 4 0 10-8 0M24 24a4 4 0 108 0 4 4 0 10-8 0', fill: 'none', stroke: '#3b3532', 'stroke-width': 1.2 }),
    s('path', { d: 'M21 29q3 2.4 6 0', fill: 'none', stroke: '#7a3f2c', 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
}
