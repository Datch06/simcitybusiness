import fs from 'node:fs';
import { CODES, language } from '../../web/languages.js';

export const LOCALES = CODES;

const read = new Map();

// A file of texts, read when first asked for. Not there: null, and English takes over.
// An absence is not remembered: the page brings the files of a language when a player takes it.
export function readTexts(url) {
  if (!read.has(url.href)) {
    if (!fs.existsSync(url)) return null;
    read.set(url.href, JSON.parse(fs.readFileSync(url, 'utf8')));
  }
  return read.get(url.href);
}

const table = (locale) => readTexts(new URL(`./${language(locale).code}.json`, import.meta.url));

export function t(locale, key, params = {}) {
  const template = table(locale)?.[key] ?? table('en')[key] ?? key;
  const said = (value) => (typeof value === 'number' ? new Intl.NumberFormat(language(locale).code).format(value) : String(value ?? ''));
  return template.replace(/\{(\w+)\}/g, (_, name) => said(params[name]));
}
