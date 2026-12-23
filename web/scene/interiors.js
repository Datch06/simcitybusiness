// What stands inside each kind of room, and the places where people can be.
import { placer } from './geom.js';
import { P, mix } from './palette.js';
import { DESK_YAW, SCALE as S, deskGrid, ROOM_W as W, ROOM_D as D } from './layout.js';
import { desk, plant, floorLamp, shelf, sofa, coffeeBar, table, rug, poster, DESK_TOP } from './furniture.js';
import { bossDesk, armchair } from './boss-furniture.js';
import { furnishTheme, themed } from './themes.js';
import { bench, coatRack, parcels, waterFountain, magazines, wallClock, noticeBoard, sideboard, laptop, mug, flipChart, papers } from './props.js';

// A sittable place. `approach` lists where one can stand before sitting down.
export function seat(key, x, z, yaw, extra = {}) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const approach = extra.front
    ? [[x + fx * 0.6, z + fz * 0.6], [x + fz * 0.6, z - fx * 0.6], [x - fz * 0.6, z + fx * 0.6]]
    : [[x - fx * 0.5, z - fz * 0.5], [x + fz * 0.56, z - fx * 0.56], [x - fz * 0.56, z + fx * 0.56]];
  return { key, x, z, yaw, seat: true, approach, ...extra };
}
export const stand = (key, x, z, yaw, extra = {}) => ({ key, x, z, yaw, seat: false, ...extra });

// One desk with its chair and screens; returns the anchor the director works with.
export function workstation(B, out, room, color, index, lx, lz, rand, yaw = DESK_YAW) {
  const x = room.x + lx, z = room.z + lz;
  const screens = desk(B, x, z, yaw, color, rand);
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const chair = B.chair(x - fx * 0.5 * S, z - fz * 0.5 * S, yaw, mix(color, '#f7eeda', 0.12));
  const key = `${room.id}:${index}`;
  const spot = seat(`desk:${key}`, x - fx * 0.5 * S, z - fz * 0.5 * S, yaw, { chair });
  out.desks.push({ key, roomId: room.id, index, x, z, yaw, spot, screens });
}

function office(B, out, room, color, people, rand) {
  const { x, z } = room;
  const north = room.row === 0;
  deskGrid(people.length).forEach(([lx, lz], i) => workstation(B, out, room, color, i, lx, lz, rand));
  shelf(B, x + 1.5, z + 0.34, 0, 1.6, rand, north ? 1.1 : 0.72);
  const own = themed(room, people.length);
  if (own) furnishTheme(B, room, color, rand);
  else shelf(B, x + 8.3, z + 0.34, 0, 1.4, rand, 0.72);
  if (north) { poster(B, x + 4.55, z + 0.17, 0, 1.08, rand); poster(B, x + 5.45, z + 0.17, 0, 0.96, rand); }
  if (!own) plant(B, x + 9.55, z + 0.55, 1.1, rand);
  if (own) {
    plant(B, x + 0.55, z + 7.4, 1.0, rand);
    floorLamp(B, x + 0.45, z + 4.0, color);
  } else if (people.length <= 8) {
    plant(B, x + 0.55, z + 7.4, 1.0, rand);
    floorLamp(B, x + 9.5, z + 3.9, color);
    const sx = room.doorSide === 's' ? 2.4 : 7.4;
    shelf(B, x + sx, z + 7.55, Math.PI, 1.5, rand, 0.55);
    rug(B, x + (room.doorSide === 's' ? 7.6 : 2.6), z + 7.0, 2.2, 1.2, color);
  } else floorLamp(B, x + 0.45, z + 7.4, color);
  const chief = out.desks.find((d) => d.roomId === room.id && d.index === 0);
  [[2.6, 1.4], [2.85, 3.45], [1.5, 3.85]].forEach(([vx, vz], i) => {
    out.visits.push(stand(`visit:${room.id}:${i}`, x + vx, z + vz, Math.atan2(chief.spot.x - (x + vx), chief.spot.z - (z + vz)), { roomId: room.id }));
  });
}

