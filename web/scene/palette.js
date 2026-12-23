// The colour identity of the miniature: warm neutrals for the building, one soft accent per room.
import * as THREE from '../vendor/three/three.module.js';

export const P = {
  plaster: '#f1e4cf', plasterShade: '#e0cdb0', trim: '#b98a5e', trimDark: '#8d6445',
  floors: ['#d8b38a', '#d2ab82', '#ddba92', '#cca57d'],
  corridor: ['#e9d9bf', '#e3d1b4'], stone: '#cdbba3',
  wood: '#c38f5c', woodDark: '#8f6240', woodLight: '#e2bd8b',
  metal: '#6d625a', black: '#3b3532', white: '#f7f0e3', paper: '#fdf8ec',
  leaf: ['#6f9a58', '#5f8a4e', '#86ab62', '#4f7d52'], pot: ['#c9714d', '#e3c9a0', '#8a6f64', '#d69a5b'],
  soil: '#6b4a37', grass: '#a9bd6e', grassDark: '#93aa5e', earth: '#b0744c', earthDeep: '#87543a', rock: '#a9968a',
  gold: '#e3b04b', coral: '#d9684e', teal: '#4f9a94', mustard: '#dfa83f', plum: '#8c5a72', sage: '#90a878',
  books: ['#c55f4a', '#3f7f7a', '#dfa83f', '#7a5a86', '#e9dcc0', '#5e7d4d', '#b9493f'],
};

const tmp = new THREE.Color();
const hsl = { h: 0, s: 0, l: 0 };

// Whatever colour a room asks for, bring it into the clay palette.
export function accent(input, fallbackIndex = 0) {
  const fallbacks = [P.coral, P.teal, P.mustard, P.plum, P.sage, '#5f86b3', '#c9795f', '#7f9a4c'];
  let c;
  try { c = new THREE.Color(input || fallbacks[fallbackIndex % fallbacks.length]); }
  catch { c = new THREE.Color(fallbacks[0]); }
  c.getHSL(hsl, THREE.SRGBColorSpace);
  c.setHSL(hsl.h, Math.min(0.58, Math.max(0.28, hsl.s)), Math.min(0.62, Math.max(0.42, hsl.l)), THREE.SRGBColorSpace);
  return '#' + c.getHexString(THREE.SRGBColorSpace);
}

export function mix(a, b, t) {
  const c = new THREE.Color(a).lerp(tmp.set(b), t);
  return '#' + c.getHexString(THREE.SRGBColorSpace);
}

export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(str) {
  let h = 2166136261;
  for (const ch of String(str)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}
