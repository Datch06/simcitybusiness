// What the levels bring outside: a sign, a food truck, a pond... and the plots of land to build on.
import * as THREE from '../vendor/three/three.module.js';
import { LEVELS, nextLevel } from '../levels.js';
import { Kit, placer } from './geom.js';
import { ROOM_D, ROOM_W } from './layout.js';
import { P, mix } from './palette.js';
import { FONT, wrap } from './screens.js';

// Where each one stands: metres from the front right corner of the building.
const SPOTS = {
  sign: { left: 5.2, front: 2.5, w: 5.4, d: 2.6 },
  truck: { left: 13.4, front: 3.0, w: 6.4, d: 4 },
  pond: { left: 23.6, front: 3.1, w: 6.4, d: 4 },
  statue: { left: 18.9, front: 3.0, w: 3.4, d: 3 },
  balloon: { left: -1.0, back: 0.4, w: 6, d: 6 },
};

const spotOf = (plan, kind) => {
  const { maxX, minZ, maxZ } = plan.bounds;
  const s = SPOTS[kind];
  return { x: maxX - s.left, z: 'back' in s ? minZ + s.back : maxZ + s.front, w: s.w, d: s.d };
};

const plotOf = (plot) => ({ x: plot.x + ROOM_W / 2, z: plot.z + ROOM_D / 2, w: ROOM_W, d: ROOM_D });

// The landmarks already earned, and the one to come with the place it will take.
export function buildLandmarks(B, out, plan, level, rand) {
  const lot = plan.empty.find((p) => p.free);
  out.marks = {};
  for (const [at, kind] of Object.entries(LEVELS)) {
    if (kind === 'plot' || Number(at) > level) continue;
    const spot = spotOf(plan, kind);
    out.marks[at] = { ...spot, kind };
    if (BUILD[kind]) BUILD[kind](B, out, spot, rand);
    else out.animated.push({ type: kind, x: spot.x, z: spot.z });
  }
  if (lot) {
    site(B, lot, rand);
    out.lot = { ...plotOf(lot), slot: lot.slot };
    // A level that brought land shows that land.
    for (const at of Object.keys(LEVELS)) if (LEVELS[at] === 'plot' && Number(at) <= level) out.marks[at] = { ...out.lot, kind: 'plot' };
  }
  const next = nextLevel(level);
  if (!next) return;
  const garden = plan.empty.find((p) => !p.free);
  const spot = LEVELS[next] !== 'plot' ? spotOf(plan, LEVELS[next])
    : garden ? plotOf(garden) : { ...spotOf(plan, 'statue'), x: (plan.bounds.minX + plan.bounds.maxX) / 2 };
  out.soon = { level: next, x: spot.x, z: spot.z };
  if (LEVELS[next] !== 'plot' && LEVELS[next] !== 'balloon') promise(B, spot);
}

// Turned earth and four stakes: something is going to stand here.
function promise(B, { x, z, w, d }) {
  const p = placer(B.flat, x, z), s = placer(B.solid, x, z);
  p.box(w * 0.72, 0.05, d * 0.62, 0, -0.1, 0, mix(P.earth, P.grass, 0.35), { r: 0.02, noShade: true });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    s.cyl(0.04, 0.03, 0.55, sx * w * 0.36, 0.12, sz * d * 0.31, P.wood, { seg: 6 });
    s.box(0.2, 0.12, 0.02, sx * w * 0.36 + 0.1, 0.34, sz * d * 0.31, P.coral);
  }
}

