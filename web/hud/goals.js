// One goal at a time, always in sight: what to do next, and what it pays.
import { h } from './dom.js';
import { toDesk } from './focus.js';
import { t } from './i18n.js';
import { nextLine } from './levels.js';
import { currentGoal } from './model.js';

const coins = (n) => [h('i', { class: 'coin', 'aria-hidden': 'true' }), `+${n}`, h('span', { class: 'sr', text: t('top.coins') })];

// Goals that are reached in the office book, and the tab where.
const PLACES = {
  'first-hire': 'team', 'hires-3': 'team', 'new-office': 'team', 'break-room': 'team', 'offices-2': 'team',
  'first-decor': 'decor', 'decor-5': 'decor', 'first-pack': 'packs',
};

// Goals reached by building on a free plot.
const BUILD = ['new-office', 'break-room', 'offices-2'];

export function createGoal(actions) {
  const el = h('section', { class: 'goal' });
  let signature = '';
  return {
    el,
    update(ctx) {
      const goal = currentGoal(ctx.state);
      const next = JSON.stringify([ctx.locale, goal, ctx.state.company.xp]);
      if (next === signature) return;
      signature = next;
      const hadFocus = el.contains(document.activeElement);
      el.className = `goal ${goal.kind}`;
      el.setAttribute('aria-label', t('goal.title'));
      const place = goal.kind === 'next' && !goal.locked && PLACES[goal.id];
      const collect = goal.kind === 'collect' && h('button', {
        type: 'button', class: 'primary', 'data-f': 'collect', 'aria-label': t('goal.collect', { coins: goal.coins }),
        onclick: async (event) => {
          const button = event.currentTarget;
          const had = document.activeElement === button;
          button.disabled = true;
          await actions.claim(goal.id);
          // A button switched off lets the keyboard go.
          if (had && [button, document.body].includes(document.activeElement)) toDesk();
        },
      }, t('goals.claim'), ...coins(goal.coins));
      el.replaceChildren(
        h('div', { class: 'what' },
          h('small', { text: t(goal.kind === 'collect' ? 'goal.reached' : goal.id === 'daily' ? 'goal.today' : 'goal.title') }),
          h('b', { text: t(`quest.${goal.id}`) }),
          goal.kind !== 'collect' && h('p', { text: t(goal.locked ? 'goal.locked' : `goal.how.${goal.id}`, { n: goal.locked, coins: goal.coins }) }),
          goal.goal > 1 && goal.kind === 'next' && h('progress', { max: goal.goal, value: goal.progress, 'aria-label': `${goal.progress} / ${goal.goal}` })),
        collect || h('div', { class: 'pay' },
          goal.kind === 'next' && h('span', { class: 'worth' }, ...coins(goal.coins)),
          place ? h('button', { type: 'button', class: 'soft', 'data-f': 'goalgo', onclick: () => actions.openBook(place, { build: BUILD.includes(goal.id) }), text: t(`goal.go.${place}`) }) : ''),
        nextLine(ctx.state) || '');
      if (hadFocus && !el.contains(document.activeElement)) (el.querySelector('button') ?? document.querySelector('.slot h2'))?.focus({ preventScroll: true });
    },
  };
}
