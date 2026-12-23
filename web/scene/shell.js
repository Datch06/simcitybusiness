// The architecture: floors, low cut walls, glass partitions, door frames and corridors.
import { placer } from './geom.js';
import { P, mix } from './palette.js';
import { ROOM_W as W, ROOM_D as D, DOOR } from './layout.js';

const T = 0.14;
const TALL = 1.6, LOW = 0.34, GLASS = 1.0;

function floor(B, room, color) {
  const p = placer(B.flat, room.x, room.z);
  const kind = room.kind;
  if (kind === 'reception' || kind === 'lounge') {
    const a = kind === 'lounge' ? '#d7a574' : '#e8dcc6', b = kind === 'lounge' ? '#cf9c6c' : '#d9c6a8';
    for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) p.box(0.985, 0.1, 0.985, i + 0.5, -0.05, j + 0.5, (i + j) % 2 ? a : b, { r: 0.01, noShade: true });
  } else if (kind === 'meeting') {
    p.box(W, 0.1, D, W / 2, -0.05, D / 2, mix('#d8c4a4', color, 0.22), { r: 0.01, noShade: true });
  } else {
    // The wood is stained with a hint of the room colour: each room has its own warmth.
    const shades = kind === 'boss' ? ['#ad8260', '#a37957', '#b48967', '#9c7251'] : P.floors.map((c) => mix(c, color, 0.13));
    const step = 0.5;
    for (let j = 0; j < D / step; j++) {
      let x = 0, n = 0;
      while (x < W - 0.001) {
        const len = Math.min(W - x, n === 0 ? 1.1 + ((j * 7) % 5) * 0.45 : 2.6);
        p.box(len - 0.012, 0.1, step - 0.012, x + len / 2, -0.05, j * step + step / 2, shades[(j * 3 + n * 5) % shades.length], { r: 0.01, noShade: true });
        x += len; n++;
      }
    }
  }
  p.box(W - 0.02, 0.06, D - 0.02, W / 2, -0.1, D / 2, P.woodDark, { r: 0.01, noShade: true });
}

// A straight wall from (x0,z0) to (x1,z1) along one axis.
function wall(B, x0, z0, x1, z1, type, color, rand) {
  const horizontal = Math.abs(z1 - z0) < 0.001;
  const len = horizontal ? x1 - x0 : z1 - z0;
  if (len <= 0.05) return;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, yaw = horizontal ? 0 : Math.PI / 2;
  const p = placer(B.solid, cx, cz, yaw);
  if (type === 'glass') {
    p.box(len, 0.22, T * 0.9, 0, 0.11, 0, P.plaster, { r: 0.03 });
    p.box(len, 0.05, T * 0.8, 0, GLASS, 0, P.trim, { r: 0.02 });
    const n = Math.max(1, Math.round(len / 1.6));
    for (let i = 0; i <= n; i++) p.box(0.06, GLASS, 0.09, -len / 2 + (i * len) / n, GLASS / 2, 0, P.trim, { r: 0.02 });
    placer(B.glass, cx, cz, yaw).box(len - 0.04, GLASS - 0.26, 0.02, 0, 0.22 + (GLASS - 0.26) / 2, 0, '#d9efee');
  } else {
    const h = type === 'tall' ? TALL : LOW;
    p.box(len, h, T, 0, h / 2, 0, P.plaster, { r: 0.03 });
    p.box(len + 0.02, 0.055, T + 0.04, 0, h + 0.022, 0, P.trim, { r: 0.022 });
    if (type === 'tall') {
      // Painted face in the room colour, skirting, and windows.
      p.box(len - 0.06, h - 0.2, 0.012, 0, (h - 0.2) / 2 + 0.12, T / 2, mix(color, '#f7eeda', 0.62), { r: 0.004 });
      p.box(len - 0.06, 0.1, 0.025, 0, 0.07, T / 2 + 0.005, color, { r: 0.008 });
    }
  }
  B.obstacle(cx, cz, len / 2, T / 2, yaw);
}

function windowOn(B, x, z, yaw, rand) {
  const p = placer(B.solid, x, z, yaw);
  p.box(1.1, 0.72, 0.05, 0, 1.02, 0.09, P.white, { r: 0.015, noShade: true });
  p.box(0.98, 0.6, 0.02, 0, 1.02, 0.115, '#bfe0e8', { noShade: true });
  p.box(0.98, 0.22, 0.012, 0, 0.83, 0.128, '#d8edd4', { noShade: true });
  p.box(0.04, 0.62, 0.02, 0, 1.02, 0.135, P.white, { noShade: true });
  p.box(1.18, 0.05, 0.14, 0, 0.65, 0.13, P.trim, { r: 0.02, noShade: true });
  if (rand() < 0.6) { p.cyl(0.05, 0.04, 0.09, -0.3, 0.72, 0.15, P.pot[0]); p.ball(0.075, -0.3, 0.82, 0.15, P.leaf[2]); }
}

