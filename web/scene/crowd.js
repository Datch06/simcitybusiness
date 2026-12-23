// Draws every person with one instanced mesh per body part.
import * as THREE from '../vendor/three/three.module.js';
import { characterGeometries, BONE, HEAD_R } from './parts.js';
import { SCALE } from './layout.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const DOWN = V(0, -1, 0), ONE = V(1, 1, 1);
const M = () => new THREE.Matrix4();

export function createCrowd(scene, blobMaterial, capacity = 64) {
  const geo = characterGeometries();
  const clay = new THREE.MeshLambertMaterial({ vertexColors: true });
  const group = new THREE.Group();
  scene.add(group);
  const meshes = {};
  const color = new THREE.Color();

  function mesh(name, geometry, per = 1, cast = false, material = clay) {
    const m = new THREE.InstancedMesh(geometry, material, capacity * per);
    m.castShadow = cast; m.receiveShadow = false; m.frustumCulled = false; m.count = 0;
    group.add(m);
    meshes[name] = m;
    return m;
  }
  for (const name of ['torso', 'pelvis', 'head']) mesh(name, geo[name], 1, true);
  mesh('badge', geo.badge, 2); mesh('badgeFace', geo.badgeFace, 2);
  for (const name of ['collar', 'shirtFront', 'eyes', 'brows', 'cheeks', 'mouth', 'beard', 'glasses', 'cup', 'sheet']) mesh(name, geo[name]);
  mesh('thigh', geo.thigh, 2, true); mesh('shin', geo.shin, 2); mesh('shoe', geo.shoe, 2);
  mesh('upper', geo.upper, 2, true); mesh('fore', geo.fore, 2); mesh('hand', geo.hand, 2);
  geo.hair.forEach((g, i) => mesh('hair' + i, g, 1, true));
  mesh('scarf', geo.scarf, 1, true);
  const ground = mesh('ground', geo.ground, 1, false, blobMaterial);
  ground.renderOrder = 1;

  const root = M(), torso = M(), head = M(), tmp = M(), out = M(), tmp2 = M();
  const q = new THREE.Quaternion(), e = new THREE.Euler(), pos = V(), scale = V();
  const a = V(), b = V(), joint = V(), end = V(), dir = V(), pole = V();

  function put(name, matrix, tint) {
    const m = meshes[name], i = m.count++;
    m.setMatrixAt(i, matrix);
    if (tint) m.setColorAt(i, color.set(tint));
  }
  const local = (parent, x, y, z, rx = 0, ry = 0, rz = 0, s = ONE) =>
    out.multiplyMatrices(parent, tmp.compose(pos.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s));

  // Two-bone inverse kinematics, all in the person's space.
  function limbs(upper, lower, l1, l2, from, to, bend, tintA, tintB) {
    dir.subVectors(to, from);
    const len = dir.length() || 0.001;
    const d = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.01, len));
    dir.divideScalar(len);
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    pole.copy(bend).addScaledVector(dir, -bend.dot(dir)).normalize();
    joint.copy(from).addScaledVector(dir, along).addScaledVector(pole, h);
    end.copy(from).addScaledVector(dir, d);
    q.setFromUnitVectors(DOWN, dir.subVectors(joint, from).normalize());
    put(upper, out.multiplyMatrices(root, tmp.compose(from, q, ONE)), tintA);
    q.setFromUnitVectors(DOWN, dir.subVectors(end, joint).normalize());
    put(lower, out.multiplyMatrices(root, tmp.compose(joint, q, ONE)), tintB);
    return end;
  }

  function begin() { for (const m of Object.values(meshes)) m.count = 0; }

  // person: { x, z, yaw, pose, look, chief, roomColor, blink, prop }
  function draw(person) {
    const { pose: p, look, chief } = person;
    root.compose(pos.set(person.x, p.lift * SCALE, person.z), q.setFromEuler(e.set(0, person.yaw, 0)), scale.set(look.width, look.height, look.width).multiplyScalar(SCALE));
    const jacket = chief ? person.jacket : look.shirt;
    put('ground', local(tmp2.makeTranslation(person.x, 0.03, person.z), 0, 0, p.pz, 0, 0, 0, scale.set(SCALE, 1, SCALE)));
    put('pelvis', local(root, 0, p.py, p.pz), look.pants);
    torso.copy(local(root, 0, p.py + 0.01, p.pz, p.tp, p.ty, p.tr));
    put('torso', torso, jacket);
    if (chief) {
      put('shirtFront', torso, '#ffffff');
      put('badge', local(torso, -0.092, 0.2, 0.128), '#ffffff');
      put('badgeFace', local(torso, -0.092, 0.2, 0.129), person.roomColor);
      put('badge', local(torso, 0.168, 0.23, 0, 0, Math.PI / 2, 0, scale.set(1.15, 1.15, 1)), '#ffffff');
      put('badgeFace', local(torso, 0.17, 0.23, 0, 0, Math.PI / 2, 0, scale.set(1.15, 1.15, 1)), person.roomColor);
      put('collar', local(torso, 0, 0.004, 0, 0, 0, 0, scale.set(1.12, 1.04, 1.12)), person.roomColor);
    } else put('collar', torso, person.collar);

    const nod = local(torso, 0, 0.33, 0, p.hp - p.tp, p.hy - p.ty, p.hr - p.tr);
    head.copy(nod).multiply(tmp.makeTranslation(0, HEAD_R * 0.86, 0));
    put('head', head, look.skin);
    put('eyes', local(head, 0, 0.0, 0, 0, 0, 0, scale.set(1, person.blink, 1)), '#ffffff');
    put('brows', head, look.hair);
    put('cheeks', head, person.cheek);
    put('mouth', local(head, 0, -0.092, HEAD_R - 0.022, 0, 0, 0, scale.set(1, 0.55 + p.mouth * 0.9, 1)), '#ffffff');
    if (look.scarf) put('scarf', head, look.scarf);
    else if (!look.bald) put('hair' + look.style, head, look.hair);
    if (look.beard) put('beard', head, look.hair);
    if (look.glasses) put('glasses', head, '#3a2c2a');

    for (const side of [1, -1]) {
      a.set(side * 0.085, p.py - 0.02, p.pz);
      b.set(side > 0 ? p.ax : p.bx, side > 0 ? p.ay : p.by, side > 0 ? p.az : p.bz);
      const ankle = limbs('thigh', 'shin', BONE.thigh, BONE.shin, a, b, V(side * 0.08, 0.2, 1), look.pants, look.pants);
      put('shoe', local(root, ankle.x, ankle.y, ankle.z), look.shoes);
      a.set(side * 0.19, 0.25, 0).applyMatrix4(out.multiplyMatrices(tmp.copy(root).invert(), torso));
      b.set(side > 0 ? p.lx : p.rx, side > 0 ? p.ly : p.ry, side > 0 ? p.lz : p.rz);
      const hand = limbs('upper', 'fore', BONE.upper, BONE.fore, a, b, V(side, -0.35, -0.45), jacket, chief ? jacket : look.skin);
      put('hand', local(root, hand.x, hand.y, hand.z), look.skin);
      if (side < 0 && person.prop === 'cup') put('cup', local(root, hand.x + 0.035, hand.y + 0.035, hand.z + 0.03, 0, Math.PI, 0), person.roomColor);
    }
    if (person.prop === 'sheet') {
      const big = person.big ? 1.45 : 1;
      put('sheet', local(root, (p.lx + p.rx) / 2, (p.ly + p.ry) / 2 + 0.07 * big, (p.lz + p.rz) / 2 + 0.035, -0.12, 0, 0, scale.set(big, big, 1)), '#ffffff');
    }
  }

  function end_() {
    for (const m of Object.values(meshes)) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  return { begin, draw, end: end_, dispose: () => { scene.remove(group); for (const m of Object.values(meshes)) { m.geometry.dispose(); m.dispose(); } clay.dispose(); } };
}
