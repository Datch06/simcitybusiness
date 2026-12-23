// Name tags and bubbles in HTML over the canvas. They never overlap: priority wins, others move, shrink or hide.
import * as THREE from '../vendor/three/three.module.js';
import { CSS } from './label-style.js';

const el = (tag, className, parent) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  parent?.appendChild(node);
  return node;
};

function render(node, item) {
  node.textContent = '';
  if (item.color) node.style.setProperty('--c', item.color);
  if (item.kind === 'name') {
    node.className = 'bs-tag bs-name';
    el('i', '', node);
    el('span', '', node).textContent = item.title;
    if (item.sub) el('small', '', node).textContent = item.sub;
  } else if (item.kind === 'room') {
    node.className = 'bs-tag bs-room';
    node.textContent = item.title;
  } else {
    node.className = `bs-tag bs-bubble bs-${item.kind}`;
    if (item.icon) el('u', '', node).textContent = item.icon;
    const body = el('div', 'body', node);
    if (item.sub) el('b', '', body).textContent = item.sub;
    el('div', 'txt', body).textContent = item.title;
  }
}

export function createLabels(container, { onClick }) {
  const style = el('style', '', container);
  style.textContent = CSS;
  const layer = el('div', 'bs-layer', container);
  const nodes = new Map();
  const v = new THREE.Vector3();
  let frame = 0;

  // items: [{ key, kind, title, sub, icon, color, priority, pos: {x,y,z}, hit }]
  function update(items, camera, width, height) {
    frame++;
    layer.classList.toggle('bs-narrow', width < 560);
    const placed = [];
    items.sort((a, b) => b.priority - a.priority || String(a.key).localeCompare(String(b.key)));
    for (const item of items) {
      let n = nodes.get(item.key);
      if (!n) {
        n = { node: el('div', '', layer), sig: '', try: 0 };
        n.node.addEventListener('click', () => n.hit && onClick(n.hit));
        nodes.set(item.key, n);
      }
      n.frame = frame; n.hit = item.hit;
      const sig = `${item.kind}|${item.title}|${item.sub}|${item.icon}|${item.color}|${item.compact}`;
      if (sig !== n.sig) { n.sig = sig; render(n.node, item); n.w = 0; n.min = false; }
      v.set(item.pos.x, item.pos.y, item.pos.z).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.1) { n.node.style.visibility = 'hidden'; continue; }
      const sx = ((v.x + 1) / 2) * width, sy = ((1 - v.y) / 2) * height;
      const bubble = item.kind !== 'name' && item.kind !== 'room';
      if (!n.w) {
        n.node.classList.remove('bs-min');
        n.w = n.node.offsetWidth; n.h = n.node.offsetHeight;
      }
      const spot = place(n, sx, sy, placed, bubble, width, height, item);
      if (!spot) { n.node.style.visibility = 'hidden'; continue; }
      n.node.classList.toggle('bs-min', spot.min);
      n.node.classList.toggle('tail', bubble && !spot.min && Math.abs(spot.x + spot.w / 2 - sx) < 3);
      n.node.style.visibility = 'visible';
      n.node.style.zIndex = String(Math.round(item.priority));
      n.node.style.transform = `translate(${Math.round(spot.x)}px,${Math.round(spot.y)}px)`;
      placed.push(spot);
    }
    for (const [key, n] of nodes) if (n.frame !== frame) { n.node.remove(); nodes.delete(key); }
  }

  function place(n, sx, sy, placed, bubble, width, height, item) {
    const gap = 3;
    const free = (r) => !placed.some((o) => r.x < o.x + o.w + gap && r.x + r.w + gap > o.x && r.y < o.y + o.h + gap && r.y + r.h + gap > o.y);
    const attempt = (w, h, min) => {
      const lift = bubble ? 7 : 0;
      const offsets = [[0, 0], [0, -h - 4], [-w * 0.58, 0], [w * 0.58, 0], [-w * 0.58, -h - 4], [w * 0.58, -h - 4], [0, -2 * h - 8]];
      // Keep last frame's choice when it still works, so that labels do not jitter.
      // Small marks stay as close to their owner as they can.
      for (const k of min ? [0, 2, 3, 1] : [n.try, 0, 1, 2, 3, 4, 5, 6]) {
        if (!bubble && k > 1 && item.kind !== 'room') continue;
        const [ox, oy] = offsets[k];
        const r = { x: sx - w / 2 + ox, y: sy - h - lift + oy, w, h, min };
        if (bubble) { r.x = Math.min(width - w - 4, Math.max(4, r.x)); r.y = Math.min(height - h - 4, Math.max(4, r.y)); }
        if (free(r)) { n.try = k; return r; }
      }
      return null;
    };
    const full = item.compact ? null : attempt(n.w, n.h, false);
    if (full || !bubble || !item.icon) return full;
    const small = attempt(31, 31, true);
    if (small) return small;
    // A mark that must be seen climbs until it finds room.
    // A mark that must be seen looks for room close to its owner.
    if (item.priority >= 60) for (let k = 0; k < 14; k++) {
      const side = (k % 2 ? 1 : -1) * 34 * (1 + Math.floor(k / 6));
      const r = { x: sx - 15 + side, y: Math.max(4, sy - 30 + ((k % 6) >> 1) * 22 - 22), w: 31, h: 31, min: true };
      if (free(r)) return r;
    }
    return null;
  }

  // A short lived reward rising above someone.
  function pop(pos, parts, camera, width, height) {
    v.set(pos.x, pos.y, pos.z).project(camera);
    const node = el('div', 'bs-tag', layer);
    const inner = el('div', 'bs-coin', node);
    for (const [icon, text] of parts) {
      const span = el('span', '', inner);
      if (icon === 'coin') el('em', '', span); else span.append('★');
      span.append(text);
    }
    node.style.zIndex = '200';
    node.style.transform = `translate(${Math.round(((v.x + 1) / 2) * width)}px,${Math.round(((1 - v.y) / 2) * height)}px) translate(-50%,-100%)`;
    setTimeout(() => node.remove(), 2500);
  }

  return { update, pop, dispose: () => { layer.remove(); style.remove(); nodes.clear(); } };
}
