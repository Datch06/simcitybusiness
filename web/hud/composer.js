// Giving a mission: write it, send it. The service is optional.
import { h, swap } from './dom.js';
import { priceNote } from './forms.js';
import { t } from './i18n.js';
import { splitMission, takers } from './model.js';

export function createComposer(box, actions) {
  const input = h('textarea', { id: 'mission', rows: 1, autocomplete: 'off', maxlength: 4000, 'data-f': 'mission' });
  const select = h('select', { id: 'service', 'data-f': 'service' });
  const send = h('button', { type: 'submit', class: 'primary', 'data-f': 'send' });
  const chip = h('button', { type: 'button', class: 'chip', hidden: true, onclick: () => giveTo(null) });
  const note = h('p', { class: 'note', hidden: true });
  const label = h('label', { for: 'mission', class: 'sr' });
  const serviceLabel = h('label', { for: 'service', class: 'sr' });
  let person = null;
  let replaces = null; // the stopped job these words come from
  let signature = '';
  let ctx = null;
  let busy = false;

  // One line until more is written: a job worth paying for deserves a few details.
  const grow = () => {
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight + input.offsetHeight - input.clientHeight}px`;
    return input.offsetHeight;
  };
  const fit = () => {
    // On a phone, a text of several lines gets the whole width.
    input.form.classList.remove('long');
    if (grow() > 60) {
      input.form.classList.add('long');
      grow();
    }
  };
  input.addEventListener('input', () => { send.disabled = !input.value.trim(); fit(); });
  input.addEventListener('keydown', (event) => {
    // The keyboard of a phone has no other way to start a line, and the button is right there.
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || matchMedia('(pointer: coarse)').matches) return;
    event.preventDefault();
    input.form.requestSubmit();
  });
  send.disabled = true;
  // The service chosen may change who takes the job, and so its price.
  select.addEventListener('change', () => { if (ctx) update(ctx); });

  async function submit(event) {
    event.preventDefault();
    if (busy || !input.value.trim()) return;
    busy = true;
    const mission = splitMission(input.value);
    if (person) mission.employeeId = person;
    else if (select.value) mission.roomId = select.value;
    if (await actions.create(mission)) {
      if (replaces) await actions.stop(replaces);
      input.value = '';
      fit();
      send.disabled = true;
      giveTo(null);
    }
    busy = false;
  }

  function giveTo(id) {
    person = id;
    if (!id) replaces = null;
    signature = '';
    if (ctx) update(ctx);
    if (id) input.focus();
  }

  // Puts a sentence in the box, ready to be changed and sent.
  function write(text, { employeeId, replaces: old = null } = {}) {
    if (employeeId) giveTo(employeeId);
    replaces = old;
    input.value = text;
    send.disabled = false;
    fit();
    input.focus();
  }

  function update(next) {
    ctx = next;
    const { state } = ctx;
    const someone = state.employees.find((e) => e.id === person);
    const out = state.energy.used >= state.energy.max;
    const rooms = state.rooms.filter((r) => r.kind === 'office' && state.employees.some((e) => e.roomId === r.id));
    const roomId = rooms.some((r) => r.id === select.value) ? select.value : '';
    const price = state.settings.engine === 'api' ? priceNote(state, takers(state, { employeeId: someone?.id, roomId })) : '';
    const key = JSON.stringify([ctx.locale, rooms.map((r) => [r.id, r.name]), someone?.id, out, price]);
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
    note.hidden = !out && !price;
    note.classList.toggle('price', !out);
    note.textContent = out ? t('compose.noEnergy') : price;
  }

  swap(box, note, h('form', { onsubmit: submit }, label, input, serviceLabel, select, chip, send));
  return { update, giveTo, write };
}
