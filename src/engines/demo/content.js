// The words of the simulated team: <code>.json, and English wherever a language says nothing.
import { readTexts } from '../../i18n/index.js';
import { language } from '../../../web/languages.js';

const isGroup = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
// Groups of texts are completed one by one. A list is taken whole: half of one would mix two languages.
const over = (base, own = {}) => Object.fromEntries(Object.entries(base).map(([key, value]) =>
  [key, isGroup(value) ? over(value, own[key]) : own[key] ?? value]));

const texts = (code) => readTexts(new URL(`./${code}.json`, import.meta.url));

export const contentOf = (locale) => over(texts('en'), texts(language(locale).code) ?? {});
