// Office furniture, authored facing +z. Each builder drops parts into the builder context `B`.
import { placer } from './geom.js';
import { P, mix } from './palette.js';
import { SCALE as S } from './layout.js';

export const DESK_TOP = 0.49;
export const SEAT_TOP = 0.255;

// Desk seen from the worker: the worker sits at -z looking towards +z.
export function desk(B, x, z, yaw, color, rand) {
  const d = placer(B.solid, x, z, yaw, 0, S);
  d.box(1.3, 0.07, 0.66, 0, DESK_TOP - 0.035, 0, P.woodLight, { r: 0.03 });
  d.box(1.24, 0.02, 0.6, 0, DESK_TOP - 0.075, 0, P.woodDark);
  for (const sx of [-0.58, 0.58]) d.box(0.07, DESK_TOP - 0.07, 0.56, sx, (DESK_TOP - 0.07) / 2, 0, P.wood, { r: 0.025 });
  d.box(1.14, 0.26, 0.04, 0, 0.28, 0.27, color, { r: 0.015 });
  d.box(0.34, 0.025, 0.14, 0, DESK_TOP + 0.012, -0.17, P.white, { r: 0.01 });
  d.box(0.07, 0.03, 0.1, -0.27, DESK_TOP + 0.015, -0.16, P.white, { r: 0.015 });
  const screens = [];
  for (const [i, sx, ry, w] of [[0, 0.14, -0.1, 0.52], [1, -0.4, 0.4, 0.34]]) {
    const sz = i ? 0.1 : 0.17, h = 0.31, y = DESK_TOP + 0.27;
    d.box(w + 0.04, h + 0.04, 0.045, sx, y, sz, P.black, { r: 0.018, ry });
    d.box(0.05, 0.12, 0.04, sx, DESK_TOP + 0.07, sz + 0.02, P.metal, { ry });
    d.cyl(0.08, 0.09, 0.018, sx, DESK_TOP + 0.01, sz + 0.02, P.metal);
    // The lit face is towards the worker (-z).
    const c = Math.cos(ry), s = Math.sin(ry);
    const nx = -s, nz = -c;
    const [wx, wz] = d.at(sx + nx * 0.027, sz + nz * 0.027);
    screens.push({ x: wx, y: y * S, z: wz, w: w * S, h: h * S, yaw: yaw + ry + Math.PI });
  }
  const pick = rand();
  if (pick < 0.4) { d.cyl(0.05, 0.045, 0.1, 0.46, DESK_TOP + 0.05, -0.12, rand() < 0.5 ? color : P.white); }
  else if (pick < 0.7) {
    d.box(0.2, 0.02, 0.26, 0.45, DESK_TOP + 0.01, -0.08, P.paper, { ry: 0.2, r: 0.005 });
    d.box(0.19, 0.02, 0.25, 0.46, DESK_TOP + 0.03, -0.07, color, { ry: -0.12, r: 0.005 });
  } else { d.cyl(0.055, 0.045, 0.09, 0.48, DESK_TOP + 0.045, 0.06, P.pot[0]); d.ball(0.085, 0.48, DESK_TOP + 0.15, 0.06, P.leaf[0]); }
  B.obstacle(x, z, 0.66 * S, 0.34 * S, yaw);
  B.blob(x, z, 1.75 * S, 1.05 * S, yaw);
  return screens;
}

// Rolling chair; the moving one is instanced elsewhere, this returns its two geometries.
export function chairParts(kitFrame, kitSeat) {
  const f = placer(kitFrame, 0, 0, 0), s = placer(kitSeat, 0, 0, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    f.box(0.04, 0.035, 0.22, Math.sin(a) * 0.1, 0.05, Math.cos(a) * 0.1, P.metal, { ry: a });
    f.ball(0.028, Math.sin(a) * 0.2, 0.028, Math.cos(a) * 0.2, P.black, { ws: 6, hs: 4 });
  }
  f.cyl(0.03, 0.03, 0.14, 0, 0.12, 0, P.metal, { seg: 8 });
  f.box(0.05, 0.3, 0.035, 0, 0.3, -0.19, P.metal);
  s.box(0.36, 0.07, 0.34, 0, SEAT_TOP - 0.035, -0.01, '#ffffff', { r: 0.032 });
  s.box(0.35, 0.3, 0.07, 0, 0.5, -0.2, '#ffffff', { r: 0.034, rx: -0.08 });
}

