// The office without 3D: the services and their people, as a plain list.
import { avatar } from './avatar.js';
import { h, swap } from './dom.js';
import { t } from './i18n.js';
import { personStatus } from './model.js';
import { statusText } from './person.js';

export function createFlat(box, actions, note = null) {
  let signature = '';
  return (ctx) => {
    const { state } = ctx;
    const people = state.employees.map((e) => [e, personStatus(state, e)]);
    const next = JSON.stringify([ctx.locale, state.rooms.map((r) => [r.id, r.name]), people.map(([e, s]) => [e.id, s.kind, s.minutes, s.mission?.id])]);
    if (next === signature) return;
    signature = next;
    swap(box, note, h('div', { class: 'rooms' }, state.rooms.map((room) => {
      const inside = people.filter(([e]) => e.roomId === room.id);
      if (room.kind === 'boss' && !inside.length) return null;
      return h('section', { style: `--room:${/^#[0-9a-f]{6}$/i.test(room.color) ? room.color : '#b98a5e'}` },
        h('h2', { text: room.name }),
        h('ul', {}, inside.map(([e, status]) => h('li', {}, h('button', {
          type: 'button', class: 'person', 'data-f': `f${e.id}`, onclick: () => actions.openPerson(e.id),
        }, avatar(e, room, 36), h('span', {}, h('b', { text: e.name }), h('small', { class: status.kind, text: statusText(status) })),
        e.isChief && h('em', { text: t('chief') }))))),
        !inside.length && h('p', { class: 'muted', text: t('room.empty') }),
        room.kind === 'office' && h('button', {
          type: 'button', class: 'link', 'data-f': `h${room.id}`, 'aria-label': `${t('room.hire')}: ${room.name}`,
          onclick: () => actions.openBook('team', { roomId: room.id }), text: t('room.hire'),
        }));
    })));
  };
}
