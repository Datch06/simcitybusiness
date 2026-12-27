// Giving a mission: write it, send it. The service is optional, and so are the files that go with it.
import { h, s, swap } from './dom.js';
import { toControl } from './focus.js';
import { check, priceNote } from './forms.js';
import { t } from './i18n.js';
import { ATTACH, attachRefusal, decodeText, splitMission, takers } from './model.js';

const CLIP = 'M20 11.5 12 19.4a5 5 0 0 1-7-7l8.5-8.5a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.8 1.8 0 0 1-2.5-2.5l7.8-7.8';

const carriesFiles = (event) => [...(event.dataTransfer?.types ?? [])].includes('Files');

// A file let go beside the box would be shown by the browser in place of the game, and a web page would run there.
export function holdFiles(page) {
  page.addEventListener('dragover', (event) => {
    if (!carriesFiles(event) || event.defaultPrevented) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'none';
  });
  page.addEventListener('drop', (event) => {
    if (carriesFiles(event)) event.preventDefault();
  });
}

export function createComposer(box, actions) {
  const input = h('textarea', { id: 'mission', rows: 1, autocomplete: 'off', maxlength: 4000, 'data-f': 'mission' });
  const select = h('select', { id: 'service', 'data-f': 'service' });
  const send = h('button', { type: 'submit', class: 'primary', 'data-f': 'send' });
  const chip = h('button', { type: 'button', class: 'chip', hidden: true, onclick: () => { giveTo(null); input.focus(); } });
  const note = h('p', { class: 'note', hidden: true });
  const label = h('label', { for: 'mission', class: 'sr' });
  const serviceLabel = h('label', { for: 'service', class: 'sr' });
  let person = null;
  let replaces = null; // the stopped job these words come from
  let signature = '';
  let ctx = null;
  let busy = false;
  let files = []; // { name, text }, read as soon as they are chosen
  let reading = Promise.resolve();

  const list = h('ul', { class: 'attached', hidden: true });
  const picker = h('input', { type: 'file', multiple: true, accept: ATTACH.types.join(), hidden: true });
  const attach = h('button', { type: 'button', class: 'soft attach', 'data-f': 'attach', onclick: () => picker.click() },
    s('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'aria-hidden': 'true' },
      s('path', { d: CLIP })));

  const redraw = () => {
    signature = '';
    if (ctx) update(ctx);
  };

  // The folders the job being written may read: none unless ticked, and ticked for this job only.
  let granted = new Set();
  const shelf = h('div', { class: 'shelf', hidden: true });
  const tick = (id, on, control) => {
    if (on) granted.add(id);
    else granted.delete(id);
    redraw();
    toControl(control, shelf);
  };

  // One batch after the other: the count stays right, and sending waits for what is still being read.
  function add(chosen) {
    reading = reading.then(async () => {
      for (const file of chosen) {
        let code = attachRefusal(file, files.length);
        const text = code ? null : await file.arrayBuffer().then(decodeText, () => null);
        if (!code && text === null) code = 'file_text';
        if (code) actions.toast(t('attach.refused', { name: file.name, why: t(`error.${code}`) }), 'bad', 6000);
        else files.push({ name: file.name, text });
      }
      redraw();
    });
    return reading;
  }

  picker.addEventListener('change', () => {
    add([...picker.files]);
    // The same file can be chosen again after it was taken off.
    picker.value = '';
  });
  box.addEventListener('dragover', (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    box.classList.add('dropping');
  });
  box.addEventListener('dragleave', (event) => {
    if (!box.contains(event.relatedTarget)) box.classList.remove('dropping');
  });
  box.addEventListener('drop', (event) => {
    if (!carriesFiles(event)) return;
    // Otherwise the browser leaves the game to show the file.
    event.preventDefault();
    box.classList.remove('dropping');
    add([...event.dataTransfer.files]);
    input.focus();
  });

  // What the empty box says must be read whole.
  let pen = null;
  const cramped = () => {
    if (input.value || typeof getComputedStyle !== 'function') return false;
    pen ??= document.createElement('canvas').getContext?.('2d') ?? null;
    if (!pen || !input.clientWidth) return false;
    const style = getComputedStyle(input);
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return pen.measureText(input.placeholder).width > input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  };

  // One line until more is written: a job worth paying for deserves a few details.
  const grow = () => {
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight + input.offsetHeight - input.clientHeight}px`;
    return input.offsetHeight;
  };
  const invite = (key) => { if (ctx) input.placeholder = t(key); };
  const fit = () => {
    input.form.classList.remove('long');
    // A narrow screen reads one word: a second line here is taken from what there is to read above.
    invite('compose.placeholder');
    if (cramped()) invite('compose.short');
    // On a phone, a text of several lines gets the whole width, and so does a word that would be cut.
    if (grow() > 60 || cramped()) {
      input.form.classList.add('long');
      invite('compose.placeholder');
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
    await reading;
    const mission = splitMission(input.value);
    if (person) mission.employeeId = person;
    else if (select.value) mission.roomId = select.value;
    const sent = [...files];
    if (sent.length) mission.files = sent;
    if (granted.size) mission.folders = [...granted];
    if (await actions.create(mission)) {
      granted = new Set();
      if (replaces) await actions.stop(replaces);
      // What was added while this one was leaving stays for the next.
      files = files.filter((file) => !sent.includes(file));
      input.value = '';
      fit();
      // Sent from the keyboard: the button goes off, the next job starts in the box.
      if (send.matches?.(':focus-visible')) input.focus();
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
    const folders = state.settings.engine === 'api' ? state.folders ?? [] : [];
    // A folder closed meanwhile is ticked no more.
    granted = new Set(folders.map((f) => f.id).filter((id) => granted.has(id)));
    // With a folder, nobody searches the web: the job is priced as the others.
    const priced = granted.size ? { ...state, quote: { ...state.quote, searchers: [] } } : state;
    const usual = state.settings.engine === 'api' ? priceNote(priced, takers(state, { employeeId: someone?.id, roomId })) : '';
    const price = usual && (files.length || granted.size) ? `${usual} ${t('attach.cost')}` : usual;
    const key = JSON.stringify([ctx.locale, rooms.map((r) => [r.id, r.name]), someone?.id, out, price, files.map((f) => f.name),
      folders.map((f) => [f.id, f.path]), [...granted]]);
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
    send.textContent = t('compose.send');
    attach.setAttribute('aria-label', t('attach.button'));
    attach.setAttribute('title', t('attach.button'));
    list.hidden = !files.length;
    list.replaceChildren(...files.map((file, i) => h('li', {}, h('button', {
      type: 'button', class: 'chip', 'data-f': `file${i}`, 'aria-label': t('attach.remove', { name: file.name }),
      onclick: () => { files = files.filter((other) => other !== file); redraw(); input.focus(); },
    }, file.name, h('span', { 'aria-hidden': 'true', text: ' ×' })))));
    shelf.hidden = !folders.length;
    shelf.replaceChildren(...folders.map((folder, i) => check({
      checked: granted.has(folder.id), 'data-f': `folder${i}`, onchange: (e) => tick(folder.id, e.target.checked, `folder${i}`),
    }, t('folders.canRead', { folder: folder.path }))), ...(granted.size ? [h('p', { text: t('folders.jobNote') })] : []));
    note.hidden = !out && !price;
    note.classList.toggle('price', !out);
    note.textContent = out ? t('compose.noEnergy') : price;
    // Another language says it with other words, longer or shorter.
    if (!input.value) fit();
  }

  swap(box, note, list, shelf, h('form', { onsubmit: submit }, label, input, attach, serviceLabel, select, chip, send), picker);
  // The room left to the box changes with the screen, and with the letters once they have come.
  let wide = 0;
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === wide) return;
      wide = entry.contentRect.width;
      requestAnimationFrame(fit);
    }).observe(box);
  }
  globalThis.document?.fonts?.ready.then(fit);
  return { update, giveTo, write };
}