// A free plot: a cleared floor, building materials and a small crane, waiting for a room.
function site(B, plot, rand) {
  const p = placer(B.flat, plot.x, plot.z), s = placer(B.solid, plot.x, plot.z), g = placer(B.glow, plot.x, plot.z);
  p.box(plot.w, 0.14, plot.d, plot.w / 2, -0.07, plot.d / 2, mix(P.grass, P.earth, 0.42), { r: 0.05, noShade: true });
  p.box(plot.w - 1.6, 0.05, plot.d - 1.6, plot.w / 2, 0.015, plot.d / 2, mix(P.stone, '#ffffff', 0.18), { r: 0.02, noShade: true });
  // Planks, bricks, a cone or two.
  for (let i = 0; i < 5; i++) s.box(2.2, 0.07, 0.24, 2.6, 0.08 + i * 0.075, 2 + (i % 2) * 0.06, i % 2 ? P.woodLight : P.wood, { r: 0.012, ry: (rand() - 0.5) * 0.08 });
  for (let i = 0; i < 9; i++) s.box(0.34, 0.16, 0.18, 2.1 + (i % 3) * 0.37, 0.12 + Math.floor(i / 3) * 0.17, 5.9, i % 2 ? P.coral : mix(P.coral, '#7a3b2a', 0.25), { r: 0.02 });
  for (const [cx, cz] of [[4.6, 1.6], [4.1, 6.4], [8.8, 6.6]]) { s.cone(0.16, 0.42, cx, 0.25, cz, '#f08a3c', { seg: 9 }); s.cyl(0.095, 0.12, 0.09, cx, 0.26, cz, P.paper, { seg: 9 }); }
  // The crane.
  const cx = 6.9, cz = 3.4;
  s.box(1.1, 0.24, 1.1, cx, 0.12, cz, P.metal, { r: 0.05 });
  s.box(0.2, 3.2, 0.2, cx, 1.8, cz, P.mustard, { r: 0.03 });
  s.box(3.6, 0.17, 0.17, cx - 0.9, 3.3, cz, P.mustard, { r: 0.03 });
  s.box(0.44, 0.38, 0.4, cx + 0.72, 3.18, cz, P.metal, { r: 0.05 });
  s.box(0.42, 0.42, 0.42, cx, 2.95, cz + 0.12, '#7fb7c4', { r: 0.05 });
  s.box(0.025, 1.3, 0.025, cx - 2.2, 2.6, cz, P.black);
  s.box(0.8, 0.14, 0.5, cx - 2.2, 1.9, cz, P.woodLight, { r: 0.03 });
  g.ball(0.07, cx, 3.5, cz, '#ff9a6a');
  B.blob(plot.x + cx, plot.z + cz, 2.2, 2.2); B.blob(plot.x + 2.6, plot.z + 2, 2.8, 0.9);
}

