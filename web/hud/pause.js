// Real work stopped for a reason that is not one job's: one notice for all, with what to do about it.
import { command, money } from './forms.js';
import { h, swap } from './dom.js';
import { locale, t, tn } from './i18n.js';
import { onHold } from './model.js';
import { createOptions } from './options.js';

const KEY = ['key_missing', 'key_unsafe', 'key_invalid', 'key_refused'];
const SETTINGS = ['budget_day', 'model_unavailable']; // what the player can change lies there

const hour = (at) => new Intl.DateTimeFormat(locale(), { hour: 'numeric', minute: '2-digit' }).format(new Date(at));

export function createPause(actions) {
  const options = createOptions(actions, () => actions.refresh());
  const el = h('section', { class: 'pause', hidden: true });
  let said = ''; // the reason already read out
  const settings = (kind) => h('button', {
    type: 'button', class: kind, 'data-f': 'pauseSettings', onclick: () => actions.openBook('settings'), text: t('person.settings'),
  });
  let shown = '';
  return {
    el,
    update({ state, locale: language }) {
      const why = state.settings.engine === 'api' ? state.pause : null;
      const known = why && KEY.includes(why.reason) ? options.get(state) : null;
      const line = known?.keyCommand;
      const fromEnv = known?.keyFromEnv;
      const waits = onHold(state).length;
      const key = why ? JSON.stringify([language, why, waits, line, fromEnv, state.settings.dailyBudgetUsd, state.settings.model]) : '';
      if (key === shown) return;
      shown = key;
      el.hidden = !why;
      if (!why) { said = ''; return; }
      // The installed program has no terminal: its sentences speak of the settings only.
      const where = known && !line && KEY.includes(why.reason) ? 'app' : 'why';
      const reason = t(`pause.${where}.${why.reason}`, {
        model: why.model ?? '', amount: money(state.settings.dailyBudgetUsd), need: money(why.needUsd ?? 0),
      });
      // Once for each reason, not each time the number of jobs on hold moves.
      if (where + why.reason !== said) actions.say(`${t('pause.title')}. ${reason}`);
      said = where + why.reason;
      swap(el,
        h('h2', { tabindex: -1, text: t('pause.title') }),
        h('p', {}, h('span', { text: reason }), waits > 0 && ' ', waits > 0 && h('b', { text: tn('pause.safe', waits) })),
        line && command(line),
        fromEnv && h('p', { text: t('pause.env') }),
        why.retryAt && h('p', { class: 'muted', text: t('pause.auto', { time: hour(why.retryAt) }) }),
        h('div', { class: 'row' },
          // What mends a key or a limit is in the settings: that button comes first.
          (SETTINGS.includes(why.reason) || KEY.includes(why.reason)) && settings('primary'),
          // The day's limit gives way only to a higher one, or to tomorrow.
          why.reason !== 'budget_day' && h('button', {
            type: 'button', class: SETTINGS.includes(why.reason) || KEY.includes(why.reason) ? 'soft' : 'primary', 'data-f': 'resume',
            onclick: actions.resume, text: t(why.retryAt ? 'pause.now' : 'pause.resume'),
          })));
    },
  };
}