function boss(B, out, room, color, people, rand) {
  const { x, z } = room;
  const south = room.doorSide === 's';
  // The boss sits on the east side and looks west, so that visitors show their faces.
  rug(B, x + 5.2, z + 3.9, 5.6, 3.9, mix(color, '#a83a2c', 0.5), 0.008);
  rug(B, x + 5.0, z + (south ? 6.9 : 1.1), 1.4, 2.0, mix(color, '#a83a2c', 0.5), 0.006);
  bossDesk(B, x + 6.9, z + 3.9, color);
  out.bossDesk = { id: room.id, x: x + 6.9, z: z + 3.9, hw: 0.65, hd: 1.3, h: 1.0 };
  // Two visitor armchairs, then the queue.
  for (const [i, lz] of [[0, 3.05], [1, 4.75]]) {
    armchair(B, x + 5.55, z + lz, Math.PI / 2, color);
    out.queue.push(seat(`queue:${i}`, x + 5.55, z + lz, Math.PI / 2, { roomId: room.id, soft: true }));
  }
  for (let q = 0; q < 12; q++) {
    const qx = q < 5 ? 4.45 - 0.82 * q : 1.17 + 0.82 * (q - 5), qz = q < 5 ? 3.9 : q < 10 ? 5.65 : 6.65;
    out.queue.push(stand(`queue:${q + 2}`, x + Math.max(1.05, Math.min(5.3, qx)), z + qz, Math.PI / 2, { roomId: room.id }));
  }
  // Wall screen on its wooden stand.
  const sx = x + 7.45, sz = z + 0.42;
  const w = placer(B.solid, sx, sz);
  w.box(3.16, 1.62, 0.1, 0, 1.36, 0, P.woodDark, { r: 0.045, seg: 2 });
  w.box(3.0, 1.48, 0.03, 0, 1.36, 0.045, P.black);
  for (const px of [-1.2, 1.2]) { w.box(0.12, 0.6, 0.12, px, 0.3, 0, P.woodDark, { r: 0.04 }); w.box(0.18, 0.06, 0.5, px, 0.03, 0.04, P.woodDark, { r: 0.02 }); }
  B.obstacle(sx, sz, 1.6, 0.22, 0);
  B.blob(sx, sz + 0.05, 3.4, 0.7, 0);
  out.wall = { x: sx, y: 1.36, z: sz + 0.068, w: 2.9, h: 1.4 };
  // Trophy shelf and a corner to receive guests.
  const th = room.row === 0 ? 1.15 : 0.72;
  shelf(B, x + 1.5, z + 0.36, 0, 1.6, rand, th);
  const t = placer(B.solid, x + 1.5, z + 0.36);
  t.cyl(0.04, 0.07, 0.06, -0.3, th + 0.06, 0, P.woodDark); t.cyl(0.09, 0.03, 0.17, -0.3, th + 0.18, 0, P.gold);
  t.cyl(0.04, 0.06, 0.05, 0.3, th + 0.05, 0, P.woodDark); t.ball(0.085, 0.3, th + 0.15, 0, P.gold);
  if (room.row === 0) { poster(B, x + 3.5, z + 0.17, 0, 1.08, rand); poster(B, x + 4.55, z + 0.17, 0, 0.98, rand); }
  const soft = mix(color, '#e9d5b5', 0.3);
  rug(B, x + 2.0, z + 2.0, 2.6, 1.8, mix(color, '#f3e2bd', 0.45));
  sofa(B, x + 2.0, z + 1.45, 0, soft, 1.8);
  table(B, x + 2.0, z + 2.45, 0.9, 0.5, 0.24);
  shelf(B, x + 9.6, z + 3.9, -Math.PI / 2, 1.9, rand, 0.7);
  plant(B, x + 9.4, z + 1.3, 1.35, rand);
  plant(B, x + 0.6, z + 3.4, 1.2, rand);
  plant(B, x + 9.4, z + 6.4, 1.1, rand);
  floorLamp(B, x + 0.55, z + 7.4, color);
  floorLamp(B, x + 9.45, z + 2.5, color);
  sofa(B, x + 8.0, z + 7.3, Math.PI, soft, 1.9);
  table(B, x + 8.0, z + 6.25, 0.9, 0.5, 0.24);
}

