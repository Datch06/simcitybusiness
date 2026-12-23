// The building blocks of a person. White geometries get their colour per instance.
import * as THREE from '../vendor/three/three.module.js';
import { Kit, placer, roundedBox } from './geom.js';

export const HEAD_R = 0.235;
export const BONE = { thigh: 0.17, shin: 0.2, upper: 0.155, fore: 0.155 };

function build(fn) {
  const kit = new Kit({ shade: false });
  fn(placer(kit, 0, 0, 0), kit);
  return kit.build();
}
const W = '#ffffff';
const ball = (p, r, x, y, z, o = {}) => p.ball(r, x, y, z, o.color || W, { ws: 11, hs: 8, ...o });

// A limb segment hanging from the origin towards -y, slightly tapered.
function limb(len, r0, r1) {
  return build((p) => {
    p.cyl(r0, r1, len, 0, -len / 2, 0, W, { seg: 9 });
    p.ball(r0, 0, 0, 0, W, { ws: 9, hs: 6 });
    p.ball(r1, 0, -len, 0, W, { ws: 9, hs: 6 });
  });
}

// Partial sphere used for hair caps, beard and headscarf.
function shell(p, r, x, y, z, o = {}) {
  const geo = new THREE.SphereGeometry(r, 18, 10, o.phi0 ?? 0, o.phi ?? Math.PI * 2, o.theta0 ?? 0, o.theta ?? Math.PI * 0.5);
  p.add(geo, o.color || W, x, y, z, o);
}

function hairStyles() {
  const R = HEAD_R + 0.014;
  const cap = (p, o = {}) => shell(p, o.r || R, 0, 0.006, -0.008, { theta: o.theta || Math.PI * 0.47, rx: -0.42 });
  const back = (p, depth = 0.66) => shell(p, R - 0.004, 0, 0, -0.012, { phi0: Math.PI, phi: Math.PI, theta0: Math.PI * 0.2, theta: Math.PI * depth - Math.PI * 0.2 });
  return [
    // 0 short
    (p) => { cap(p); back(p, 0.62); },
    // 1 side fringe
    (p) => { cap(p); back(p, 0.68); ball(p, 0.12, -0.07, 0.165, 0.13, { sx: 1.35, sy: 0.62, sz: 0.85, rz: 0.35 }); },
    // 2 bob
    (p) => {
      cap(p, { theta: Math.PI * 0.5 }); back(p, 0.78);
      for (const s of [-1, 1]) ball(p, 0.1, s * 0.19, -0.07, -0.02, { sx: 0.72, sy: 1.45, sz: 1.15 });
      ball(p, 0.13, 0, -0.09, -0.13, { sx: 1.5, sy: 0.9 });
      ball(p, 0.11, 0.04, 0.17, 0.12, { sx: 1.5, sy: 0.55 });
    },
    // 3 bun
    (p) => { cap(p); back(p, 0.66); ball(p, 0.11, 0, 0.26, -0.07); p.ring(0.072, 0.022, 0, 0.2, -0.055, W, { rx: 1.3 }); },
    // 4 long
    (p) => {
      cap(p, { theta: Math.PI * 0.5 }); back(p, 0.7);
      p.box(0.4, 0.34, 0.12, 0, -0.14, -0.165, W, { r: 0.058, seg: 2 });
      for (const s of [-1, 1]) ball(p, 0.085, s * 0.2, -0.1, -0.04, { sy: 1.9 });
      ball(p, 0.11, -0.06, 0.17, 0.12, { sx: 1.4, sy: 0.55 });
    },
    // 5 curls
    (p) => {
      cap(p, { r: R + 0.038 }); back(p, 0.68);
      for (let i = 0; i < 46; i++) {
        const y = 1 - (i / 45) * 1.25, rr = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.399;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        if (z > 0.45 && y < 0.62) continue;
        ball(p, 0.052, x * 0.242, y * 0.242 + 0.016, z * 0.242 - 0.016, { ws: 8, hs: 6 });
      }
    },
    // 6 quiff
    (p) => {
      cap(p); back(p, 0.6);
      ball(p, 0.11, 0.01, 0.225, 0.09, { sx: 1.25, sy: 0.85, sz: 1.1 });
      ball(p, 0.085, -0.06, 0.245, 0.02, { sx: 1.1 });
      ball(p, 0.07, 0.08, 0.215, 0.15);
    },
    // 7 ponytail
    (p) => {
      cap(p); back(p, 0.66);
      ball(p, 0.075, 0, 0.1, -0.24);
      ball(p, 0.095, 0, -0.01, -0.3, { sy: 1.5 });
      ball(p, 0.06, 0, -0.16, -0.3, { sy: 1.4 });
      ball(p, 0.1, 0.07, 0.175, 0.12, { sx: 1.35, sy: 0.55 });
    },
  ].map(build);
}

