// What is under the pointer: people, decor, desks, the boss office or a room. Plus the hover highlight.
import * as THREE from '../vendor/three/three.module.js';
import { REACH, nearest } from './reach.js';

export function createPicking(scene, camera, element) {
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = new THREE.Vector3();
  const box = new THREE.Box3(), side = new THREE.Vector3(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let targets = { people: () => [], decor: [], desks: [], boss: null, rooms: [] };

  const material = new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.95, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.43, 40).rotateX(-Math.PI / 2), material);
  const frame = new THREE.Group();
  const bar = new THREE.BoxGeometry(1, 0.02, 1);
  for (let i = 0; i < 4; i++) frame.add(new THREE.Mesh(bar, material));
  ring.visible = frame.visible = false;
  ring.renderOrder = 3;
  scene.add(ring, frame);
  let current = null;

  function person(x, y, r, reach) {
    const screen = (px, py, pz) => {
      v.set(px, py, pz).project(camera);
      return [((v.x + 1) / 2) * r.width, ((1 - v.y) / 2) * r.height];
    };
    side.setFromMatrixColumn(camera.matrixWorld, 0);
    const people = targets.people().map((p) => {
      const chest = screen(p.x, 0.75, p.z), edge = screen(p.x + side.x * 0.4, 0.75 + side.y * 0.4, p.z + side.z * 0.4);
      const top = p.mode === 'place' && p.spot?.seat ? 1.05 : 1.3;
      return { id: p.id, feet: screen(p.x, 0.2, p.z), head: screen(p.x, top, p.z), width: Math.hypot(edge[0] - chest[0], edge[1] - chest[1]) };
    });
    return nearest(x, y, people, reach);
  }

  // People come first: whatever else is under the pointer is bigger and easier to hit.
  function cast(clientX, clientY, pointer = 'mouse') {
    const r = element.getBoundingClientRect();
    const who = person(clientX - r.left, clientY - r.top, r, pointer === 'touch' ? REACH.touch : REACH.mouse);
    if (who) return { type: 'employee', id: who.id };
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    let best = null, bestD = Infinity;
    const take = (d, hit) => { if (d < bestD) { bestD = d; best = hit; } };
    const hitBox = (o, hit, top) => {
      box.min.set(o.x - o.hw, 0, o.z - o.hd); box.max.set(o.x + o.hw, top, o.z + o.hd);
      if (ray.ray.intersectBox(box, v)) take(v.distanceTo(ray.ray.origin), { ...hit, box: o });
    };
    for (const d of targets.decor) hitBox(d, { type: 'decor', id: d.id }, d.h);
    for (const d of targets.desks) hitBox({ x: d.x, z: d.z, hw: 0.6, hd: 0.55 }, { type: 'desk', id: d.id }, 0.85);
    if (targets.boss) {
      hitBox(targets.boss, { type: 'boss', id: targets.boss.id }, targets.boss.h);
      if (targets.boss.wall) hitBox(targets.boss.wall, { type: 'boss', id: targets.boss.id }, 2.2);
    }
    if (best) return best;
    if (ray.ray.intersectPlane(floor, v)) {
      const room = targets.rooms.find((o) => v.x >= o.x && v.x <= o.x + o.w && v.z >= o.z && v.z <= o.z + o.d);
      if (room) return { type: room.kind === 'boss' ? 'boss' : 'room', id: room.id, room };
    }
    return null;
  }

  function outline(x, z, w, d, t) {
    const [a, b, c, e] = frame.children;
    a.position.set(x, 0.05, z - d / 2); b.position.set(x, 0.05, z + d / 2);
    c.position.set(x - w / 2, 0.05, z); e.position.set(x + w / 2, 0.05, z);
    a.scale.set(w + t, 1, t); b.scale.set(w + t, 1, t); c.scale.set(t, 1, d); e.scale.set(t, 1, d);
    frame.visible = true;
  }

  function hover(hit) {
    current = hit;
    ring.visible = frame.visible = false;
    element.style.cursor = hit ? 'pointer' : 'grab';
    if (!hit) return;
    if (hit.type === 'employee') ring.visible = true;
    else if (hit.box) outline(hit.box.x, hit.box.z, hit.box.hw * 2 + 0.1, hit.box.hd * 2 + 0.1, 0.06);
    else if (hit.room) outline(hit.room.x + hit.room.w / 2, hit.room.z + hit.room.d / 2, hit.room.w - 0.12, hit.room.d - 0.12, 0.09);
  }

  return {
    set: (next) => { targets = next; hover(null); },
    cast, hover,
    get hovered() { return current; },
    update(time) {
      if (!ring.visible) return;
      const person = targets.people().find((p) => p.id === current.id);
      if (!person) { ring.visible = false; return; }
      ring.position.set(person.x, 0.05, person.z);
      ring.scale.setScalar(1 + Math.sin(time * 5) * 0.06);
    },
    dispose: () => { scene.remove(ring, frame); ring.geometry.dispose(); bar.dispose(); material.dispose(); },
  };
}
