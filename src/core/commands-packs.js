// Installing and removing packs, and what a pack may add to the office: its rooms with their team, and regular tasks.
import { GameError, text } from './errors.js';
import { officeSlots } from './progress.js';
import { requireCompany } from './commands-missions.js';
import { addPackRound, openRoom, orphanReason, seat, seedOf } from './commands-world.js';
import { checkPack, installPack, readPack, removePack } from '../packs/install.js';
import { packRole, packRooms, packRounds, packSample, packWords } from '../packs/locale.js';
import { roles } from '../templates/index.js';

const sourceOf = (input) => text(input.path, 'path', { max: 1000 });
const ticked = (value, name) => {
  if (value !== undefined && typeof value !== 'boolean') throw new GameError('invalid', `"${name}" is true or false.`);
  return value === true;
};

// What is already there is not added twice when a pack is installed again.
// It may have been added in the other language, so both names are compared.
const fresh = (read, manifest, locale, isThere) => read(manifest, locale)
  .filter((entry, i) => !['en', 'fr'].some((other) => isThere(read(manifest, other)[i])));
const newRooms = (state, manifest) => fresh(packRooms, manifest, state.company.locale,
  (r) => state.rooms.some((have) => have.name === r.name));
const newRounds = (state, manifest) => fresh(packRounds, manifest, state.company.locale,
  (r) => state.rounds.some((have) => have.roleId === r.roleId && have.title === r.title));

const office = (state, manifest) => {
  const needed = newRooms(state, manifest).length;
  return { needed, ...officeSlots(state.company.level, state.rooms, needed) };
};

// The same face on the card of the pack and in the office.
const faceOf = (packId, roleId) => seedOf(`${packId}:${roleId}`);

// An example as the player may read it: nothing says which one hides a mistake.
const shown = ({ id, roleId, title, brief, summary, file, body }) => ({ id, roleId, title, brief, summary, file, body });

// A pack on one card: who comes, what they do, what their finished work looks like.
export function packCard({ state }, { manifest, roles: team, samples }) {
  const { locale } = state.company;
  const [room] = packRooms(manifest, locale).filter((r) => r.kind === 'office');
  return {
    ...packWords(manifest, locale),
    room: room ? { name: room.name, color: room.color } : null,
    team: team.map((role) => {
      const { id, title, description, person = '' } = packRole(role, locale);
      return { id, title, description, person, look: { seed: faceOf(manifest.id, id) } };
    }),
    samples: samples.map((s) => shown(packSample(s, locale))),
    office: office(state, manifest),
  };
}

export function inspectPack(company, input) {
  const { samples, ...report } = checkPack(sourceOf(input));
  report.samples = samples.map((s) => ({ ...shown(s), ...(s.fr && { fr: shown(packSample(s, 'fr')) }) }));
  const { state } = company;
  if (report.ok && state.company) {
    report.office = office(state, report.manifest);
    report.newRounds = newRounds(state, report.manifest).length;
  }
  return report;
}

export function addPack(company, input) {
  const state = requireCompany(company);
  const source = sourceOf(input);
  const openRooms = ticked(input.openRooms, 'openRooms');
  const addRounds = ticked(input.addRounds, 'addRounds');
  if (openRooms) {
    // Checked before anything is written: all that was ticked happens, or nothing does.
    const report = checkPack(source);
    const needed = report.ok ? newRooms(state, report.manifest).length : 0;
    const { free, nextLevel } = officeSlots(state.company.level, state.rooms, needed);
    if (free < needed) throw new GameError('locked_level', `Not enough room: it opens at level ${nextLevel}.`, 409);
  }
  const pack = installPack(source, company.dir);
  company.emit('pack.installed', { pack });
  const { manifest, roles: team } = readPack(company.dir, pack.id);
  const opened = openRooms ? newRooms(company.state, manifest).map((room) => openRoom(company, room)) : [];
  const home = opened.find((r) => r.kind === 'office');
  if (home) moveIn(company, pack.id, team, home);
  if (addRounds) for (const round of newRounds(company.state, manifest)) addPackRound(company, round);
  refreshRounds(company);
  return { ...pack, roomId: home?.id ?? null };
}

// The team comes with its office, one person per role, for free. A role somebody already holds is not doubled.
function moveIn(company, packId, team, room) {
  for (const role of team.map((r) => packRole(r, company.state.company.locale))) {
    const { employees } = company.state;
    if (employees.some((e) => e.roleId === role.id)) continue;
    const name = employees.some((e) => e.name === role.person) ? '' : role.person;
    seat(company, { role, room, name, seed: faceOf(packId, role.id) });
  }
}

export function dropPack(company, id) {
  const state = requireCompany(company);
  if (!state.packs.some((p) => p.id === id)) throw new GameError('not_found', `No pack "${id}".`, 404);
  removePack(company.dir, id);
  company.emit('pack.removed', { id });
  refreshRounds(company);
}

// A task whose role is gone is paused and says why. It loses that mark when the role comes back.
function refreshRounds(company) {
  const known = new Set(roles(company.dir, company.state).map((r) => r.id));
  for (const round of company.state.rounds) {
    const gone = orphanReason(company, round, known) === 'role_gone';
    if (gone && round.paused !== 'role_gone') {
      company.emit('round.changed', { id: round.id, patch: { active: false, paused: 'role_gone' } });
    } else if (!gone && round.paused === 'role_gone') company.emit('round.changed', { id: round.id, patch: { paused: null } });
  }
}
