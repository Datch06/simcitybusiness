// Living decor: cats that really walk and sleep, and fish in their tank.
import * as THREE from '../vendor/three/three.module.js';
import { Kit, placer, sphere } from './geom.js';
import { hash, rng } from './palette.js';

const COATS = [['#e59a4c', '#fbe3c0'], ['#55494a', '#cdbfb6'], ['#f1e6d4', '#d58f55'], ['#9a8b80', '#f0e6da']];

function catGeometry(coat, belly) {
  const body = new Kit({ shade: false }), head = new Kit({ shade: false }), tail = new Kit({ shade: false }), leg = new Kit({ shade: false });
  const b = placer(body, 0, 0), h = placer(head, 0, 0), t = placer(tail, 0, 0), l = placer(leg, 0, 0);
  b.box(0.2, 0.19, 0.36, 0, 0, 0, coat, { r: 0.09, seg: 2 });
  b.ball(0.08, 0, -0.02, 0.12, belly);
  h.ball(0.115, 0, 0, 0, coat, { sy: 0.9, ws: 14, hs: 11 });
  h.ball(0.05, 0, -0.035, 0.085, belly, { sx: 1.3, sy: 0.8 });
  h.ball(0.012, 0, -0.015, 0.135, '#c8655c');
  for (const s of [-1, 1]) {
    h.cone(0.042, 0.09, s * 0.07, 0.105, -0.01, coat, { rz: -s * 0.3, seg: 6 });
    h.ball(0.016, s * 0.045, 0.012, 0.102, '#2c241f', { sy: 1.3 });
  }
  for (let i = 0; i < 5; i++) t.ball(0.036 - i * 0.002, 0, i * 0.052, -i * 0.012 - i * i * 0.006, i === 4 ? belly : coat, { sy: 1.4 });
  l.cyl(0.033, 0.03, 0.12, 0, -0.06, 0, coat, { seg: 8 });
  l.ball(0.036, 0, -0.12, 0.012, belly, { sy: 0.7 });
  return { body: body.build(), head: head.build(), tail: tail.build(), leg: leg.build() };
}

