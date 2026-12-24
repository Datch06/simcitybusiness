// The keyboard watcher of a phone, played on a window made of almost nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { followKeyboard } from '../web/hud/keyboard.js';

// A window with just what the watcher asks for.
function phoneWindow({ narrow = true } = {}) {
  const heard = {};
  const on = (type, fn) => { heard[type] = fn; };
  const properties = new Map();
  const body = { dataset: {}, style: { setProperty: (k, v) => properties.set(k, v), removeProperty: (k) => properties.delete(k) } };
  const win = {
    innerHeight: 700,
    visualViewport: { height: 700, offsetTop: 0, scale: 1, addEventListener: on },
    document: { body, activeElement: null, addEventListener: on },
    matchMedia: () => ({ matches: narrow }),
  };
  const seen = [];
  const field = (place) => {
    const button = { scrollIntoView: () => seen.push('send') };
    return {
      matches: () => true, closest: (s) => (place === 'composer' && s === '#composer' ? {} : null),
      form: { querySelector: () => button }, scrollIntoView: () => seen.push('field'),
    };
  };
  followKeyboard(win);
  return { win, heard, body, properties, seen, field };
}

test('when the keyboard comes up, the game takes the height above it and shows the send button', () => {
  const { win, heard, body, properties, seen, field } = phoneWindow();
  win.document.activeElement = field('composer');
  heard.focusin();
  assert.equal(body.dataset.keyboard, undefined);
  Object.assign(win.visualViewport, { height: 380, offsetTop: 40 });
  heard.resize();
  assert.equal(body.dataset.keyboard, 'composer');
  assert.deepEqual([properties.get('--visible'), properties.get('--shift')], ['380px', '40px']);
  assert.deepEqual(seen, ['send', 'field']);
  // The button just pressed took the focus: nothing moves under the finger.
  win.document.activeElement = { matches: () => false };
  heard.focusin();
  assert.equal(body.dataset.keyboard, 'composer');
  win.visualViewport.height = 700;
  heard.resize();
  assert.equal(body.dataset.keyboard, undefined);
  assert.equal(properties.size, 0);
});

test('a field of a card leaves the box of new jobs aside, a wide screen or a zoom changes nothing', () => {
  const card = phoneWindow();
  card.win.document.activeElement = card.field('desk');
  card.win.visualViewport.height = 380;
  card.heard.resize();
  assert.equal(card.body.dataset.keyboard, 'page');

  const wide = phoneWindow({ narrow: false });
  const zoomed = phoneWindow();
  zoomed.win.visualViewport.scale = 2;
  for (const other of [wide, zoomed]) {
    other.win.document.activeElement = other.field('composer');
    other.win.visualViewport.height = 380;
    other.heard.resize();
    assert.equal(other.body.dataset.keyboard, undefined);
  }
  // An old browser without the visual viewport is left as it was.
  followKeyboard({});
});
