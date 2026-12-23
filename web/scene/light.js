// The light of the day: one warm sun, a soft sky, lamps that come on in the evening.
import * as THREE from '../vendor/three/three.module.js';

// hour, sun colour, sun intensity, sky, ground, hemisphere intensity, background top, background bottom, night
const KEYS = [
  [0, '#a9bdf0', 1.15, '#a7a9e0', '#80606a', 2.15, '#232c55', '#5a5180', 1],
  [5.5, '#a9bdf0', 1.15, '#a7a9e0', '#80606a', 2.15, '#2a3157', '#6e5a7a', 1],
  [7.5, '#ffc491', 2.0, '#e8d4cc', '#8a654c', 1.45, '#a9c4d6', '#f6d3b2', 0.25],
  [10, '#fff0d2', 2.35, '#eef3f4', '#b08d6a', 1.75, '#9fcfdc', '#f3e6cc', 0],
  [16, '#ffe8c2', 2.3, '#f2f0e8', '#b08d6a', 1.7, '#a5cbd8', '#f5e0c2', 0],
  [18.5, '#ffab63', 2.1, '#e8c6b4', '#80584a', 1.4, '#8fa3c4', '#f7bd8d', 0.35],
  [20, '#d79aa8', 1.3, '#b9a2c8', '#7a5860', 1.9, '#47507f', '#b57b83', 0.8],
  [22, '#a9bdf0', 1.15, '#a7a9e0', '#80606a', 2.15, '#232c55', '#5a5180', 1],
  [24, '#a9bdf0', 1.15, '#a7a9e0', '#80606a', 2.15, '#232c55', '#5a5180', 1],
];

const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

export function createLight(scene, container, materials, { shadows, mapSize }) {
  const hemi = new THREE.HemisphereLight('#ffffff', '#886644', 1.5);
  const sun = new THREE.DirectionalLight('#ffffff', 2.4);
  sun.castShadow = shadows;
  sun.shadow.mapSize.set(mapSize, mapSize);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 2.5;
  scene.add(hemi, sun, sun.target);
  let night = 0, applied = null, bounds = null;
  const direction = new THREE.Vector3(-0.5, 0.82, 0.42);

  function fit(b) {
    bounds = b;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const r = Math.hypot(b.maxX - b.minX + 5, b.maxZ - b.minZ + 5) / 2;
    sun.target.position.set(cx, 0, cz);
    sun.position.copy(direction).normalize().multiplyScalar(r * 2).add(sun.target.position);
    const c = sun.shadow.camera;
    c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = r * 0.4; c.far = r * 3.4;
    c.updateProjectionMatrix();
    sun.shadow.needsUpdate = true;
  }

  function set(hour) {
    const h = ((hour % 24) + 24) % 24;
    if (applied !== null && Math.abs(applied - h) < 0.02) return false;
    applied = h;
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0])));
    sun.color.copy(mixHex(a[1], b[1], t));
    sun.intensity = a[2] + (b[2] - a[2]) * t;
    hemi.color.copy(mixHex(a[3], b[3], t));
    hemi.groundColor.copy(mixHex(a[4], b[4], t));
    hemi.intensity = a[5] + (b[5] - a[5]) * t;
    night = a[8] + (b[8] - a[8]) * t;
    // The sun travels from the east side to the west side during the day.
    const swing = Math.min(1, Math.max(-1, (h - 13) / 7));
    direction.set(swing * 0.6 + 0.38, 0.95 - Math.abs(swing) * 0.3, 0.45);
    if (bounds) fit(bounds);
    const top = mixHex(a[6], b[6], t).getStyle(), bottom = mixHex(a[7], b[7], t).getStyle();
    container.style.background = `radial-gradient(120% 90% at 50% 100%, ${bottom} 0%, ${top} 88%)`;
    materials.glow.color.setScalar(0.62 + night * 0.75);
    materials.pool.opacity = night * 0.8;
    materials.blob.opacity = 0.36 - night * 0.14;
    return true;
  }

  return { set, fit, get night() { return night; }, dispose: () => { scene.remove(hemi, sun, sun.target); sun.shadow.map?.dispose(); } };
}