export function roomShell(B, room, plan, color, rand) {
  floor(B, room, color);
  const { x, z } = room;
  const at = (col, row) => plan.rooms.some((r) => r.col === col && r.row === row);
  const hasEast = at(room.col + 1, room.row), hasWest = at(room.col - 1, room.row);
  const exteriorNorth = room.row === 0;
  const westEdge = room.col === 0;
  // North and south walls, with a door on the corridor side.
  const side = (zz, type, door) => {
    if (door) {
      const gap0 = x + W / 2 - DOOR / 2, gap1 = x + W / 2 + DOOR / 2;
      wall(B, x, zz, gap0, zz, type, color, rand); wall(B, gap1, zz, x + W, zz, type, color, rand);
      const p = placer(B.solid, 0, 0);
      for (const px of [gap0, gap1]) { p.box(0.13, 0.62, 0.2, px, 0.31, zz, P.trimDark, { r: 0.04 }); p.ball(0.08, px, 0.66, zz, color); }
      placer(B.flat, 0, 0).box(DOOR - 0.3, 0.02, 0.5, x + W / 2, 0.008, zz, mix(color, '#f7eeda', 0.25), { r: 0.008, noShade: true });
    } else wall(B, x, zz, x + W, zz, type, color, rand);
  };
  side(z + T / 2, exteriorNorth ? 'tall' : 'low', room.doorSide === 'n');
  side(z + D - T / 2, 'low', room.doorSide === 's');
  const westType = hasWest ? 'glass' : westEdge && !plan.spine ? 'tall' : 'low';
  if (!hasWest) wall(B, x + T / 2, z + T, x + T / 2, z + D - T, westType, color, rand);
  wall(B, x + W - (hasEast ? 0 : T / 2), z + T, x + W - (hasEast ? 0 : T / 2), z + D - T, hasEast ? 'glass' : 'low', color, rand);
  if (exteriorNorth) {
    for (const wx of room.kind === 'boss' ? [2.7] : [2.7, 7.3]) windowOn(B, x + wx, z + T / 2, 0, rand);
  }
  // A thin band in the room colour around the floor: each room reads at a glance.
  const f = placer(B.flat, x, z);
  for (const [w, d, px, pz] of [[W - 0.3, 0.09, W / 2, 0.21], [W - 0.3, 0.09, W / 2, D - 0.21], [0.09, D - 0.34, 0.2, D / 2], [0.09, D - 0.34, W - 0.2, D / 2]]) {
    f.box(w, 0.012, d, px, 0.004, pz, color, { r: 0.004, noShade: true });
  }
  return { tallNorth: exteriorNorth, westTall: westType === 'tall' };
}

export function corridors(B, plan) {
  plan.corridors.forEach((c, i) => {
    const p = placer(B.flat, c.x, c.z);
    const horizontal = c.w > c.d;
    const nx = Math.round(c.w / 0.8), nz = Math.round(c.d / 0.8);
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      p.box(c.w / nx - 0.02, 0.1, c.d / nz - 0.02, (a + 0.5) * (c.w / nx), -0.05, (b + 0.5) * (c.d / nz), P.corridor[(a * 3 + b) % 5 < 2 ? 1 : 0], { r: 0.01, noShade: true });
    }
    p.box(c.w, 0.06, c.d, c.w / 2, -0.1, c.d / 2, P.trimDark, { r: 0.01, noShade: true });
    if (horizontal) {
      p.box(c.w - 1.6, 0.014, 0.82, c.w / 2, 0.006, c.d / 2 + 0.1, '#c97b5c', { r: 0.006, noShade: true });
      p.box(c.w - 1.8, 0.016, 0.62, c.w / 2, 0.008, c.d / 2 + 0.1, '#d99470', { r: 0.006, noShade: true });
    }
  });
  // Outer edges of the building where the corridor or an empty slot meets the garden.
  const { minX, maxX } = plan.bounds;
  for (const c of plan.corridors) if (c.w > c.d) {
    wall(B, minX + T / 2, c.z, minX + T / 2, c.z + c.d, 'low', '#c97b5c');
    for (const e of [c.z + 0.05, c.z + c.d - 0.05]) placer(B.solid, maxX - 0.08, e).box(0.16, 0.7, 0.16, 0, 0.35, 0, P.trimDark, { r: 0.05 });
  }
}
