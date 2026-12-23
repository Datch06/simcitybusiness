// What a trade brings to its office: a kitchen, a workbench, a counter, a small film set.
// Everything stands in the east half of the room, where a team of four or less has no desk.
import { placer } from './geom.js';
import { P, mix } from './palette.js';

const STEEL = '#c9ced1', BRICK = '#c4694a', CARD = '#c99a62';

function kitchen(B, x, z, color) {
  // The stove, its hood and its pans, along the wall.
  const w = placer(B.solid, x + 7.7, z + 0.5), g = placer(B.glow, x + 7.7, z + 0.5);
  w.box(3.0, 0.56, 0.6, 0, 0.29, 0, mix(color, P.white, 0.55), { r: 0.03 });
  w.box(3.08, 0.05, 0.66, 0, 0.59, 0, STEEL, { r: 0.015 });
  w.box(0.94, 0.4, 0.02, -0.85, 0.3, 0.31, P.black, { r: 0.02 });
  g.box(0.72, 0.2, 0.012, -0.85, 0.28, 0.325, '#ffb05c');
  for (const [sx, sz] of [[-1.08, -0.13], [-0.62, -0.13], [-1.08, 0.15], [-0.62, 0.15]]) w.cyl(0.13, 0.13, 0.015, sx, 0.62, sz, P.black);
  w.cyl(0.19, 0.17, 0.24, -1.08, 0.74, -0.1, STEEL); w.cyl(0.2, 0.2, 0.02, -1.08, 0.87, -0.1, STEEL); w.ball(0.03, -1.08, 0.9, -0.1, P.black);
  w.cyl(0.17, 0.13, 0.06, -0.62, 0.66, 0.15, P.black); w.box(0.05, 0.03, 0.34, -0.62, 0.68, 0.44, P.woodDark);
  w.box(1.1, 0.24, 0.5, -0.85, 1.5, -0.04, STEEL, { r: 0.04 }); w.box(0.4, 0.42, 0.3, -0.85, 1.8, -0.1, STEEL, { r: 0.03 });
  // A board to cut on, vegetables, and a rail with ladles.
  w.box(0.62, 0.03, 0.36, 0.25, 0.63, 0.05, P.woodLight);
  for (const [sx, sz, c] of [[0.1, 0.02, P.coral], [0.24, 0.12, P.coral], [0.42, 0, P.leaf[1]], [0.38, 0.14, P.mustard]]) w.ball(0.07, sx, 0.7, sz, c);
  w.box(1.4, 0.03, 0.03, 0.6, 1.38, -0.26, P.metal);
  for (let i = 0; i < 4; i++) { w.box(0.02, 0.26, 0.02, 0.1 + i * 0.32, 1.24, -0.24, P.metal); w.ball(0.06, 0.1 + i * 0.32, 1.09, -0.22, i % 2 ? STEEL : BRICK, { sy: 0.7 }); }
  for (const [i, c] of [P.coral, P.mustard, P.sage].entries()) { w.cyl(0.08, 0.08, 0.2, 0.95 + i * 0.2, 0.71, -0.12, c); w.cyl(0.085, 0.085, 0.03, 0.95 + i * 0.2, 0.82, -0.12, P.woodDark); }
  B.obstacle(x + 7.7, z + 0.5, 1.55, 0.34, 0); B.blob(x + 7.7, z + 0.55, 3.4, 1.1, 0);
  B.pool(x + 6.9, z + 1.1, 2.2);
  // Two tables laid for lunch.
  for (const [tx, tz] of [[6.6, 3.7], [8.5, 5.2]]) {
    const t = placer(B.solid, x + tx, z + tz);
    t.cyl(0.26, 0.3, 0.04, 0, 0.02, 0, P.black); t.cyl(0.05, 0.05, 0.46, 0, 0.25, 0, P.black);
    t.cyl(0.58, 0.58, 0.05, 0, 0.5, 0, P.white); t.cyl(0.6, 0.62, 0.1, 0, 0.47, 0, color);
    for (let a = 0; a < 3; a++) { const r = a * 2.1 + tx; t.cyl(0.15, 0.13, 0.02, Math.sin(r) * 0.33, 0.535, Math.cos(r) * 0.33, P.paper); }
    t.cyl(0.035, 0.05, 0.14, 0, 0.6, 0, P.leaf[1]); t.ball(0.055, 0, 0.7, 0, P.coral);
    for (let a = 0; a < 3; a++) { const r = a * 2.1 + tx + 1; t.cyl(0.19, 0.17, 0.05, Math.sin(r) * 0.86, 0.32, Math.cos(r) * 0.86, P.woodLight); t.cyl(0.04, 0.09, 0.3, Math.sin(r) * 0.86, 0.15, Math.cos(r) * 0.86, P.woodDark); }
    B.obstacle(x + tx, z + tz, 0.95, 0.95, 0); B.blob(x + tx, z + tz, 2.2, 2.2, 0);
  }
  // The menu of the day.
  const m = placer(B.solid, x + 9.3, z + 7.1, -0.7);
  m.box(0.62, 0.95, 0.05, 0, 0.5, 0, P.woodDark, { r: 0.02, rx: -0.12 }); m.box(0.52, 0.82, 0.02, 0, 0.5, 0.032, '#3d4a43', { rx: -0.12 });
  for (let i = 0; i < 4; i++) m.box(0.34 - (i % 2) * 0.12, 0.035, 0.01, 0, 0.72 - i * 0.14, 0.02 + i * 0.017, P.paper, { rx: -0.12 });
  B.obstacle(x + 9.3, z + 7.1, 0.35, 0.35, 0);
}