function reception(B, out, room, color, people, rand) {
  const { x, z } = room;
  [[2.0, 2.6], [2.0, 5.3], [4.3, 2.6], [4.3, 5.3]].slice(0, Math.max(1, Math.min(4, people.length))).forEach(([lx, lz], i) => workstation(B, out, room, color, i, lx, lz, rand));
  const p = placer(B.solid, x + 7.2, z + 3.6, -Math.PI / 2);
  // One straight counter, with the receptionist's chair and screen behind it.
  p.box(2.8, 0.56, 0.34, 0, 0.28, 0, color, { r: 0.08, seg: 2 });
  p.box(2.92, 0.06, 0.46, 0, 0.59, 0, P.woodLight, { r: 0.028 });
  p.box(2.5, 0.07, 0.02, 0, 0.38, 0.175, P.paper);
  B.chair(x + 7.85, z + 3.6, -Math.PI / 2, mix(color, '#f7eeda', 0.12));
  B.obstacle(x + 7.85, z + 3.6, 0.22, 0.22, 0);
  laptop(B, x + 7.2, z + 3.6, 0.62, -Math.PI / 2, mix(color, P.white, 0.5));
  p.cyl(0.07, 0.08, 0.05, 0.4, 0.645, 0.02, P.gold); p.ball(0.022, 0.4, 0.685, 0.02, P.gold);
  p.cyl(0.07, 0.05, 0.14, -0.7, 0.69, -0.1, P.pot[0]); p.ball(0.1, -0.7, 0.84, -0.1, P.coral);
  B.obstacle(x + 7.2, z + 3.6, 1.45, 0.3, -Math.PI / 2);
  B.blob(x + 7.2, z + 3.6, 3.3, 1.2, -Math.PI / 2);
  sofa(B, x + 7.8, z + 7.2, Math.PI, mix(color, '#e9d5b5', 0.3), 2.2);
  table(B, x + 7.8, z + 6.1, 0.8, 0.5, 0.24);
  rug(B, x + 7.8, z + 6.4, 2.8, 2.0, color);
  plant(B, x + 9.4, z + 0.7, 1.4, rand); plant(B, x + 0.6, z + 7.3, 1.2, rand); plant(B, x + 6.1, z + 7.45, 0.9, rand);
  shelf(B, x + 8.2, z + 0.34, 0, 1.4, rand, 0.72);
  floorLamp(B, x + 0.55, z + 0.7, color);
  rug(B, x + 7.0, z + 3.6, 2.6, 4.2, mix(color, '#f1e0bd', 0.45));
  plant(B, x + 9.4, z + 4.2, 1.0, rand); plant(B, x + 6.2, z + 0.7, 1.0, rand);
  table(B, x + 1.1, z + 0.75, 0.9, 0.55, 0.3);
  magazines(B, x + 1.1, z + 0.75, 0.33, color);
  poster(B, x + 1.6, z + 0.17, 0, 1.0, rand); poster(B, x + 3.4, z + 0.17, 0, 1.0, rand);
  // A place where visitors wait, hang their coat and drop parcels.
  bench(B, x + 3.3, z + 0.55, 0, color);
  wallClock(B, x + 2.5, z + 0.19, 1.25);
  coatRack(B, x + 5.3, z + 0.6, color);
  waterFountain(B, x + 4.7, z + 0.45);
  parcels(B, x + 9.2, z + 2.0, rand);
  noticeBoard(B, x + 0.3, z + 4.1, Math.PI / 2, rand);
  rug(B, x + 3.1, z + 7.1, 2.0, 0.9, mix(color, '#7a5a3a', 0.3));
  // While the second row of desks is free, visitors have a place to talk.
  if (people.length <= 2) {
    rug(B, x + 4.3, z + 4.1, 2.5, 2.7, mix(color, '#e9d5b5', 0.35));
    bench(B, x + 4.3, z + 3.15, 0, color);
    bench(B, x + 4.3, z + 5.1, Math.PI, mix(color, '#7a5a3a', 0.25));
    table(B, x + 4.3, z + 4.12, 0.9, 0.55, 0.24);
    magazines(B, x + 4.3, z + 4.12, 0.27, color);
  }
  mug(B, x + 7.2, z + 2.75, 0.62, color); papers(B, x + 7.2, z + 4.45, 0.62);
}

