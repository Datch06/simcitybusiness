// Builders for the decor catalogue. Each one draws around its own origin, facing +z.
import { P, mix } from './palette.js';

const leafAt = (r) => P.leaf[Math.floor(r() * P.leaf.length)];
const pot = (p, r, h, color) => {
  p.cyl(r, r * 0.74, h, 0, h / 2, 0, color);
  p.cyl(r * 1.1, r * 1.1, 0.045, 0, h, 0, mix(color, '#ffffff', 0.18));
  p.cyl(r * 0.9, r * 0.9, 0.02, 0, h + 0.025, 0, P.soil);
};

export function monstera(p, rand) {
  pot(p, 0.24, 0.32, P.pot[1]);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, h = 0.52 + (i % 4) * 0.17, d = 0.1 + rand() * 0.18;
    p.cyl(0.012, 0.012, h - 0.3, Math.sin(a) * d * 0.5, 0.3 + (h - 0.3) / 2, Math.cos(a) * d * 0.5, P.leaf[1], { seg: 6 });
    p.ball(0.16, Math.sin(a) * d, h, Math.cos(a) * d, leafAt(rand), { sx: 1, sy: 0.22, sz: 1.25, ry: a, rx: 0.5 });
  }
}
export function cactus(p) {
  pot(p, 0.19, 0.24, P.pot[0]);
  p.box(0.16, 0.58, 0.16, 0, 0.55, 0, P.leaf[1], { r: 0.078, seg: 2 });
  for (const [s, y] of [[-1, 0.54], [1, 0.66]]) { p.box(0.17, 0.09, 0.09, s * 0.12, y, 0, P.leaf[1], { r: 0.044 }); p.box(0.09, 0.24, 0.09, s * 0.2, y + 0.09, 0, P.leaf[1], { r: 0.044 }); }
  p.ball(0.045, 0, 0.87, 0, P.coral);
}
export function palm(p) {
  pot(p, 0.23, 0.3, P.pot[3]);
  for (let i = 0; i < 6; i++) p.cyl(0.05 - i * 0.003, 0.058 - i * 0.003, 0.17, i * 0.012, 0.4 + i * 0.15, 0, i % 2 ? P.wood : P.woodDark, { seg: 8 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    p.ball(0.13, Math.sin(a) * 0.3 + 0.07, 1.2 - (i % 2) * 0.05, Math.cos(a) * 0.3, P.leaf[i % 4], { sx: 0.55, sy: 0.18, sz: 2.6, ry: a, rx: 0.42 });
  }
  p.ball(0.07, 0.07, 1.24, 0, P.woodDark);
}
export function bonsai(p) {
  p.box(0.6, 0.34, 0.36, 0, 0.17, 0, P.woodDark, { r: 0.05 });
  p.box(0.34, 0.09, 0.22, 0, 0.385, 0, P.teal, { r: 0.035 });
  p.cyl(0.028, 0.05, 0.22, -0.03, 0.52, 0, P.woodDark, { rz: -0.35, seg: 7 });
  for (const [x, y, r] of [[0.04, 0.68, 0.15], [-0.11, 0.6, 0.09], [0.16, 0.6, 0.085]]) p.ball(r, x, y, 0, P.leaf[3], { sy: 0.6 });
}
export function flowers(p, rand) {
  p.box(0.82, 0.24, 0.28, 0, 0.12, 0, P.wood, { r: 0.04 });
  for (let i = 0; i < 9; i++) {
    const x = -0.32 + i * 0.08, h = 0.34 + rand() * 0.18;
    p.cyl(0.008, 0.008, h - 0.2, x, 0.2 + (h - 0.2) / 2, 0, P.leaf[2], { seg: 5 });
    p.ball(0.055, x, h, (i % 3 - 1) * 0.05, [P.coral, P.mustard, P.paper, P.plum][i % 4]);
    p.ball(0.08, x, 0.27, 0, leafAt(rand), { sy: 0.55 });
  }
}
export function arcade(p, rand, glow) {
  p.box(0.66, 1.02, 0.56, 0, 0.51, -0.04, P.plum, { r: 0.06, seg: 2 });
  p.box(0.66, 0.44, 0.44, 0, 1.2, -0.1, P.plum, { r: 0.07, seg: 2 });
  p.box(0.52, 0.34, 0.02, 0, 1.2, 0.125, P.black);
  glow.box(0.46, 0.28, 0.012, 0, 1.2, 0.14, '#6fd2c2');
  for (const [x, y, c] of [[-0.1, 1.24, '#ffd36b'], [0.08, 1.14, '#ff8f73'], [0.13, 1.27, '#fff6da']]) glow.box(0.06, 0.05, 0.008, x, y, 0.15, c);
  glow.box(0.56, 0.1, 0.02, 0, 1.48, 0.13, '#ffc66e');
  p.box(0.62, 0.09, 0.3, 0, 0.9, 0.3, P.mustard, { r: 0.035, rx: 0.16 });
  p.cyl(0.015, 0.015, 0.1, -0.16, 0.99, 0.31, P.black, { seg: 8 }); p.ball(0.045, -0.16, 1.05, 0.31, P.coral);
  for (const x of [0.06, 0.18]) p.cyl(0.035, 0.035, 0.035, x, 0.96, 0.31, x > 0.1 ? P.teal : P.paper, { seg: 10 });
  for (const s of [-1, 1]) p.box(0.02, 0.7, 0.4, s * 0.34, 0.55, -0.03, P.mustard);
}
export function aquarium(p, rand, glow, glass) {
  p.box(1.3, 0.42, 0.46, 0, 0.21, 0, P.woodDark, { r: 0.05 });
  p.box(1.22, 0.07, 0.4, 0, 0.455, 0, '#e8d3a0', { r: 0.02 });
  for (let i = 0; i < 8; i++) p.ball(0.03 + rand() * 0.04, -0.5 + i * 0.14, 0.5, (rand() - 0.5) * 0.24, P.rock);
  for (const x of [-0.42, -0.3, 0.38]) for (let k = 0; k < 4; k++) p.ball(0.04, x + Math.sin(k * 2) * 0.03, 0.53 + k * 0.08, -0.08, P.leaf[k % 4], { sy: 1.6, sx: 0.6 });
  glass.box(1.24, 0.5, 0.42, 0, 0.73, 0, '#7fc8d8', { r: 0.02 });
  p.box(1.3, 0.07, 0.46, 0, 1.0, 0, P.black, { r: 0.025 });
  for (const sx of [-0.63, 0.63]) for (const sz of [-0.215, 0.215]) p.box(0.03, 0.52, 0.03, sx, 0.73, sz, P.black);
}
export function pingPong(p) {
  p.box(2.2, 0.07, 1.22, 0, 0.5, 0, '#4f8f6c', { r: 0.02 });
  for (const z of [-0.57, 0, 0.57]) p.box(2.12, 0.004, 0.022, 0, 0.537, z, P.paper);
  for (const x of [-1.07, 1.07]) p.box(0.022, 0.004, 1.16, x, 0.537, 0, P.paper);
  p.box(0.025, 0.14, 1.34, 0, 0.6, 0, P.paper);
  for (const x of [-0.82, 0.82]) for (const z of [-0.42, 0.42]) p.box(0.08, 0.48, 0.08, x, 0.24, z, P.metal, { r: 0.02 });
  for (const s of [-1, 1]) { p.cyl(0.1, 0.1, 0.022, s * 0.72, 0.55, s * 0.24, P.coral); p.box(0.14, 0.022, 0.045, s * 0.86, 0.55, s * 0.24, P.woodLight); }
  p.ball(0.028, 0.28, 0.565, -0.12, P.paper);
}
export function foosball(p) {
  p.box(1.36, 0.28, 0.8, 0, 0.52, 0, P.wood, { r: 0.05 });
  p.box(1.18, 0.02, 0.62, 0, 0.665, 0, '#5c9a63');
  for (let i = 0; i < 4; i++) {
    const x = -0.45 + i * 0.3;
    p.cyl(0.014, 0.014, 1.04, x, 0.75, 0, P.metal, { rx: Math.PI / 2, seg: 8 });
    for (const z of [-0.18, 0.04, 0.2]) p.box(0.05, 0.14, 0.05, x, 0.73, z, i % 2 ? P.coral : P.teal, { r: 0.02 });
    p.cyl(0.028, 0.028, 0.12, x, 0.75, i % 2 ? 0.55 : -0.55, P.black, { rx: Math.PI / 2, seg: 8 });
  }
  for (const x of [-0.6, 0.6]) for (const z of [-0.32, 0.32]) p.box(0.1, 0.42, 0.1, x, 0.21, z, P.woodDark, { r: 0.03 });
}
export function neonSign(p, rand, glow) {
  p.box(1.0, 0.72, 0.06, 0, 1.12, 0, '#3d3140', { r: 0.03 });
  for (const x of [-0.36, 0.36]) p.box(0.06, 0.8, 0.06, x, 0.4, -0.03, P.metal);
  glow.ring(0.19, 0.022, -0.17, 1.14, 0.05, '#ffb36b', { seg: 24 });
  glow.ring(0.19, 0.022, 0.13, 1.1, 0.055, '#7fe0cf', { seg: 3 });
  glow.box(0.5, 0.035, 0.02, 0.05, 0.86, 0.05, '#ff8d8d', { rz: 0.06 });
}
function artPoster(p, shapes) {
  p.box(0.9, 0.7, 0.05, 0, 1.05, 0, P.woodDark, { r: 0.018 });
  p.box(0.8, 0.6, 0.02, 0, 1.05, 0.028, P.paper);
  shapes();
}
export function posterWaves(p) {
  artPoster(p, () => [[P.teal, 0.88], [P.sage, 1.0], [P.mustard, 1.12]].forEach(([c, y], i) => {
    for (let k = 0; k < 6; k++) p.ball(0.07, -0.3 + k * 0.12, y + Math.sin(k * 1.5 + i) * 0.035, 0.04, c, { sz: 0.15, sy: 0.75, noShade: true });
  }));
}
export function posterSuns(p) {
  artPoster(p, () => {
    p.cyl(0.19, 0.19, 0.012, -0.12, 1.12, 0.045, P.coral, { rx: Math.PI / 2, seg: 24 });
    p.cyl(0.11, 0.11, 0.012, 0.18, 0.96, 0.05, P.mustard, { rx: Math.PI / 2, seg: 24 });
    p.box(0.62, 0.05, 0.012, 0, 0.84, 0.045, P.plum);
  });
}
export function rugRound(p) {
  [[1.1, '#d9684e'], [0.88, '#f3e2bd'], [0.62, '#4f9a94'], [0.3, '#f3e2bd']].forEach(([r, c], i) => p.cyl(r, r, 0.014, 0, 0.018 + i * 0.004, 0, c, { seg: 36, noShade: true }));
}
export function rugStripes(p) {
  p.box(2.2, 0.018, 1.4, 0, 0.018, 0, '#f1dfba', { noShade: true });
  [P.coral, P.teal, P.mustard, P.plum].forEach((c, i) => p.box(0.24, 0.022, 1.4, -0.75 + i * 0.5, 0.02, 0, c, { noShade: true }));
}
export function couch(p) {
  p.box(1.8, 0.2, 0.68, 0, 0.14, 0, mix(P.teal, P.black, 0.18), { r: 0.08, seg: 2 });
  p.box(1.8, 0.46, 0.2, 0, 0.4, -0.27, P.teal, { r: 0.09, seg: 2 });
  for (const s of [-0.82, 0.82]) p.box(0.2, 0.26, 0.7, s, 0.34, 0, P.teal, { r: 0.09, seg: 2 });
  for (const s of [-0.36, 0.36]) p.box(0.68, 0.12, 0.48, s, 0.26, 0.07, mix(P.teal, '#ffffff', 0.14), { r: 0.05, seg: 2 });
  p.box(0.3, 0.24, 0.12, 0.55, 0.45, -0.12, P.mustard, { r: 0.055, seg: 2, rz: -0.3 });
}
export function beanBag(p) {
  p.ball(0.42, 0, 0.2, 0, P.coral, { sy: 0.56, ws: 16, hs: 12 });
  p.ball(0.28, 0, 0.34, -0.14, mix(P.coral, '#ffffff', 0.1), { sy: 0.85 });
}
export function bookcase(p, rand) {
  p.box(1.3, 1.3, 0.06, 0, 0.65, -0.14, P.woodDark);
  for (const s of [-0.63, 0.63]) p.box(0.07, 1.3, 0.34, s, 0.65, 0, P.wood, { r: 0.025 });
  for (let l = 0; l <= 3; l++) p.box(1.3, 0.05, 0.34, 0, 0.04 + l * 0.41, 0, P.wood);
  for (let l = 0; l < 3; l++) for (let x = -0.55; x < 0.5; x += 0.085) {
    if (rand() < 0.2) continue;
    const h = 0.22 + rand() * 0.12;
    p.box(0.065, h, 0.22, x, 0.07 + l * 0.41 + h / 2, 0.02, P.books[Math.floor(rand() * P.books.length)]);
  }
}
export function designLamp(p, rand, glow) {
  p.cyl(0.2, 0.22, 0.05, 0, 0.025, 0, P.black);
  p.cyl(0.018, 0.018, 1.3, 0, 0.68, 0, P.gold, { seg: 8 });
  p.ball(0.2, 0, 1.4, 0, P.coral, { sy: 0.75 });
  glow.cyl(0.14, 0.14, 0.03, 0, 1.27, 0, '#ffd58a');
}
export function globe(p) {
  p.cyl(0.17, 0.2, 0.05, 0, 0.025, 0, P.woodDark);
  p.cyl(0.025, 0.03, 0.4, 0, 0.24, 0, P.woodDark, { seg: 8 });
  p.ball(0.25, 0, 0.66, 0, '#5f9bb8', { ws: 20, hs: 14 });
  for (const [x, y, z, r] of [[0.12, 0.76, 0.17, 0.1], [-0.15, 0.62, 0.17, 0.09], [0.02, 0.55, 0.21, 0.07], [-0.08, 0.82, -0.14, 0.11]]) p.ball(r, x, y, z, P.leaf[2], { sz: 0.6 });
  p.ring(0.285, 0.015, 0, 0.66, 0, P.gold, { seg: 28, rz: 0.4 });
}
export function waterCooler(p, rand, glow, glass) {
  p.box(0.36, 0.7, 0.34, 0, 0.35, 0, P.paper, { r: 0.05 });
  p.box(0.24, 0.16, 0.02, 0, 0.5, 0.175, P.metal);
  p.box(0.04, 0.05, 0.05, -0.06, 0.55, 0.19, '#5f9bd0'); p.box(0.04, 0.05, 0.05, 0.06, 0.55, 0.19, P.coral);
  glass.cyl(0.14, 0.14, 0.38, 0, 0.93, 0, '#7fc4ea');
  p.cyl(0.06, 0.06, 0.05, 0, 1.14, 0, '#5f9bd0');
}
export function whiteboard(p) {
  p.box(1.5, 0.86, 0.05, 0, 0.98, 0, P.metal, { r: 0.018 });
  p.box(1.4, 0.76, 0.02, 0, 0.98, 0.028, '#fbf8f0');
  for (const [x, y, c] of [[-0.45, 1.15, P.mustard], [-0.2, 1.17, '#8fc7b5'], [-0.44, 0.92, P.coral]]) p.box(0.18, 0.18, 0.012, x, y, 0.045, c);
  for (let i = 0; i < 4; i++) p.box(0.46 - (i % 2) * 0.13, 0.026, 0.008, 0.28, 1.2 - i * 0.13, 0.042, P.teal);
  for (const s of [-0.6, 0.6]) { p.box(0.05, 0.56, 0.05, s, 0.28, 0, P.metal); p.box(0.07, 0.04, 0.42, s, 0.02, 0, P.metal); }
}
export function guitar(p) {
  p.box(0.3, 0.06, 0.3, 0, 0.03, 0, P.black);
  p.ball(0.21, 0, 0.3, 0, '#d9914a', { sz: 0.32, ws: 16 }); p.ball(0.15, 0, 0.55, 0, '#d9914a', { sz: 0.4, ws: 16 });
  p.cyl(0.055, 0.055, 0.02, 0, 0.42, 0.075, P.black, { rx: Math.PI / 2 });
  p.box(0.065, 0.55, 0.04, 0, 0.9, 0, P.woodDark);
  p.box(0.11, 0.16, 0.035, 0, 1.22, 0, P.woodDark, { r: 0.015 });
}
export function vending(p, rand, glow) {
  p.box(0.82, 1.42, 0.62, 0, 0.71, 0, P.coral, { r: 0.07, seg: 2 });
  p.box(0.54, 0.98, 0.02, -0.08, 0.82, 0.318, P.black);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) glow.cyl(0.04, 0.04, 0.13, -0.27 + c * 0.125, 0.49 + r * 0.22, 0.34, [P.mustard, P.teal, P.paper, P.sage][(r + c) % 4]);
  p.box(0.13, 0.42, 0.02, 0.29, 0.98, 0.318, P.paper);
  p.box(0.5, 0.14, 0.02, -0.08, 0.2, 0.318, P.metal);
}
export function piano(p) {
  p.box(1.5, 0.95, 0.42, 0, 0.5, -0.1, P.woodDark, { r: 0.03 });
  p.box(1.56, 0.05, 0.5, 0, 1.0, -0.08, mix(P.woodDark, '#ffffff', 0.12), { r: 0.02 });
  p.box(1.42, 0.07, 0.24, 0, 0.62, 0.22, P.woodDark, { r: 0.02 });
  p.box(1.34, 0.03, 0.17, 0, 0.665, 0.23, P.paper);
  for (let i = 0; i < 14; i++) if (![2, 6, 9, 13].includes(i)) p.box(0.045, 0.03, 0.1, -0.6 + i * 0.092, 0.69, 0.195, P.black);
  p.box(0.5, 0.26, 0.02, 0, 0.84, 0.125, P.paper, { rx: -0.2 });
  for (const s of [-1, 1]) p.box(0.06, 0.6, 0.1, s * 0.66, 0.3, 0.28, P.woodDark);
  p.box(0.62, 0.07, 0.28, 0, 0.42, 0.62, P.plum, { r: 0.03 });
  for (const s of [-1, 1]) p.box(0.05, 0.4, 0.22, s * 0.24, 0.2, 0.62, P.woodDark);
}
export function telescope(p) {
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; p.cyl(0.016, 0.02, 0.92, Math.sin(a) * 0.17, 0.43, Math.cos(a) * 0.17, P.wood, { rx: -Math.cos(a) * 0.38, rz: Math.sin(a) * 0.38, seg: 7 }); }
  p.ball(0.055, 0, 0.87, 0, P.metal);
  p.cyl(0.085, 0.1, 0.72, 0, 1.02, 0.1, P.teal, { rx: 0.95, seg: 14 });
  p.cyl(0.115, 0.115, 0.07, 0, 1.23, 0.4, P.gold, { rx: 0.95, seg: 14 });
  p.cyl(0.05, 0.05, 0.16, 0, 0.76, -0.27, P.gold, { rx: 0.95, seg: 10 });
}
export function jukebox(p, rand, glow) {
  p.box(0.82, 0.86, 0.5, 0, 0.43, 0, P.coral, { r: 0.05, seg: 2 });
  p.cyl(0.41, 0.41, 0.5, 0, 0.88, 0, P.coral, { rx: Math.PI / 2, seg: 20 });
  glow.cyl(0.35, 0.35, 0.02, 0, 0.88, 0.25, '#ffd98a', { rx: Math.PI / 2, seg: 20 });
  p.cyl(0.24, 0.24, 0.03, 0, 0.88, 0.26, P.black, { rx: Math.PI / 2, seg: 18 });
  p.cyl(0.08, 0.08, 0.04, 0, 0.88, 0.265, P.mustard, { rx: Math.PI / 2, seg: 12 });
  for (const s of [-1, 1]) glow.box(0.05, 0.74, 0.02, s * 0.35, 0.44, 0.255, s > 0 ? '#7fe0d0' : '#ffb27a');
  for (let i = 0; i < 5; i++) p.box(0.52, 0.045, 0.02, 0, 0.16 + i * 0.08, 0.255, P.gold);
}
export function trophy(p) {
  p.box(0.52, 0.62, 0.52, 0, 0.31, 0, P.paper, { r: 0.04 });
  p.box(0.3, 0.12, 0.02, 0, 0.36, 0.265, P.gold);
  p.cyl(0.17, 0.2, 0.07, 0, 0.66, 0, P.woodDark, { seg: 14 });
  p.cyl(0.035, 0.09, 0.2, 0, 0.78, 0, P.gold, { seg: 12 });
  p.cyl(0.24, 0.08, 0.34, 0, 1.03, 0, P.gold, { seg: 18 });
  p.cyl(0.255, 0.255, 0.035, 0, 1.2, 0, mix(P.gold, '#ffffff', 0.35), { seg: 18 });
  for (const s of [-1, 1]) { p.box(0.13, 0.03, 0.04, s * 0.29, 1.13, 0, P.gold); p.box(0.03, 0.17, 0.04, s * 0.345, 1.06, 0, P.gold); p.box(0.12, 0.03, 0.04, s * 0.27, 0.98, 0, P.gold); }
}
