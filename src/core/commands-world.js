import { GameError, notFound, text } from './errors.js';
import { HIRE_COST, QUESTS, roomSlots } from './progress.js';
import { requireCompany } from './commands-missions.js';
import { DEFAULT_SETTINGS } from './state.js';
import { catalogue, roles, SPARE_NAMES, starterCompany } from '../templates/index.js';
import { checkPack, installPack, removePack } from '../packs/install.js';
import { LOCALES } from '../i18n/index.js';
import { ENGINE_IDS } from '../engines/index.js';
import { MODELS } from '../engines/api/pricing.js';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export const seedOf = (value) => [...value].reduce((h, c) => Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0, 2166136261);

const invalid = (message) => new GameError('invalid', message);
const oneOf = (value, list, name) => {
  if (!list.includes(value)) throw invalid(`"${name}" is one of ${list.join(', ')}.`);
  return value;
};
const exists = (list, id, what) => {
  const item = list.find((x) => x.id === id);
  if (!item) throw notFound(what, id);
  return item;
};
const color = (value) => {
  if (!/^#[0-9a-fA-F]{6}$/.test(value ?? '')) throw invalid('"color" looks like #4f86c6.');
  return value;
};

export function foundCompany(company, { name, locale = 'en', template = 'starter' }) {
  if (company.state.company) throw new GameError('exists', 'The company already exists.', 409);
  oneOf(template, ['starter'], 'template');
  oneOf(locale, LOCALES, 'locale');
  company.emit('company.created', {
    name: text(name, 'name', { max: 60 }), locale, settings: {}, ...starterCompany(locale, seedOf),
  });
}

const SETTING_CHECKS = {
  engine: (v) => oneOf(v, ENGINE_IDS, 'engine'),
  locale: (v) => oneOf(v, LOCALES, 'locale'),
  energyMax: (v) => whole(v, 'energyMax', 0, 500),
  concurrency: (v) => whole(v, 'concurrency', 1, 8),
  chiefAnswers: (v) => flag(v, 'chiefAnswers'),
  sound: (v) => flag(v, 'sound'),
  model: (v) => oneOf(v, MODELS, 'model'),
  dailyBudgetUsd: (v) => dollars(v, 'dailyBudgetUsd'),
  missionBudgetUsd: (v) => dollars(v, 'missionBudgetUsd'),
};
function dollars(value, name) {
  if (typeof value !== 'number' || !(value >= 0 && value <= 1000)) throw invalid(`"${name}" is an amount from 0 to 1000.`);
  return value;
}
function whole(value, name, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) throw invalid(`"${name}" is a whole number from ${min} to ${max}.`);
  return value;
}
function flag(value, name) {
  if (typeof value !== 'boolean') throw invalid(`"${name}" is true or false.`);
  return value;
}

export function changeSettings(company, input) {
  requireCompany(company);
  const patch = {};
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(SETTING_CHECKS, key)) {
      throw invalid(`Unknown setting "${key}". Known: locale, ${Object.keys(DEFAULT_SETTINGS).join(', ')}.`);
    }
    patch[key] = SETTING_CHECKS[key](value);
  }
  company.emit('settings.changed', { patch });
}

export function hire(company, { roleId, roomId, name }) {
  const state = requireCompany(company);
  const role = exists(roles(company.dir, state), roleId, 'role');
  const room = exists(state.rooms, roomId, 'room');
  if (room.kind === 'boss') throw invalid('Nobody else sits in the boss’s office.');
  if (state.company.level < role.minLevel) throw new GameError('locked_level', `This role opens at level ${role.minLevel}.`, 409);
  if (state.company.coins < HIRE_COST) throw new GameError('coins', `Hiring costs ${HIRE_COST} coins.`, 409);
  const taken = new Set(state.employees.map((e) => e.name));
  const chosen = text(name, 'name', { max: 40, required: false })
    || SPARE_NAMES.find((n) => !taken.has(n)) || `${role.title} ${state.employees.length + 1}`;
  const id = company.newId('e');
  const isChief = room.kind === 'office' && !state.employees.some((e) => e.roomId === roomId && e.isChief);
  const employee = { id, name: chosen, roleId, title: role.title, roomId, isChief, look: { seed: seedOf(`${chosen}${id}`) } };
  company.emit('employee.hired', { employee, cost: HIRE_COST });
  return company.state.employees.find((e) => e.id === id);
}