export function characterGeometries() {
  const R = HEAD_R;
  const torso = build((p) => {
    p.box(0.34, 0.32, 0.23, 0, 0.15, 0, W, { r: 0.11, seg: 2 });
    p.box(0.31, 0.12, 0.22, 0, 0.02, 0, W, { r: 0.055, seg: 2 });
  });
  return {
    torso,
    collar: build((p) => {
      p.ring(0.072, 0.024, 0, 0.305, 0.006, W, { rx: Math.PI / 2 });
    }),
    shirtFront: build((p) => {
      p.box(0.1, 0.17, 0.014, 0, 0.23, 0.113, W, { r: 0.004 });
      for (const s of [-1, 1]) p.box(0.045, 0.2, 0.02, s * 0.066, 0.215, 0.112, '#cfc6c6', { rz: s * 0.3, r: 0.004 });
      p.box(0.032, 0.14, 0.012, 0, 0.215, 0.124, '#c0685a', { r: 0.004 });
    }),
    badge: build((p) => {
      p.cyl(0.047, 0.047, 0.016, 0, 0, 0, '#ffd873', { rx: Math.PI / 2, seg: 14 });
    }),
    badgeFace: build((p) => { p.cyl(0.031, 0.031, 0.012, 0, 0, 0.008, W, { rx: Math.PI / 2, seg: 12 }); }),
    pelvis: build((p) => { p.box(0.28, 0.13, 0.2, 0, 0, 0, W, { r: 0.062, seg: 2 }); }),
    thigh: limb(BONE.thigh, 0.072, 0.062),
    shin: limb(BONE.shin, 0.06, 0.05),
    shoe: build((p) => { p.box(0.12, 0.085, 0.185, 0, -0.005, 0.038, W, { r: 0.042, seg: 2 }); }),
    upper: limb(BONE.upper, 0.064, 0.05),
    fore: limb(BONE.fore, 0.048, 0.042),
    hand: build((p) => { ball(p, 0.057, 0, 0, 0, { sy: 0.9 }); ball(p, 0.025, 0.035, 0.012, 0.028); }),
    head: build((p) => {
      p.ball(R, 0, 0, 0, W, { ws: 18, hs: 13, sy: 0.96 });
      for (const s of [-1, 1]) p.ball(0.052, s * R * 0.99, -0.02, -0.01, W, { sx: 0.6, sy: 1.1 });
      p.ball(0.036, 0, -0.035, R * 0.975, '#f6e3dc', { sz: 0.9 });
      p.cyl(0.07, 0.08, 0.1, 0, -R * 0.95, -0.01, '#e8d8d4', { seg: 10 });
    }),
    eyes: build((p) => {
      for (const s of [-1, 1]) {
        p.ball(0.033, s * 0.082, 0, R - 0.018, '#2a1d1b', { sy: 1.25, sz: 0.6, ws: 9, hs: 7 });
        p.ball(0.01, s * 0.082 + 0.01, 0.014, R + 0.003, '#ffffff', { ws: 6, hs: 5 });
      }
    }),
    brows: build((p) => {
      for (const s of [-1, 1]) p.box(0.062, 0.016, 0.018, s * 0.085, 0.07, R - 0.016, W, { rz: -s * 0.08, ry: s * 0.36, r: 0.007 });
    }),
    cheeks: build((p) => {
      for (const s of [-1, 1]) p.ball(0.033, s * 0.135, -0.058, R - 0.052, '#ffffff', { sy: 0.65, sz: 0.4, ry: s * 0.6, ws: 8, hs: 5 });
    }),
    mouth: build((p) => { p.ball(0.034, 0, 0, 0, '#8d3f3a', { sy: 0.42, sz: 0.4 }); }),
    hair: hairStyles(),
    scarf: build((p) => {
      shell(p, R + 0.028, 0, 0.004, -0.014, { theta: Math.PI * 0.47, rx: -0.48 });
      shell(p, R + 0.026, 0, 0, -0.016, { phi0: Math.PI * 0.82, phi: Math.PI * 1.36, theta0: Math.PI * 0.16, theta: Math.PI * 0.66 });
      p.cyl(0.115, 0.205, 0.17, 0, -0.245, -0.035, W, { seg: 14 });
      p.ball(0.07, 0, -0.205, 0.14, W, { sx: 1.7, sy: 0.75, sz: 0.7 });
    }),
    beard: build((p) => {
      shell(p, R + 0.01, 0, -0.008, 0.002, { phi0: Math.PI * 0.12, phi: Math.PI * 0.76, theta0: Math.PI * 0.63, theta: Math.PI * 0.27 });
      p.box(0.09, 0.025, 0.02, 0, -0.072, R - 0.012, W, { r: 0.008 });
    }),
    glasses: build((p) => {
      for (const s of [-1, 1]) {
        p.ring(0.052, 0.0085, s * 0.084, 0, R + 0.012, W, { seg: 16 });
        p.box(0.012, 0.014, 0.17, s * 0.195, 0.008, R - 0.07, W, { r: 0.004, ry: s * 0.45 });
      }
      p.box(0.064, 0.012, 0.012, 0, 0.018, R + 0.016, W, { r: 0.004 });
    }),
    cup: build((p) => {
      p.cyl(0.042, 0.036, 0.085, 0, 0, 0, W, { seg: 12 });
      p.cyl(0.035, 0.035, 0.004, 0, 0.043, 0, '#6a4030', { seg: 12 });
      p.ring(0.025, 0.008, 0.045, 0, 0, W, { seg: 10 });
    }),
    sheet: build((p) => {
      p.box(0.24, 0.3, 0.012, 0, 0, 0, '#fffaf0', { r: 0.004 });
      for (let i = 0; i < 5; i++) p.box(i === 0 ? 0.13 : 0.18, i === 0 ? 0.028 : 0.012, 0.004, i === 0 ? -0.025 : 0, 0.095 - i * 0.047, 0.009, i === 0 ? '#3f9a5c' : '#b3a796', { r: 0.001 });
      for (let i = 0; i < 4; i++) p.box(0.18, 0.012, 0.004, 0, 0.095 - (i + 1) * 0.047, -0.009, '#b3a796', { r: 0.001 });
    }),
    ground: new THREE.PlaneGeometry(0.66, 0.6).rotateX(-Math.PI / 2),
    box: roundedBox(1, 1, 1, 0.1, 1),
  };
}
