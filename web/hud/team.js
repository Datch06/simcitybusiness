// Hiring someone and opening an office.
import { h } from './dom.js';
import { t } from './i18n.js';
import { choices, field, refusal, warning } from './forms.js';

export function createTeam(actions, redraw, options) {
  let hire = { roleId: null, roomId: null, name: '' };
  let office = { kind: 'office', name: '', color: '#4f86c6' };
  let errors = {};
  let building = false; // asked for the free plot: it comes first

  async function send(which, path, body, done) {
    errors = {};
    const result = await actions.save('POST', path, body);
    if (result.ok) done(result.data);
    else errors[which] = result.code === 'invalid' ? t('settings.refused') : refusal(result.code);
    redraw();
  }

  const earn = () => h('button', { type: 'button', class: 'soft', 'data-f': 'earn', onclick: actions.compose, text: t('team.earn') });

  function hiring(state, data) {
    const rooms = state.rooms.filter((r) => r.kind !== 'boss');
    if (!rooms.some((r) => r.id === hire.roomId)) hire.roomId = rooms.find((r) => r.kind === 'office')?.id ?? rooms[0]?.id;
    const level = state.company.level;
    if (!data.roles.some((r) => r.id === hire.roleId)) {
      // Not a second lead by default: a room follows only one.
      const led = new Set(state.employees.filter((e) => e.isChief).map((e) => e.roleId));
      hire.roleId = data.roles.find((r) => r.minLevel <= level && r.id !== 'receptionist' && !led.has(r.id))?.id ?? data.roles[0]?.id;
    }
    const role = data.roles.find((r) => r.id === hire.roleId);
    const locked = role.minLevel > level;
    const missing = data.hireCost - state.company.coins;
    return h('form', {
      onsubmit: (e) => {
        e.preventDefault();
        send('hire', '/api/employees', { roleId: hire.roleId, roomId: hire.roomId, name: hire.name.trim() }, (who) => {
          hire.name = '';
          actions.welcome(who);
        });
      },
    },
    field(t('hire.role'), h('select', { id: 'hire-role', 'data-f': 'hire-role', onchange: (e) => { hire.roleId = e.target.value; errors = {}; redraw(); } },
      choices(data.roles.map((r) => [r.id, r.minLevel > level ? t('hire.lockedOption', { title: r.title, n: r.minLevel }) : r.title]), hire.roleId)),
    { hint: role.description }),
    field(t('hire.room'), h('select', { id: 'hire-room', 'data-f': 'hire-room', onchange: (e) => { hire.roomId = e.target.value; } },
      choices(rooms.map((r) => [r.id, r.name]), hire.roomId))),
    field(t('hire.name'), h('input', { type: 'text', id: 'hire-name', 'data-f': 'hire-name', maxlength: 40, autocomplete: 'off', value: hire.name, oninput: (e) => { hire.name = e.target.value; } })),
    h('p', { class: 'price' }, h('i', { class: 'coin', 'aria-hidden': 'true' }), h('b', { text: t('hire.price', { price: data.hireCost }) }),
      h('span', { class: 'muted', text: t('hire.have', { coins: state.company.coins }) })),
    locked && h('p', { class: 'advice', text: t('hire.locked', { n: role.minLevel, level }) }),
    !locked && missing > 0 && h('p', { class: 'advice', text: t('hire.short', { missing }) }),
    warning(errors.hire),
    h('div', { class: 'row' },
      h('button', { type: 'submit', class: 'primary', 'data-f': 'hire', disabled: locked || missing > 0, text: t('hire.go') }),
      (locked || missing > 0) && earn()));
  }

  function opening(state, data) {
    const { free, nextLevel } = data.slots;
    if (!free) {
      return h('div', { class: 'box' },
        h('p', { text: nextLevel ? t('office.next', { n: nextLevel }) : t('office.full') }),
        nextLevel && earn());
    }
    const kinds = [{ kind: 'office', price: 0, minLevel: 0 }, ...data.extraRooms];
    const { price, minLevel } = kinds.find((k) => k.kind === office.kind);
    const locked = minLevel > state.company.level;
    const missing = price - state.company.coins;
    const label = (k) => t(`office.kind.${k.kind}`, { price: k.price });
    return h('form', {
      onsubmit: (e) => {
        e.preventDefault();
        if (!office.name.trim()) { errors = { office: t('office.needName') }; redraw(); return; }
        send('office', '/api/rooms', { name: office.name.trim(), color: office.color, kind: office.kind }, (room) => {
          if (room.kind === 'office') hire.roomId = room.id;
          office = { ...office, kind: 'office', name: '' };
          actions.built(room);
        });
      },
    },
    field(t('office.kind'), h('select', { id: 'office-kind', 'data-f': 'office-kind', onchange: (e) => {
      office.kind = e.target.value;
      office.name = office.kind === 'office' ? '' : t(`office.default.${office.kind}`);
      errors = {};
      redraw();
    } }, choices(kinds.map((k) => [k.kind, k.minLevel > state.company.level ? t('office.kindLocked', { title: label(k), n: k.minLevel }) : label(k)]), office.kind))),
    field(t('office.name'), h('input', { type: 'text', id: 'office-name', 'data-f': 'office-name', maxlength: 40, autocomplete: 'off', value: office.name, oninput: (e) => { office.name = e.target.value; } })),
    field(t('office.color'), h('input', { type: 'color', id: 'office-color', 'data-f': 'office-color', value: office.color, oninput: (e) => { office.color = e.target.value; } })),
    locked && h('p', { class: 'advice', text: t('decor.lockedLong', { n: minLevel }) }),
    !locked && missing > 0 && h('p', { class: 'advice', text: t('hire.short', { missing }) }),
    warning(errors.office),
    h('div', { class: 'row' },
      h('button', { type: 'submit', class: 'primary', 'data-f': 'open', disabled: locked || missing > 0, text: t('office.go') }),
      h('button', { type: 'button', class: 'link', 'data-f': 'to-packs', onclick: () => actions.openBook('packs'), text: t('office.orTeam') })));
  }

  return {
    key: (state) => [state.company.locale, state.company.coins, state.company.level, state.rooms.map((r) => [r.id, r.name]), state.packs, options.version],
    reset() { errors = {}; building = false; },
    preset({ roomId, build }) {
      if (roomId) hire.roomId = roomId;
      building = Boolean(build);
    },
    draw({ state }) {
      const data = options.get(state);
      if (!data?.roles.length) return h('p', { class: 'muted', text: t('piece.loading') });
      const parts = [[h('h3', { text: t('hire.title') }), hiring(state, data)], [h('h3', { text: t('office.title') }), opening(state, data)]];
      return building ? parts.reverse() : parts;
    },
  };
}
