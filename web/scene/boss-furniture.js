// The boss's own furniture: the large desk, the empty chair and the visitor armchairs.
import { placer } from './geom.js';
import { P, mix } from './palette.js';
import { SCALE as S } from './layout.js';
import { DESK_TOP, SEAT_TOP } from './furniture.js';

// Large desk at (x, z), the boss on its east side looking west.
export function bossDesk(B, x, z, color) {
  // Authored with the boss at -z, then turned to face west.
  const p = placer(B.solid, x, z, -Math.PI / 2, 0, S);
  p.box(2.2, 0.09, 0.92, 0, DESK_TOP, 0, P.woodDark, { r: 0.04, seg: 2 });
  p.box(2.04, 0.015, 0.76, 0, DESK_TOP + 0.048, 0, '#a5754b');
  for (const sx of [-0.86, 0.86]) p.box(0.36, DESK_TOP - 0.04, 0.74, sx, (DESK_TOP - 0.04) / 2, 0, P.woodDark, { r: 0.04 });
  p.box(1.36, 0.34, 0.06, 0, 0.26, 0.3, P.wood, { r: 0.02 });
  p.box(0.22, 0.05, 0.05, 0, 0.3, 0.34, P.gold, { r: 0.02 });
  p.box(0.42, 0.025, 0.3, 0.1, DESK_TOP + 0.065, -0.16, P.metal);
  p.box(0.42, 0.27, 0.02, 0.1, DESK_TOP + 0.19, 0.02, P.metal, { rx: 0.22 });
  p.box(0.24, 0.05, 0.3, -0.7, DESK_TOP + 0.08, 0.05, P.paper, { ry: 0.1, r: 0.01 });
  p.cyl(0.055, 0.048, 0.11, -0.4, DESK_TOP + 0.11, -0.24, color);
  p.cyl(0.075, 0.09, 0.04, 0.82, DESK_TOP + 0.07, 0.12, P.gold);
  p.cyl(0.014, 0.014, 0.3, 0.82, DESK_TOP + 0.22, 0.12, P.gold, { seg: 8 });
  p.ball(0.1, 0.82, DESK_TOP + 0.38, 0.1, '#5d8c6f', { sx: 1.2, sy: 0.6 });
  B.obstacle(x, z, 1.34, 0.57, -Math.PI / 2);
  B.blob(x, z, 3.3, 1.8, -Math.PI / 2);
  // This chair stays empty: the player sits there.
  const cx = x + 1.2;
  const c = placer(B.solid, cx, z, -Math.PI / 2, 0, S);
  c.box(0.6, 0.14, 0.54, 0, 0.27, 0, '#7d4b36', { r: 0.07, seg: 2 });
  c.box(0.62, 0.72, 0.15, 0, 0.66, -0.29, '#7d4b36', { r: 0.075, seg: 2 });
  for (const sx of [-0.33, 0.33]) c.box(0.1, 0.09, 0.44, sx, 0.41, -0.02, '#6a3f2e', { r: 0.04 });
  c.cyl(0.05, 0.05, 0.18, 0, 0.11, 0, P.metal); c.cyl(0.26, 0.28, 0.035, 0, 0.022, 0, P.metal);
  B.obstacle(cx, z, 0.4, 0.4, 0);
}

export function armchair(B, x, z, yaw, color) {
  const a = placer(B.solid, x, z, yaw, 0, S);
  a.box(0.5, 0.12, 0.46, 0, SEAT_TOP - 0.06, 0, color, { r: 0.055, seg: 2 });
  a.box(0.5, 0.36, 0.1, 0, 0.42, -0.24, color, { r: 0.048, seg: 2 });
  for (const sx of [-0.27, 0.27]) a.box(0.08, 0.12, 0.44, sx, 0.33, -0.01, mix(color, P.black, 0.18), { r: 0.035 });
  for (const sx of [-0.2, 0.2]) for (const sz of [-0.18, 0.18]) a.cyl(0.022, 0.016, 0.14, sx, 0.07, sz, P.woodDark, { seg: 8 });
  B.blob(x, z, 0.95, 0.95, 0);
}
