// The way ahead: what the level just reached brought, what the next one brings, and the whole road.
import { LEVELS, nextLevel } from '../levels.js';
import { h } from './dom.js';
import { toDesk } from './focus.js';
import { t, tn } from './i18n.js';
import { approvalsLeft, levelProgress } from './model.js';

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
export const levelName = (n) => capital(t(`level.${n}`));

// One line, always near the goal.
export function nextLine(state) {
  const n = nextLevel(state.company.level);
  return n && h('p', { class: 'soon' }, h('i', { class: 'star', 'aria-hidden': 'true', text: '★' }),
    h('span', {}, h('b', { text: t('road.next', { n, what: t(`level.${n}`) }) }), ' ', h('span', { class: 'muted', text: tn('road.left', approvalsLeft(state.company)) })));
}

// Shown at the moment a level is reached, until the player closes it.
export function createLevelUp(actions) {
  const el = h('section', { class: 'levelup', hidden: true });
  const close = () => {
    const had = el.contains(document.activeElement);
    el.hidden = true;
    el.replaceChildren();
    if (had) toDesk();
  };
  return {
    el,
    close,
    show(n) {
      if (!LEVELS[n]) return;
      const next = nextLevel(n);
      el.replaceChildren(
        h('div', { class: 'badge', 'aria-hidden': 'true', text: String(n) }),
        h('div', { class: 'what' },
          h('small', { text: t('road.reached', { n }) }),
          h('h3', { text: levelName(n) }),
          h('p', { text: t(`level.${n}.what`) }),
          next && h('p', { class: 'muted', text: t('road.then', { n: next, what: t(`level.${next}`) }) }),
          h('div', { class: 'row' },
            h('button', { type: 'button', class: 'primary', 'data-f': 'levelok', onclick: close, text: t('road.ok') }),
            h('button', { type: 'button', class: 'soft', 'data-f': 'levelsee', onclick: () => actions.look(`mark:${n}`), text: t('road.see') }))));
      el.hidden = false;
      // Away from the desk, a passing message tells it already.
      if (el.isConnected) actions.say(`${t('road.reached', { n })} ${levelName(n)}. ${t(`level.${n}.what`)}`);
    },
  };
}

// Every level, in the goals tab.
export function road(state) {
  const { level } = state.company;
  const next = nextLevel(level);
  return [
    h('h3', { text: t('road.title') }),
    h('ol', { class: 'road' }, Object.keys(LEVELS).map(Number).map((n) => h('li', { class: n <= level ? 'done' : n === next ? 'next' : '' },
      h('i', { 'aria-hidden': 'true', text: n <= level ? '✓' : String(n) }),
      h('div', {}, h('b', { text: t('road.line', { n, what: t(`level.${n}`) }) }),
        n > level && h('p', { class: 'muted', text: t(`level.${n}.what`) }),
        n === next && h('progress', { max: 100, value: Math.round(levelProgress(state.company) * 100), 'aria-label': tn('road.left', approvalsLeft(state.company)) }))))),
  ];
}