const BUILD = {
  sign(B, out, { x, z }) {
    const p = placer(B.solid, x, z), g = placer(B.glow, x, z);
    for (const s of [-1, 1]) { p.box(0.16, 1.9, 0.16, s * 1.75, 0.8, 0, P.woodDark, { r: 0.03 }); p.ball(0.12, s * 1.75, 1.82, 0, P.gold); }
    p.box(4.3, 1.02, 0.14, 0, 1.12, 0, P.woodDark, { r: 0.05 });
    for (let i = 0; i < 15; i++) for (const y of [0.57, 1.67]) g.ball(0.052, -2.03 + i * 0.29, y, 0.09, i % 2 ? '#ffd98a' : '#fff3cf', { ws: 7, hs: 5 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.ball(0.24, s * (2.2 + i * 0.12), 0.03, 0.2 - i * 0.24, P.leaf[(i + 1) % 4], { sy: 0.8 });
    B.blob(x, z, 5, 1.2, 0, -0.1); B.pool(x, z + 0.8, 3.6);
    out.sign = { x, y: 1.12, z: z + 0.075, w: 4.1, h: 0.92 };
  },
  truck(B, out, { x, z }) {
    const p = placer(B.solid, x, z, 0, -0.12, 1.15), g = placer(B.glow, x, z, 0, -0.12, 1.15);
    p.box(3.1, 1.45, 1.4, 0, 1.12, 0, P.teal, { r: 0.12, seg: 2 });
    p.box(0.95, 1.02, 1.34, 1.95, 0.9, 0, P.teal, { r: 0.14, seg: 2 });
    p.box(0.3, 0.44, 1.08, 2.32, 1.14, 0, '#bfe0df', { r: 0.05 });
    p.box(4.05, 0.16, 1.44, 0.42, 0.5, 0, P.paper, { r: 0.04 });
    g.box(1.9, 0.62, 0.03, -0.3, 1.33, 0.7, '#ffe2a0');
    p.box(2.1, 0.07, 0.34, -0.3, 0.98, 0.84, P.woodLight, { r: 0.02 });
    for (let i = 0; i < 8; i++) p.box(0.27, 0.05, 0.72, -1.25 + i * 0.27, 1.79, 1.0, i % 2 ? P.paper : P.coral, { rx: 0.28 });
    // The cook, and what is on the counter.
    p.ball(0.17, -0.55, 1.4, 0.62, '#dca27b'); p.box(0.36, 0.3, 0.2, -0.55, 1.12, 0.62, P.paper, { r: 0.08 }); p.cyl(0.17, 0.13, 0.2, -0.55, 1.6, 0.62, P.white, { seg: 12 });
    for (const [bx, c] of [[0.05, P.coral], [0.3, P.mustard], [0.52, P.sage]]) p.cyl(0.05, 0.04, 0.16, bx, 1.09, 0.9, c, { seg: 8 });
    for (const wx of [-1.0, 1.75]) for (const s of [-1, 1]) { p.cyl(0.3, 0.3, 0.18, wx, 0.3, s * 0.68, P.black, { rx: Math.PI / 2, seg: 16 }); p.cyl(0.13, 0.13, 0.2, wx, 0.3, s * 0.68, P.paper, { rx: Math.PI / 2, seg: 10 }); }
    p.box(0.9, 0.36, 0.05, -0.3, 2.08, 0.4, P.mustard, { r: 0.02 }); p.ball(0.2, -0.75, 2.12, 0.42, P.coral); p.ball(0.2, -0.3, 2.12, 0.42, '#f4e3bd'); p.ball(0.2, 0.15, 2.12, 0.42, P.sage);
    // A table under a parasol.
    p.cyl(0.42, 0.42, 0.05, -2.75, 0.55, 0.5, P.woodLight, { seg: 16 }); p.cyl(0.035, 0.035, 1.7, -2.75, 0.85, 0.5, P.woodDark, { seg: 7 }); p.cone(0.95, 0.42, -2.75, 1.82, 0.5, P.coral, { seg: 8 });
    for (const [sx, sz] of [[-3.35, 0.5], [-2.45, 1.05]]) p.cyl(0.17, 0.15, 0.36, sx, 0.2, sz, P.wood, { seg: 10 });
    for (let i = 0; i < 9; i++) g.ball(0.05, -2.6 + i * 0.32, 2.02 - Math.sin((i / 8) * Math.PI) * 0.26, 0.86, ['#ffd98a', '#ffb08a', '#bfe8df'][i % 3], { ws: 6, hs: 5 });
    B.blob(x + 0.4, z, 5.4, 2.2, 0, -0.1); B.blob(x - 3.1, z + 0.6, 1.8, 1.8, 0, -0.1); B.pool(x - 0.3, z + 1.3, 3.4);
  },
  pond(B, out, { x, z }) {
    const p = placer(B.flat, x, z), s = placer(B.solid, x, z);
    p.cyl(1, 1, 0.06, 0, -0.11, 0, mix(P.stone, P.grass, 0.25), { seg: 30, sx: 2.75, sz: 1.55 });
    p.cyl(1, 1, 0.06, 0, -0.085, 0, '#7dbac2', { seg: 30, sx: 2.5, sz: 1.33 });
    p.cyl(1, 1, 0.06, -0.25, -0.08, 0.1, '#93cbd0', { seg: 24, sx: 1.7, sz: 0.8 });
    for (let i = 0; i < 17; i++) { const a = (i / 17) * Math.PI * 2; s.ball(0.17 + (i % 3) * 0.05, Math.cos(a) * 2.66, -0.05, Math.sin(a) * 1.47, i % 2 ? P.rock : P.stone, { sy: 0.65, ws: 7, hs: 5 }); }
    for (const [lx, lz] of [[1.35, 0.55], [1.7, 0.15], [-1.75, -0.4]]) { s.cyl(0.2, 0.2, 0.025, lx, -0.035, lz, P.leaf[2], { seg: 10 }); s.ball(0.07, lx, 0.02, lz, '#f3b8b0', { sy: 0.7 }); }
    for (let i = 0; i < 7; i++) { const rx = -2.35 + (i % 4) * 0.13, rz = -0.75 + i * 0.09, h = 0.55 + (i % 3) * 0.16; s.cyl(0.014, 0.018, h, rx, h / 2 - 0.1, rz, P.leaf[1], { seg: 5 }); s.cyl(0.035, 0.035, 0.16, rx, h - 0.06, rz, P.woodDark, { seg: 6 }); }
    // A bench to sit and look at the ducks.
    s.box(1.2, 0.07, 0.36, 2.0, 0.26, -1.62, P.wood, { r: 0.02 }); s.box(1.2, 0.3, 0.06, 2.0, 0.52, -1.8, P.wood, { r: 0.02 });
    for (const d of [-0.45, 0.45]) s.box(0.07, 0.34, 0.3, 2.0 + d, 0.08, -1.62, P.metal);
    out.animated.push({ type: 'ducks', x, z });
  },
  // The boss, in gold, with one arm up.
  statue(B, out, { x, z }) {
    const p = placer(B.solid, x, z), g = P.gold, light = mix(P.gold, '#ffffff', 0.28);
    p.cyl(1.05, 1.15, 0.16, 0, -0.04, 0, P.stone, { seg: 20 }); p.box(1.0, 0.72, 1.0, 0, 0.4, 0, P.paper, { r: 0.05 }); p.box(1.14, 0.1, 1.14, 0, 0.79, 0, P.stone, { r: 0.03 });
    p.box(0.56, 0.2, 0.03, 0, 0.42, 0.51, g);
    for (const s of [-1, 1]) p.cyl(0.09, 0.1, 0.5, s * 0.12, 1.08, 0, g, { seg: 9 });
    p.box(0.46, 0.56, 0.3, 0, 1.55, 0, g, { r: 0.12, seg: 2 }); p.ball(0.25, 0, 2.07, 0, light, { ws: 14, hs: 10 });
    p.cyl(0.07, 0.07, 0.52, 0.32, 1.98, 0, g, { rz: -0.5, seg: 8 }); p.ball(0.1, 0.45, 2.25, 0, light); p.cyl(0.07, 0.07, 0.46, -0.3, 1.5, 0.06, g, { rz: -0.35, seg: 8 });
    p.box(0.3, 0.24, 0.12, -0.42, 1.24, 0.1, light, { r: 0.03 });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; p.ball(0.13, Math.cos(a) * 1.3, 0.0, Math.sin(a) * 1.3, i % 2 ? P.coral : P.mustard, { sy: 0.8 }); }
    B.blob(x, z, 3, 3, 0, -0.1); B.pool(x, z, 3);
  },
};

// The parts that move, and the sign, which carries the name of the company.
export function createLandmarks(scene, material) {
  const group = new THREE.Group();
  scene.add(group);
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 230;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  board.visible = false;
  scene.add(board);
  let written = null, clock = 0, balloon = null, ducks = null, pond = null;

  function write(name) {
    if (name === written) return;
    written = name;
    const g = canvas.getContext('2d');
    g.fillStyle = '#2f4a4d'; g.fillRect(0, 0, 1024, 230);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9b8';
    let size = 128;
    do { size -= 6; g.font = `800 ${size}px ${FONT}`; } while (size > 44 && g.measureText(name).width > 940);
    const [line] = wrap(g, name, 960, 1);
    g.fillText(line ?? name, 512, 122);
    texture.needsUpdate = true;
  }

  function makeBalloon() {
    const kit = new Kit({ shade: false }), p = placer(kit, 0, 0);
    for (let i = 0; i < 10; i++) p.ball(1.5, 0, 2.6, 0, [P.coral, P.paper, P.mustard, P.paper, P.teal][i % 5], { ws: 20, hs: 14, sx: 1 - i * 0.0001, ry: (i / 10) * Math.PI * 2, sz: 0.42, sy: 1.12 });
    p.cone(0.62, 0.9, 0, 0.95, 0, P.mustard, { rx: Math.PI, seg: 14 });
    p.box(0.62, 0.42, 0.62, 0, 0, 0, P.wood, { r: 0.08 }); p.box(0.7, 0.07, 0.7, 0, 0.22, 0, P.woodDark, { r: 0.03 });
    for (const s of [-1, 1]) for (const d of [-1, 1]) p.cyl(0.014, 0.014, 0.62, s * 0.28, 0.5, d * 0.28, P.woodDark, { seg: 5 });
    p.ball(0.15, 0.05, 0.42, 0, '#efbe98'); p.box(0.26, 0.22, 0.18, 0.05, 0.2, 0, P.coral, { r: 0.06 });
    const mesh = new THREE.Mesh(kit.build(), material);
    mesh.castShadow = true;
    return mesh;
  }

  function duckGeometry() {
    const kit = new Kit({ shade: false }), p = placer(kit, 0, 0);
    p.ball(0.17, 0, 0.08, 0, '#fff6df', { sz: 1.4, sy: 0.8 }); p.ball(0.1, 0, 0.27, 0.17, '#f7e3a8'); p.ball(0.07, 0, 0.14, -0.24, '#fff6df', { sz: 1.3 });
    p.box(0.07, 0.035, 0.1, 0, 0.25, 0.28, '#f08a3c', { r: 0.012 });
    for (const s of [-1, 1]) p.ball(0.014, s * 0.05, 0.3, 0.25, '#2c241f');
    return kit.build();
  }

  function setup({ animated, sign }, name) {
    const at = (type) => animated.find((a) => a.type === type);
    board.visible = Boolean(sign);
    if (sign) { write(name); board.position.set(sign.x, sign.y, sign.z); board.scale.set(sign.w, sign.h, 1); }
    const wanted = at('balloon');
    if (wanted && !balloon) { balloon = makeBalloon(); group.add(balloon); }
    if (balloon) { balloon.visible = Boolean(wanted); balloon.userData = wanted ?? {}; }
    pond = at('ducks');
    if (pond && !ducks) { ducks = new THREE.InstancedMesh(duckGeometry(), material, 3); ducks.frustumCulled = false; group.add(ducks); }
    if (ducks) ducks.visible = Boolean(pond);
  }

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
  function update(dt) {
    clock += dt;
    if (balloon?.visible) {
      balloon.position.set(balloon.userData.x + Math.sin(clock * 0.23) * 0.5, 3.1 + Math.sin(clock * 0.6) * 0.22, balloon.userData.z);
      balloon.rotation.y = clock * 0.12;
    }
    if (!pond || !ducks) return;
    // Two follow the first one.
    for (let i = 0; i < 3; i++) {
      const a = clock * 0.22 - i * 0.42;
      at.set(pond.x + Math.cos(a) * 1.55, -0.03 + Math.sin(clock * 2 + i) * 0.012, pond.z + Math.sin(a) * 0.75);
      q.setFromAxisAngle(up, Math.atan2(-Math.sin(a) * 1.55, Math.cos(a) * 0.75));
      ducks.setMatrixAt(i, m.compose(at, q, size.setScalar(i ? 0.95 : 1.35)));
    }
    ducks.instanceMatrix.needsUpdate = true;
  }

  return {
    setup, update,
    dispose() {
      for (const thing of [balloon, ducks, board]) if (thing) { thing.geometry.dispose(); thing.removeFromParent(); }
      ducks?.dispose(); board.material.dispose(); texture.dispose(); scene.remove(group);
    },
  };
}