export function plant(B, x, z, size = 1, rand = Math.random) {
  const p = placer(B.solid, x, z, rand() * 6);
  const pot = P.pot[Math.floor(rand() * P.pot.length)];
  p.cyl(0.19 * size, 0.14 * size, 0.3 * size, 0, 0.15 * size, 0, pot);
  p.cyl(0.215 * size, 0.215 * size, 0.05 * size, 0, 0.31 * size, 0, mix(pot, '#ffffff', 0.18));
  p.cyl(0.17 * size, 0.17 * size, 0.03 * size, 0, 0.335 * size, 0, P.soil);
  if (rand() < 0.5) {
    p.cyl(0.025, 0.035, 0.4 * size, 0, 0.52 * size, 0, P.woodDark, { seg: 7 });
    for (const [bx, by, bz, br] of [[0, 0.9, 0, 0.25], [0.15, 0.72, 0.05, 0.16], [-0.14, 0.78, -0.06, 0.17], [0.02, 1.1, 0.02, 0.15]]) {
      p.ball(br * size, bx * size, by * size, bz * size, P.leaf[Math.floor(rand() * 4)]);
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, lean = 0.35 + rand() * 0.5;
      p.ball(0.1 * size, Math.sin(a) * lean * 0.22 * size, (0.55 + rand() * 0.14) * size, Math.cos(a) * lean * 0.22 * size,
        P.leaf[i % 4], { sx: 0.55, sy: 2.4, sz: 0.3, ry: a, rx: lean * 0.8 });
    }
  }
  B.obstacle(x, z, 0.17 * size, 0.17 * size, 0);
  B.blob(x, z, 0.8 * size, 0.8 * size, 0);
}

export function floorLamp(B, x, z, color) {
  const p = placer(B.solid, x, z), g = placer(B.glow, x, z);
  p.cyl(0.15, 0.17, 0.035, 0, 0.018, 0, P.woodDark);
  p.cyl(0.018, 0.018, 1.2, 0, 0.62, 0, P.metal, { seg: 8 });
  p.cyl(0.11, 0.19, 0.22, 0, 1.3, 0, mix(color, P.white, 0.55));
  g.cyl(0.165, 0.165, 0.025, 0, 1.185, 0, '#ffd58a');
  g.ball(0.06, 0, 1.4, 0, '#ffe3a8');
  B.obstacle(x, z, 0.16, 0.16, 0);
  B.blob(x, z, 0.55, 0.55, 0);
  B.pool(x, z, 2.6);
}

export function shelf(B, x, z, yaw, width, rand, height = 1.15) {
  const p = placer(B.solid, x, z, yaw);
  p.box(width, height, 0.06, 0, height / 2, -0.14, P.woodDark, { r: 0.02 });
  for (const sx of [-width / 2 + 0.03, width / 2 - 0.03]) p.box(0.07, height, 0.34, sx, height / 2, 0, P.wood, { r: 0.025 });
  const levels = Math.max(2, Math.round(height / 0.38));
  for (let l = 0; l <= levels; l++) p.box(width, 0.045, 0.34, 0, 0.04 + (l * (height - 0.07)) / levels, 0, P.wood, { r: 0.015 });
  for (let l = 0; l < levels; l++) {
    const y = 0.065 + (l * (height - 0.07)) / levels, room = (height - 0.07) / levels - 0.07;
    let cx = -width / 2 + 0.14;
    while (cx < width / 2 - 0.16) {
      const t = rand();
      if (t < 0.68) {
        const bw = 0.045 + rand() * 0.04, bh = room * (0.65 + rand() * 0.3);
        p.box(bw, bh, 0.22, cx + bw / 2, y + bh / 2, 0.02, P.books[Math.floor(rand() * P.books.length)], { r: 0.008 });
        cx += bw + 0.006;
      } else if (t < 0.8) { p.cyl(0.05, 0.065, 0.11, cx + 0.07, y + 0.055, 0.02, P.pot[Math.floor(rand() * 4)]); cx += 0.18; }
      else cx += 0.12;
    }
  }
  B.obstacle(x, z, width / 2, 0.19, yaw);
  B.blob(x, z, width + 0.3, 0.7, yaw);
}

