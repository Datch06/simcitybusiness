// Strings come from web/i18n/*.json. English fills any hole.
import { CODES, language } from '../languages.js';

const tables = {};
let current = 'en';

export const LOCALES = CODES;

export const number = (value, locale = current) => new Intl.NumberFormat(locale).format(value);

// A number is written the way the player writes numbers.
export function format(template, params = {}, locale = current) {
  return template.replace(/\{(\w+)\}/g, (_, name) => (typeof params[name] === 'number' ? number(params[name], locale) : String(params[name] ?? '')));
}

// In French, a sign that goes with a word never starts the next line.
const glue = (text) => text.replace(/« /g, '«\u00a0').replace(/ (?=[»?!:;])/g, '\u00a0');
export const glued = (table) => Object.fromEntries(Object.entries(table).map(([key, text]) => [key, glue(text)]));

async function load(name, code = name) {
  const answer = await fetch(new URL(`../i18n/${name}.json`, import.meta.url));
  if (answer.ok === false) throw new Error(`No texts in ${name}.`);
  const table = await answer.json();
  return language(code).spaced ? glued(table) : table;
}

export async function setLocale(locale) {
  const wanted = LOCALES.includes(locale) ? locale : 'en';
  await Promise.all([...new Set(['en', wanted])].filter((name) => !tables[name]).map(async (name) => {
    try {
      tables[name] = await load(name);
    } catch (error) {
      // Only English is needed: a language whose texts do not come reads in English.
      if (name === 'en') throw error;
    }
  }));
  current = wanted;
  document.documentElement.lang = wanted;
}

export const locale = () => current;

// The same rule for what does not come from the files of texts: the team, a piece, the engine.
export const spaced = (text) => (language(current).spaced ? glue(String(text)) : String(text));

// A pack's own name: its translation when it has one, else English.
export const packName = (pack) => pack[current]?.name ?? pack.name;

export const has = (key) => Boolean(tables[current]?.[key] ?? tables.en?.[key]);

export const t = (key, params) => format(tables[current]?.[key] ?? tables.en?.[key] ?? key, params);

// A part of the game that not every edition has keeps its texts apart, in web/i18n/<part>/: they join the others
// when it opens.
export async function addTexts(part) {
  await Promise.all([...new Set(['en', current])].map(async (name) => {
    try {
      Object.assign(tables[name] ??= {}, await load(`${part}/${name}`, name));
    } catch (error) {
      if (name === 'en') throw error;
    }
  }));
}

// Plural forms are keys: "name.one" and "name.other", and whichever else a language needs ("name.few").
// Which number takes which is the rule of the language: French counts 0 as one.
export const tn = (key, n, params) => {
  const form = `${key}.${new Intl.PluralRules(current).select(n)}`;
  return t(tables[current]?.[form] ? form : `${key}.other`, { n, ...params });
};
