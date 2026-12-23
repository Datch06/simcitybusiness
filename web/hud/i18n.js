// Strings come from web/i18n/*.json. English fills any hole.
const tables = {};
let current = 'en';

export const LOCALES = ['en', 'fr'];

export function format(template, params = {}) {
  return template.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''));
}

// In French, a sign that goes with a word never starts the next line.
const glue = (text) => text.replace(/« /g, '«\u00a0').replace(/ (?=[»?!:;])/g, '\u00a0');
export const glued = (table) => Object.fromEntries(Object.entries(table).map(([key, text]) => [key, glue(text)]));

export async function setLocale(locale) {
  const wanted = LOCALES.includes(locale) ? locale : 'en';
  await Promise.all([...new Set(['en', wanted])].filter((name) => !tables[name]).map(async (name) => {
    const table = await fetch(new URL(`../i18n/${name}.json`, import.meta.url)).then((r) => r.json());
    tables[name] = name === 'fr' ? glued(table) : table;
  }));
  current = wanted;
  document.documentElement.lang = wanted;
}

export const locale = () => current;

// A pack's own name: its translation when it has one, else English.
export const packName = (pack) => pack[current]?.name ?? pack.name;

export const has = (key) => Boolean(tables[current]?.[key] ?? tables.en?.[key]);

export const t = (key, params) => format(tables[current]?.[key] ?? tables.en?.[key] ?? key, params);

// Plural forms are two keys: "name.one" and "name.other". French counts 0 as one.
export const tn = (key, n, params) => {
  const one = current === 'fr' ? n < 2 : n === 1;
  return t(`${key}.${one ? 'one' : 'other'}`, { n, ...params });
};
