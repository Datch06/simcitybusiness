// The floating diorama: the slab of land under the building, the garden around it and unused plots.
import { placer } from './geom.js';
import { P, mix } from './palette.js';
import { sofa } from './furniture.js';
import { FRONT } from './layout.js';

const MARGIN = 2.3;

export function tree(B, x, z, s, rand) {
  const p = placer(B.solid, x, z, rand() * 6);
  p.cyl(0.09 * s, 0.15 * s, 0.8 * s, 0, 0.4 * s, 0, P.woodDark, { seg: 8 });
  const leaf = P.leaf[Math.floor(rand() * 4)];
  if (rand() < 0.3) {
    for (let i = 0; i < 3; i++) p.cone((0.66 - i * 0.14) * s, 0.7 * s, 0, (0.9 + i * 0.38) * s, 0, mix(leaf, '#2f5b43', 0.25), { seg: 9 });
  } else {
    p.ball(0.62 * s, 0, 1.18 * s, 0, leaf, { sy: 0.92 });
    p.ball(0.42 * s, 0.38 * s, 0.98 * s, 0.1 * s, mix(leaf, '#e8d26a', 0.16));
    p.ball(0.4 * s, -0.34 * s, 1.44 * s, -0.08 * s, mix(leaf, '#f3e39a', 0.2));
  }
  B.blob(x, z, 1.7 * s, 1.7 * s, 0, -0.04);
}

function bush(B, x, z, s, rand) {
  const p = placer(B.solid, x, z, rand() * 6);
  const leaf = P.leaf[Math.floor(rand() * 4)];
  p.ball(0.3 * s, 0, 0.16 * s, 0, leaf, { sy: 0.8 });
  p.ball(0.22 * s, 0.27 * s, 0.11 * s, 0.05, mix(leaf, '#e8d26a', 0.12), { sy: 0.8 });
  if (rand() < 0.45) {
    const fl = [P.coral, P.mustard, '#f3ead8', P.plum][Math.floor(rand() * 4)];
    for (let i = 0; i < 4; i++) p.ball(0.045 * s, (rand() - 0.5) * 0.4 * s, (0.34 + rand() * 0.06) * s, (rand() - 0.3) * 0.3 * s, fl, { ws: 7, hs: 5 });
  }
}

