// A job that stopped before the end: what happened, what is kept, and what can be done about it.
import { failureText, money } from './forms.js';
import { h, swap } from './dom.js';
import { toControl } from './focus.js';
import { t } from './i18n.js';

// Asking the same thing again would end the same way: only other words can help.
const REWORD_ONLY = ['refused', 'bad_request', 'too_long'];
// Nothing in the request is at fault.
const GO_ON_ONLY = ['api_error', 'no_answer', 'engine_error', 'files_gone', 'aborted'];
const SETTINGS = ['engine_unavailable'];

export const costText = (mission) => (mission?.engine !== 'api' || !(mission.costUsd > 0) ? null
  : mission.unsureUsd > 0
    ? t('spend.missionUnsure', { amount: money(mission.costUsd), unsure: money(mission.unsureUsd) })
    : t('spend.mission', { amount: money(mission.costUsd) }));

// Enough for what stopped it, in whole cents, and never less than the usual limit.
export function moreMoney(mission, { missionBudgetUsd }) {
  const left = missionBudgetUsd + mission.extraUsd - mission.costUsd;
  return Math.max(missionBudgetUsd, Math.ceil(((mission.needUsd ?? 0) - left) * 100) / 100, 0.01);
}

export function troubleCard(state, entry, actions) {
  const { mission } = entry;
  const { error } = mission;
  const foot = h('footer', {});
  const more = error === 'budget_mission' ? moreMoney(mission, state.settings) : 0;
  // Its next step costs more than a whole day allows: only a higher limit lets it go on.
  const overDay = error === 'over_day' && mission.needUsd > state.settings.dailyBudgetUsd;
  const inSettings = SETTINGS.includes(error) || overDay;
  const canGoOn = !REWORD_ONLY.includes(error) && !inSettings;
  let busy = false;
  const once = (task) => async () => {
    if (busy) return;
    busy = true;
    await task();
    busy = false;
  };
  const button = (kind, id, text, onclick) => h('button', { type: 'button', class: kind, 'data-f': id, onclick, text });

  const show = (dropping) => {
    if (dropping) {
      const sure = button('drop', 'sure', t('trouble.dropSure'), once(() => actions.stop(mission.id)));
      swap(foot, h('p', { class: 'stakes', text: t('trouble.dropWarning') }),
        h('div', { class: 'row' }, sure, button('link', 'keep', t('cancel'), () => { show(false); toControl('drop', foot); })));
      sure.focus();
      return;
    }
    swap(foot, h('div', { class: 'row' },
      canGoOn && button('approve', 'goOn', more ? t('trouble.more', { amount: money(more) }) : t('trouble.goOn'), once(() => actions.retry(mission.id, more))),
      inSettings && button('primary', 'settings', t('person.settings'), () => actions.openBook('settings')),
      !GO_ON_ONLY.includes(error) && !SETTINGS.includes(error)
        && button(canGoOn || inSettings ? 'soft' : 'primary', 'reword', t('trouble.reword'), () => actions.reword(mission)),
      button('drop', 'drop', t('delivery.drop'), () => show(true))));
  };
  show(false);

  return [
    h('div', { class: 'body', tabindex: 0 },
      h('p', { class: 'ask', text: failureText(error) }),
      overDay && h('p', { text: t('trouble.overDay', { need: money(mission.needUsd), amount: money(state.settings.dailyBudgetUsd) }) }),
      canGoOn && h('p', { class: 'advice', text: t(error === 'files_gone' ? 'trouble.again' : 'trouble.kept') }),
      mission.brief && h('p', { class: 'asked' }, h('b', { text: t('delivery.asked') }), ' ', h('span', { text: mission.brief })),
      costText(mission) && h('p', { class: 'muted', text: costText(mission) })),
    foot,
  ];
}
