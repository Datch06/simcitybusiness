// Small geometry kit: rounded volumes and vertex-coloured merging, so a whole room is one draw call.
import * as THREE from '../vendor/three/three.module.js';

const cache = new Map();
const memo = (key, make) => cache.get(key) || cache.set(key, make()).get(key);

// Box with rounded edges: a subdivided box whose vertices are pushed onto the rounded surface.
export function roundedBox(w, h, d, r = 0.05, seg = 2) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  return memo(`rb${w},${h},${d},${r},${seg}`, () => {
    const n = seg * 2 + 1;
    const g = new THREE.BoxGeometry(1, 1, 1, n, n, n);
    const pos = g.attributes.position, nor = g.attributes.normal;
    const half = [w / 2, h / 2, d / 2];
    const sample = (t, hf) => {
      const i = Math.round((t + 0.5) * n);
      if (i <= seg) return -hf + r * (i / seg);
      return hf - r * ((n - i) / seg);
    };
    const v = [0, 0, 0], inner = [0, 0, 0];
    for (let k = 0; k < pos.count; k++) {
      v[0] = sample(pos.getX(k), half[0]);
      v[1] = sample(pos.getY(k), half[1]);
      v[2] = sample(pos.getZ(k), half[2]);
      for (let a = 0; a < 3; a++) inner[a] = Math.max(-half[a] + r, Math.min(half[a] - r, v[a]));
      let dx = v[0] - inner[0], dy = v[1] - inner[1], dz = v[2] - inner[2];
      const len = Math.hypot(dx, dy, dz);
      if (len < 1e-6) { dx = nor.getX(k); dy = nor.getY(k); dz = nor.getZ(k); }
      else { dx /= len; dy /= len; dz /= len; }
      pos.setXYZ(k, inner[0] + dx * r, inner[1] + dy * r, inner[2] + dz * r);
      nor.setXYZ(k, dx, dy, dz);
    }
    g.deleteAttribute('uv');
    return g;
  });
}

export const plainBox = (w, h, d) => memo(`bx${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
export const cylinder = (rt, rb, h, seg = 14) =>
  memo(`cy${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1));
export const sphere = (r, ws = 14, hs = 10) =>
  memo(`sp${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
export const capsule = (r, len, cs = 4, rs = 10) =>
  memo(`ca${r},${len},${cs},${rs}`, () => new THREE.CapsuleGeometry(r, len, cs, rs));
export const torus = (r, tube, rs = 8, ts = 20, arc = Math.PI * 2) =>
  memo(`to${r},${tube},${rs},${ts},${arc}`, () => new THREE.TorusGeometry(r, tube, rs, ts, arc));
export const cone = (r, h, seg = 12) => memo(`co${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg));

const tmpM = new THREE.Matrix4(), tmpN = new THREE.Matrix3(), tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();

export function matrix(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, out = new THREE.Matrix4()) {
  tmpQ.setFromEuler(tmpE.set(rx, ry, rz, 'YXZ'));
  return out.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(sx, sy, sz));
}

// Collects coloured parts and merges them into one indexed geometry.
export class Kit {
  constructor({ shade = true } = {}) { this.parts = []; this.shade = shade; }
  get empty() { return this.parts.length === 0; }
  add(geometry, color, m, opts) { this.parts.push({ geometry, color: new THREE.Color(color), m: m.clone(), opts }); }
  build() {
    let nv = 0, ni = 0;
    for (const p of this.parts) {
      nv += p.geometry.attributes.position.count;
      ni += p.geometry.index ? p.geometry.index.count : p.geometry.attributes.position.count;
    }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
    const idx = new Uint32Array(ni);
    let v = 0, i = 0;
    for (const p of this.parts) {
      const P = p.geometry.attributes.position, N = p.geometry.attributes.normal, I = p.geometry.index;
      tmpN.getNormalMatrix(p.m);
      const flat = p.opts && p.opts.noShade;
      for (let k = 0; k < P.count; k++) {
        const o = (v + k) * 3;
        tmpV.fromBufferAttribute(P, k).applyMatrix4(p.m);
        pos[o] = tmpV.x; pos[o + 1] = tmpV.y; pos[o + 2] = tmpV.z;
        // Cheap ambient occlusion: parts get a little darker where they meet the floor.
        const ao = this.shade && !flat ? 0.74 + 0.26 * Math.min(1, Math.max(0, tmpV.y) / 0.42) : 1;
        col[o] = p.color.r * ao; col[o + 1] = p.color.g * ao; col[o + 2] = p.color.b * ao;
        tmpV.fromBufferAttribute(N, k).applyMatrix3(tmpN).normalize();
        nor[o] = tmpV.x; nor[o + 1] = tmpV.y; nor[o + 2] = tmpV.z;
      }
      if (I) for (let k = 0; k < I.count; k++) idx[i++] = I.getX(k) + v;
      else for (let k = 0; k < P.count; k++) idx[i++] = v + k;
      v += P.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// A local frame (position + yaw) that drops parts into a kit: furniture is authored facing +z.
export function placer(kit, x, z, yaw = 0, y = 0, scale = 1) {
  const base = matrix(x, y, z, 0, yaw, 0, scale, scale, scale);
  const add = (geo, color, px, py, pz, o = {}) => {
    matrix(px, py, pz, o.rx || 0, o.ry || 0, o.rz || 0, o.sx || 1, o.sy || 1, o.sz || 1, tmpM);
    kit.add(geo, color, new THREE.Matrix4().multiplyMatrices(base, tmpM), o);
  };
  return {
    add,
    // Thin parts stay plain boxes: rounding them costs triangles nobody can see.
    box: (w, h, d, px, py, pz, color, o = {}) => add(Math.min(w, h, d) < 0.042 || o.r <= 0.012 ? plainBox(w, h, d)
      : roundedBox(w, h, d, o.r ?? Math.min(w, h, d) * 0.3, o.seg || 1), color, px, py, pz, o),
    cyl: (rt, rb, h, px, py, pz, color, o = {}) => add(cylinder(rt, rb, h, o.seg || 14), color, px, py, pz, o),
    ball: (r, px, py, pz, color, o = {}) => add(sphere(r, o.ws || 12, o.hs || 9), color, px, py, pz, o),
    ring: (r, t, px, py, pz, color, o = {}) => add(torus(r, t, 6, o.seg || 18, o.arc || Math.PI * 2), color, px, py, pz, o),
    cone: (r, h, px, py, pz, color, o = {}) => add(cone(r, h, o.seg || 12), color, px, py, pz, o),
    // World position of a local point.
    at: (px, pz) => [x + (px * Math.cos(yaw) + pz * Math.sin(yaw)) * scale, z + (pz * Math.cos(yaw) - px * Math.sin(yaw)) * scale],
  };
}
