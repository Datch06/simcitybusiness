// Confetti for good news.
import * as THREE from '../vendor/three/three.module.js';

const COUNT = 260;
const COLORS = ['#f2bd45', '#e86a55', '#5fb3a5', '#fff2d0', '#a57bc0', '#8fc46a'];

export function createFx(scene, { reducedMotion }) {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.045), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), COUNT);
  const bits = Array.from({ length: COUNT }, () => ({ life: 0 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < COUNT; i++) { mesh.setColorAt(i, c.set(COLORS[i % COLORS.length])); mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); }
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  let next = 0, alive = 0;

  function burst(x, z) {
    // Confetti is nothing but movement.
    if (reducedMotion) return;
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2, v = 0.3 + Math.random() * 1.1;
      bits[next] = { life: 1.8 + Math.random(), x, y: 1.6, z, vx: Math.cos(a) * v, vy: 1.6 + Math.random() * 2, vz: Math.sin(a) * v, r: Math.random() * 6 };
      next = (next + 1) % COUNT;
    }
    mesh.visible = true;
  }

  function update(dt) {
    if (!mesh.visible) return;
    alive = 0;
    for (let i = 0; i < COUNT; i++) {
      const b = bits[i];
      if (b.life <= 0) { mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); continue; }
      alive++;
      b.life -= dt;
      b.vy = Math.max(-0.7, b.vy - 4.5 * dt);
      b.vx *= 1 - dt * 1.4; b.vz *= 1 - dt * 1.4;
      b.x += b.vx * dt; b.z += b.vz * dt;
      b.y = Math.max(0.04, b.y + b.vy * dt);
      b.r += b.y > 0.05 ? dt * 7 : 0;
      mesh.setMatrixAt(i, m.compose(p.set(b.x, b.y, b.z), q.setFromEuler(e.set(b.r, b.r * 0.7, b.r * 1.3)), s.setScalar(Math.min(1, b.life * 2))));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (!alive) mesh.visible = false;
  }

  return { burst, update, get active() { return mesh.visible; }, dispose: () => { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); } };
}
