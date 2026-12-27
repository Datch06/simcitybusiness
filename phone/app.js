// The screen of the phone: what waits, the piece to read, three decisions, a question to answer, a job to give.
// It speaks through the link of docs/PHONE.md and knows nothing else of the game.
import { createPhone } from '../src/remote/phone-end.js';
import { secretOf } from './link.js';
import { fingerprint } from './fingerprint.js';
import { h, swap } from '../web/hud/dom.js';
import { enclosedDrawing, enclosedPage } from '../web/hud/enclose.js';
import { addTexts, setLocale, t } from '../web/hud/i18n.js';
import { inline, parseCsv, parseMarkdown, roomFor } from '../web/hud/text.js';
import { languageOfSystem, privacyPage } from '../web/languages.js';

const LOOK_MS = 8000;
const PARTS = 4000;
const LETTERS = 200_000;
const KEPT = 'phone-link';
const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };

const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.content ?? '';
const main = document.getElementById('main');
const note = document.getElementById('status');

// The application of phone/ keeps the keys in the protected storage of the phone, out of its backups. Android gives
// `Vault`, iOS a message handler. In a browser there is only its own storage.
const handler = globalThis.webkit?.messageHandlers?.vault;
const vault = globalThis.Vault
  ? { load: () => globalThis.Vault.load(), save: (text) => globalThis.Vault.save(text) }
  : handler && { load: () => handler.postMessage({ do: 'load' }), save: (text) => handler.postMessage({ do: 'save', value: text }) };

// Refused storage: the link lasts as long as the page.
const browser = {
  load() {
    try { return localStorage.getItem(KEPT); } catch { return null; }
  },
  save(text) {
    try {
      if (text) localStorage.setItem(KEPT, text);
      else localStorage.removeItem(KEPT);
    } catch { /* private window */ }
  },
};

// Read once, before anything: the link is then asked for without waiting.
let held = await (vault ?? browser).load();
const store = {
  load() {
    try { return JSON.parse(held || 'null'); } catch { return null; }
  },
  save(value) {
    const text = value ? JSON.stringify(value) : '';
    held = text;
    // The application answers false when the protected storage of the phone refused to write. A browser says nothing.
    Promise.resolve((vault ?? browser).save(text)).then((done) => told(done !== false || !text), () => told(!text));
  },
};

// Said under the title for as long as it lasts: the link then lives only while the application is open.
const notKept = h('p', { class: 'warning', role: 'alert' });
function told(kept) {
  if (kept) return notKept.remove();
  notKept.textContent = t('phone.notKept');
  return main.before(notKept);
}

const phone = createPhone({ relay: meta('app-relay'), store });
let state = null;
let screen = 'start'; // start | home | delivery | question
let timer = null;
let language = null;
let urls = [];
let home = null;

function say(text, bad = false) {
  note.textContent = text;
  note.className = bad ? 'bad' : '';
}

const known = (code) => (t(`phone.err.${code}`) === `phone.err.${code}` ? t('phone.err.other') : t(`phone.err.${code}`));

async function speak(locale) {
  if (locale === language) return false;
  language = locale;
  await setLocale(locale);
  await addTexts('phone');
  return true;
}

function show(name, ...content) {
  screen = name;
  for (const url of urls) URL.revokeObjectURL(url);
  urls = [];
  if (name !== 'home') home = null;
  swap(main, ...content);
  window.scrollTo(0, 0);
}

// The privacy page of the site, in the browser of the phone.
const privacy = () => h('a', { class: 'quiet', 'data-f': 'privacy', href: privacyPage(language), target: '_blank', rel: 'noopener noreferrer', text: t('phone.privacy') });

const unlinked = (text) => {
  clearTimeout(timer);
  state = null;
  show('start', h('div', { class: 'box' }, h('p', { text: t(vault ? 'phone.appIntro' : 'phone.intro') })), vault && [pasteForm(), firstScreen()], privacy());
  if (text) say(text, true);
};

// Only in the application: a way back to its two choices, and the address typed or pasted.
const firstScreen = () => h('button', { type: 'button', class: 'quiet', 'data-f': 'home', text: t('phone.home'), onclick: () => { location.href = '../home.html'; } });

