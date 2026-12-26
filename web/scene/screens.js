// Desk screens as readable signals, all drawn in one atlas and rendered in one draw call.
import * as THREE from '../vendor/three/three.module.js';

const CW = 256, CH = 152, COLS = 8, ROWS = 10;
const SIDE = { work: 0, wait: 1, ready: 2, idle: 3, off: 4 };
const FIRST = 5;

export function wrap(g, text, width, maxLines) {
  const words = String(text || '').split(/[^\S\u00a0]+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (let w of words) {
    while (g.measureText(w).width > width && w.length > 2) w = w.slice(0, -2) + '…';
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width <= width) line = next;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && g.measureText(last + '…').width > width) last = last.slice(0, -1);
    lines[maxLines - 1] = last + '…';
  }
  return lines;
}

export const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif';

export function createScreens(scene, { low }) {
  const scale = low ? 0.5 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = CW * COLS * scale; canvas.height = CH * ROWS * scale;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  let mesh = null, slots = new Map(), clock = 0, dirty = true;

  const cellUV = (cell, crop = 0) => {
    const cx = cell % COLS, cy = Math.floor(cell / COLS);
    const u0 = (cx + crop) / COLS, u1 = (cx + 1 - crop) / COLS;
    const v1 = 1 - cy / ROWS - 0.002, v0 = 1 - (cy + 1) / ROWS + 0.002;
    return [u0, v0, u1, v0, u1, v1, u0, v1];
  };

  function draw(cell, s, t, side = false) {
    const x = (cell % COLS) * CW, y = Math.floor(cell / COLS) * CH;
    g.save();
    g.setTransform(scale, 0, 0, scale, x * scale, y * scale);
    g.beginPath(); g.rect(0, 0, CW, CH); g.clip();
    const fill = (c) => { g.fillStyle = c; g.fillRect(0, 0, CW, CH); };
    const bars = (colors, top, count, seed, speed) => {
      const off = (t * speed) % 22;
      for (let i = -1; i < count + 1; i++) {
        const n = i + Math.floor((t * speed) / 22) + seed;
        const w = 40 + ((n * 53) % 130), indent = ((n * 7) % 3) * 18;
        g.fillStyle = colors[((n % colors.length) + colors.length) % colors.length];
        g.fillRect(16 + indent, top + i * 22 - off, w, 9);
      }
    };
    if (s.mode === 'work') {
      fill('#17383a');
      bars(['#8fe0c4', '#f6e6bd', '#6fbcc4', '#f2a77d'], side ? 20 : 92, side ? 7 : 3, s.seed || 1, 30);
      if (!side) {
        g.fillStyle = '#17383a'; g.fillRect(0, 0, CW, 80);
        g.fillStyle = '#fff6dd'; g.font = `700 25px ${FONT}`;
        wrap(g, s.text, CW - 28, 2).forEach((line, i) => g.fillText(line, 14, 34 + i * 30));
        g.fillStyle = s.color || '#f2a77d'; g.fillRect(0, 0, CW, 8);
      }
    } else if (s.mode === 'wait') {
      const k = (Math.sin(t * 3.2) + 1) / 2;
      fill(`rgb(${228 + 20 * k},${112 + 48 * k},${42 + 6 * k})`);
      g.fillStyle = '#fff4dc'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `900 ${side ? 100 : 118}px ${FONT}`; g.fillText('?', CW / 2, CH / 2 + 6);
    } else if (s.mode === 'ready') {
      fill('#3f9a5c');
      g.strokeStyle = '#f1ffe4'; g.lineWidth = 22; g.lineCap = g.lineJoin = 'round';
      g.beginPath(); g.moveTo(CW * 0.32, CH * 0.52); g.lineTo(CW * 0.45, CH * 0.7); g.lineTo(CW * 0.7, CH * 0.3); g.stroke();
    } else if (s.mode === 'idle') {
      fill(s.color || '#5f86a3');
      g.globalAlpha = 0.45; g.fillStyle = '#fff5df';
      g.beginPath(); g.arc(CW * 0.72, CH * 0.36, 26, 0, 7); g.fill();
      g.beginPath(); g.moveTo(0, CH); g.quadraticCurveTo(CW * 0.3, CH * 0.35, CW * 0.62, CH); g.fill();
      g.beginPath(); g.moveTo(CW * 0.35, CH); g.quadraticCurveTo(CW * 0.7, CH * 0.55, CW, CH); g.fill();
    } else {
      fill('#2c2624');
      g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = 16;
      g.beginPath(); g.moveTo(40, CH); g.lineTo(130, 0); g.stroke();
    }
    g.restore();
  }

  // One entry per desk: { key, screens: [main, side] } in world space.
  function setDesks(desks) {
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
    const previous = slots;
    slots = new Map();
    const count = desks.length * 2;
    const pos = new Float32Array(count * 12), uv = new Float32Array(count * 8), idx = [];
    const v = new THREE.Vector3(), e = new THREE.Euler(), corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
    let q = 0;
    desks.forEach((desk, i) => {
      const old = previous.get(desk.key);
      const slot = { cell: Math.min(FIRST + i, COLS * ROWS - 1), mode: old?.mode || 'off', text: old?.text || '', color: old?.color, seed: (i * 7) % 31, quad: q };
      slots.set(desk.key, slot);
      desk.screens.forEach((s) => {
        e.set(0, s.yaw, 0);
        corners.forEach(([cx, cy], k) => {
          v.set(cx * s.w, cy * s.h, 0).applyEuler(e);
          pos.set([s.x + v.x, s.y + v.y, s.z + v.z], q * 12 + k * 3);
        });
        const b = q * 4;
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        q++;
      });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    mesh = new THREE.Mesh(geo, material);
    scene.add(mesh);
    for (const slot of slots.values()) apply(slot);
    dirty = true;
  }

  function apply(slot) {
    const uv = mesh.geometry.attributes.uv;
    uv.array.set(cellUV(slot.cell), slot.quad * 8);
    uv.array.set(cellUV(SIDE[slot.mode], 0.06), slot.quad * 8 + 8);
    uv.needsUpdate = true;
    slot.stale = true;
  }

  function set(key, mode, text, color) {
    const s = slots.get(key);
    if (!s || (s.mode === mode && s.text === text && s.color === color)) return;
    const modeChanged = s.mode !== mode;
    Object.assign(s, { mode, text, color, stale: true });
    if (modeChanged) apply(s);
  }

  let time = 0;
  function tick(dt, still) {
    time += dt; clock += dt;
    if (clock < (low ? 0.45 : 0.16) && !dirty) return;
    clock = 0;
    const animated = new Set();
    let changed = dirty;
    for (const s of slots.values()) {
      const moving = !still && (s.mode === 'work' || s.mode === 'wait');
      if (moving) animated.add(s.mode);
      if (moving || s.stale) { draw(s.cell, s, time + s.seed); s.stale = false; changed = true; }
    }
    for (const [mode, cell] of Object.entries(SIDE)) {
      if (dirty || animated.has(mode)) { draw(cell, { mode, color: '#6e8f9e', seed: 3 }, time, true); changed = true; }
    }
    dirty = false;
    if (changed) texture.needsUpdate = true;
  }

  return { setDesks, set, tick, dispose: () => { if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); } material.dispose(); texture.dispose(); } };
}