function lounge(B, out, room, color, people, rand) {
  const { x, z } = room;
  rug(B, x + 2.6, z + 3.5, 3.8, 4.0, color);
  const soft = mix(color, '#e9d5b5', 0.18);
  sofa(B, x + 2.6, z + 1.85, 0, soft, 2.3);
  sofa(B, x + 2.6, z + 5.15, Math.PI, soft, 2.3);
  table(B, x + 2.6, z + 3.5, 1.3, 0.75, 0.25);
  const t = placer(B.solid, x + 2.6, z + 3.5);
  t.cyl(0.14, 0.09, 0.06, 0.2, 0.31, 0, P.paper); t.ball(0.055, 0.17, 0.36, 0.02, P.coral); t.ball(0.055, 0.26, 0.36, -0.04, P.mustard);
  t.box(0.28, 0.02, 0.2, -0.3, 0.29, 0.1, P.teal, { ry: 0.3 });
  [[2.05, 1.95, 0], [3.15, 1.95, 0], [2.05, 5.05, Math.PI], [3.15, 5.05, Math.PI]].forEach(([sx, sz, yaw], i) =>
    out.sofas.push(seat(`sofa:${room.id}:${i}`, x + sx, z + sz, yaw, { front: true, soft: true, lift: 0.05 })));
  coffeeBar(B, x + 7.7, z + 0.45, 0, color);
  [6.9, 7.7, 8.5].forEach((cx, i) => out.coffee.push(stand(`coffee:${room.id}:${i}`, x + cx, z + 1.25, Math.PI)));
  table(B, x + 7.4, z + 3.9, 0.7, 0.7, 0.45);
  [[6.65, 3.9, Math.PI / 2], [8.15, 3.9, -Math.PI / 2], [7.4, 4.65, Math.PI]].forEach(([cx, cz, yaw], i) =>
    out.chats.push(stand(`chat:${room.id}:${i}`, x + cx, z + cz, yaw)));
  people.slice(0, 4).forEach((_, i) => workstation(B, out, room, color, i, 1.7 + i * 2.2, 6.7, rand));
  plant(B, x + 0.55, z + 0.6, 1.4, rand); plant(B, x + 9.45, z + 6.0, 1.2, rand);
  floorLamp(B, x + 0.5, z + 3.5, color); floorLamp(B, x + 9.4, z + 2.4, color);
  poster(B, x + 1.7, z + 0.17, 0, 1.05, rand); if (room.row === 0) poster(B, x + 3.4, z + 0.17, 0, 1.0, rand);
}