function pasteForm() {
  const words = h('input', { type: 'text', 'data-f': 'paste', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', required: true });
  return h('form', {
    class: 'box',
    onsubmit: (event) => {
      event.preventDefault();
      const secret = secretOf(words.value);
      if (secret) link(secret);
      else say(known('phone_bad_code'), true);
    },
  }, h('label', {}, t('phone.paste'), words), h('button', { type: 'submit', class: 'primary', 'data-f': 'pasteLink', text: t('phone.pasteLink') }));
}

// Every request goes through here: a refusal is said, a lost link leads back to the start.
async function ask(name, args) {
  try {
    return await phone.ask(name, args);
  } catch (error) {
    if (error.code === 'phone_removed') unlinked(known(error.code));
    else say(known(error.code), true);
    throw error;
  }
}

const again = () => {
  clearTimeout(timer);
  if (phone.linked()) timer = setTimeout(refresh, LOOK_MS);
};

async function refresh() {
  clearTimeout(timer);
  if (document.hidden || (screen !== 'home' && screen !== 'start')) return again();
  try {
    const next = await ask('state');
    const changed = JSON.stringify(next) !== JSON.stringify(state);
    state = next;
    if (next.company) {
      if (await speak(next.company.locale)) home = null;
      document.getElementById('title').textContent = next.company.name;
    }
    if (screen !== 'home' && screen !== 'start') return again();
    if (note.classList.contains('bad') || note.dataset.wait) {
      delete note.dataset.wait;
      say('');
    }
    if (changed || !home) drawHome();
  } catch { /* said already */ }
  return again();
}

async function back(said) {
  show('home');
  state = null;
  if (said) say(said);
  await refresh();
}

const backButton = () => h('button', { type: 'button', class: 'quiet', 'data-f': 'back', text: t('phone.back'), onclick: () => { say(''); back(); } });

// The list is drawn again when it changes. The form for a job stays, with what is being typed.
function drawHome() {
  if (!home) {
    const list = h('div', { class: 'list' });
    home = { list, form: jobForm(), foot: foot() };
    screen = 'home';
    swap(main, list, home.form.el, home.foot);
  }
  if (!state?.company) return;
  const items = [
    ...state.questions.map((q) => item(t('phone.question'), q.text, q.who, () => openQuestion(q), `q-${q.id}`)),
    ...state.deliveries.map((d) => item(t('phone.piece'), d.title, d.who, () => openDelivery(d), `d-${d.id}`)),
  ];
  home.list.style.display = 'grid';
  home.list.style.gap = '10px';
  swap(home.list,
    h('h2', { text: t('phone.waitingForYou') }),
    items.length ? items : h('p', { class: 'muted', text: t('phone.nothing') }),
    state.total > items.length && h('p', { class: 'muted', text: t('phone.more') }),
    state.paused && h('p', { class: 'warning', text: t('phone.paused') }),
    state.stuck > 0 && h('p', { class: 'warning', text: t('phone.stuck', { n: state.stuck }) }),
    state.working > 0 && h('p', { class: 'muted', text: t('phone.working', { n: state.working }) }));
  home.form.update(state);
}

const item = (kind, title, who, open, key) => h('button', { type: 'button', class: 'item', 'data-f': key, onclick: open },
  h('small', { text: `${kind} · ${t('phone.by', { name: who })}` }), h('span', { text: title }));

function jobForm() {
  const title = h('input', { type: 'text', maxlength: 140, required: true, 'data-f': 'jobTitle', autocomplete: 'off' });
  const brief = h('textarea', { rows: 3, maxlength: 8000, 'data-f': 'jobBrief' });
  const who = h('select', { 'data-f': 'who' });
  const cost = h('p', { class: 'warning' });
  const send = h('button', { type: 'submit', class: 'primary', 'data-f': 'give', text: t('phone.send') });
  const el = h('form', {
    class: 'box',
    onsubmit: async (event) => {
      event.preventDefault();
      if (!title.value.trim() || send.disabled) return;
      send.disabled = true;
      try {
        await ask('mission', { title: title.value.trim(), brief: brief.value, employeeId: who.value || undefined });
        title.value = '';
        brief.value = '';
        say(t('phone.done.mission'));
        refresh();
      } catch { /* said, and what was typed stays */ }
      send.disabled = false;
    },
  }, h('h2', { text: t('phone.newJob') }), h('label', {}, t('phone.jobTitle'), title), h('label', {}, t('phone.jobBrief'), brief),
  h('label', {}, t('phone.who'), who), cost, send);
  return {
    el,
    update(next) {
      const chosen = who.value;
      who.replaceChildren(h('option', { value: '', text: t('phone.anyone') }),
        ...next.people.map((p) => h('option', { value: p.id, text: `${p.name} · ${p.title}` })));
      who.value = next.people.some((p) => p.id === chosen) ? chosen : '';
      cost.textContent = next.real ? t('phone.real') : '';
      cost.hidden = !next.real;
    },
  };
}

// Pressed twice for what cannot be taken back.
function twice(label, sure, kind, key, run) {
  let armed = false;
  const button = h('button', {
    type: 'button', class: kind, 'data-f': key, text: label,
    onclick: () => {
      if (armed) return run();
      armed = true;
      button.textContent = sure;
      return undefined;
    },
  });
  return button;
}

const foot = () => h('div', { class: 'list' },
  h('button', { type: 'button', class: 'quiet', 'data-f': 'refresh', text: t('phone.refresh'), onclick: () => { state = null; refresh(); } }),
  twice(t('phone.unlink'), t('phone.unlinkSure'), 'quiet', 'unlink', () => { phone.forget(); unlinked(); say(''); }),
  vault && firstScreen(), privacy());

async function bytesOf(delivery, file) {
  const out = new Uint8Array(file.bytes);
  let at = 0;
  do {
    const part = await ask('read', { delivery: delivery.id, path: file.path, from: at });
    const data = Uint8Array.from(atob(part.data.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
    if (part.size !== file.bytes || (!data.length && file.bytes)) throw Object.assign(new Error('changed'), { code: 'changed' });
    out.set(data, at);
    at += data.length;
  } while (at < file.bytes);
  return out;
}

// Nothing an agent wrote is read as HTML: text goes in as text, pages and drawings in a shut frame.
function view(file, bytes, room) {
  const extension = file.path.split('.').pop().toLowerCase();
  const shut = (page) => {
    const frame = h('iframe', { class: 'webpage', sandbox: '', referrerpolicy: 'no-referrer', title: file.path });
    frame.srcdoc = page;
    return frame;
  };
  if (extension === 'svg') return shut(enclosedDrawing(bytes));
  if (file.kind === 'image') {
    const url = URL.createObjectURL(new Blob([bytes], { type: IMAGE_TYPES[extension] ?? 'application/octet-stream' }));
    urls.push(url);
    return h('img', { class: 'picture', src: url, alt: file.path });
  }
  if (file.kind === 'other') return null;
  const source = new TextDecoder().decode(bytes);
  if (file.kind === 'html') return shut(enclosedPage(source));
  const spans = (value) => inline(value, room).map((p) => (p.kind === 'text' ? p.text : h(p.kind, { text: p.text })));
  const grid = ([head = [], ...rows], cell) => h('div', { class: 'sheet', tabindex: 0 }, h('table', {},
    h('thead', {}, h('tr', {}, head.map((c) => h('th', {}, cell(c))))), h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, cell(c))))))));
  if (file.kind === 'markdown') {
    return h('div', { class: 'doc' }, parseMarkdown(source, room).map((b) => {
      if (b.type === 'heading') return h(`h${Math.min(6, b.level + 2)}`, {}, spans(b.text));
      if (b.type === 'ul' || b.type === 'ol') return h(b.type, {}, b.items.map((i) => h('li', {}, spans(i))));
      if (b.type === 'quote') return h('blockquote', {}, spans(b.text));
      if (b.type === 'code') return h('pre', { text: b.text });
      if (b.type === 'table') return grid(b.rows, spans);
      if (b.type === 'rule') return h('hr');
      return h('p', {}, spans(b.text));
    }));
  }
  if (extension === 'csv') return grid(parseCsv(source, room), (c) => c);
  if (source.length > LETTERS) room.cut = true;
  return h('pre', { text: source.slice(0, LETTERS) });
}

