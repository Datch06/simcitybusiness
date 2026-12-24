import fs from 'node:fs';
import { packContent } from '../packs/install.js';
import { readTexts } from '../i18n/index.js';
import { CODES, language } from '../../web/languages.js';

const load = (name) => JSON.parse(fs.readFileSync(new URL(`./${name}.json`, import.meta.url), 'utf8'));
const ROLES = load('roles');
const STARTER = load('starter');
const SHOP = load('shop');

export const SPARE_NAMES = STARTER.spareNames;

// What the game calls its trades, rooms and decorations, in each language: i18n/<code>.json.
const texts = (code) => readTexts(new URL(`./i18n/${language(code).code}.json`, import.meta.url));
const nameOf = (kind, id, locale) => texts(locale)?.[kind]?.[id] ?? texts('en')[kind][id];
const titleOf = (id, locale) => texts(locale)?.roles?.[id]?.title ?? texts('en').roles[id].title;
// A request is understood whichever language it is written in.
const keywordsOf = (id) => [...new Set(CODES.flatMap((code) => texts(code)?.roles?.[id]?.keywords ?? []))];

export function roles(dataDir, state) {
  const locale = state.company?.locale ?? 'en';
  const fromPacks = packContent(dataDir, state.packs, locale).flatMap((pack) => pack.roles);
  return [...ROLES.map((r) => ({ ...r, title: titleOf(r.id, locale), keywords: keywordsOf(r.id) })), ...fromPacks];
}

// The role somebody was hired for. An id alone is not enough: a pack that left can be followed by another one
// that uses the same id, with other instructions and other tools. People hired before packs were written
// down on them have no "packId".
export const roleFor = (all, { roleId, packId }) =>
  all.find((r) => r.id === roleId && (packId === undefined || r.packId === packId)) ?? null;

export const searchesWeb = (role) => Boolean(role?.tools?.includes('web'));

export const gameRole = (id) => ROLES.some((r) => r.id === id);

export function catalogue(dataDir, state) {
  const locale = state.company?.locale ?? 'en';
  const fromPacks = packContent(dataDir, state.packs, locale).flatMap((pack) => pack.decor);
  return [...SHOP.map((item) => ({ ...item, name: nameOf('shop', item.itemId, locale) })), ...fromPacks];
}

export function starterCompany(locale, seedOf) {
  const rooms = STARTER.rooms.map((room) => ({ ...room, name: nameOf('rooms', room.id, locale) }));
  const employees = STARTER.employees.map((person, index) => ({
    ...person,
    id: `e${index + 1}`,
    title: titleOf(person.roleId, locale),
    look: { seed: seedOf(person.name) },
  }));
  return { rooms, employees };
}