function meeting(B, out, room, color, people, rand) {
  const { x, z } = room;
  rug(B, x + 5, z + 4, 6.8, 4.4, color);
  const p = placer(B.solid, x + 5, z + 4);
  p.box(4.2, 0.08, 1.5, 0, DESK_TOP - 0.04, 0, P.woodLight, { r: 0.038, seg: 2 });
  for (const sx of [-1.3, 1.3]) { p.box(0.2, DESK_TOP - 0.08, 0.8, sx, (DESK_TOP - 0.08) / 2, 0, P.woodDark, { r: 0.06 }); }
  p.cyl(0.14, 0.11, 0.13, 0, DESK_TOP + 0.065, 0, P.pot[1]); p.ball(0.14, 0, DESK_TOP + 0.2, 0, P.leaf[0]);
  for (const sx of [-1.4, -0.6, 0.8, 1.5]) p.box(0.26, 0.015, 0.34, sx, DESK_TOP + 0.008, sx > 0 ? 0.32 : -0.3, P.paper, { ry: sx * 0.15 });
  B.obstacle(x + 5, z + 4, 2.12, 0.76, 0);
  B.blob(x + 5, z + 4, 5, 2.3, 0);
  let i = 0;
  for (const [sz, yaw] of [[2.85, 0], [5.15, Math.PI]]) for (const sx of [3.4, 4.45, 5.55, 6.6]) {
    const chair = B.chair(x + sx, z + sz, yaw, mix(color, '#f7eeda', 0.12));
    out.meetingSeats.push(seat(`meet:${room.id}:${i++}`, x + sx, z + sz, yaw, { chair, roomId: room.id }));
  }
  const b = placer(B.solid, x + 2.2, z + 0.42);
  b.box(2.1, 1.05, 0.07, 0, 1.0, 0, P.trim, { r: 0.03 });
  b.box(1.98, 0.93, 0.02, 0, 1.0, 0.035, P.paper);
  [[-0.55, 1.15, 0.5, P.teal], [0.1, 0.92, 0.66, P.coral], [-0.25, 0.72, 0.9, P.mustard]].forEach(([bx, by, bw, c]) => b.box(bw, 0.07, 0.012, bx, by, 0.05, c));
  b.cyl(0.14, 0.14, 0.015, 0.65, 1.15, 0.05, P.plum, { rx: Math.PI / 2 });
  for (const px of [-0.8, 0.8]) b.box(0.08, 0.5, 0.08, px, 0.25, 0, P.metal);
  B.obstacle(x + 2.2, z + 0.42, 1.05, 0.2, 0);
  plant(B, x + 9.4, z + 0.6, 1.3, rand); plant(B, x + 0.6, z + 7.35, 1.1, rand);
  shelf(B, x + 8.0, z + 0.34, 0, 1.6, rand, 0.72);
  // Somebody was just here: laptops, mugs and notes on the table, coffee at hand.
  [[-1.4, -0.45, 0], [0.8, 0.45, Math.PI], [1.55, -0.4, 0.15]].forEach(([dx, dz, yaw], i) => laptop(B, x + 5 + dx, z + 4 + dz, DESK_TOP, yaw, i ? color : '#d9d2c6'));
  [[-0.9, 0.35], [-0.3, -0.45], [1.15, 0.2], [1.9, -0.15]].forEach(([dx, dz], i) => mug(B, x + 5 + dx, z + 4 + dz, DESK_TOP, i % 2 ? color : '#fffaf0'));
  flipChart(B, x + 4.6, z + 0.6, color, rand);
  sideboard(B, x + 9.55, z + 3.4, -Math.PI / 2, color);
  sideboard(B, x + 0.45, z + 2.4, Math.PI / 2, color);
  wallClock(B, x + 6.2, z + 0.19, 1.25);
  coatRack(B, x + 0.6, z + 0.7, color);
  floorLamp(B, x + 9.45, z + 7.3, color);
}

const KINDS = { office, boss, reception, lounge, meeting };
export function furnish(B, out, room, color, people, rand) {
  (KINDS[room.kind] || office)(B, out, room, color, people, rand);
}

// Shared places outside the rooms: a coffee corner and benches along the corridor.
export function hallway(B, out, plan, rand) {
  const c = plan.corridors[0];
  const barX = plan.bounds.maxX - 1.7, barZ = c.z + 0.34;
  coffeeBar(B, barX, barZ, 0, P.teal);
  [-0.65, 0.05, 0.75].forEach((dx, i) => out.coffee.push(stand(`coffee:hall:${i}`, barX + dx, barZ + 0.75, Math.PI)));
  [[-2.4, 0.1], [-3.15, -0.15]].forEach(([dx, dz], i) => out.chats.push(stand(`chat:hall:${i}`, barX + dx, c.z + 1.0 + dz, i ? Math.PI / 2 : -Math.PI / 2)));
  for (const cc of plan.corridors) {
    if (cc.w <= cc.d) continue;
    for (let px = 0.55; px < plan.bounds.maxX - 4; px += 10) {
      plant(B, px, cc.z + 0.4, 0.85, rand);
      plant(B, px + 8.9, cc.z + cc.d - 0.4, 0.75, rand);
    }
  }
}
