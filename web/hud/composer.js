// Giving a mission: write it, send it. The service is optional.
import { h, swap } from './dom.js';
import { t } from './i18n.js';
import { splitMission } from './model.js';

export function createComposer(box, actions) {
  const input = h('input', { type: 'text', id: 'mission', autocomplete: 'off', maxlength: 4000, 'data-f': 'mission' });
  const select = h('select', { id: 'service', 'data-f': 'service' });
  const send = h('button', { type: 'submit', class: 'primary', 'data-f': 'send' });
  const chip = h('button', { type: 'button', class: 'chip', hidden: true, onclick: () => giveTo(null) });
  const note = h('p', { class: 'note', hidden: true });
  const label = h('label', { for: 'mission', class: 'sr' });
  const serviceLabel = h('label', { for: 'service', class: 'sr' });
  let person = null;
  let signature = '';
  let ctx = null;
  let busy = false;

  input.addEventListener('input', () => { send.disabled = !input.value.trim(); });
  send.disabled = true;

  async function submit(event) {
    event.preventDefault();
    if (busy || !input.value.trim()) return;
    busy = true;
    const mission = splitMission(input.value);
    if (person) mission.employeeId = person;
    else if (select.value) mission.roomId = select.value;
    if (await actions.create(mission)) {
      input.value = '';
      send.disabled = true;
      giveTo(null);
    }
    busy = false;
  }

  function giveTo(id) {
    person = id;
    signature = '';
    if (ctx) update(ctx);
    if (id) input.focus();
  }

  // Puts a sentence in the box, ready to be changed and sent.
  function write(text) {
    input.value = text;
    send.disabled = false;
    input.focus();
  }

  function update(next) {
    ctx = next;
    const { state } = ctx;
    const someone = state.employees.find((e) => e.id === person);
    const out = state.energy.used >= state.energy.max;
    const rooms = state.rooms.filter((r) => r.kind === 'office' && state.employees.some((e) => e.roomId === r.id));
    const key = JSON.stringify([ctx.locale, rooms.map((r) => [r.id, r.name]), someone?.id, out]);
    if (key === signature) return;
    signature = key;
    const chosen = select.value;
    select.replaceChildren(h('option', { value: '', text: t('compose.anyone') }),
      ...rooms.map((r) => h('option', { value: r.id, text: r.name })));
    select.value = rooms.some((r) => r.id === chosen) ? chosen : '';
    select.hidden = Boolean(someone);
    chip.hidden = !someone;
    if (someone) chip.replaceChildren(t('compose.for', { name: someone.name }), h('span', { 'aria-hidden': 'true', text: ' ×' }));
    chip.setAttribute('aria-label', someone ? t('compose.forRemove', { name: someone.name }) : '');
    label.textContent = t('compose.label');
    serviceLabel.textContent = t('compose.service');
    input.placeholder = t('compose.placeholder');
    send.textContent = t('compose.send');
    note.hidden = !out;
    note.textContent = out ? t('compose.noEnergy') : '';
  }

  swap(box, note, h('form', { onsubmit: submit }, label, input, serviceLabel, select, chip, send));
  return { update, giveTo, write };
}
