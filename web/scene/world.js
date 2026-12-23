// Builds the static world (architecture, furniture, island, decor) into a handful of merged meshes.
import * as THREE from '../vendor/three/three.module.js';
import { Kit } from './geom.js';
import { accent, rng, hash } from './palette.js';
import { roomShell, corridors } from './shell.js';
import { furnish, hallway } from './interiors.js';
import { island } from './island.js';
import { buildLandmarks } from './landmarks.js';
import { chairParts } from './furniture.js';
import { placeDecor } from './catalogue.js';
import { SCALE } from './layout.js';

export function radialTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of stops) grad.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeMaterials() {
  const clay = () => new THREE.MeshLambertMaterial({ vertexColors: true });
  return {
    solid: clay(), flat: clay(), under: clay(),
    glass: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.26, depthWrite: false }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    blob: new THREE.MeshBasicMaterial({ color: '#4a2d20', map: radialTexture([[0, 0.9], [0.45, 0.62], [1, 0]]), transparent: true, opacity: 0.36, depthWrite: false }),
    pool: new THREE.MeshBasicMaterial({ color: '#ffb560', map: radialTexture([[0, 0.75], [0.5, 0.3], [1, 0]]), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  };
}

function quads(list, material) {
  const base = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(base, material, Math.max(1, list.length));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  list.forEach((b, i) => {
    q.setFromAxisAngle(up, b.yaw || 0);
    mesh.setMatrixAt(i, m.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.w, 1, b.d)));
  });
  mesh.count = list.length;
  mesh.computeBoundingSphere();
  return mesh;
}

export function createWorld(scene, materials) {
  const group = new THREE.Group();
  scene.add(group);
  let chairs = null;

  function clear() {
    for (const child of [...group.children]) {
      child.geometry.dispose();
      if (child.isInstancedMesh) child.dispose();
      group.remove(child);
    }
    chairs = null;
  }

  function build(state, plan, people) {
    clear();
    const blobs = [], pools = [], obstacles = [], chairList = [];
    const B = {
      solid: new Kit(), flat: new Kit({ shade: false }), glass: new Kit({ shade: false }),
      glow: new Kit({ shade: false }), under: new Kit({ shade: false }),
      obstacle: (x, z, hw, hd, yaw = 0) => obstacles.push({ x, z, hw, hd, yaw }),
      blob: (x, z, w, d, yaw = 0, y = 0.02) => blobs.push({ x, z, w, d, yaw, y }),
      pool: (x, z, size) => pools.push({ x, z, w: size * 1.35, d: size * 1.35, y: 0.034 }),
      chair: (x, z, yaw, color) => chairList.push({ x, z, yaw, color, slide: 0, turn: 0 }) - 1,
    };
    const out = { desks: [], visits: [], queue: [], coffee: [], sofas: [], chats: [], meetingSeats: [], rooms: [], wall: null, bossDesk: null, decor: [], animated: [], obstacles };
    plan.rooms.forEach((room, i) => {
      const color = accent(room.color, i);
      const rand = rng(hash(room.id) ^ 0x51ed);
      roomShell(B, room, plan, color, rand);
      furnish(B, out, room, color, people.get(room.id) || [], rand);
      out.rooms.push({ ...room, color });
      pools.push({ x: room.x + room.w / 2, z: room.z + room.d / 2, w: room.w * 1.25, d: room.d * 1.25, y: 0.03 });
    });
    corridors(B, plan);
    hallway(B, out, plan, rng(91));
    island(B, plan, rng(4211));
    buildLandmarks(B, out, plan, state.company?.level ?? 0, rng(77));
    placeDecor(B, out, plan, state.decor || []);

    const add = (mesh, cast, receive) => { mesh.castShadow = cast; mesh.receiveShadow = receive; group.add(mesh); return mesh; };
    const merged = (kit, mat, cast, receive) => { if (!kit.empty) add(new THREE.Mesh(kit.build(), mat), cast, receive); };
    merged(B.solid, materials.solid, true, true);
    merged(B.flat, materials.flat, false, true);
    merged(B.under, materials.under, false, false);
    merged(B.glow, materials.glow, false, false);
    merged(B.glass, materials.glass, false, false);
    add(quads(blobs, materials.blob), false, false).renderOrder = 1;
    add(quads(pools, materials.pool), false, false).renderOrder = 2;

    if (chairList.length) {
      const frame = new Kit(), cushion = new Kit();
      chairParts(frame, cushion);
      const a = new THREE.InstancedMesh(frame.build(), materials.solid, chairList.length);
      const b = new THREE.InstancedMesh(cushion.build(), materials.solid, chairList.length);
      const col = new THREE.Color();
      chairList.forEach((c, i) => b.setColorAt(i, col.set(c.color)));
      add(a, false, true); add(b, true, true);
      a.frustumCulled = b.frustumCulled = false;
      chairs = { list: chairList, a, b, dirty: true };
      update();
    }
    out.chairs = chairList;
    return out;
  }

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(SCALE, SCALE, SCALE), up = new THREE.Vector3(0, 1, 0);
  // Chairs slide back and turn when someone sits or stands.
  function update() {
    if (!chairs || !chairs.dirty) return;
    chairs.list.forEach((c, i) => {
      q.setFromAxisAngle(up, c.yaw + c.turn);
      p.set(c.x - Math.sin(c.yaw) * c.slide * SCALE, 0, c.z - Math.cos(c.yaw) * c.slide * SCALE);
      m.compose(p, q, one);
      chairs.a.setMatrixAt(i, m); chairs.b.setMatrixAt(i, m);
    });
    chairs.a.instanceMatrix.needsUpdate = chairs.b.instanceMatrix.needsUpdate = true;
    chairs.dirty = false;
  }

  return { build, update, touchChairs: () => { if (chairs) chairs.dirty = true; }, dispose: () => { clear(); scene.remove(group); } };
}