export function createAnimals(scene, material, nav) {
  const group = new THREE.Group();
  scene.add(group);
  const cats = new Map();
  let tanks = [], fish = null;

  function makeCat(entry) {
    const rand = rng(hash(entry.id));
    const geo = catGeometry(...COATS[Math.floor(rand() * COATS.length)]);
    const root = new THREE.Group();
    const mesh = (g) => { const m = new THREE.Mesh(g, material); m.castShadow = true; return m; };
    const body = mesh(geo.body), head = mesh(geo.head), tail = mesh(geo.tail);
    const legs = new THREE.InstancedMesh(geo.leg, material, 4);
    legs.frustumCulled = false;
    root.add(body, head, tail, legs);
    group.add(root);
    return { root, body, head, tail, legs, geo, rand, x: entry.x, z: entry.z, yaw: rand() * 6, mode: 'sit', until: 3, path: [], t: 0, k: 0, room: entry.room };
  }

  function setup(animated) {
    const wanted = new Set();
    for (const entry of animated.filter((a) => a.type === 'cat')) {
      wanted.add(entry.id);
      const cat = cats.get(entry.id);
      if (!cat) cats.set(entry.id, makeCat(entry));
      else if (cat.room.id !== entry.room.id || cat.room.x !== entry.room.x) Object.assign(cat, { x: entry.x, z: entry.z, path: [], room: entry.room });
      else cat.path = [];
    }
    for (const [id, cat] of cats) if (!wanted.has(id)) { group.remove(cat.root); Object.values(cat.geo).forEach((g) => g.dispose()); cat.legs.dispose(); cats.delete(id); }
    tanks = animated.filter((a) => a.type === 'fish');
    if (fish) { group.remove(fish); fish.dispose(); fish = null; }
    if (tanks.length) {
      fish = new THREE.InstancedMesh(sphere(0.045, 8, 6), new THREE.MeshLambertMaterial(), tanks.length * 5);
      const c = new THREE.Color();
      for (let i = 0; i < tanks.length * 5; i++) fish.setColorAt(i, c.set(['#f08c3c', '#f4d35e', '#e85d5d', '#fdf3dd', '#f08c3c'][i % 5]));
      fish.frustumCulled = false;
      group.add(fish);
    }
  }

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  let clock = 0;
  function update(dt) {
    clock += dt;
    for (const cat of cats.values()) {
      cat.t += dt; cat.until -= dt;
      if (cat.mode === 'walk') {
        const next = cat.path[0];
        if (!next) { cat.mode = cat.rand() < 0.5 ? 'sleep' : 'sit'; cat.until = cat.mode === 'sleep' ? 12 + cat.rand() * 20 : 4 + cat.rand() * 8; }
        else {
          const dx = next[0] - cat.x, dz = next[1] - cat.z, d = Math.hypot(dx, dz), step = 0.55 * dt;
          if (d > 0.001) cat.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - cat.yaw), Math.cos(Math.atan2(dx, dz) - cat.yaw)) * Math.min(1, dt * 8);
          if (d <= step) { cat.x = next[0]; cat.z = next[1]; cat.path.shift(); }
          else { cat.x += (dx / d) * step; cat.z += (dz / d) * step; }
        }
      } else if (cat.until <= 0) {
        const r = cat.room;
        const tx = r.x + 0.8 + cat.rand() * (r.w - 1.6), tz = r.z + 0.8 + cat.rand() * (r.d - 1.6);
        if (nav().walkable(tx, tz)) { cat.path = nav().find(cat.x, cat.z, tx, tz); cat.mode = 'walk'; }
        else cat.until = 0.2;
      }
      const target = cat.mode === 'sleep' ? 1 : 0;
      cat.k += (target - cat.k) * Math.min(1, dt * 3);
      const walking = cat.mode === 'walk', sit = cat.mode === 'sit' ? 1 : 0;
      const y = 0.19 - cat.k * 0.09;
      cat.root.position.set(cat.x, 0, cat.z);
      cat.root.rotation.y = cat.yaw;
      cat.body.position.set(0, y + (walking ? Math.abs(Math.sin(cat.t * 9)) * 0.012 : Math.sin(cat.t * 2) * 0.004), 0);
      cat.body.rotation.x = -sit * 0.45;
      cat.head.position.set(cat.k * 0.05, y + 0.14 + sit * 0.05 - cat.k * 0.1, 0.19 - cat.k * 0.02);
      cat.head.rotation.set(cat.k * 0.35, walking ? 0 : Math.sin(cat.t * 0.6) * 0.5 * (1 - cat.k), cat.k * 0.3);
      cat.tail.position.set(0, y + 0.02 - sit * 0.08, -0.17);
      cat.tail.rotation.set(-0.35 - cat.k * 1.2, 0, Math.sin(cat.t * (walking ? 3 : 1.4)) * 0.4 * (1 - cat.k) + cat.k * 1.4);
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], i) => {
        const swing = walking ? Math.sin(cat.t * 9 + (sx * sz > 0 ? 0 : Math.PI)) * 0.55 : 0;
        const folded = cat.k > 0.5 ? -1.4 : sz < 0 ? -sit * 1.2 : 0;
        m.compose(p.set(sx * 0.065, sz < 0 ? y - 0.06 - sit * 0.04 : y - 0.06, sz * 0.12), q.setFromEuler(e.set(swing + folded, 0, 0)), s.set(1, 1, 1));
        cat.legs.setMatrixAt(i, m);
      });
      cat.legs.instanceMatrix.needsUpdate = true;
    }
    if (fish) {
      let i = 0;
      for (const tank of tanks) for (let k = 0; k < 5; k++) {
        const speed = 0.35 + k * 0.09, a = clock * speed + k * 1.9;
        const lx = Math.sin(a) * 0.5, lz = Math.sin(a * 2.3 + k) * 0.11, dir = Math.cos(a) > 0 ? 0 : Math.PI;
        const c = Math.cos(tank.yaw), sn = Math.sin(tank.yaw);
        p.set(tank.x + lx * c + lz * sn, 0.6 + k * 0.065 + Math.sin(a * 1.7) * 0.02, tank.z - lx * sn + lz * c);
        fish.setMatrixAt(i++, m.compose(p, q.setFromEuler(e.set(0, tank.yaw + dir, 0)), s.set(1.6, 0.9, 0.55)));
      }
      fish.instanceMatrix.needsUpdate = true;
    }
  }

  return { setup, update, dispose: () => { setup([]); scene.remove(group); } };
}
