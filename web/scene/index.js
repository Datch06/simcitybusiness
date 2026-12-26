// The 3D office. `createScene` wires the state to the world, the people, the camera and the labels.
import * as THREE from '../vendor/three/three.module.js';
import { buildPlan, occupants } from './layout.js';
import { createWorld, makeMaterials } from './world.js';
import { createScreens } from './screens.js';
import { createWallScreen } from './wallscreen.js';
import { createLight } from './light.js';
import { createNav } from './pathing.js';
import { createCrowd } from './crowd.js';
import { createActor } from './actor.js';
import { createDirector } from './director.js';
import { createAnimals } from './animals.js';
import { createLandmarks } from './landmarks.js';
import { createCamera } from './camera.js';
import { createPicking } from './picking.js';
import { createLabels } from './labels.js';
import { createFx } from './fx.js';
import { createSlowWatch, frameGap, pixelRatio } from './pace.js';
import { screenFor, wallFor, labelsFor } from './signals.js';
import { mix } from './palette.js';

function pickQuality(wanted) {
  if (wanted === 'low' || wanted === 'high') return wanted;
  const small = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
  return small || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 ? 'low' : 'high';
}

export async function createScene(container, options = {}) {
  const { onPick = () => {}, onSlow, onDraw, quality = 'auto', arrival = true, t, hour } = options;
  const level = pickQuality(quality), low = level === 'low';
  const reducedMotion = options.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';

  const renderer = new THREE.WebGLRenderer({ antialias: !low, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Shadows are drawn again only when something that casts them has moved.
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.info.autoReset = false;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';
  canvas.tabIndex = 0;
  // The arrows are for the office, also with a screen reader.
  canvas.setAttribute('role', 'application');
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const materials = makeMaterials();
  const world = createWorld(scene, materials);
  const screens = createScreens(scene, { low });
  const wall = createWallScreen(scene);
  const light = createLight(scene, container, materials, { shadows: !low, mapSize: 2048 });
  const crowd = createCrowd(scene, materials.blob);
  const director = createDirector();
  const view = createCamera(canvas, { reducedMotion });
  const picking = createPicking(scene, view.camera, canvas);
  const labels = createLabels(container, { onClick: (hit) => onPick(hit) });
  const fx = createFx(scene, { reducedMotion });
  let nav = null;
  const animals = createAnimals(scene, materials.solid, () => nav);
  const landmarks = createLandmarks(scene, materials.solid);

  let state = null, plan = null, built = null, signature = '', queue = [], time = 0, width = 1, height = 1, frameId = 0, last = 0, disposed = false;
  let dirty = true, drawnAt = 0, justDrew = false, pictured = false;
  const watch = createSlowWatch();
  const touch = () => { dirty = true; };
  const actors = new Map(), says = new Map(), samples = [];
  let fps = 0, drawCalls = 0, triangles = 0, goalClock = 0, hourClock = 99, labelClock = 0;
  const context = {
    nav: () => nav, chairs: () => built.chairs, touchChairs: () => world.touchChairs(),
    entrance: () => plan.entrance,
    // With reduced motion, nobody walks across the office: they are where they are.
    still: reducedMotion,
  };
  const currentHour = () => {
    const h = typeof hour === 'function' ? hour() : hour;
    if (Number.isFinite(h)) return h;
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60;
  };

  function layoutSignature(next) {
    return JSON.stringify([
      next.company?.name, next.company?.level, next.company?.slots,
      (next.rooms || []).map((r) => [r.id, r.slot, r.kind, r.color]),
      (next.employees || []).map((e) => [e.id, e.roomId, !!e.isChief]),
      (next.decor || []).map((d) => [d.id, d.itemId, d.roomId, d.x, d.z, d.r]),
    ]);
  }

  function rebuild(next) {
    const before = plan;
    plan = buildPlan(next);
    const people = occupants(next, plan);
    built = world.build(next, plan, people);
    nav = createNav(plan, built.obstacles);
    // Screens belong to the person sitting at the desk.
    screens.setDesks(built.desks);
    wall.place(built.wall);
    animals.setup(built.animated);
    landmarks.setup(built, next.company?.name ?? '');
    director.set(next, built, plan, people);
    const bossDesk = built.bossDesk && { ...built.bossDesk, wall: built.wall && { x: built.wall.x, z: built.wall.z, hw: 1.6, hd: 0.2 } };
    picking.set({
      people: () => [...actors.values()].filter((a) => a.mode !== 'gone'),
      decor: built.decor,
      desks: built.desks.map((d) => ({ id: d.key, x: d.x, z: d.z })),
      boss: bossDesk,
      rooms: built.rooms,
    });
    const b = plan.view, grew = !before || before.view.maxX !== b.maxX || before.view.maxZ !== b.maxZ;
    if (grew) { view.frame(b); light.fit(b); }
    return people;
  }

  function refreshGoals(first) {
    const result = director.goals(time, actors);
    queue = result.queue;
    for (const [id, goal] of result.goals) {
      const actor = actors.get(id);
      if (first || actor.fresh === 'place') { actor.teleport(goal); actor.fresh = null; }
      else actor.setGoal(goal);
    }
  }

  function refreshSignals() {
    const color = new Map(built.rooms.map((r) => [r.id, r.color]));
    const sitting = new Map((state.employees || []).map((e) => [director.homeOf(e).desk?.key, e]));
    for (const desk of built.desks) {
      const e = sitting.get(desk.key);
      screens.set(desk.key, ...screenFor(e, state, color.get(desk.roomId), e && says.get(e.id)?.text));
    }
    wall.show(wallFor(state, queue));
  }

  function update(next) {
    if (disposed || !next) return;
    const first = !state;
    state = next;
    // The language may have changed since the office was built.
    if (t) canvas.setAttribute('aria-label', t('scene.label'));
    const sig = layoutSignature(next);
    const moved = sig !== signature;
    let people;
    const ids = new Set((next.employees || []).map((e) => e.id));
    for (const e of next.employees || []) {
      if (!actors.has(e.id)) actors.set(e.id, createActor(e, context));
      const a = actors.get(e.id);
      a.leaving = false;
      a.chief = !!e.isChief;
    }
    if (moved) { signature = sig; people = rebuild(next); }
    else director.set(next, built, plan, occupants(next, plan));
    const colors = new Map(built.rooms.map((r) => [r.id, r.color]));
    for (const e of next.employees || []) {
      const a = actors.get(e.id);
      a.roomColor = colors.get(e.roomId) || '#d08050';
      a.jacket = mix(a.roomColor, '#221c30', 0.72);
      a.collar = mix(a.look.shirt, '#ffffff', 0.45);
    }
    // Nobody goes on talking about a job they have handed in.
    for (const e of next.employees || []) if (e.status !== 'working') says.delete(e.id);
    refreshGoals(first);
    if (moved && !first) for (const a of actors.values()) a.replan?.();
    // People who left the company walk out.
    for (const [id, a] of actors) {
      if (ids.has(id) || a.leaving) continue;
      a.leaving = true;
      if (a.mode === 'gone') actors.delete(id);
      else a.setGoal({ spot: { key: 'exit', x: plan.entrance.x, z: plan.entrance.z, yaw: Math.PI / 2, seat: false }, action: 'idle', gone: true });
    }
    refreshSignals();
    hourClock = 99;
    touch();
    if (first) view.open(arrival);
  }

  function activity({ employeeId, text }) {
    if (!state || !actors.has(employeeId)) return;
    says.set(employeeId, { text: String(text || ''), until: time + 5 });
    refreshSignals();
    touch();
  }

  function focus(target) {
    if (!built) return;
    touch();
    if (!target) return view.focus(null);
    const [kind, id] = String(target).split(':');
    if (kind === 'employee') {
      const a = actors.get(id);
      if (a) view.focus({ x: a.x, z: a.z, w: 3.6, d: 3 });
      return;
    }
    if (kind === 'decor') {
      const thing = built.decor.find((d) => d.id === id);
      if (!thing) return;
      view.focus({ x: thing.x, z: thing.z, w: 5, d: 4 });
      fx.burst(thing.x, thing.z);
      return;
    }
    if (kind === 'mark') {
      const mark = built.marks[id];
      if (!mark) return;
      view.focus({ x: mark.x, z: mark.z, w: Math.max(7, mark.w), d: Math.max(5, mark.d) });
      fx.burst(mark.x, mark.z);
      return;
    }
    const room = built.rooms.find((r) => (kind === 'boss' ? r.kind === 'boss' : r.id === id));
    if (room) view.focus({ x: room.x + room.w / 2, z: room.z + room.d / 2 + 0.2, w: room.w, d: room.d });
  }

  function celebrate(employeeId, { coins, xp } = {}) {
    const a = actors.get(employeeId);
    if (!a || a.mode === 'gone') return;
    if (!reducedMotion) a.party = 3.2;
    touch();
    fx.burst(a.x, a.z);
    const parts = [];
    if (coins) parts.push(['coin', `+${coins}`]);
    if (xp) parts.push(['star', `+${xp}`]);
    if (parts.length) labels.pop({ x: a.x, y: 2.0, z: a.z }, parts, view.camera, width, height);
  }

  function resize() {
    width = Math.max(1, container.clientWidth); height = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(pixelRatio(width, height, window.devicePixelRatio, low));
    renderer.setSize(width, height, false);
    touch();
    view.resize(width / height);
  }

  function step(dt) {
    time += dt;
    if (state && built) {
      goalClock += dt; hourClock += dt; labelClock += dt;
      for (const [id, s] of says) if (s.until < time) { says.delete(id); goalClock = 9; }
      if (goalClock > 0.5) { goalClock = 0; refreshGoals(false); refreshSignals(); }
      if (hourClock > 2 || typeof hour === 'function') { hourClock = 0; if (light.set(currentHour())) touch(); }
      crowd.begin();
      for (const [id, a] of actors) {
        a.update(dt);
        if (a.mode !== 'gone') crowd.draw(a);
        else if (a.leaving) actors.delete(id);
      }
      crowd.end();
      animals.update(reducedMotion ? 0 : dt);
      landmarks.update(reducedMotion ? 0 : dt);
      world.update();
      screens.tick(dt, reducedMotion);
      fx.update(dt);
    }
    view.update(dt);
    picking.update(time);
  }

  // Walking, sitting down, confetti or the camera: anything that must look smooth.
  const moving = () => dirty || view.moving || fx.active
    || [...actors.values()].some((a) => a.party > 0 || a.mode === 'walk' || a.mode === 'sit' || a.mode === 'rise');

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    if (justDrew && onSlow && watch.sample(now - last, now, !document.hidden && document.hasFocus())) return onSlow();
    last = now;
    justDrew = false;
    const busy = moving();
    if (now - drawnAt < frameGap(busy, { low, reducedMotion })) return;
    const elapsed = drawnAt ? (now - drawnAt) / 1000 : 1 / 60;
    drawnAt = now;
    justDrew = true;
    dirty = false;
    samples.push(elapsed);
    let total = samples.reduce((a, b) => a + b, 0);
    while (total > 1 && samples.length > 1) total -= samples.shift();
    fps = samples.length / total;
    step(Math.min(0.1, elapsed));
    renderer.shadowMap.needsUpdate = busy;
    renderer.info.reset();
    renderer.render(scene, view.camera);
    drawCalls = renderer.info.render.calls;
    triangles = renderer.info.render.triangles;
    if (state && built) {
      labels.update(labelsFor({ state, actors, queue, rooms: built.rooms, lot: built.lot, soon: built.soon, t, says, hovered: picking.hovered, distance: view.distance }), view.camera, width, height, [...actors.values()].filter((a) => a.mode !== 'gone'));
      // The office is there once a picture of it was drawn, not when it was built. A lost context draws nothing.
      if (!pictured && !renderer.getContext().isContextLost()) {
        pictured = true;
        onDraw?.();
      }
    }
  }

  // A hidden tab draws nothing at all.
  const onVisibility = () => {
    cancelAnimationFrame(frameId);
    last = 0; drawnAt = 0; justDrew = false; samples.length = 0; watch.reset();
    touch();
    if (!document.hidden && !disposed) frameId = requestAnimationFrame(frame);
  };
  let pending = null;
  const onMove = (e) => {
    if (e.buttons) { picking.hover(null); canvas.style.cursor = 'grabbing'; return; }
    if (!pending) requestAnimationFrame(() => {
      if (pending && !disposed) {
        const before = picking.hovered;
        const hit = picking.cast(pending.x, pending.y, pending.pointer);
        picking.hover(hit);
        if (before?.type !== hit?.type || before?.id !== hit?.id) touch();
      }
      pending = null;
    });
    pending = { x: e.clientX, y: e.clientY, pointer: e.pointerType };
  };
  const strip = (hit) => ({ type: hit.type, id: hit.id });
  const onClick = (e) => {
    if (view.dragged) return;
    const hit = picking.cast(e.clientX, e.clientY, e.pointerType || (matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'));
    if (hit) onPick(strip(hit));
  };
  const onDouble = (e) => {
    const hit = picking.cast(e.clientX, e.clientY, e.pointerType || (matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'));
    if (hit?.type === 'room') focus(`room:${hit.id}`);
    else if (hit?.type === 'boss') focus('boss');
    else if (hit?.type === 'employee') focus(`employee:${hit.id}`);
    else focus(null);
  };
  const onLeave = () => { picking.hover(null); touch(); };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('dblclick', onDouble);
  document.addEventListener('visibilitychange', onVisibility);
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();
  light.set(currentHour());
  onVisibility();

  return {
    update, activity, focus, celebrate,
    stats: () => ({ fps: Math.round(fps * 10) / 10, drawCalls, triangles, quality: level }),
    // Where everyone is, for tests and debugging.
    inspect: () => [...actors.values()].map((a) => ({ id: a.id, x: a.x, z: a.z, mode: a.mode, spot: a.spot?.key, onFloor: nav?.walkable(a.x, a.z) })),
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      for (const [type, fn] of [['pointermove', onMove], ['pointerleave', onLeave], ['click', onClick], ['dblclick', onDouble]]) canvas.removeEventListener(type, fn);
      for (const part of [view, picking, labels, fx, animals, landmarks, crowd, screens, wall, light, world]) part.dispose();
      Object.values(materials).forEach((m) => { m.map?.dispose(); m.dispose(); });
      renderer.dispose();
      canvas.remove();
    },
  };
}
