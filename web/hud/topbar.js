import { h, s, swap } from './dom.js';
import { money } from './forms.js';
import { number, t, tn } from './i18n.js';
import { levelProgress } from './model.js';

const speaker = (on) => s('svg', { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'aria-hidden': 'true' },
  s('path', { d: 'M4 9h4l5-4v14l-5-4H4z' }),
  s('path', { d: on ? 'M16 9q3 3 0 6M19 6q5 6 0 12' : 'M16 9l6 6M22 9l-6 6' }));

// Jobs left for today, shown from here down.
const LOW = 10;

export function createTopbar(box, { onOffice, onSound, onSpent }) {
  let signature = '';
  let coins = null;
  return (ctx) => {
    const { state, view } = ctx;
    const c = state.company;
    const open = view.mode === 'drawer';
    const real = state.settings.engine === 'api';
    const { todayUsd } = state.spend;
    const next = JSON.stringify([c, state.energy, state.settings.sound, open, ctx.locale, real, todayUsd, state.settings.dailyBudgetUsd, Boolean(state.pause)]);
    if (next === signature) return;
    signature = next;
    const percent = Math.round(levelProgress(c) * 100);
    const left = Math.max(0, state.energy.max - state.energy.used);
    const richer = coins !== null && c.coins > coins;
    coins = c.coins;
    swap(box,
      h('h1', { text: c.name }),
      h('div', { class: 'stat level', title: t('top.progress', { percent }) },
        h('b', { text: t('top.level', { n: c.level }) }),
        h('progress', { max: 100, value: percent, 'aria-label': t('top.progress', { percent }) })),
      h('div', { class: `stat coins${richer ? ' up' : ''}` }, h('i', { class: 'coin', 'aria-hidden': 'true' }), h('b', { text: number(c.coins) }), h('span', { class: 'sr', text: t('top.coins') })),
      // Only when it starts to matter: a number that never matters is noise.
      left <= LOW && h('div', { class: `stat energy${left ? '' : ' empty'}`, title: t('top.energyHint', { max: state.energy.max }) },
        h('b', { text: tn('top.left', left) })),
      // Money is only shown when it is real.
      (real || todayUsd > 0) && h('button', {
        type: 'button', class: `stat spent${state.pause ? ' empty' : ''}`, 'data-f': 'spent', onclick: onSpent,
        title: t('top.spentHint', { max: money(state.settings.dailyBudgetUsd) }),
      }, h('b', { text: t(state.pause ? 'top.paused' : 'top.spent', { amount: money(todayUsd) }) })),
      h('div', { class: 'stat day' }, h('b', { text: t('top.day', { n: c.day }) })),
      h('div', { class: 'tools' },
        h('button', {
          type: 'button', class: 'icon', 'data-f': 'sound', 'aria-pressed': String(state.settings.sound),
          'aria-label': t('top.sound'), title: t('top.sound'), onclick: onSound,
        }, speaker(state.settings.sound)),
        h('button', { type: 'button', class: 'soft', 'data-f': 'office', 'aria-expanded': String(open), onclick: onOffice, text: t('top.office') })));
  };
}
