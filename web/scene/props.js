// Small things that make a room look used. Procedural, merged with the rest of the room.
import { placer } from './geom.js';
import { P, mix } from './palette.js';

export function bench(B, x, z, yaw, color) {
  const p = placer(B.solid, x, z, yaw);
  p.box(1.9, 0.08, 0.46, 0, 0.27, 0, P.woodLight, { r: 0.03 });
  for (const sx of [-0.8, 0.8]) p.box(0.1, 0.24, 0.38, sx, 0.12, 0, P.woodDark, { r: 0.03 });
  for (const [sx, c] of [[-0.5, color], [0.45, mix(color, P.white, 0.45)]]) p.box(0.55, 0.09, 0.4, sx, 0.345, 0, c, { r: 0.04, seg: 2 });
  B.obstacle(x, z, 0.98, 0.25, yaw);
  B.blob(x, z, 2.2, 0.8, yaw);
}

export function coatRack(B, x, z, color) {
  const p = placer(B.solid, x, z);
  p.cyl(0.2, 0.22, 0.04, 0, 0.02, 0, P.woodDark);
  p.cyl(0.03, 0.03, 1.4, 0, 0.72, 0, P.woodDark, { seg: 8 });
  p.ball(0.06, 0, 1.45, 0, P.woodDark);
  p.box(0.26, 0.55, 0.12, 0.13, 0.95, 0.04, color, { r: 0.055, rz: -0.08 });
  p.box(0.22, 0.48, 0.11, -0.13, 1.0, -0.04, P.teal, { r: 0.05, rz: 0.1 });
  p.cyl(0.1, 0.13, 0.08, 0.02, 1.44, 0.03, P.mustard);
  B.obstacle(x, z, 0.22, 0.22, 0);
  B.blob(x, z, 0.7, 0.7, 0);
}

export function parcels(B, x, z, rand) {
  const p = placer(B.solid, x, z, rand() * 0.5);
  const card = '#c99a62';
  for (const [w, h, d, px, py, pz, ry] of [[0.5, 0.34, 0.42, 0, 0.17, 0, 0.1], [0.36, 0.26, 0.34, 0.02, 0.47, 0.02, -0.3], [0.3, 0.22, 0.3, -0.45, 0.11, 0.18, 0.5]]) {
    p.box(w, h, d, px, py, pz, card, { ry, r: 0.015 });
    p.box(w * 0.18, 0.012, d + 0.01, px, py + h / 2, pz, '#efe0bd', { ry });
  }
  B.obstacle(x, z, 0.45, 0.35, 0);
  B.blob(x, z, 1.2, 0.9, 0);
}

export function waterFountain(B, x, z) {
  const p = placer(B.solid, x, z);
  p.box(0.34, 0.7, 0.32, 0, 0.35, 0, P.white, { r: 0.05 });
  p.cyl(0.15, 0.15, 0.34, 0, 0.9, 0, '#8fd3e8');
  p.cyl(0.05, 0.05, 0.06, 0, 1.1, 0, '#8fd3e8');
  p.box(0.12, 0.05, 0.06, 0, 0.5, 0.19, P.metal);
  B.obstacle(x, z, 0.19, 0.18, 0);
  B.blob(x, z, 0.65, 0.65, 0);
}

export function magazines(B, x, z, y, color) {
  const p = placer(B.solid, x, z);
  [color, P.coral, P.paper].forEach((c, i) => p.box(0.24, 0.015, 0.3, -0.18 + i * 0.17, y + 0.012 + i * 0.004, (i - 1) * 0.05, c, { ry: (i - 1) * 0.3 }));
}

export function wallClock(B, x, z, y) {
  const p = placer(B.solid, x, z);
  p.cyl(0.2, 0.2, 0.05, 0, y, 0, P.woodDark, { rx: Math.PI / 2, noShade: true, seg: 18 });
  p.cyl(0.165, 0.165, 0.02, 0, y, 0.025, P.paper, { rx: Math.PI / 2, noShade: true, seg: 18 });
  // Ten past ten: a wall clock that does not pretend to tell the time.
  for (const [len, a] of [[0.1, 0.9], [0.13, -1.05]]) p.box(0.022, len, 0.012, -Math.sin(a) * len / 2, y + Math.cos(a) * len / 2, 0.042, P.black, { rz: a, noShade: true });
}

