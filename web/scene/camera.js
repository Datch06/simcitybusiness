// A bounded orbit camera: pan, turn, tilt and zoom with mouse, touch and keyboard.
import * as THREE from '../vendor/three/three.module.js';

const FOV = 28;
const HOME_POL = 0.78;
// Share of the view the building may take: a little air is left for the trees around it.
const FILL = 0.95;
// A tablet held upright gives the office a tall stage: seen from the side and from higher up, its long side
// goes up the screen and it fills the stage. A phone and a computer keep their view.
const UPRIGHT = '(min-width: 821px) and (orientation: portrait) and (pointer: coarse)';
// The ground around the rooms (see island.js): on a tall stage it is the whole island that must show.
const ISLAND = { side: 2.3, back: 2.3, front: 1.6, fill: 0.98 };
const TALL = { az: 1.45, pol: 0.43 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createCamera(element, { reducedMotion }) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 600);
  let HOME_AZ = 0.3, homePol = HOME_POL, tall = false, seen = null;
  const now = { x: 0, z: 0, dist: 40, az: HOME_AZ, pol: homePol };
  const goal = { ...now };
  let bounds = { minX: 0, maxX: 10, minZ: 0, maxZ: 10 }, home = 40, intro = null, fly = 0, overview = true;

  // Distance at which the whole building fits in the view from the home angle.
  function fitDistance(box, az, pol, margin) {
    const v = new THREE.Vector3(), cx = (box.minX + box.maxX) / 2, cz = (box.minZ + box.maxZ) / 2;
    const test = camera.clone();
    let lo = 4, hi = 500;
    for (let i = 0; i < 26; i++) {
      const d = (lo + hi) / 2;
      place(test, cx, cz, d, az, pol);
      test.updateMatrixWorld(true);
      let inside = true;
      for (const x of [box.minX, box.maxX]) for (const z of [box.minZ, box.maxZ]) for (const y of [0, 1.7]) {
        v.set(x, y, z).project(test);
        if (Math.abs(v.x) > margin || Math.abs(v.y) > margin) inside = false;
      }
      if (inside) hi = d; else lo = d;
    }
    return hi;
  }

  // Where to look from, on a tall stage, for the whole island to be in the middle and as large as it can be.
  function whole(box, az, pol) {
    const xs = [box.minX - ISLAND.side, box.maxX + ISLAND.side], zs = [box.minZ - ISLAND.back, box.maxZ + ISLAND.front];
    const test = camera.clone(), v = new THREE.Vector3(), half = Math.tan((FOV * Math.PI) / 360);
    let x = (xs[0] + xs[1]) / 2, z = (zs[0] + zs[1]) / 2, dist = home;
    for (let i = 0; i < 24; i++) {
      place(test, x, z, dist, az, pol);
      test.updateMatrixWorld(true);
      let left = 9, right = -9, low = 9, high = -9;
      for (const cx of xs) for (const cz of zs) for (const y of [0, 1.7]) {
        v.set(cx, y, cz).project(test);
        left = Math.min(left, v.x); right = Math.max(right, v.x); low = Math.min(low, v.y); high = Math.max(high, v.y);
      }
      const across = ((left + right) / 2) * dist * half * camera.aspect, up = (((low + high) / 2) * dist * half) / Math.cos(pol);
      x += across * Math.cos(az) - up * Math.sin(az);
      z += -across * Math.sin(az) - up * Math.cos(az);
      dist *= Math.max((right - left) / 2, (high - low) / 2) / ISLAND.fill;
    }
    return { x, z, dist };
  }

  function place(cam, x, z, dist, az, pol) {
    cam.position.set(x + Math.sin(az) * Math.sin(pol) * dist, Math.cos(pol) * dist, z + Math.cos(az) * Math.sin(pol) * dist);
    cam.lookAt(x, 0.4, z);
  }

  function limit() {
    goal.az = clamp(goal.az, -1.15, Math.max(1.15, HOME_AZ));
    goal.pol = clamp(goal.pol, 0.4, 1.13);
    goal.dist = clamp(goal.dist, 5, home * 1.3);
    goal.x = clamp(goal.x, bounds.minX, bounds.maxX);
    goal.z = clamp(goal.z, bounds.minZ, bounds.maxZ);
  }

  function measure() {
    seen = tall ? whole(bounds, HOME_AZ, homePol) : null;
    home = seen ? seen.dist : fitDistance(bounds, HOME_AZ, homePol, FILL);
  }

  function frame(box) {
    bounds = box;
    measure();
    if (overview) showAll();
    limit();
  }

  function showAll() {
    overview = true;
    const at = seen ?? { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 + (bounds.maxZ - bounds.minZ) * 0.06 };
    Object.assign(goal, { x: at.x, z: at.z, dist: home, az: HOME_AZ, pol: homePol });
  }

  // With arrival, the camera flies in. Without, it is already there.
  function open(arrival = true) {
    showAll();
    Object.assign(now, goal);
    if (arrival && !reducedMotion) intro = { t: 0, from: { ...goal, dist: goal.dist * 1.45, az: goal.az - 0.75, pol: 0.5 } };
  }

  // box: { x, z, w, d } to look at.
  function focus(box) {
    intro = null; fly = 1;
    if (!box) { showAll(); return; }
    overview = false;
    const dist = fitDistance({ minX: box.x - box.w / 2, maxX: box.x + box.w / 2, minZ: box.z - box.d / 2, maxZ: box.z + box.d / 2 }, goal.az, goal.pol, 0.92);
    Object.assign(goal, { x: box.x, z: box.z, dist });
    limit();
  }

  function update(dt) {
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * (fly ? 4.2 : 12));
    if (intro) {
      intro.t = Math.min(1, intro.t + dt / 2.8);
      const e = 1 - (1 - intro.t) ** 3;
      for (const key of Object.keys(now)) now[key] = intro.from[key] + (goal[key] - intro.from[key]) * e;
      if (intro.t >= 1) intro = null;
    } else for (const key of Object.keys(now)) now[key] += (goal[key] - now[key]) * k;
    place(camera, now.x, now.z, now.dist, now.az, now.pol);
  }

  // Input.
  const pointers = new Map();
  let moved = 0;
  const manual = () => { intro = null; fly = 0; overview = false; };
  const perPixel = () => (2 * now.dist * Math.tan((FOV * Math.PI) / 360)) / Math.max(1, element.clientHeight);
  function pan(dx, dy) {
    const s = perPixel(), c = Math.cos(now.az), sn = Math.sin(now.az), depth = s / Math.max(0.35, Math.cos(now.pol));
    goal.x -= dx * s * c + dy * depth * sn;
    goal.z -= -dx * s * sn + dy * depth * c;
  }
  const orbit = (dx, dy) => { goal.az -= dx * 0.006; goal.pol -= dy * 0.005; };
  const pair = () => {
    const [a, b] = [...pointers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) };
  };
  const down = (e) => {
    element.focus({ preventScroll: true });
    element.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, turn: e.button === 2 || e.button === 1 || e.shiftKey || e.ctrlKey });
    if (pointers.size === 1) moved = 0;
  };
  const move = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const before = pointers.size === 2 ? pair() : null;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved < 5) return;
    manual();
    if (before) {
      const after = pair();
      goal.dist *= before.d / Math.max(1, after.d);
      goal.az += Math.atan2(Math.sin(after.a - before.a), Math.cos(after.a - before.a));
      goal.pol -= (after.y - before.y) * 0.006;
    } else if (p.turn) orbit(dx, dy);
    else pan(dx, dy);
    limit();
  };
  const up = (e) => pointers.delete(e.pointerId);
  const wheel = (e) => { e.preventDefault(); manual(); goal.dist *= Math.exp(clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.008 : 0.0016)); limit(); };
  const keys = (e) => {
    const step = 40;
    const actions = {
      ArrowLeft: () => pan(step, 0), ArrowRight: () => pan(-step, 0), ArrowUp: () => pan(0, step), ArrowDown: () => pan(0, -step),
      KeyA: () => pan(step, 0), KeyD: () => pan(-step, 0), KeyW: () => pan(0, step), KeyS: () => pan(0, -step),
      KeyQ: () => orbit(25, 0), KeyE: () => orbit(-25, 0), KeyR: () => orbit(0, 20), KeyF: () => orbit(0, -20),
      Equal: () => { goal.dist *= 0.87; }, Minus: () => { goal.dist *= 1.15; }, NumpadAdd: () => { goal.dist *= 0.87; }, NumpadSubtract: () => { goal.dist *= 1.15; },
      Digit0: showAll, Home: showAll, Escape: showAll,
    };
    const action = actions[e.code];
    // With Ctrl, the key belongs to the browser: reload, find, zoom.
    if (!action || e.metaKey || e.altKey || e.ctrlKey) return;
    e.preventDefault();
    if (action !== showAll) manual();
    action();
    limit();
  };
  const menu = (e) => e.preventDefault();
  const listeners = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['lostpointercapture', up], ['wheel', wheel], ['keydown', keys], ['contextmenu', menu]];
  for (const [type, fn] of listeners) element.addEventListener(type, fn, { passive: false });

  return {
    camera, frame, focus, update, open,
    resize: (aspect) => { camera.aspect = aspect; camera.updateProjectionMatrix(); tall = aspect < 0.8 && Boolean(globalThis.matchMedia?.(UPRIGHT).matches); HOME_AZ = tall ? TALL.az : aspect < 0.8 ? 1.05 : 0.3; homePol = tall ? TALL.pol : HOME_POL; measure(); if (overview) { showAll(); Object.assign(now, goal); } },
    get dragged() { return moved >= 5; },
    get moving() { return Boolean(intro) || Object.keys(now).some((key) => Math.abs(goal[key] - now[key]) > 0.004); },
    get distance() { return now.dist; },
    dispose: () => { for (const [type, fn] of listeners) element.removeEventListener(type, fn); },
  };
}
