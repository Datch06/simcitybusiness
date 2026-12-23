// What the last decision brought, kept in sight a little longer than a passing message.
import { avatar } from './avatar.js';
import { h } from './dom.js';
import { t } from './i18n.js';

const LASTS = 12000;

export function createResult(actions) {
  const el = h('div', { class: 'result', role: 'status', hidden: true });
  let timer = null;
  const close = () => { clearTimeout(timer); el.hidden = true; el.replaceChildren(); };

  // result: { kind: 'approved' | 'missed' | 'spotted' | 'arrived', title, employee, team, room, coins, xp, flaw }
  function show({ kind, title, employee, team = [employee], room, coins, xp, flaw }) {
    clearTimeout(timer);
    el.className = `result ${kind}`;
    el.replaceChildren(
      h('div', { class: 'faces' }, team.filter(Boolean).map((who) => avatar(who, room, 44))),
      h('div', { class: 'told' },
        h('b', { text: t(`result.${kind}`) }),
        h('span', { class: 'piece-name', text: title }),
        kind === 'arrived' && h('p', { class: 'muted', text: t('result.arrivedNext', { names: team.map((who) => who.name).join(', ') }) }),
        flaw && h('p', { text: flaw }),
        flaw && h('p', { class: 'muted', text: t(`result.${kind}Next`, { name: employee?.name ?? '' }) }),
        coins > 0 && h('p', { class: 'gains' },
          h('span', {}, h('i', { class: 'coin', 'aria-hidden': 'true' }), t('result.coins', { coins })),
          employee && h('span', { text: t('result.xp', { name: employee.name, xp }) }))),
      h('button', { type: 'button', class: 'icon', 'aria-label': t('room.close'), onclick: close, text: '×' }));
    el.hidden = false;
    // A lesson stays until the next decision.
    if (!flaw) timer = setTimeout(close, LASTS);
  }
  return { el, show, close };
}
