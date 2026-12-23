// Shows a finished piece in full. Each file is checked against the fingerprint of what was handed in:
// what the boss reads is what the boss approves.
import { h } from './dom.js';
import { t } from './i18n.js';
import { inline, parseCsv, parseMarkdown } from './text.js';

const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

const spans = (value) => inline(value).map((p) => (p.kind === 'text' ? p.text : h(p.kind, { text: p.text })));

const grid = ([head = [], ...rows], cell) => h('table', {},
  h('thead', {}, h('tr', {}, head.map((c) => h('th', {}, cell(c))))),
  h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, cell(c)))))));

function markdown(source) {
  return h('div', { class: 'doc' }, parseMarkdown(source).map((b) => {
    if (b.type === 'heading') return h(`h${Math.min(6, b.level + 2)}`, {}, spans(b.text));
    if (b.type === 'ul' || b.type === 'ol') return h(b.type, {}, b.items.map((i) => h('li', {}, spans(i))));
    if (b.type === 'quote') return h('blockquote', {}, spans(b.text));
    if (b.type === 'code') return h('pre', { text: b.text });
    if (b.type === 'table') return h('div', { class: 'sheet' }, grid(b.rows, spans));
    if (b.type === 'rule') return h('hr');
    return h('p', {}, spans(b.text));
  }));
}

function table(source) {
  return h('div', { class: 'sheet', tabindex: 0 }, grid(parseCsv(source), (c) => c));
}

// A piece that is not a file yet: the example on the card of a pack.
export const fileView = (name, source) => (name.endsWith('.csv') ? table(source) : markdown(source));

function view(file, bytes, urls) {
  const extension = file.path.split('.').pop().toLowerCase();
  if (file.kind === 'image') {
    const url = URL.createObjectURL(new Blob([bytes], { type: IMAGE_TYPES[extension] ?? 'application/octet-stream' }));
    urls.push(url);
    return h('img', { class: 'picture', src: url, alt: file.path });
  }
  if (file.kind === 'other') return h('p', { class: 'muted', text: t('piece.unreadable') });
  const source = new TextDecoder().decode(bytes);
  if (file.kind === 'html') {
    // Empty sandbox: no script, no form, no access to this page.
    const frame = h('iframe', { class: 'webpage', sandbox: '', referrerpolicy: 'no-referrer', title: file.path });
    frame.srcdoc = source;
    return frame;
  }
  if (file.kind === 'markdown') return markdown(source);
  if (extension === 'csv') return table(source);
  if (file.kind === 'code') return h('pre', { class: 'code', tabindex: 0, text: source });
  return h('pre', { class: 'plain', text: source });
}

const label = (file) => {
  const extension = file.path.split('.').pop().toLowerCase();
  if (extension === 'csv') return t('file.table');
  return t(`file.${file.kind}`);
};

// Pages and documents first, side notes last.
const ORDER = { html: 0, image: 1, markdown: 2, text: 3, code: 4, other: 5 };

export function createPiece(delivery) {
  const urls = [];
  const box = h('div', { class: 'piece' });
  const files = [...delivery.files].sort((a, b) => (ORDER[a.kind] ?? 9) - (ORDER[b.kind] ?? 9));
  const ready = Promise.all(files.map(async (file) => {
    const slot = h('section', { class: 'file' },
      h('h3', {}, label(file), h('small', { text: file.path })),
      h('p', { class: 'muted', text: t('piece.loading') }));
    box.append(slot);
    try {
      const response = await fetch(`/api/deliveries/${delivery.id}/file?path=${encodeURIComponent(file.path)}`, { cache: 'no-store' });
      if (!response.ok) throw new Error('unreachable');
      const bytes = await response.arrayBuffer();
      const same = hex(await crypto.subtle.digest('SHA-256', bytes)) === file.sha256;
      slot.lastChild.replaceWith(view(file, bytes, urls));
      if (!same) slot.lastChild.before(h('p', { class: 'warning', text: t('piece.changed') }));
      return true;
    } catch {
      slot.lastChild.replaceWith(h('p', { class: 'warning', text: t('piece.missing') }));
      return false;
    }
  })).then((shown) => shown.every(Boolean));
  return { el: box, ready, dispose: () => urls.forEach((url) => URL.revokeObjectURL(url)) };
}
