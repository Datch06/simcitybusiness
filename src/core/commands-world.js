import { GameError, notFound, text } from './errors.js';
import { EXTRA_ROOMS, QUESTS, hireCost, roomSlots } from './progress.js';
import { requireCompany } from './commands-missions.js';
import { DEFAULT_SETTINGS } from './state.js';
import { catalogue, roleFor, roles, SPARE_NAMES, starterCompany } from '../templates/index.js';
import { LOCALES } from '../i18n/index.js';
import { ENGINE_IDS } from '../engines/index.js';
import { MODELS } from '../engines/api/pricing.js';
import { ID } from '../packs/role.js';
import { QUESTIONS } from '../../web/hud/steps.js';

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

export function renameCompany(company, { name }) {
  const state = requireCompany(company);
  const next = text(name, 'name', { max: 60 });
  if (next !== state.company.name) company.emit('company.renamed', { name: next });
}

// What the reception remembers: the questions answered, whether it was sent away, and real work asked for and not started.
function guide(value) {
  if (value === null) return value;
  const { answered, closed, real } = value;
  if (!Array.isArray(answered) || !answered.every((id) => QUESTIONS.includes(id)) || Object.keys(value).length !== 3) {
    throw invalid(`"setup" is { answered, closed, real }, and "answered" lists ${QUESTIONS.join(', ')}.`);
  }
  return { answered: [...new Set(answered)], closed: flag(closed, 'closed'), real: flag(real, 'real') };
}

const SETTING_CHECKS = {
  setup: (v) => guide(v),
  engine: (v) => oneOf(v, ENGINE_IDS, 'engine'),
  locale: (v) => oneOf(v, LOCALES, 'locale'),
  energyMax: (v) => whole(v, 'energyMax', 0, 500),
  concurrency: (v) => whole(v, 'concurrency', 1, 8),
  chiefAnswers: (v) => flag(v, 'chiefAnswers'),
  chiefReviews: (v) => flag(v, 'chiefReviews'),
  sound: (v) => flag(v, 'sound'),
  model: (v) => oneOf(v, MODELS, 'model'),
  dailyBudgetUsd: (v) => dollars(v, 'dailyBudgetUsd'),
  missionBudgetUsd: (v) => dollars(v, 'missionBudgetUsd'),
  skillsOff: (v) => sheetIds(v),
};
// By their shape only: a company that turned off a sheet of another version still opens.
function sheetIds(value) {
  if (!Array.isArray(value) || value.length > 100 || !value.every((id) => typeof id === 'string' && ID.test(id))) {
    throw invalid('"skillsOff" lists the sheets to turn off.');
  }
  return [...new Set(value)];
}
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

export function checkSettings(input) {
  const patch = {};
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(SETTING_CHECKS, key)) {
      throw invalid(`Unknown setting "${key}". Known: locale, ${Object.keys(DEFAULT_SETTINGS).join(', ')}.`);
    }
    patch[key] = SETTING_CHECKS[key](value);
  }
  return patch;
}

export function changeSettings(company, input) {
  const before = requireCompany(company).settings.engine;
  const patch = checkSettings(input);
  company.emit('settings.changed', { patch });
  if (patch.engine !== 'api' || before === 'api') return;
  // Set up for free, a regular task never starts to cost money by itself: the player switches it back on.
  for (const round of company.state.rounds.filter((r) => r.active)) {
    company.emit('round.changed', { id: round.id, patch: { active: false, paused: 'real_work' } });
  }
}

export function hire(company, { roleId, roomId, name }) {
  const state = requireCompany(company);
  const role = exists(roles(company.dir, state), roleId, 'role');
  const room = exists(state.rooms, roomId, 'room');
  if (room.kind === 'boss') throw invalid('Nobody else sits in the boss’s office.');
  if (state.company.level < role.minLevel) throw new GameError('locked_level', `This role opens at level ${role.minLevel}.`, 409);
  const cost = hireCost(state);
  if (state.company.coins < cost) throw new GameError('coins', `Hiring costs ${cost} coins.`, 409);
  return seat(company, { role, room, name: text(name, 'name', { max: 40, required: false }), cost });
}

// Somebody takes a place in a room. The first one in an office leads it.
export function seat(company, { role, room, name, seed, cost = 0 }) {
  const { employees } = company.state;
  const taken = new Set(employees.map((e) => e.name));
  const chosen = name || SPARE_NAMES.find((n) => !taken.has(n)) || `${role.title} ${employees.length + 1}`;
  const id = company.newId('e');
  const isChief = room.kind === 'office' && !employees.some((e) => e.roomId === room.id && e.isChief);
  const look = { seed: seed ?? seedOf(`${chosen}${id}`) };
  company.emit('employee.hired', {
    employee: { id, name: chosen, roleId: role.id, ...(role.packId && { packId: role.packId }), title: role.title, roomId: room.id, isChief, look }, cost,
  });
  return company.state.employees.find((e) => e.id === id);
}

