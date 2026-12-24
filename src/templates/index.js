import fs from 'node:fs';
import { packContent } from '../packs/install.js';

const load = (name) => JSON.parse(fs.readFileSync(new URL(`./${name}.json`, import.meta.url), 'utf8'));
const ROLES = load('roles');
const STARTER = load('starter');
const SHOP = load('shop');

export const SPARE_NAMES = STARTER.spareNames;

export function roles(dataDir, state) {
  const locale = state.company?.locale ?? 'en';
  const fromPacks = packContent(dataDir, state.packs, locale).flatMap((pack) => pack.roles);
  return [...ROLES.map((r) => ({ ...r, title: r.title[locale], keywords: r.keywords })), ...fromPacks];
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
  return [...SHOP.map((item) => ({ ...item, name: item.name[locale] })), ...fromPacks];
}

export function starterCompany(locale, seedOf) {
  const rooms = STARTER.rooms.map((room) => ({ ...room, name: room.name[locale] }));
  const employees = STARTER.employees.map((person, index) => ({
    ...person,
    id: `e${index + 1}`,
    title: ROLES.find((r) => r.id === person.roleId).title[locale],
    look: { seed: seedOf(person.name) },
  }));
  return { rooms, employees };
}
