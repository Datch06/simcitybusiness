// Name tags and bubbles in HTML over the canvas. They never overlap: priority wins, others move, shrink or hide.
import * as THREE from '../vendor/three/three.module.js';
import { under } from './contrast.js';
import { spaced } from '../hud/i18n.js';
import { CSS } from './label-style.js';

const el = (tag, className, parent) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  parent?.appendChild(node);
  return node;
};

// Names of places: a room, a free plot, what the next level brings.
const PLACES = ['room', 'lot', 'soon'];

function render(node, item) {
  node.textContent = '';
  // The name of a room is written on its colour, which must be deep enough to be read.
  if (item.color) node.style.setProperty('--c', item.kind === 'room' ? under(item.color) : item.color);
  if (item.kind === 'name') {
    node.className = 'bs-tag bs-name';
    el('i', '', node);
    el('span', '', node).textContent = item.title;
    if (item.sub) el('small', '', node).textContent = item.sub;
  } else if (item.kind === 'chief') {
    node.className = 'bs-tag bs-chief';
    node.textContent = '★';
  } else if (PLACES.includes(item.kind)) {
    node.className = `bs-tag bs-room bs-${item.kind}`;
    node.textContent = spaced(item.title);
  } else {
    node.className = `bs-tag bs-bubble bs-${item.kind}`;
    if (item.icon) el('u', '', node).textContent = item.icon;
    const body = el('div', 'body', node);
    if (item.sub) el('b', '', body).textContent = spaced(item.sub);
    el('div', 'txt', body).textContent = spaced(item.title);
    // The place in the queue in front of the boss. The first one stands out.
    if (item.queue) {
      node.classList.add('bs-queue');
      if (item.queue === 1) node.classList.add('bs-lead');
      el('s', '', node).textContent = item.queue;
    }
  }
}