export function noticeBoard(B, x, z, yaw, rand) {
  const p = placer(B.solid, x, z, yaw);
  p.box(1.2, 0.62, 0.05, 0, 0.82, 0, P.woodDark, { r: 0.015 });
  p.box(1.1, 0.52, 0.02, 0, 0.82, 0.025, '#d9b27c');
  for (let i = 0; i < 7; i++) p.box(0.16, 0.18, 0.012, -0.42 + (i % 4) * 0.27 + rand() * 0.05, i < 4 ? 0.94 : 0.7, 0.042, [P.paper, P.mustard, P.coral, P.teal][i % 4], { rz: (rand() - 0.5) * 0.25 });
  for (const sx of [-0.5, 0.5]) p.box(0.06, 0.52, 0.06, sx, 0.26, 0, P.woodDark);
  B.obstacle(x, z, 0.62, 0.12, yaw);
}

export function sideboard(B, x, z, yaw, color) {
  const p = placer(B.solid, x, z, yaw);
  p.box(1.5, 0.5, 0.42, 0, 0.27, 0, mix(color, P.white, 0.3), { r: 0.035 });
  p.box(1.56, 0.05, 0.48, 0, 0.545, 0, P.woodLight, { r: 0.02 });
  for (const sx of [-0.37, 0.37]) p.ball(0.022, sx * 0.25, 0.3, 0.22, P.gold, { ws: 6, hs: 4 });
  p.cyl(0.09, 0.11, 0.22, -0.45, 0.68, 0, P.black);
  for (const [i, sx] of [-0.15, 0.02, 0.19].entries()) p.cyl(0.04, 0.035, 0.07, sx, 0.605, 0.05 - (i % 2) * 0.1, [P.white, color, P.mustard][i]);
  p.cyl(0.12, 0.08, 0.07, 0.5, 0.61, 0, P.woodDark);
  for (const [sx, c] of [[0.46, P.coral], [0.55, P.mustard], [0.5, P.sage]]) p.ball(0.05, sx, 0.66, sx - 0.5, c, { ws: 8, hs: 6 });
  B.obstacle(x, z, 0.78, 0.23, yaw);
  B.blob(x, z, 1.9, 0.75, yaw);
}

export function laptop(B, x, z, y, yaw, color) {
  const p = placer(B.solid, x, z, yaw);
  p.box(0.34, 0.018, 0.24, 0, y + 0.009, 0, P.metal);
  p.box(0.34, 0.23, 0.014, 0, y + 0.12, 0.15, color, { rx: 0.28 });
}

export function mug(B, x, z, y, color) {
  const p = placer(B.solid, x, z);
  p.cyl(0.048, 0.042, 0.09, 0, y + 0.045, 0, color, { seg: 10 });
  p.cyl(0.038, 0.038, 0.006, 0, y + 0.092, 0, '#6a4030', { seg: 10 });
}

export function papers(B, x, z, y) {
  const p = placer(B.solid, x, z);
  for (let i = 0; i < 3; i++) p.box(0.22, 0.014, 0.3, 0, y + 0.008 + i * 0.014, 0, i === 2 ? '#fffaf0' : P.paper, { ry: i * 0.18 - 0.2 });
}

export function flipChart(B, x, z, color, rand) {
  const p = placer(B.solid, x, z);
  for (const sx of [-0.36, 0.36]) p.box(0.05, 1.15, 0.05, sx, 0.56, 0, P.metal, { rz: sx * 0.12 });
  p.box(0.8, 0.66, 0.04, 0, 0.95, 0.03, P.paper);
  for (let i = 0; i < 4; i++) p.box(0.16 + rand() * 0.34, 0.045, 0.012, -0.08, 1.16 - i * 0.13, 0.058, i === 0 ? color : '#8a7b70');
  B.obstacle(x, z, 0.42, 0.14, 0);
  B.blob(x, z, 1.1, 0.5, 0);
}