export function addRoom(company, input) {
  const state = requireCompany(company);
  const slots = roomSlots(state.company.level);
  const used = new Set(state.rooms.map((r) => r.slot));
  const slot = [...Array(slots).keys()].find((n) => !used.has(n));
  if (slot === undefined) throw new GameError('locked_level', 'Level up the company to open a new room slot.', 409);
  const room = {
    id: company.newId('room'), name: text(input.name, 'name', { max: 40 }),
    kind: 'office', color: color(input.color), slot,
  };
  company.emit('room.added', { room });
  return company.state.rooms.find((r) => r.id === room.id);
}

export function addRule(company, input) {
  const state = requireCompany(company);
  if (input.roomId) exists(state.rooms, input.roomId, 'room');
  const rule = { id: company.newId('rule'), text: text(input.text, 'text', { max: 2000 }), roomId: input.roomId || null };
  company.emit('rule.added', { rule });
  return company.state.rules.find((r) => r.id === rule.id);
}

export function removeRule(company, id) {
  exists(requireCompany(company).rules, id, 'rule');
  company.emit('rule.removed', { id });
}

function roundFields(state, input) {
  const out = {};
  if ('title' in input) out.title = text(input.title, 'title', { max: 140 });
  if ('brief' in input) out.brief = text(input.brief, 'brief', { max: 8000, required: false });
  if ('employeeId' in input) out.employeeId = exists(state.employees, input.employeeId, 'employee').id;
  if ('days' in input) {
    if (!Array.isArray(input.days)) throw invalid('"days" is a list such as ["mon","thu"].');
    out.days = input.days.map((d) => oneOf(d, DAYS, 'days'));
  }
  if ('at' in input) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.at)) throw invalid('"at" looks like 09:00.');
    out.at = input.at;
  }
  if ('active' in input) out.active = flag(input.active, 'active');
  return out;
}

export function addRound(company, input) {
  const state = requireCompany(company);
  const fields = roundFields(state, { brief: '', days: DAYS.slice(0, 5), at: '09:00', active: true, title: '', employeeId: '', ...input });
  const round = { id: company.newId('round'), ...fields };
  company.emit('round.added', { round });
  return company.state.rounds.find((r) => r.id === round.id);
}

export function changeRound(company, id, input) {
  const state = requireCompany(company);
  exists(state.rounds, id, 'round');
  company.emit('round.changed', { id, patch: roundFields(state, input) });
}

export function removeRound(company, id) {
  exists(requireCompany(company).rounds, id, 'round');
  company.emit('round.removed', { id });
}

export function shop(company) {
  const state = requireCompany(company);
  return catalogue(company.dir, state).map((item) => ({ ...item, unlocked: state.company.level >= item.minLevel }));
}

export function buy(company, { itemId, roomId, x = 0, z = 0, r = 0 }) {
  const state = requireCompany(company);
  const item = shop(company).find((i) => i.itemId === itemId);
  if (!item) throw notFound('item', itemId);
  exists(state.rooms, roomId, 'room');
  if (![x, z, r].every((n) => Number.isFinite(n) && Math.abs(n) <= 1000)) throw invalid('"x", "z" and "r" are numbers.');
  if (!item.unlocked) throw new GameError('locked_level', `This item opens at level ${item.minLevel}.`, 409);
  if (state.company.coins < item.price) throw new GameError('coins', `This item costs ${item.price} coins.`, 409);
  const decor = { id: company.newId('decor'), itemId, roomId, x, z, r };
  company.emit('decor.bought', { decor, price: item.price });
  return decor;
}

export function claimQuest(company, id) {
  const quest = exists(requireCompany(company).quests, id, 'quest');
  if (!quest.done || quest.claimed) throw new GameError('not_claimable', 'This quest has nothing to collect.', 409);
  company.emit('quest.claimed', { id });
  return { coins: QUESTS.find((q) => q.id === id).coins };
}

export const inspectPack = (company, { path: source }) => checkPack(text(source, 'path', { max: 1000 }));

export function addPack(company, { path: source }) {
  requireCompany(company);
  const pack = installPack(text(source, 'path', { max: 1000 }), company.dir);
  company.emit('pack.installed', { pack });
  return pack;
}

export function dropPack(company, id) {
  exists(requireCompany(company).packs, id, 'pack');
  removePack(company.dir, id);
  company.emit('pack.removed', { id });
}
