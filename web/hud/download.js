// Hands a file to the browser: a page has no other way to save one. The phone apps catch this same gesture.
import { h } from './dom.js';

const plain = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function handOver(name, content, type = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = h('a', { href: url, download: name, hidden: true });
  document.body.append(link);
  link.click();
  link.remove();
  // unref: outside a browser, as in the tests, nobody waits a minute for it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000).unref?.();
}

// The saved company, named after it and the day.
export const download = (company, text, now = new Date()) =>
  handOver(`${plain(company) || 'company'}-${now.toISOString().slice(0, 10)}.json`, text, 'application/json');