async function openDelivery(delivery) {
  clearTimeout(timer);
  say('');
  const files = h('div', { class: 'list' });
  files.style.display = 'grid';
  files.style.gap = '10px';
  const approve = h('button', { type: 'button', class: 'approve', 'data-f': 'approve', disabled: true, text: t('phone.approve') });
  const why = h('p', { class: 'muted', text: t('phone.readAll') });
  const words = h('textarea', { rows: 3, maxlength: 2000, 'data-f': 'fixNote' });
  const fixing = h('div', { class: 'list' }, h('label', {}, t('phone.fixNote'), words));
  fixing.hidden = true;
  let busy = false;

  const decide = async (decision) => {
    if (busy) return;
    busy = true;
    try {
      await ask('decide', { delivery: delivery.id, version: delivery.version, seal: delivery.seal, decision, note: decision === 'fix' ? words.value : '' });
      await back(t(`phone.done.${decision}`));
    } catch (error) {
      busy = false;
      // Looked at another version, or decided elsewhere: the list says where things are.
      if (['changed', 'decided'].includes(error.code)) await back(known(error.code));
    }
  };
  approve.addEventListener('click', () => decide('approve'));
  fixing.append(h('button', { type: 'button', class: 'fix', 'data-f': 'sendFix', text: t('phone.send'), onclick: () => decide('fix') }));

  show('delivery', backButton(),
    h('div', { class: 'box' },
      h('h2', { text: delivery.title }),
      h('p', { class: 'muted', text: t('phone.by', { name: delivery.who }) }),
      h('p', { text: delivery.summary }),
      delivery.review?.note && h('p', { text: t('phone.note', { name: delivery.review.by, note: delivery.review.note }) }),
      delivery.checks.length > 0 && h('div', {}, h('h3', { text: t('phone.unchecked') }), h('ul', {}, delivery.checks.map((c) => h('li', { text: c }))))),
    files,
    h('div', { class: 'box' }, approve, why,
      h('button', { type: 'button', class: 'fix', 'data-f': 'fix', text: t('phone.fix'), onclick: () => { fixing.hidden = false; words.focus(); } }),
      fixing,
      twice(t('phone.drop'), t('phone.dropSure'), 'drop', 'drop', () => decide('drop'))));

  // What the boss reads is what the boss approves: every file, whole, with the fingerprint it was handed in with.
  let whole = true;
  const room = () => roomFor(Math.floor(PARTS / Math.max(1, delivery.files.length)) + 200);
  for (const file of delivery.files) {
    if (!files.isConnected) return;
    const slot = h('p', { class: 'muted', text: t('phone.loading') });
    const section = h('section', { class: 'file' }, h('h3', { text: file.path }), slot);
    files.append(section);
    try {
      const bytes = await bytesOf(delivery, file);
      const limit = room();
      const drawn = view(file, bytes, limit);
      if (!drawn || limit.cut) whole = false;
      slot.replaceWith(drawn ?? h('p', { class: 'warning', text: t('phone.unreadable') }));
      if (limit.cut) section.append(h('p', { class: 'warning', text: t('phone.tooBig') }));
      if (await fingerprint(bytes) !== file.sha256) {
        whole = false;
        section.append(h('p', { class: 'warning', text: t('phone.fileChanged') }));
      }
    } catch (error) {
      whole = false;
      slot.replaceWith(h('p', { class: 'warning', text: t(error.code === 'phone_too_big' ? 'phone.tooBig' : 'phone.unreadable') }));
    }
  }
  if (!files.isConnected) return;
  approve.disabled = !whole;
  why.hidden = whole;
}