function workshop(B, x, z, color) {
  // The bench, its vise, and every tool at its place on the board.
  const w = placer(B.solid, x + 7.7, z + 0.55);
  w.box(2.9, 0.1, 0.66, 0, 0.52, 0, P.woodLight, { r: 0.02 });
  for (const sx of [-1.3, 1.3]) for (const sz of [-0.24, 0.24]) w.box(0.12, 0.48, 0.12, sx, 0.24, sz, P.woodDark);
  w.box(2.5, 0.05, 0.5, 0, 0.16, 0, P.wood);
  for (const [i, c] of [P.teal, P.coral, P.mustard, P.white].entries()) { w.cyl(0.13, 0.13, 0.2, -0.9 + i * 0.32, 0.29, 0, c); w.cyl(0.135, 0.135, 0.025, -0.9 + i * 0.32, 0.4, 0, STEEL); }
  w.box(0.2, 0.16, 0.2, 1.1, 0.65, 0.12, color); w.box(0.08, 0.16, 0.2, 0.93, 0.65, 0.12, STEEL); w.cyl(0.02, 0.02, 0.3, 1.28, 0.63, 0.12, P.metal, { rz: Math.PI / 2 });
  w.box(0.7, 0.03, 0.16, -0.5, 0.585, 0.08, P.wood, { ry: 0.25 }); w.box(0.3, 0.14, 0.12, 0.25, 0.64, -0.02, P.coral, { r: 0.03 }); w.box(0.3, 0.025, 0.05, 0.5, 0.64, -0.02, STEEL);
  w.box(2.7, 0.95, 0.05, 0, 1.2, -0.3, '#d9b27c', { r: 0.02 });
  w.box(0.05, 0.42, 0.03, -1.05, 1.18, -0.26, P.wood); w.box(0.24, 0.1, 0.05, -1.05, 1.42, -0.26, P.metal);
  w.box(0.05, 0.34, 0.03, -0.62, 1.14, -0.26, P.coral, { rz: 0.4 }); w.box(0.05, 0.34, 0.03, -0.62, 1.14, -0.26, P.coral, { rz: -0.4 });
  w.box(0.62, 0.13, 0.02, 0.05, 1.32, -0.26, STEEL, { rz: 0.08 }); w.box(0.16, 0.16, 0.04, 0.42, 1.35, -0.25, P.woodDark);
  w.box(0.7, 0.07, 0.03, 0.05, 1.02, -0.26, P.mustard);
  w.cyl(0.15, 0.15, 0.04, 1.0, 1.22, -0.25, color, { rx: Math.PI / 2 }); w.cyl(0.07, 0.07, 0.05, 1.0, 1.22, -0.24, '#d9b27c', { rx: Math.PI / 2 });
  B.obstacle(x + 7.7, z + 0.55, 1.5, 0.36, 0); B.blob(x + 7.7, z + 0.6, 3.3, 1.1, 0);
  // Bricks, a wall that begins, and the barrow.
  const b = placer(B.solid, x + 8.6, z + 5.6);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 5 - row; i++) b.box(0.36, 0.16, 0.2, -0.76 + i * 0.38 + (row % 2) * 0.19, 0.08 + row * 0.17, 0, mix(BRICK, P.white, ((i + row) % 3) * 0.09), { r: 0.012 });
  B.obstacle(x + 8.6, z + 5.6, 1.0, 0.2, 0); B.blob(x + 8.6, z + 5.6, 2.3, 0.7, 0);
  const c = placer(B.solid, x + 6.7, z + 4.1, 0.6);
  c.box(0.86, 0.26, 0.56, 0, 0.42, 0, color, { r: 0.07 }); c.box(0.72, 0.1, 0.44, 0, 0.55, 0, '#b9b2a6', { r: 0.05 });
  c.cyl(0.18, 0.18, 0.09, 0.62, 0.18, 0, P.black, { rx: Math.PI / 2 });
  for (const s of [-1, 1]) { c.box(1.0, 0.045, 0.045, -0.55, 0.36, s * 0.24, P.woodDark, { rz: -0.08 }); c.box(0.05, 0.32, 0.05, -0.3, 0.16, s * 0.2, P.metal); }
  B.obstacle(x + 6.7, z + 4.1, 0.75, 0.45, 0.6); B.blob(x + 6.7, z + 4.1, 1.9, 1.1, 0.6);
  // A stepladder and a few planks, and a cone because somebody always trips.
  const l = placer(B.solid, x + 9.1, z + 3.0, -0.45);
  for (const sx of [-0.2, 0.2]) l.box(0.06, 1.7, 0.06, sx, 0.83, 0, P.mustard, { rx: -0.16 });
  for (let i = 0; i < 6; i++) l.box(0.42, 0.045, 0.05, 0, 0.2 + i * 0.27, 0.1 - i * 0.044, P.mustard);
  for (const sx of [-0.2, 0.2]) l.box(0.05, 1.66, 0.05, sx, 0.8, -0.32, P.metal, { rx: 0.2 });
  for (let i = 0; i < 4; i++) l.box(0.16 + (i % 2) * 0.04, 0.05, 1.5, 0.5 + (i % 2) * 0.03, 0.03 + i * 0.055, 0.2, i % 2 ? P.wood : P.woodLight, { ry: (i % 3) * 0.04 });
  B.obstacle(x + 9.2, z + 3.05, 0.55, 0.55, 0); B.blob(x + 9.2, z + 3.05, 1.5, 1.5, 0);
  const k = placer(B.solid, x + 7.2, z + 6.9);
  k.box(0.4, 0.04, 0.4, 0, 0.02, 0, P.coral, { r: 0.015 }); k.cyl(0.04, 0.15, 0.44, 0, 0.25, 0, P.coral); k.cyl(0.085, 0.115, 0.1, 0, 0.27, 0, P.white);
  B.obstacle(x + 7.2, z + 6.9, 0.2, 0.2, 0);
}

