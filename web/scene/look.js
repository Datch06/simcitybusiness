// Everything a person looks like derives from look.seed.
import { rng } from './palette.js';

const SKIN = ['#f7d3b5', '#efbe98', '#dca27b', '#bd825c', '#97603f', '#6f432d'];
const HAIR = ['#2e211c', '#4b2f21', '#7a4a2a', '#b06c34', '#dfb45f', '#8f8a86', '#a8432d', '#1f1b1d'];
const SHIRT = ['#e0705a', '#4f9a94', '#e2a93f', '#7d6aa6', '#7fa066', '#5b84ba', '#d98aa0', '#f0e2c6', '#c9704a', '#3f7085', '#b9556a', '#8cb7b0'];
const PANTS = ['#4a5468', '#6b5446', '#3d4a45', '#8a7a68', '#54445a', '#2f3a52'];
const SHOES = ['#4a342a', '#2f2a2c', '#f2ead8', '#a65b3f'];
const SCARF = ['#c95f55', '#3f7f80', '#8a5f8f', '#d79b45', '#5f7fae', '#efe3cb'];

export const HAIR_STYLES = 8;

export function makeLook(seed) {
  const r = rng(Math.imul((seed | 0) + 7919, 2654435761));
  const pick = (list) => list[Math.floor(r() * list.length)];
  r();
  const scarf = r() < 0.1;
  const style = Math.floor(r() * HAIR_STYLES);
  const hair = pick(HAIR);
  // Beards only go with the short styles.
  const beard = !scarf && [0, 1, 5, 6].includes(style) && r() < 0.4;
  return {
    skin: pick(SKIN), hair, style: scarf ? -1 : style, scarf: scarf ? pick(SCARF) : null,
    shirt: pick(SHIRT), pants: pick(PANTS), shoes: pick(SHOES),
    glasses: r() < 0.27, beard, bald: !scarf && beard && r() < 0.18,
    height: 0.95 + r() * 0.1, width: 0.94 + r() * 0.13,
    tempo: 0.85 + r() * 0.3, phase: r() * 20,
  };
}
