import test from 'node:test';
import assert from 'node:assert/strict';
import { createSlowWatch, frameGap, pixelRatio } from '../web/scene/pace.js';
import { REACH, distanceToSegment, nearest } from '../web/scene/reach.js';

const person = (id, x, width = 4) => ({ id, feet: [x, 60], head: [x, 40], width });

test('a small figure is still easy to hit, and the nearest one wins', () => {
  assert.equal(distanceToSegment(10, 50, [0, 40], [0, 60]), 10);
  const two = [person('a', 100), person('b', 120)];
  assert.equal(nearest(108, 50, two, REACH.mouse).id, 'a');
  assert.equal(nearest(112, 50, two, REACH.mouse).id, 'b');
  assert.equal(nearest(160, 50, two, REACH.mouse), null);
  assert.equal(nearest(138, 50, two, REACH.mouse), null);
  assert.equal(nearest(138, 50, two, REACH.touch).id, 'b');
  assert.equal(nearest(50, 50, [person('near', 100, 60)], REACH.mouse).id, 'near');
});

test('the office draws less when nothing moves, and never too sharp', () => {
  assert.ok(frameGap(true) < 1000 / 60);
  assert.ok(frameGap(false) > 60);
  assert.ok(frameGap(false, { low: true }) > frameGap(false));
  assert.equal(frameGap(false, { reducedMotion: true }), 500);
  assert.equal(pixelRatio(390, 188, 3, true), 1.5);
  assert.equal(pixelRatio(800, 600, 1, false), 1);
  assert.ok(pixelRatio(1600, 1000, 2, false) < 2);
});

test('only a lasting slowness gives up on 3D', () => {
  const run = (interval, seconds) => {
    const watch = createSlowWatch();
    for (let now = 0; now < seconds * 1000; now += interval) if (watch.sample(interval, now)) return now;
    return null;
  };
  assert.equal(run(16, 60), null);
  assert.equal(run(45, 60), null);
  const after = run(90, 60);
  assert.ok(after >= 14000 && after < 15000, String(after));
  const watch = createSlowWatch();
  let now = 0;
  // Loading, then a hiccup of a second or two: not enough.
  for (const [interval, frames] of [[200, 20], [16, 400], [120, 20], [16, 400]]) {
    for (let i = 0; i < frames; i += 1) assert.equal(watch.sample(interval, (now += interval)), false);
  }
});

test('a passing slowdown or a game left behind another window stays in 3D', () => {
  const watch = createSlowWatch();
  let now = 0;
  const run = (interval, ms, front) => {
    let gaveUp = false;
    for (const end = now + ms; now < end;) gaveUp = watch.sample(interval, (now += interval), front) || gaveUp;
    return gaveUp;
  };
  assert.equal(run(16, 8000), false);
  assert.equal(run(500, 8000), false, 'eight very slow seconds');
  assert.equal(run(16, 8000), false);
  assert.equal(run(120, 6000), false, 'six slow seconds');
  assert.equal(run(16, 8000), false);
  assert.equal(run(120, 60000, false), false, 'not in front');
  assert.equal(run(120, 13000), false, 'loading again, then not yet ten seconds');
  assert.equal(run(120, 3000), true);
});
