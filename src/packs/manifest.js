import { GameError } from '../core/errors.js';
import { isDevice } from '../core/names.js';
import { TRANSLATIONS } from '../../web/languages.js';
import { ID } from './role.js';

export const KINDS = ['roles', 'rooms', 'decor', 'rounds', 'samples'];
// Lists of files inside the pack, each one with its translations next to it.
const FILES = ['roles', 'samples'];
// What the scene can furnish a room of a pack with.
export const THEMES = ['kitchen', 'workshop', 'counter', 'studio'];
const HEAD = ['id', 'version', 'name', 'author', 'license', 'kinds'];
const OPTIONAL = ['about'];
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const string = (max) => (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const match = (re) => (v) => typeof v === 'string' && re.test(v);
const id = match(ID);
const optional = (valid) => (v) => v === undefined || valid(v);
const about = string(200);

const SHAPES = {
  rooms: { id, name: string(40), kind: (v) => ['office', 'meeting', 'lounge'].includes(v), color: match(/^#[0-9a-fA-F]{6}$/), theme: optional((v) => THEMES.includes(v)) },
  decor: { itemId: id, name: string(40), price: (v) => Number.isInteger(v) && v >= 1 && v <= 10000 },
  rounds: {
    id, title: string(140), brief: string(2000), roleId: id,
    days: (v) => Array.isArray(v) && v.length > 0 && new Set(v).size === v.length && v.every((d) => DAYS.includes(d)),
    at: match(/^([01]\d|2[0-3]):[0-5]\d$/),
  },
};
const filePath = match(/^(?:[a-z0-9][\w-]*\/)*[a-z0-9][\w.-]*\.md$/i);

const bad = (message) => new GameError('invalid_pack', `pack.json: ${message}`);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function checkFields(value, shape, where) {
  if (!isObject(value)) throw bad(`${where} is an object.`);
  for (const key of Object.keys(value)) if (!Object.hasOwn(shape, key)) throw bad(`unknown key "${key}" in ${where}.`);
  for (const [key, valid] of Object.entries(shape)) if (!valid(value[key])) throw bad(`"${key}" is missing or wrong in ${where}.`);
}

export function validateManifest(manifest) {
  if (!isObject(manifest)) throw bad('the file holds one object.');
  const unknown = Object.keys(manifest).filter((k) => !HEAD.includes(k) && !OPTIONAL.includes(k) && !KINDS.includes(k) && !TRANSLATIONS.includes(k));
  if (unknown.length) throw bad(`unknown key "${unknown[0]}".`);
  checkFields(Object.fromEntries(HEAD.map((k) => [k, manifest[k]])), {
    // The id of a pack names its folder.
    id: (v) => id(v) && !isDevice(v), version: match(/^\d+\.\d+\.\d+$/), name: string(60), author: string(80), license: string(40),
    kinds: (v) => Array.isArray(v) && v.length > 0 && v.every((k) => KINDS.includes(k)),
  }, 'the manifest');
  if (!optional(about)(manifest.about)) throw bad('"about" is a sentence of 200 characters at most.');
  for (const kind of KINDS) {
    const list = manifest[kind];
    if (manifest.kinds.includes(kind) !== (list !== undefined)) throw bad(`"kinds" and the "${kind}" list do not agree.`);
    if (list === undefined) continue;
    if (!Array.isArray(list) || !list.length || list.length > 50) throw bad(`"${kind}" is a list of 1 to 50 entries.`);
    if (FILES.includes(kind)) {
      if (!list.every(filePath)) throw bad(`"${kind}" holds relative paths of .md files inside the pack.`);
    } else list.forEach((entry, i) => checkFields(entry, SHAPES[kind], `${kind}[${i}]`));
  }
  for (const locale of TRANSLATIONS) if (manifest[locale] !== undefined) checkTranslation(manifest, locale);
  return manifest;
}

// A translation only renames what the manifest already holds. Whatever it leaves out stays in English.
function checkTranslation(manifest, locale) {
  const block = manifest[locale];
  if (!isObject(block)) throw bad(`"${locale}" is an object.`);
  for (const [key, value] of Object.entries(block)) {
    if (key === 'name') {
      if (!string(60)(value)) throw bad(`"${locale}.name" is missing or wrong.`);
      continue;
    }
    if (key === 'about') {
      if (!about(value)) throw bad(`"${locale}.about" is missing or wrong.`);
      continue;
    }
    if (!['rooms', 'decor', 'rounds'].includes(key) || !isObject(value)) throw bad(`unknown key "${key}" in "${locale}".`);
    const known = new Set((manifest[key] ?? []).map((entry) => entry.id ?? entry.itemId));
    for (const [entry, words] of Object.entries(value)) {
      const where = `${locale}.${key}.${entry}`;
      if (!known.has(entry)) throw bad(`"${where}" translates nothing.`);
      if (key === 'rounds') checkFields(words, { title: SHAPES.rounds.title, brief: SHAPES.rounds.brief }, where);
      else if (!SHAPES[key].name(words)) throw bad(`"${where}" is missing or wrong.`);
    }
  }
}