// An office is free: the level is what it takes. A break room or a meeting room is bought.
export function addRoom(company, { name, color: paint, kind = 'office' }) {
  const state = requireCompany(company);
  oneOf(kind, ['office', ...Object.keys(EXTRA_ROOMS)], 'kind');
  const { price = 0, minLevel = 0 } = EXTRA_ROOMS[kind] ?? {};
  if (state.company.level < minLevel) throw new GameError('locked_level', `This room opens at level ${minLevel}.`, 409);
  if (state.company.coins < price) throw new GameError('coins', `This room costs ${price} coins.`, 409);
  return openRoom(company, { name, color: paint, kind }, price);
}

// Called by the game or for a checked pack: the kind and the cost never come from a request.
export function openRoom(company, input, cost = 0) {
  const state = requireCompany(company);
  const slots = roomSlots(state.company.level);
  const used = new Set(state.rooms.map((r) => r.slot));
  const slot = [...Array(slots).keys()].find((n) => !used.has(n));
  if (slot === undefined) throw new GameError('locked_level', 'Level up the company to open a new room slot.', 409);
  const room = {
    id: company.newId('room'), name: text(input.name, 'name', { max: 40 }),
    kind: input.kind, color: color(input.color), slot, ...(input.theme && { theme: input.theme }),
  };
  company.emit('room.added', { room, ...(cost && { cost }) });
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

// Why a regular task cannot run: its role left with a pack, or there is nobody to do it.
export function orphanReason(company, round, all = roles(company.dir, company.state)) {
  const who = company.state.employees.find((e) => e.id === round.employeeId);
  const held = who ?? round;
  if (held.roleId && !roleFor(all, held)) return 'role_gone';
  return who ? null : 'no_one';
}

const refuseOrphan = (company, round) => {
  const reason = orphanReason(company, round);
  if (reason === 'role_gone') throw new GameError(reason, 'Its role came with a pack that is not installed.', 409);
  if (reason) throw new GameError(reason, 'Hire someone for this role first.', 409);
};

const roundDefaults = () => ({ brief: '', days: DAYS.slice(0, 5), at: '09:00', active: true, title: '' });

function emitRound(company, round) {
  company.emit('round.added', { round });
  return company.state.rounds.find((r) => r.id === round.id);
}

export function addRound(company, input) {
  const state = requireCompany(company);
  const fields = roundFields(state, { ...roundDefaults(), employeeId: '', ...input });
  if (fields.active) refuseOrphan(company, fields);
  return emitRound(company, { id: company.newId('round'), ...fields });
}

// A task that comes with a pack arrives paused, even when nobody holds its role yet.
export function addPackRound(company, { title, brief, days, at, roleId }) {
  const state = requireCompany(company);
  const all = roles(company.dir, state);
  const role = exists(all, roleId, 'role');
  const fields = roundFields(state, { title, brief, days, at, active: false });
  const who = state.employees.find((e) => roleFor(all, e) === role);
  return emitRound(company, { id: company.newId('round'), ...fields, employeeId: who?.id ?? null, roleId, packId: role.packId, roleTitle: role.title });
}

export function changeRound(company, id, input) {
  const state = requireCompany(company);
  const round = exists(state.rounds, id, 'round');
  const patch = roundFields(state, input);
  if (patch.active) {
    const next = { ...round, ...patch };
    // The first person hired for the role takes a task that was waiting for one.
    const all = roles(company.dir, state);
    const role = roleFor(all, next);
    const who = state.employees.find((e) => e.id === next.employeeId) ?? state.employees.find((e) => role && roleFor(all, e) === role);
    if (who) next.employeeId = patch.employeeId = who.id;
    refuseOrphan(company, next);
  }
  company.emit('round.changed', { id, patch });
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

// Read only, and for real work only: the demonstration and the page in the browser read nothing of the computer.
export function openFolder(company, input) {
  const state = requireCompany(company);
  if (!company.folders || state.settings.engine !== 'api') throw new GameError('folder_demo', 'Only real work can read a folder.', 409);
  return company.folders.open(text(input.path, 'path', { max: 1000 }));
}

// Always possible, and at once.
export function closeFolder(company, id) {
  requireCompany(company);
  company.folders?.close(id);
}

export function claimQuest(company, id) {
  requireCompany(company);
  // The page's own view: the goal of the day starts over at midnight.
  const { quests, daily } = company.view();
  const quest = id === 'daily' ? daily : exists(quests, id, 'quest');
  if (!quest.done || quest.claimed) throw new GameError('not_claimable', 'This quest has nothing to collect.', 409);
  if (id === 'daily') {
    company.emit('daily.claimed', {});
    return { coins: daily.coins };
  }
  company.emit('quest.claimed', { id });
  return { coins: QUESTS.find((q) => q.id === id).coins };
}
