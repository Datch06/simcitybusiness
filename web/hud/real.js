// What is said before real work starts: what leaves the computer and what it costs. Shown before the yes, not after.
import { h } from './dom.js';
import { money, usualPrice } from './forms.js';
import { t, tn } from './i18n.js';
import { takers } from './model.js';

// cap: the sentence about the limits, which says where to change them.
export function realNotice(state, { start, stay, cap = 'real.cap' }) {
  const tasks = state.rounds.filter((r) => r.active).length;
  const open = state.missions.filter((m) => ['queued', 'working', 'question', 'review'].includes(m.status) && m.engine !== 'api').length;
  const amounts = { usual: usualPrice(state.quote, takers(state)), max: money(state.settings.missionBudgetUsd), day: money(state.settings.dailyBudgetUsd) };
  return h('div', { class: 'box confirm', id: 'start-real' },
    h('h3', { text: t('real.title') }),
    h('ul', {},
      h('li', { text: t('real.sent') }),
      h('li', { text: t('real.price', amounts) }),
      h('li', { text: t(cap, amounts) }),
      h('li', { text: t('real.limits') }),
      h('li', { text: t('real.web') }),
      open > 0 && h('li', { text: tn('real.demoJobs', open) }),
      tasks > 0 && h('li', { text: tn('real.tasks', tasks) })),
    !state.apiKeyPresent && h('p', { class: 'warning', text: t('real.keyFirst') }),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'primary', disabled: !state.apiKeyPresent, 'data-f': 'startReal', onclick: start, text: t('real.start') }),
      h('button', { type: 'button', class: 'soft', 'data-f': 'stayDemo', onclick: stay, text: t('real.stay') })));
}