function openQuestion(question) {
  clearTimeout(timer);
  say('');
  const words = h('textarea', { rows: 4, maxlength: 8000, required: true, 'data-f': 'answer' });
  const send = h('button', { type: 'submit', class: 'primary', 'data-f': 'sendAnswer', text: t('phone.send') });
  show('question', backButton(),
    h('form', {
      class: 'box',
      onsubmit: async (event) => {
        event.preventDefault();
        if (!words.value.trim() || send.disabled) return;
        send.disabled = true;
        try {
          await ask('answer', { question: question.id, text: words.value });
          await back(t('phone.done.answer'));
        } catch (error) {
          send.disabled = false;
          if (error.code === 'answered') await back(known(error.code));
        }
      },
    }, h('p', { class: 'muted', text: t('phone.by', { name: question.who }) }), h('h2', { text: question.text }),
    question.chiefNote && h('p', { text: question.chiefNote }),
    question.options.map((option) => h('button', { type: 'button', text: option, onclick: () => { words.value = option; } })),
    h('label', {}, t('phone.yourAnswer'), words), send));
}

const deviceName = () => /iPhone|iPad|Android/.exec(navigator.userAgent)?.[0] ?? '';

async function link(secret) {
  unlinked();
  say(t('phone.connecting'));
  try {
    await phone.pair(secret, deviceName());
    say(t('phone.connecting'));
    note.dataset.wait = 'yes';
    await refresh();
  } catch (error) {
    say(known(error.code), true);
    if (phone.linked()) await back();
  }
}

// The secret comes after the #, which is never sent to a server. It leaves the address bar at once.
async function arrive() {
  const secret = location.hash.slice(1);
  if (secret) history.replaceState(null, '', location.pathname + location.search);
  // A link somebody sent must not move this phone to another computer without a word. Any page or application can
  // open ours with a code of its own: there, even a phone linked to nothing is asked.
  if (secret && (phone.linked() || vault)) {
    clearTimeout(timer);
    const linked = phone.linked();
    show('start', h('div', { class: 'box' }, h('p', { text: t(linked ? 'phone.otherComputer' : 'phone.ask') }),
      h('button', { type: 'button', class: 'primary', 'data-f': 'useIt', text: t(linked ? 'phone.useIt' : 'phone.pasteLink'), onclick: () => link(secret) }),
      h('button', { type: 'button', 'data-f': 'cancel', text: t('phone.cancel'), onclick: () => (linked ? back() : unlinked()) })));
    return;
  }
  if (secret) await link(secret);
  else if (phone.linked()) {
    // With its way out: a computer that never answers must not keep the phone tied to it.
    show('start', foot());
    say(t('phone.connecting'));
    note.dataset.wait = 'yes';
    await refresh();
  } else unlinked();
}

await speak(languageOfSystem(navigator.language));
addEventListener('hashchange', arrive);
document.addEventListener('visibilitychange', () => { if (!document.hidden && screen === 'home') refresh(); });
await arrive();