export function createLabels(container, { onClick }) {
  const style = el('style', '', container);
  style.textContent = CSS;
  const layer = el('div', 'bs-layer', container);
  // Drawn for the eye: the same people are buttons in the page (see hud/flat.js).
  layer.setAttribute('aria-hidden', 'true');
  const nodes = new Map();
  const v = new THREE.Vector3();
  let frame = 0;

  // items: [{ key, kind, title, sub, icon, color, priority, pos: {x,y,z}, hit }]
  // people: [{ x, z }], so that badges do not cover somebody else.
  function update(items, camera, width, height, people = []) {
    const at = (x, y, z) => { v.set(x, y, z).project(camera); return [((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height]; };
    const bodies = people.map((p) => {
      const [x, feet] = at(p.x, 0.2, p.z), [, head] = at(p.x, 1.3, p.z);
      const half = Math.max(4, (feet - head) * 0.3);
      return { x: x - half, y: head, w: half * 2, h: feet - head };
    });
    frame++;
    layer.classList.toggle('bs-narrow', width < 560);
    const placed = [];
    items.sort((a, b) => b.priority - a.priority || String(a.key).localeCompare(String(b.key)));
    const screen = (item) => {
      v.set(item.pos.x, item.pos.y, item.pos.z).project(camera);
      return v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.1 ? null : [((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height];
    };
    let row = null; // where each badge of the queue goes, decided for all of them at once
    for (const item of items) {
      const n = prepare(item, height);
      const at_ = screen(item);
      if (!at_) { n.node.style.visibility = 'hidden'; continue; }
      const [sx, sy] = at_;
      const bubble = item.kind !== 'name' && !PLACES.includes(item.kind) && item.kind !== 'chief';
      if (item.queue) row ??= layoutQueue(items.filter((i) => i.queue && screen(i)).map((i) => ({ item: i, n: prepare(i, height), anchor: screen(i) })), placed, bodies, width, height);
      const spot = item.queue ? row.get(item.key)
        : item.kind === 'chief' ? placeMark(n, sx, sy, placed)
          : place(n, sx, sy, placed, bubble, width, height, item);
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

  // The element of an item, rendered and measured.
  function prepare(item, height) {
    let n = nodes.get(item.key);
    if (!n) {
      n = { node: el('div', '', layer), sig: '', try: 0 };
      n.node.addEventListener('click', () => n.hit && onClick(n.hit));
      nodes.set(item.key, n);
    }
    n.frame = frame; n.hit = item.hit;
    // A low view has no room for a card: the first in the queue stays a badge until pointed at.
    n.compact = item.compact || Boolean(item.queue && height < 320 && !item.open);
    const sig = `${item.kind}|${item.title}|${item.sub}|${item.icon}|${item.color}|${n.compact}|${item.queue}`;
    if (sig !== n.sig) { n.sig = sig; render(n.node, item); n.w = 0; n.min = false; }
    if (!n.w) {
      n.node.classList.remove('bs-min');
      n.w = n.node.offsetWidth; n.h = n.node.offsetHeight;
    }
    return n;
  }

  // The queue reads as one line, first on the left, above whoever is first. The line moves up,
  // then down, as a whole until it covers nothing; a long queue wraps.
  function layoutQueue(queued, placed, bodies, width, height) {
    queued.sort((a, b) => a.item.queue - b.item.queue);
    const boxes = [];
    let x = 0, y = 0, tall = 0, wide = 0;
    for (const { item, n } of queued) {
      const size = item.queue === 1 ? 42 : 34;
      const w = n.compact ? size : n.w, h = n.compact ? size : n.h;
      if (x && x + w > width - 8) { x = 0; y += tall + 9; tall = 0; }
      boxes.push({ key: item.key, x, y, w, h, min: n.compact });
      x += w + 9; tall = Math.max(tall, h); wide = Math.max(wide, x - 9);
    }
    const total = y + tall;
    const [sx, sy] = queued[0].anchor;
    const left = Math.max(4, Math.min(width - wide - 4, sx - boxes[0].w / 2));
    const top = Math.max(8, Math.min(height - total - 4, sy - total - 30));
    const lined = (dy) => boxes.map((b) => ({ ...b, x: left + b.x, y: top + dy + b.y + (b.y ? 0 : tall - b.h) }));
    let chosen = null;
    for (const taken of [placed.concat(bodies), placed]) {
      for (let k = 0; !chosen && k < height / 4; k++) {
        const dy = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 8;
        if (top + dy < 8 || top + dy + total > height - 4) continue;
        const row = lined(dy);
        if (row.every((r) => free(r, taken))) chosen = row;
      }
    }
    return new Map((chosen || lined(0)).map((r) => [r.key, r]));
  }

  const free = (r, placed, gap = 3) => !placed.some((o) => r.x < o.x + o.w + gap && r.x + r.w + gap > o.x && r.y < o.y + o.h + gap && r.y + r.h + gap > o.y);

  // A lead's star sits on their head. It moves aside a little rather than cover a badge.
  function placeMark(n, sx, sy, placed) {
    for (const [ox, oy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [-2, 0], [2, 0], [0, -2], [-2, -1], [2, -1]]) {
      const r = { x: sx - n.w / 2 + ox * (n.w + 2), y: sy - n.h + oy * (n.h + 2), w: n.w, h: n.h, min: false };
      if (free(r, placed, 1)) return r;
    }
    return null;
  }

  function place(n, sx, sy, placed, bubble, width, height, item) {
    const attempt = (w, h, min) => {
      // Over a lead, leave room for the star.
      const lift = (bubble ? 7 : 0) + (item.star ? 17 : 0);
      const offsets = [[0, 0], [0, -h - 4], [-w * 0.58, 0], [w * 0.58, 0], [-w * 0.58, -h - 4], [w * 0.58, -h - 4], [0, -2 * h - 8]];
      // Keep last frame's choice when it still works, so that labels do not jitter.
      // Small marks stay as close to their owner as they can.
      for (const k of min ? [0, 2, 3, 1] : [n.try, 0, 1, 2, 3, 4, 5, 6]) {
        if (!bubble && k > 1 && !PLACES.includes(item.kind)) continue;
        const [ox, oy] = offsets[k];
        const r = { x: sx - w / 2 + ox, y: sy - h - lift + oy, w, h, min };
        if (bubble) { r.x = Math.min(width - w - 4, Math.max(4, r.x)); r.y = Math.min(height - h - 4, Math.max(4, r.y)); }
        if (free(r, placed)) { n.try = k; return r; }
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
      if (free(r, placed)) return r;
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
