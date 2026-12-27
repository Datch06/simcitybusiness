// One person, one subject: what they are on right now.
import { avatar } from './avatar.js';
import { h, swap } from './dom.js';
import { failureText } from './forms.js';
import { t, tn } from './i18n.js';
import { pastMissions, personStatus } from './model.js';
import { costText } from './trouble.js';

// Failures the player mends in the settings.
const SETTING_REASONS = ['key_missing', 'key_unsafe', 'key_invalid', 'key_refused', 'no_credit', 'budget', 'model_unavailable', 'engine_unavailable'];

export const statusText = (status) => {
  if (status.kind !== 'working') return t(`status.${status.kind}`);
  return status.minutes < 1 ? t('status.justStarted') : tn('status.working', status.minutes);
};

export function createPerson(actions) {
  const el = h('section', { class: 'sheetview person-panel' });
  let signature = '';
  let stopAsked = null;
  let live = null;

  const api = {
    el,
    reset() { signature = ''; stopAsked = null; },
    update(ctx) {
      const { state, view } = ctx;
      const e = state.employees.find((x) => x.id === view.personId);
      if (!e) return actions.close();
      const room = state.rooms.find((r) => r.id === e.roomId);
      const status = personStatus(state, e);
      const m = status.mission;
      const past = pastMissions(state, e.id, m?.id);
      // A lead also brings what their room needs, even when their own work is elsewhere.
      const brings = ctx.items.find((i) => i.chief?.id === e.id || i.employee?.id === e.id);
      const cost = costText;
      const next = JSON.stringify([ctx.locale, e.id, status.kind, status.minutes, m?.id, past.map((p) => [p.id, p.status]), e.trust, stopAsked, brings?.key,
        m?.costUsd, m?.needsYou]);
      if (next !== signature) {
        signature = next;
        live = h('p', { class: 'live muted' });
        const open = m && !['failed'].includes(status.kind) && status.kind !== 'free';
        const why = m?.status === 'failed' && failureText(m.error);
        const fixable = why && !m.needsYou && SETTING_REASONS.includes(m.error);
        const mine = m?.needsYou ? { data: { missionId: m.id } } : brings;
        const hadFocus = el.contains(document.activeElement);
        swap(el,
          h('div', { class: 'bar' }, h('button', { type: 'button', class: 'link', 'data-f': 'back', onclick: actions.close, text: t('back') })),
          h('header', { class: 'who' }, avatar(e, room, 64),
            h('div', {}, h('h2', { tabindex: -1, text: e.name }), h('p', { class: 'muted', text: [e.title, room?.name].filter(Boolean).join(' · ') }))),
          h('p', { class: `pill ${status.kind}`, text: statusText(status) }),
          m && h('div', { class: 'now' },
            h('h3', { text: m.title }),
            h('p', { class: 'muted', text: t(m.from === 'round' ? 'from.round' : m.from === 'start' ? 'from.start' : 'from.boss') }),
            status.kind === 'working' && live,
            m && cost(m) && h('p', { class: 'muted', text: cost(m) }),
            why && h('p', { class: 'warning', text: why }),
            fixable && h('button', { type: 'button', class: 'soft', 'data-f': 'settings', onclick: () => actions.openBook('settings'), text: t('person.settings') })),
          h('div', { class: 'row' },
            mine && h('button', { type: 'button', class: 'primary', 'data-f': 'see', onclick: () => actions.showItem(mine.data.missionId), text: t('person.see') }),
            status.kind === 'stuck' && !m.needsYou && h('button', { type: 'button', class: 'primary', 'data-f': 'retry', onclick: () => actions.create({ title: m.title, brief: m.brief, employeeId: e.id }), text: t('person.retry') }),
            h('button', { type: 'button', class: 'soft', 'data-f': 'give', onclick: () => actions.giveTo(e.id), text: t('person.give', { name: e.name }) }),
            room?.kind === 'office' && h('button', { type: 'button', class: 'soft', 'data-f': 'hire', onclick: () => actions.openBook('team', { roomId: room.id }), text: t('person.hire', { room: room.name }) }),
            open && h('button', {
              type: 'button', class: stopAsked === m.id ? 'drop' : 'link', 'data-f': 'stop',
              onclick: () => {
                if (stopAsked === m.id) { actions.stop(m.id); stopAsked = null; }
                else { stopAsked = m.id; api.update(actions.context()); }
              },
              text: t(stopAsked === m.id ? 'person.stopSure' : 'person.stop'),
            })),
          h('div', { class: 'trust' }, h('b', { text: t('person.trust') }),
            h('meter', { min: 0, max: 100, value: e.trust, 'aria-label': t('person.trust') }),
            h('small', { class: 'muted', text: t(e.trust >= 70 ? 'person.trustHigh' : 'person.trustLow') })),
          past.length > 0 && h('div', { class: 'past' }, h('h3', { text: t('person.past') }),
            h('ul', {}, past.map((p) => h('li', {},
              h('span', {}, h('span', { text: p.title }),
                p.status === 'failed' && h('small', { class: 'warning', text: failureText(p.error) }),
                cost(p) && h('small', { class: 'muted', text: cost(p) }),
                p.status === 'approved' && p.deliveryId && h('button', {
                  type: 'button', class: 'link', 'data-f': `past${p.id}`, onclick: () => actions.openWork(p.deliveryId),
                  'aria-label': `${t('work.open')}: ${p.title}`, text: t('work.open'),
                })),
              h('small', { class: `tag ${p.status}`, text: t(`mission.${p.status}`) }))))));
        // A button that is gone with what it did must not leave the keyboard nowhere.
        if (hadFocus && !el.contains(document.activeElement)) el.querySelector('h2').focus({ preventScroll: true });
      }
      live.textContent = e.status === 'working' ? e.activity : '';
      return undefined;
    },
  };
  return api;
}