function counter(B, x, z, color, rand) {
  // Shelves of small things in every color.
  const w = placer(B.solid, x + 7.7, z + 0.42);
  w.box(3.0, 1.45, 0.06, 0, 0.73, -0.16, mix(color, P.white, 0.6));
  for (let l = 0; l < 4; l++) w.box(3.0, 0.05, 0.38, 0, 0.08 + l * 0.42, 0.02, P.woodLight, { r: 0.012 });
  for (const sx of [-1.5, 0, 1.5]) w.box(0.07, 1.45, 0.38, sx, 0.73, 0.02, P.wood);
  const all = [P.coral, P.mustard, P.teal, P.sage, P.plum, P.paper, color];
  for (let l = 0; l < 3; l++) for (let i = 0; i < 11; i++) {
    const sx = -1.33 + i * 0.265, c = all[Math.floor(rand() * all.length)], y = 0.105 + l * 0.42, pick = (i + l * 2) % 4;
    if (Math.abs(sx) < 0.1) continue;
    if (pick === 0) { w.cyl(0.08, 0.07, 0.15, sx, y + 0.075, 0.05, c); w.box(0.03, 0.08, 0.02, sx + 0.095, y + 0.08, 0.05, c); }
    else if (pick === 1) { w.cyl(0.055, 0.065, 0.2, sx, y + 0.1, 0.05, c); w.cyl(0.025, 0.03, 0.07, sx, y + 0.23, 0.05, c); }
    else if (pick === 2) w.box(0.17, 0.2, 0.17, sx, y + 0.1, 0.05, c, { r: 0.015 });
    else { w.cyl(0.07, 0.07, 0.11, sx, y + 0.055, 0.05, P.paper); w.ball(0.03, sx, y + 0.14, 0.05, '#ffb84d', { sy: 1.6 }); }
  }
  B.obstacle(x + 7.7, z + 0.42, 1.55, 0.24, 0); B.blob(x + 7.7, z + 0.5, 3.4, 0.9, 0);
  // The counter, the till, and a striped awning over it.
  const c = placer(B.solid, x + 7.7, z + 4.3);
  c.box(2.5, 0.56, 0.5, 0, 0.28, 0, color, { r: 0.05 }); c.box(2.62, 0.06, 0.62, 0, 0.59, 0, P.woodLight, { r: 0.025 });
  c.box(0.4, 0.17, 0.34, -0.75, 0.7, 0, P.woodDark, { r: 0.03 }); c.box(0.34, 0.19, 0.05, -0.75, 0.87, -0.08, STEEL, { rx: -0.35 }); c.box(0.36, 0.05, 0.05, -0.75, 0.66, 0.18, P.gold);
  c.box(0.3, 0.34, 0.16, 0.2, 0.79, 0.02, '#e3c397', { r: 0.01 }); c.box(0.14, 0.02, 0.03, 0.2, 0.99, 0.02, P.woodDark);
  c.cyl(0.07, 0.06, 0.14, 0.85, 0.69, 0.05, P.pot[0]); for (const [i, k] of [P.coral, P.mustard, P.paper].entries()) c.ball(0.055, 0.79 + i * 0.06, 0.82 + (i % 2) * 0.05, 0.05, k);
  for (const sx of [-1.22, 1.22]) c.box(0.06, 1.55, 0.06, sx, 0.78, 0.2, P.woodDark);
  for (let i = 0; i < 9; i++) c.box(0.29, 0.05, 0.72, -1.16 + i * 0.29, 1.56, 0.3, i % 2 ? P.paper : color, { rx: 0.32, r: 0.012 });
  B.obstacle(x + 7.7, z + 4.3, 1.32, 0.34, 0); B.blob(x + 7.7, z + 4.35, 2.9, 1.3, 0);
  // Parcels ready to leave.
  const p = placer(B.solid, x + 9.2, z + 6.8, 0.3);
  for (const [bw, h, px, py, r] of [[0.56, 0.36, 0, 0.18, 0], [0.42, 0.28, 0.04, 0.5, 0.4], [0.36, 0.26, -0.52, 0.13, -0.3]]) { p.box(bw, h, bw * 0.8, px, py, 0, CARD, { ry: r, r: 0.012 }); p.box(bw * 0.16, 0.012, bw * 0.81, px, py + h / 2, 0, color, { ry: r }); }
  B.obstacle(x + 9.2, z + 6.8, 0.55, 0.35, 0.3); B.blob(x + 9.1, z + 6.8, 1.5, 0.9, 0.3);
}

