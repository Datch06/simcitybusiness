// One person: walks along paths, sits down, stands up and blends between poses.
import { pose, walk, neutral, POSE_KEYS, STRIDE, STAND_Y } from './pose.js';
import { makeLook } from './look.js';
import { mix, hash, rng } from './palette.js';
import { SCALE } from './layout.js';

const SIT_TIME = 0.75, RISE_TIME = 0.6;
const ease = (t) => t * t * (3 - 2 * t);
const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

export function createActor(employee, ctx) {
  const look = makeLook(employee.look?.seed ?? hash(employee.id));
  const rand = rng(hash(employee.id));
  const target = neutral(), from = neutral();
  const a = {
    id: employee.id, look, x: 0, z: 0, yaw: 0, pose: neutral(), blink: 1, prop: null, big: false,
    chief: !!employee.isChief, roomColor: '#cccccc', jacket: '#333333', collar: '#ffffff',
    cheek: mix(look.skin, '#e2645a', 0.34),
    mode: 'gone', spot: null, goal: null, path: null, clock: look.phase, cycle: 0, timer: 0, start: null, exit: null,
    nextBlink: rand() * 4, party: 0, rand, speed: 1.5 * (0.93 + rand() * 0.14),
  };

  const sameSpot = (s, t) => s && t && s.key === t.key && Math.abs(s.x - t.x) < 0.01 && Math.abs(s.z - t.z) < 0.01;

  function approachOf(spot) {
    if (!spot.seat) return [spot.x, spot.z];
    const nav = ctx.nav();
    return spot.approach.find(([x, z]) => nav.walkable(x, z)) || nav.nearest(...spot.approach[0]);
  }

  function chairSlide(amount) {
    const spot = a.spot;
    if (spot?.chair == null) return;
    const chair = ctx.chairs()[spot.chair];
    if (chair) { chair.slide = amount; ctx.touchChairs(); }
  }

  function startWalk() {
    const goal = a.goal.spot;
    a.spot = goal;
    const [tx, tz] = approachOf(goal);
    a.path = ctx.nav().find(a.x, a.z, tx, tz);
    a.mode = 'walk';
  }

  // Puts the person directly in place (first load only).
  a.teleport = (goal) => {
    a.goal = goal; a.spot = goal.spot; a.path = null;
    if (goal.gone) { a.mode = 'gone'; return; }
    a.mode = 'place'; a.x = goal.spot.x; a.z = goal.spot.z; a.yaw = goal.spot.yaw;
    pose(a.pose, goal.action, a.clock, goal.spot.seat);
  };

  a.setGoal = (goal) => {
    const previous = a.goal;
    a.goal = goal;
    if (ctx.still) {
      if (goal.gone || a.mode === 'gone' || !sameSpot(a.spot, goal.spot)) a.teleport(goal);
      return;
    }
    if (a.mode === 'gone') {
      if (goal.gone) return;
      const door = ctx.entrance();
      a.x = door.x; a.z = door.z; a.yaw = -Math.PI / 2; a.spot = null;
      startWalk();
      return;
    }
    if (sameSpot(a.spot, goal.spot)) { if (previous?.gone && !goal.gone) a.mode = 'walk'; return; }
    if (a.mode === 'place' && a.spot?.seat) beginRise();
    else if (a.mode === 'walk' || a.mode === 'place') startWalk();
    // While sitting down or standing up, the new goal is picked up when the movement ends.
  };

  // Called after a layout rebuild: the floor changed under their feet.
  a.replan = () => {
    if (a.mode === 'walk') startWalk();
    else if (a.mode === 'sit' || a.mode === 'rise') a.teleport(a.goal);
  };

  function beginRise() {
    a.mode = 'rise'; a.timer = 0;
    a.exit = approachOf(a.spot);
  }

  a.update = (dt) => {
    if (a.mode === 'gone') return;
    a.clock += dt * look.tempo;
    a.party = Math.max(0, a.party - dt);
    a.nextBlink -= dt;
    a.blink = a.nextBlink < 0.12 ? 0.12 : 1;
    if (a.nextBlink < 0) a.nextBlink = 1.8 + rand() * 4;
    const goal = a.goal;
    let rate = 9, action = goal.action;
    a.prop = null; a.big = false;

    if (a.mode === 'walk') {
      let left = a.speed * (goal.hurry ? 1.25 : 1) * dt;
      a.cycle = (a.cycle + left / (4 * STRIDE * SCALE)) % 1;
      while (left > 0 && a.path.length) {
        const [tx, tz] = a.path[0];
        const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
        if (d > 0.001) a.yaw = turn(a.yaw, Math.atan2(dx, dz), Math.min(1, dt * 11));
        if (d <= left) { a.x = tx; a.z = tz; left -= d; a.path.shift(); }
        else { a.x += (dx / d) * left; a.z += (dz / d) * left; left = 0; }
      }
      walk(target, a.cycle, a.clock, !!goal.sheet);
      if (goal.sheet) a.prop = 'sheet';
      rate = 22;
      if (!a.path.length) {
        if (goal.gone) a.mode = 'gone';
        else if (a.spot.seat) { a.mode = 'sit'; a.timer = 0; a.start = [a.x, a.z, a.yaw]; }
        else a.mode = 'place';
      }
    } else if (a.mode === 'sit') {
      a.timer += dt;
      const k = Math.min(1, a.timer / SIT_TIME), e = ease(k);
      const [sx, sz, syaw] = a.start;
      a.x = sx + (a.spot.x - sx) * e; a.z = sz + (a.spot.z - sz) * e;
      a.yaw = turn(syaw, a.spot.yaw, ease(Math.min(1, k * 1.5)));
      chairSlide(Math.sin(k * Math.PI) * 0.24);
      // Step in standing, then lower onto the seat.
      pose(target, action, a.clock, k > 0.45);
      if (k < 0.45) target.py = STAND_Y - k * 0.1;
      if (k >= 1) { a.mode = 'place'; chairSlide(0); if (!sameSpot(a.spot, goal.spot)) beginRise(); }
    } else if (a.mode === 'rise') {
      a.timer += dt;
      const k = Math.min(1, a.timer / RISE_TIME), e = ease(Math.max(0, (k - 0.3) / 0.7));
      a.x = a.spot.x + (a.exit[0] - a.spot.x) * e; a.z = a.spot.z + (a.exit[1] - a.spot.z) * e;
      chairSlide(Math.sin(k * Math.PI) * 0.24);
      pose(target, 'idle', a.clock, k < 0.35);
      if (k >= 0.35) target.tp = Math.sin((k - 0.35) * 4) * 0.2;
      rate = 12;
      if (k >= 1) { chairSlide(0); startWalk(); }
    } else {
      const spot = a.spot;
      a.x += (spot.x - a.x) * Math.min(1, dt * 8); a.z += (spot.z - a.z) * Math.min(1, dt * 8);
      a.yaw = turn(a.yaw, spot.yaw, Math.min(1, dt * 7));
      if (a.party > 0) action = 'celebrate';
      else if (goal.pulse) {
        // Alternate between two gestures, so that nobody keeps an arm up for ever.
        const [other, period, share] = goal.pulse;
        if ((a.clock % period) / period < share) action = other;
      }
      pose(target, action, a.clock, spot.seat && action !== 'celebrate');
      if (spot.seat && spot.lift && action !== 'celebrate') target.lift = spot.lift;
      if (spot.seat && action === 'celebrate') chairSlide(0.3);
      else if (spot.chair != null && ctx.chairs()[spot.chair]?.slide) chairSlide(0);
      if (action === 'drink') a.prop = 'cup';
      if (action === 'present' || action === 'hold') { a.prop = 'sheet'; a.big = action === 'present'; }
      // Look at whoever they are talking to.
      const eye = goal.lookAt?.();
      if (eye) {
        const rel = Math.atan2(eye.x - a.x, eye.z - a.z) - a.yaw;
        target.hy = Math.max(-1.05, Math.min(1.05, Math.atan2(Math.sin(rel), Math.cos(rel))));
      }
    }

    const k = 1 - Math.exp(-dt * rate);
    for (const key of POSE_KEYS) a.pose[key] += (target[key] - a.pose[key]) * k;
  };

  return a;
}
