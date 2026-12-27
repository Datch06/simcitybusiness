// Shows a finished piece in full. Each file is checked against the fingerprint of what was handed in:
// what the boss reads is what the boss approves.
import { fingerprint, readPiece } from './api.js';
import { h } from './dom.js';
import { handOver } from './download.js';
import { enclosedDrawing, enclosedPage, heldWords } from './enclose.js';
import { beginDrawing, mayDraw } from './frozen.js';
import { spaced, t } from './i18n.js';
import { inline, parseCsv, parseMarkdown, roomFor } from './text.js';

const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };

// What a page draws without a pause: parts of one file, of all the files of a piece, letters of a plain text.
const PARTS = 8000;
const PARTS_IN_ALL = 24_000;
const LETTERS = 400_000;
// The page still answers this long after a piece came: it is drawn.
const ALIVE_MS = 1500;

const spansIn = (room) => (value) => inline(value, room).map((p) => (p.kind === 'text' ? p.text : h(p.kind, { text: p.text })));

const grid = ([head = [], ...rows], cell) => h('table', {},
  h('thead', {}, h('tr', {}, head.map((c) => h('th', {}, cell(c))))),
  h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, cell(c)))))));

function markdown(source, room) {
  const spans = spansIn(room);
  return h('div', { class: 'doc' }, parseMarkdown(source, room).map((b) => {
    if (b.type === 'heading') return h(`h${Math.min(6, b.level + 2)}`, {}, spans(b.text));
    if (b.type === 'ul' || b.type === 'ol') return h(b.type, {}, b.items.map((i) => h('li', {}, spans(i))));
    if (b.type === 'quote') return h('blockquote', {}, spans(b.text));
    if (b.type === 'code') return h('pre', { text: b.text });
    if (b.type === 'table') return h('div', { class: 'sheet' }, grid(b.rows, spans));
    if (b.type === 'rule') return h('hr');
    return h('p', {}, spans(b.text));
  }));
}

function table(source, room) {
  return h('div', { class: 'sheet', tabindex: 0 }, grid(parseCsv(source, room), (c) => c));
}

// A piece that is not a file yet: the example on the card of a pack.
export function fileView(name, source) {
  const room = roomFor(PARTS);
  const drawn = name.endsWith('.csv') ? table(source, room) : markdown(source, room);
  return [drawn, room.cut && h('p', { class: 'muted', text: t('piece.cutExample') })];
}

const nameOf = (file) => file.path.split('/').pop();

// All of it, saved on this computer: opened with whatever the player opens such files with.
function whole(file, bytes, urls) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
  urls.push(url);
  return h('p', { class: 'warning' }, t('piece.cut'), ' ', h('a', { href: url, download: nameOf(file), text: t('piece.whole') }));
}

// Empty sandbox: no script, no form, no access to this page.
function shutIn(name, page) {
  const frame = h('iframe', { class: 'webpage', sandbox: '', referrerpolicy: 'no-referrer', title: name });
  frame.srcdoc = page;
  return frame;
}

function view(file, bytes, urls, room) {
  if (!bytes.byteLength) return h('p', { class: 'muted', text: t('piece.empty') });
  const extension = file.path.split('.').pop().toLowerCase();
  if (extension === 'svg') return shutIn(file.path, enclosedDrawing(new Uint8Array(bytes)));
  if (file.kind === 'image') {
    const url = URL.createObjectURL(new Blob([bytes], { type: IMAGE_TYPES[extension] ?? 'application/octet-stream' }));
    urls.push(url);
    return h('img', { class: 'picture', src: url, alt: file.path });
  }
  if (file.kind === 'other') return h('p', { class: 'muted', text: t('piece.unreadable') });
  const source = new TextDecoder().decode(bytes);
  if (file.kind === 'html') return shutIn(file.path, enclosedPage(heldWords(source, spaced)));
  if (file.kind === 'markdown') return markdown(source, room);
  if (extension === 'csv') return table(source, room);
  if (source.length > LETTERS) room.cut = true;
  const text = source.slice(0, LETTERS);
  return file.kind === 'code' ? h('pre', { class: 'code', tabindex: 0, text }) : h('pre', { class: 'plain', text: spaced(text) });
}

