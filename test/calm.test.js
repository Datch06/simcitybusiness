// Less movement for those who ask for it, the keys of the 3D office, and colours that can be read.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createActor } from '../web/scene/actor.js';
import { createCamera } from '../web/scene/camera.js';
import { ratio, under } from '../web/scene/contrast.js';
import { createFx } from '../web/scene/fx.js';
import { accent } from '../web/scene/palette.js';

const read = (file) => fs.readFileSync(new URL(`../web/${file}`, import.meta.url), 'utf8');

const place = (key, x) => ({ spot: { key, x, z: 0, yaw: 0, seat: false }, action: 'idle' });

test('with reduced motion nobody walks across the office, they are where they are', () => {
  const ctx = { entrance: () => ({ x: 9, z: 9 }), chairs: () => [], touchChairs() {}, nav: () => ({ find: () => [[1, 0], [2, 0]], walkable: () => true }) };
  const walks = createActor({ id: 'e1' }, ctx);
  walks.setGoal(place('desk', 2));
  assert.equal(walks.mode, 'walk');

  const still = createActor({ id: 'e1' }, { ...ctx, still: true });
  still.setGoal(place('desk', 2));
  assert.deepEqual([still.mode, still.x], ['place', 2]);
  still.setGoal(place('coffee', 5));
  assert.deepEqual([still.mode, still.x], ['place', 5]);
  still.setGoal({ ...place('exit', 9), gone: true });
  assert.equal(still.mode, 'gone');
  assert.match(read('scene/index.js'), /still: reducedMotion/);
});

test('confetti, ducks and every movement of the page keep still', () => {
  const scene = { add() {}, remove() {} };
  const calm = createFx(scene, { reducedMotion: true });
  calm.burst(0, 0);
  assert.equal(calm.active, false);
  const usual = createFx(scene, { reducedMotion: false });
  usual.burst(0, 0);
  assert.equal(usual.active, true);
  assert.match(read('scene/index.js'), /animals\.update\(reducedMotion \? 0 : dt\)/);
  assert.match(read('scene/index.js'), /landmarks\.update\(reducedMotion \? 0 : dt\)/);
  assert.match(read('hud/style.css'), /prefers-reduced-motion: reduce\) \{\s*\*, \*::before, \*::after \{ animation: none !important; transition: none !important/);
});

test('the office is moved with the arrows, and the keys of the browser stay its own', () => {
  const heard = {};
  createCamera({ addEventListener: (type, fn) => { heard[type] = fn; }, clientHeight: 600 }, { reducedMotion: true });
  const press = (code, more = {}) => {
    let taken = false;
    heard.keydown({ code, preventDefault: () => { taken = true; }, ...more });
    return taken;
  };
  assert.equal(press('ArrowLeft'), true);
  assert.equal(press('Tab'), false, 'the keyboard is never held in the office');
  for (const code of ['KeyR', 'KeyF', 'Equal', 'Minus', 'Digit0']) assert.equal(press(code, { ctrlKey: true }), false, code);
  // The ring that shows where the keyboard is was taken away from the canvas.
  assert.doesNotMatch(read('scene/index.js'), /outline:\s*none/);
});

test('the name of a room can be read on any colour the office takes', () => {
  for (let r = 0; r < 256; r += 51) {
    for (let g = 0; g < 256; g += 51) {
      for (let b = 0; b < 256; b += 51) {
        const room = accent(`#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`);
        assert.ok(ratio('#fffaf0', under(room)) >= 4.5, room);
      }
    }
  }
  assert.equal(under('#48301f'), '#48301f', 'a colour already deep enough is left as it is');
});

test('the small words and the marks of the 3D office stand out from their ground', () => {
  const css = read('scene/label-style.js');
  const mix = (front, back, part) => `#${[1, 3, 5].map((i) => Math.round(parseInt(front.slice(i, i + 2), 16) * part
    + parseInt(back.slice(i, i + 2), 16) * (1 - part)).toString(16).padStart(2, '0')).join('')}`;
  const opacity = (selector) => Number(new RegExp(`\\${selector}\\{[^}]*opacity:([.\\d]+)`).exec(css)[1]);
  assert.ok(ratio(mix('#48301f', '#fff9ec', opacity('.bs-name small')), '#fff9ec') >= 4.5);
  for (const [ink, ground] of [['#48301f', '#fffaf0'], ['#4a2a0c', '#ffc75a'], ['#21421f', '#e3f3cf']]) {
    assert.ok(ratio(mix(ink, ground, opacity('.bs-bubble b')), ground) >= 4.5, ground);
  }
  // A sign in a disc is a drawing: 3 to 1.
  for (const [, disc] of css.matchAll(/\.bs-(?:boss|ready|ask)\{[^}]*--c:(#[0-9a-f]{6})/g)) assert.ok(ratio('#fff8e8', disc) >= 3, disc);
});

test('the ring that follows the keyboard is seen on every ground, in light and dark', () => {
  const css = read('hud/style.css');
  const colours = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
  for (const theme of [...css.matchAll(/:root \{([\s\S]*?)\}/g)].map((m) => colours(m[1]))) {
    for (const ground of ['paper', 'card', 'bg', 'note']) assert.ok(ratio(theme.focus, theme[ground]) >= 3, `${theme.focus} on ${ground}`);
    // The goal to collect is on yellow: there the ring takes the colour of its words.
    assert.ok(ratio(theme['on-warn'], theme.warn) >= 3);
  }
  assert.match(css, /\.goal\.collect :focus-visible \{ outline-color: var\(--on-warn\); \}/);
});
