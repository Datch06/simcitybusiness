import test from 'node:test';
import assert from 'node:assert/strict';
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