const label = (file) => {
  const extension = file.path.split('.').pop().toLowerCase();
  if (extension === 'csv') return t('file.table');
  return t(`file.${file.kind}`);
};

// Pages and documents first, side notes last.
const ORDER = { html: 0, image: 1, markdown: 2, text: 3, code: 4, other: 5 };

// The files of the version sent back, to be saved: what is on screen is the new one.
export function earlierFiles(delivery) {
  if (!delivery) return null;
  const said = h('span', { class: 'warning', role: 'alert' });
  return h('p', { class: 'muted' }, t('piece.before'), ...delivery.files.flatMap((file, i) => [' ', h('button', {
    type: 'button', class: 'link', 'data-f': `before${i}`, 'aria-label': `${t('piece.save')}: ${t('piece.before')} ${nameOf(file)}`, text: nameOf(file),
    onclick: async () => {
      said.textContent = '';
      try {
        handOver(nameOf(file), await readPiece(delivery.id, file.path));
      } catch {
        said.textContent = ` ${t('piece.missing')}`;
      }
    },
  })]), said);
}

// `approved`: the piece is read again afterwards, with nothing left to decide.
export function createPiece(delivery, { approved = false } = {}) {
  const urls = [];
  const box = h('div', { class: 'piece' });
  const files = [...delivery.files].sort((a, b) => (ORDER[a.kind] ?? 9) - (ORDER[b.kind] ?? 9));
  const room = () => roomFor(Math.min(PARTS, Math.floor(PARTS_IN_ALL / files.length)));

  // The name of a file, and the way to keep it: read again when it is asked for, so a piece that is not drawn can be saved too.
  function head(file) {
    const button = h('button', {
      type: 'button', class: 'link', 'data-f': `save${files.indexOf(file)}`, 'aria-label': `${t('piece.save')}: ${file.path}`, text: t('piece.save'),
      onclick: async () => {
        try {
          handOver(nameOf(file), await readPiece(delivery.id, file.path));
        } catch {
          if (bar.lastChild === button) bar.append(h('p', { class: 'warning', role: 'alert', text: t('piece.missing') }));
        }
      },
    });
    const bar = h('div', { class: 'filehead' }, h('h3', {}, label(file), h('small', { text: file.path })), button);
    return bar;
  }

  async function show(file) {
    const slot = h('section', { class: 'file' }, head(file), h('p', { class: 'muted', text: t('piece.loading') }));
    box.append(slot);
    try {
      const bytes = await readPiece(delivery.id, file.path);
      const same = await fingerprint(bytes) === file.sha256;
      const limit = room();
      slot.lastChild.replaceWith(view(file, bytes, urls, limit));
      if (limit.cut) slot.lastChild.before(whole(file, bytes, urls));
      if (!same) slot.lastChild.before(h('p', { class: 'warning', text: t(approved ? 'piece.changedSince' : 'piece.changed') }));
      return true;
    } catch {
      slot.lastChild.replaceWith(h('p', { class: 'warning', text: t('piece.missing') }));
      return false;
    }
  }

  // The seal names the content: the same number in another company is another piece.
  let drawing = null;
  let timer = null;
  const alive = () => {
    clearTimeout(timer);
    drawing?.done();
    drawing = null;
    removeEventListener('pagehide', alive);
  };
  async function draw() {
    drawing = beginDrawing(delivery.seal);
    addEventListener('pagehide', alive);
    box.replaceChildren();
    const shown = await Promise.all(files.map(show));
    timer = setTimeout(alive, ALIVE_MS);
    return shown.every(Boolean);
  }

  const ready = mayDraw(delivery.seal) ? draw() : new Promise((resolve) => {
    // Nothing is approved unseen, but it can be sent back or dropped.
    box.append(h('p', { class: 'warning', text: t(approved ? 'piece.frozeSince' : 'piece.froze') }),
      h('button', { type: 'button', class: 'soft', 'data-f': 'drawAnyway', onclick: () => resolve(draw()), text: t('piece.drawAnyway') }),
      ...files.map(head));
  });
  return {
    el: box,
    ready,
    dispose() {
      alive();
      urls.forEach((url) => URL.revokeObjectURL(url));
    },
  };
}
