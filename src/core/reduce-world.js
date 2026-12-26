import { QUESTS, START_TRUST } from './progress.js';

const byId = (list, id) => list.find((item) => item.id === id);
const without = (list, id) => list.filter((item) => item.id !== id);

const newEmployee = (data) => ({
  isChief: false, ...data, xp: 0, level: 0, trust: START_TRUST, status: 'idle', missionId: null, activity: '',
});

export const worldHandlers = {
  'company.created'(state, { name, locale, rooms, employees, settings }, event) {
    state.company = { name, locale, createdAt: event.at, level: 0, xp: 0, xpNext: 50, coins: 0, day: 1 };
    Object.assign(state.settings, settings);
    state.energy.max = state.settings.energyMax;
    state.rooms = rooms.map((room) => ({ ...room, level: 1 }));
    state.employees = employees.map(newEmployee);
    return { params: { name } };
  },

  // The first name is kept, to be taken back.
  'company.renamed'(state, { name }) {
    state.company.firstName ??= state.company.name;
    state.company.name = name;
  },

  'settings.changed'(state, { patch }) {
    const { locale, ...settings } = patch;
    if (settings.engine) state.pause = null;
    Object.assign(state.settings, settings);
    if (locale) state.company.locale = locale;
    state.energy.max = state.settings.energyMax;
  },

  'room.added'(state, { room, cost = 0 }) {
    state.rooms.push({ ...room, level: 1 });
    state.company.coins -= cost;
    if (room.kind === 'office') state.private.stats.offices += 1;
    if (room.kind === 'lounge') state.private.stats.lounges += 1;
    return { params: { name: room.name } };
  },
  'room.renamed'(state, { id, name }) {
    byId(state.rooms, id).name = name;
  },

  'employee.hired'(state, { employee, cost }) {
    state.employees.push(newEmployee(employee));
    state.company.coins -= cost;
    // The team of a pack comes for free: it is not somebody the player chose and paid for.
    if (cost) state.private.stats.hires += 1;
    return { params: { name: employee.name }, refs: { employeeId: employee.id } };
  },
  'employee.moved'(state, { id, roomId }) {
    Object.assign(byId(state.employees, id), { roomId, isChief: false });
  },
  'employee.renamed'(state, { id, name }) {
    byId(state.employees, id).name = name;
  },
  'employee.left'(state, { id }) {
    const { name } = byId(state.employees, id);
    state.employees = without(state.employees, id);
    return { params: { name }, refs: { employeeId: id } };
  },

  'rule.added'(state, { rule }, event) {
    state.rules.push({ ...rule, createdAt: event.at, uses: 0 });
    state.private.stats.rules += 1;
    return { refs: { ruleId: rule.id } };
  },
  'rule.removed'(state, { id }) {
    state.rules = without(state.rules, id);
  },
  'rule.used'(state, { id }) {
    byId(state.rules, id).uses += 1;
  },

  // "since": a task never runs for a time that had passed when it was set up or switched back on.
  'round.added'(state, { round }, event) {
    state.rounds.push({ ...round, lastRunAt: null, since: event.at });
  },
  'round.changed'(state, { id, patch }, event) {
    const round = byId(state.rounds, id);
    const rescheduled = (patch.active === true && !round.active) || 'at' in patch || 'days' in patch;
    Object.assign(round, patch);
    if (rescheduled) round.since = event.at;
    if (patch.active) round.paused = null;
    if (patch.paused) return { kind: 'round.paused', params: { title: round.title }, refs: { roundId: id } };
    return undefined;
  },
  'round.ran'(state, { id }, event) {
    byId(state.rounds, id).lastRunAt = event.at;
  },
  'round.removed'(state, { id }) {
    state.rounds = without(state.rounds, id);
  },

  'decor.bought'(state, { decor, price }) {
    state.decor.push(decor);
    state.company.coins -= price;
    state.private.stats.decor += 1;
    return { refs: { decorId: decor.id, roomId: decor.roomId } };
  },
  'decor.moved'(state, { id, ...place }) {
    Object.assign(byId(state.decor, id), place);
  },

  'pack.installed'(state, { pack }) {
    if (!byId(state.packs, pack.id)) state.private.stats.packs += 1;
    state.packs = [...without(state.packs, pack.id), pack];
    return { params: { name: pack.id } };
  },
  // Whoever was hired for a role of this pack stays tied to it, even when hired before that was written down.
  'pack.removed'(state, { id, roleIds = [] }) {
    state.packs = without(state.packs, id);
    for (const held of [...state.employees, ...state.rounds]) {
      if (held.packId === undefined && roleIds.includes(held.roleId)) held.packId = id;
    }
    return { params: { name: id } };
  },

  'quest.claimed'(state, { id }) {
    byId(state.quests, id).claimed = true;
    state.company.coins += QUESTS.find((q) => q.id === id).coins;
    return {};
  },
  'daily.claimed'(state) {
    state.daily.claimed = true;
    state.company.coins += state.daily.coins;
    return {};
  },
};