function studio(B, x, z, color) {
  // A backdrop, and a stool that waits for somebody interesting.
  const w = placer(B.solid, x + 7.9, z + 0.4);
  for (const sx of [-1.25, 1.25]) { w.cyl(0.03, 0.03, 1.95, sx, 0.98, 0, P.metal, { seg: 8 }); w.box(0.4, 0.03, 0.3, sx, 0.02, 0, P.metal); }
  w.cyl(0.05, 0.05, 2.6, 0, 1.94, 0, P.metal, { rz: Math.PI / 2 });
  w.box(2.3, 1.86, 0.03, 0, 1.0, 0.03, mix(color, P.white, 0.35)); w.box(2.3, 0.02, 1.5, 0, 0.015, 0.78, mix(color, P.white, 0.35));
  B.obstacle(x + 7.9, z + 0.4, 1.35, 0.2, 0);
  const s = placer(B.solid, x + 7.9, z + 1.5);
  s.cyl(0.22, 0.2, 0.07, 0, 0.52, 0, P.woodLight);
  for (let i = 0; i < 4; i++) s.box(0.04, 0.5, 0.04, i < 2 ? -0.12 : 0.12, 0.25, i % 2 ? -0.12 : 0.12, P.woodDark);
  B.obstacle(x + 7.9, z + 1.5, 0.24, 0.24, 0);
  // The camera on its three legs, facing the stool.
  const c = placer(B.solid, x + 7.9, z + 4.3);
  for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5; c.box(0.045, 0.98, 0.045, Math.sin(a) * 0.2, 0.47, Math.cos(a) * 0.2, P.black, { rz: Math.sin(a) * 0.42, rx: -Math.cos(a) * 0.42 }); }
  c.box(0.3, 0.28, 0.5, 0, 1.1, 0, P.black, { r: 0.04 }); c.cyl(0.1, 0.12, 0.26, 0, 1.1, -0.36, P.metal, { rx: Math.PI / 2 }); c.cyl(0.13, 0.13, 0.05, 0, 1.1, -0.5, P.black, { rx: Math.PI / 2 });
  c.box(0.05, 0.18, 0.22, 0.19, 1.12, 0.1, color, { r: 0.01 }); for (const pz of [-0.08, 0.14]) c.cyl(0.11, 0.11, 0.06, 0, 1.33, pz, P.black, { rz: Math.PI / 2 });
  B.obstacle(x + 7.9, z + 4.3, 0.36, 0.45, 0); B.blob(x + 7.9, z + 4.3, 1.3, 1.3, 0);
  // Two lights, and the clapperboard somebody left on a box.
  for (const [lx, lz, yaw] of [[6.0, 2.7, 2.4], [9.55, 2.9, -2.5]]) {
    const l = placer(B.solid, x + lx, z + lz, yaw), g = placer(B.glow, x + lx, z + lz, yaw);
    l.cyl(0.03, 0.03, 1.6, 0, 0.8, 0, P.metal, { seg: 8 }); l.cyl(0.2, 0.24, 0.03, 0, 0.02, 0, P.black);
    l.box(0.56, 0.42, 0.16, 0, 1.62, 0, P.black, { r: 0.03 }); g.box(0.48, 0.34, 0.02, 0, 1.62, 0.09, '#fff0c4');
    B.obstacle(x + lx, z + lz, 0.22, 0.22, 0); B.pool(x + lx + Math.sin(yaw) * 0.8, z + lz + Math.cos(yaw) * 0.8, 2.6);
  }
  const k = placer(B.solid, x + 6.4, z + 5.5, 0.4);
  k.box(0.62, 0.42, 0.44, 0, 0.21, 0, P.woodDark, { r: 0.03 }); k.box(0.62, 0.03, 0.03, 0, 0.36, 0.22, STEEL);
  k.box(0.4, 0.3, 0.03, 0, 0.59, 0.05, P.black, { rx: -0.2 }); for (let i = 0; i < 4; i++) k.box(0.05, 0.07, 0.035, -0.15 + i * 0.1, 0.77, 0.02, P.white, { rz: -0.4 });
  B.obstacle(x + 6.4, z + 5.5, 0.34, 0.26, 0.4); B.blob(x + 6.4, z + 5.5, 1.1, 0.8, 0.4);
}

const THEMES = { kitchen, workshop, counter, studio };
// The desks of a fifth person and more need the place.
export const themed = (room, count) => count <= 4 && Object.hasOwn(THEMES, room.theme ?? '');
export const furnishTheme = (B, room, color, rand) => THEMES[room.theme](B, room.x, room.z, color, rand);
