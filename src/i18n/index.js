import fs from 'node:fs';

const load = (locale) => JSON.parse(fs.readFileSync(new URL(`./${locale}.json`, import.meta.url), 'utf8'));
const TABLES = { en: load('en'), fr: load('fr') };

export const LOCALES = Object.keys(TABLES);

export function t(locale, key, params = {}) {
  const template = (TABLES[locale] ?? TABLES.en)[key] ?? TABLES.en[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''));
}