export function island(B, plan, rand) {
  const { minX, maxX, minZ, maxZ } = plan.bounds;
  const x0 = minX - MARGIN, x1 = maxX + MARGIN, z0 = minZ - MARGIN, z1 = maxZ + FRONT;
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const g = placer(B.flat, 0, 0);
  g.box(w, 0.5, d, cx, -0.39, cz, P.grass, { r: 0.24, seg: 2, noShade: true });
  const e = placer(B.under, 0, 0);
  e.box(w - 0.35, 1.0, d - 0.35, cx, -1.05, cz, P.earth, { r: 0.45, seg: 2 });
  e.box(w * 0.82, 0.9, d * 0.8, cx - w * 0.02, -1.9, cz, P.earthDeep, { r: 0.42, seg: 2 });
  e.box(w * 0.55, 0.8, d * 0.52, cx + w * 0.04, -2.6, cz + d * 0.02, '#714530', { r: 0.38, seg: 2 });
  for (let i = 0; i < 16; i++) {
    const rx = cx + (rand() - 0.5) * w * 0.8, rz = cz + (rand() - 0.5) * d * 0.8;
    const h = 0.6 + rand() * 1.5;
    e.cone(0.45 + rand() * 0.6, h, rx, -2.2 - h / 2 - rand() * 0.6, rz, rand() < 0.5 ? P.earthDeep : '#714530', { rx: Math.PI, seg: 7 });
  }
  // Stones set into the earth band, all around the edge.
  for (let i = 0; i < 46; i++) {
    const t = rand(), edge = i % 4;
    const px = edge < 2 ? x0 + 0.5 + t * (w - 1) : edge === 2 ? x0 + 0.2 : x1 - 0.2;
    const pz = edge >= 2 ? z0 + 0.5 + t * (d - 1) : edge === 0 ? z0 + 0.2 : z1 - 0.2;
    e.ball(0.12 + rand() * 0.22, px, -0.75 - rand() * 0.6, pz, rand() < 0.5 ? P.rock : '#c99a72', { sy: 0.75, ws: 8, hs: 6 });
  }
  // Stone plinth under the building.
  placer(B.flat, 0, 0).box(maxX - minX + 0.4, 0.1, maxZ - minZ + 0.4, (minX + maxX) / 2, -0.17, (minZ + maxZ) / 2, P.stone, { r: 0.04, noShade: true });
  // Planting: trees behind, low things in front so that nothing hides the rooms.
  for (let px = x0 + 1; px < x1 - 0.6; px += 2.1 + rand() * 1.8) {
    if (rand() < 0.7) tree(B, px, z0 + 0.8 + rand() * 0.45, 0.75 + rand() * 0.55, rand);
    else bush(B, px, z0 + 0.9, 1.2, rand);
    if (rand() < 0.6) bush(B, px + rand(), z1 - 0.45 - rand() * 0.2, 0.6 + rand() * 0.35, rand);
  }
  for (let pz = z0 + 2.6; pz < z1 - 1.4; pz += 2.0 + rand() * 1.7) {
    if (rand() < 0.65) tree(B, x0 + 0.85 + rand() * 0.3, pz, 0.7 + rand() * 0.5, rand);
    else bush(B, x0 + 0.9, pz, 1.1, rand);
    if (Math.abs(pz - plan.entrance.z) > 1.8) bush(B, x1 - 0.8, pz, 0.9 + rand() * 0.4, rand);
  }
  for (let i = 0; i < 70; i++) {
    const px = x0 + 0.4 + rand() * (w - 0.8);
    const pz = i % 2 ? z1 - 0.35 - rand() * (FRONT - 0.8) : z0 + 0.35 + rand() * (MARGIN - 0.8);
    g.cone(0.045, 0.13, px, -0.08, pz, rand() < 0.5 ? P.grassDark : '#c4d481', { seg: 5 });
  }
  // Entrance path.
  for (let i = 0; i < 4; i++) g.box(0.46, 0.06, 1.15 - i * 0.06, maxX + 0.45 + i * 0.52, -0.14, plan.entrance.z, P.stone, { r: 0.03, noShade: true });
  const lamp = placer(B.solid, maxX + 0.55, plan.entrance.z - 1.1), glow = placer(B.glow, maxX + 0.55, plan.entrance.z - 1.1);
  lamp.cyl(0.035, 0.05, 1.2, 0, 0.5, 0, P.metal, { seg: 8 }); lamp.cone(0.2, 0.14, 0, 1.33, 0, P.woodDark);
  glow.ball(0.1, 0, 1.18, 0, '#ffdc96');
  B.pool(maxX + 0.55, plan.entrance.z - 1.1, 2.4);
  // Stepping stones from the entrance to the front garden.
  const lane = [];
  for (let z = plan.entrance.z + 1.1; z < maxZ + 1; z += 0.82) lane.push([maxX + 1.25 + Math.sin(z) * 0.12, z]);
  for (let x = maxX + 0.9; x > minX + 2; x -= 0.86) lane.push([x, maxZ + 0.95 + Math.sin(x * 0.9) * 0.14]);
  for (const [px, pz] of lane) g.cyl(0.27, 0.29, 0.05, px, -0.135, pz, P.stone, { seg: 8 });
  for (const plot of plan.empty) if (!plot.free) garden(B, plot, rand);
}

// A plot with no room yet: a small courtyard waiting for the company to grow.
function garden(B, plot, rand) {
  const p = placer(B.flat, plot.x, plot.z);
  p.box(plot.w, 0.14, plot.d, plot.w / 2, -0.07, plot.d / 2, mix(P.grass, '#c4d481', 0.25), { r: 0.05, noShade: true });
  for (let i = 0; i < 7; i++) p.cyl(0.34, 0.36, 0.05, 1.6 + i * 1.05, 0.0, 4 + Math.sin(i * 1.2) * 0.8, P.stone, { seg: 9 });
  tree(B, plot.x + 2, plot.z + 1.8, 1.15, rand); tree(B, plot.x + 8.2, plot.z + 6.2, 0.95, rand);
  for (let i = 0; i < 9; i++) bush(B, plot.x + 0.8 + rand() * 8.4, plot.z + (i % 2 ? 0.8 + rand() : 6.4 + rand()), 0.8 + rand() * 0.6, rand);
  sofa(B, plot.x + 6.4, plot.z + 2.2, 0, P.woodLight, 1.8);
  p.cyl(0.95, 1.0, 0.1, 3.2, 0.03, 5.8, P.stone, { seg: 18 });
  p.cyl(0.78, 0.78, 0.04, 3.2, 0.085, 5.8, '#86bfc0', { seg: 18 });
}