export function sofa(B, x, z, yaw, color, width = 1.9) {
  const p = placer(B.solid, x, z, yaw);
  p.box(width, 0.2, 0.7, 0, 0.14, 0, mix(color, P.black, 0.18), { r: 0.08, seg: 2 });
  p.box(width, 0.46, 0.2, 0, 0.4, -0.29, color, { r: 0.09, seg: 2 });
  for (const sx of [-width / 2 + 0.09, width / 2 - 0.09]) p.box(0.2, 0.26, 0.72, sx, 0.34, 0, color, { r: 0.09, seg: 2 });
  const inner = width - 0.4;
  for (const i of [-1, 1]) p.box(inner / 2 - 0.02, 0.12, 0.5, (i * inner) / 4, 0.25, 0.07, mix(color, P.white, 0.14), { r: 0.05, seg: 2 });
  p.box(0.32, 0.26, 0.12, -inner / 2 + 0.18, 0.44, -0.14, P.paper, { r: 0.055, seg: 2, rz: 0.25 });
  B.obstacle(x, z, width / 2, 0.38, yaw);
  B.blob(x, z, width + 0.5, 1.2, yaw);
}

export function coffeeBar(B, x, z, yaw, color) {
  const p = placer(B.solid, x, z, yaw);
  p.box(1.7, 0.56, 0.52, 0, 0.28, 0, color, { r: 0.05 });
  p.box(1.8, 0.06, 0.6, 0, 0.59, 0, P.woodLight, { r: 0.025 });
  for (const sx of [-0.56, 0, 0.56]) { p.box(0.5, 0.44, 0.02, sx, 0.29, 0.262, mix(color, P.white, 0.22), { r: 0.008 }); p.ball(0.022, sx + 0.17, 0.4, 0.285, P.gold, { ws: 8, hs: 6 }); }
  p.box(0.42, 0.44, 0.34, -0.45, 0.84, -0.05, P.black, { r: 0.08, seg: 2 });
  p.box(0.34, 0.1, 0.06, -0.45, 0.98, 0.13, P.coral, { r: 0.02 });
  p.box(0.26, 0.03, 0.14, -0.45, 0.66, 0.15, P.metal);
  p.cyl(0.045, 0.038, 0.08, -0.45, 0.715, 0.15, P.white);
  for (let i = 0; i < 4; i++) p.cyl(0.045, 0.038, 0.08, 0.05 + i * 0.12, 0.66, 0.08 - (i % 2) * 0.14, [P.white, P.coral, P.teal, P.mustard][i]);
  p.cyl(0.11, 0.11, 0.16, 0.65, 0.7, -0.08, P.paper);
  p.cyl(0.115, 0.115, 0.03, 0.65, 0.795, -0.08, P.woodDark);
  B.obstacle(x, z, 0.9, 0.3, yaw);
  B.blob(x, z, 2.2, 1, yaw);
}

export function table(B, x, z, w, d, h = 0.3) {
  const p = placer(B.solid, x, z);
  p.box(w, 0.06, d, 0, h, 0, P.woodLight, { r: 0.028, seg: 2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(0.07, h, 0.07, sx * (w / 2 - 0.12), h / 2, sz * (d / 2 - 0.12), P.woodDark, { r: 0.02 });
  B.obstacle(x, z, w / 2, d / 2, 0);
  B.blob(x, z, w + 0.35, d + 0.35, 0);
}

export function rug(B, x, z, w, d, color, y = 0.012) {
  const p = placer(B.flat, x, z);
  p.box(w, 0.018, d, 0, y, 0, mix(color, P.white, 0.08), { r: 0.009, noShade: true });
  p.box(w - 0.24, 0.02, d - 0.24, 0, y + 0.003, 0, mix(color, P.white, 0.55), { r: 0.009, noShade: true });
  p.box(w - 0.36, 0.022, d - 0.36, 0, y + 0.006, 0, mix(color, P.white, 0.2), { r: 0.009, noShade: true });
}

export function poster(B, x, z, yaw, y, rand) {
  const p = placer(B.solid, x, z, yaw);
  const cols = [P.coral, P.teal, P.mustard, P.plum, P.sage];
  const a = cols[Math.floor(rand() * 5)], b = cols[Math.floor(rand() * 5)];
  p.box(0.66, 0.5, 0.04, 0, y, 0, P.woodDark, { r: 0.015, noShade: true });
  p.box(0.58, 0.42, 0.02, 0, y, 0.022, P.paper, { r: 0.006, noShade: true });
  p.cyl(0.1, 0.1, 0.012, -0.1 + rand() * 0.2, y + 0.04, 0.036, a, { rx: Math.PI / 2, noShade: true, seg: 20 });
  p.box(0.4, 0.07, 0.012, 0, y - 0.11, 0.037, b, { r: 0.005, noShade: true });
}
