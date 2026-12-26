import { initialState } from './state.js';
import { deriveEmployees } from './derive.js';
import { levelForXp, newAchievements, newDaily, nextPlot, questProgress, roomLevel, roomSlots, xpForLevel } from './progress.js';
import { missionHandlers } from './reduce-missions.js';
import { worldHandlers } from './reduce-world.js';
import { t } from '../i18n/index.js';

const HANDLERS = { ...worldHandlers, ...missionHandlers };
const JOURNAL_SIZE = 200;

function step(state, event) {
  const handler = HANDLERS[event.type];
  // Written by a later version of the game: whoever opens it must not take it for a damaged journal.
  if (!handler) throw Object.assign(new Error(`Unknown event type "${event.type}" (seq ${event.seq}).`), { code: 'newer_journal' });
  // The player's own day. Journals written before 0.2 do not carry it: their UTC date stands in.
  const date = event.day ?? event.at.slice(0, 10);
  if (state.private.lastDate !== date) {
    if (state.company) state.company.day += 1;
    state.daily = newDaily(date);
  }
  state.private.lastDate = date;

  const note = handler(state, event.data, event);
  state.seq = event.seq;
  if (!state.company) return;

  const { company } = state;
  company.level = levelForXp(company.xp);
  company.xpFrom = xpForLevel(company.level);
  company.xpNext = xpForLevel(company.level + 1);
  Object.assign(company, { slots: roomSlots(company.level), nextPlot: nextPlot(company.level) });
  for (const employee of state.employees) employee.level = levelForXp(employee.xp);
  for (const room of state.rooms) room.level = roomLevel(state.private.roomApprovals[room.id] ?? 0);
  state.quests = state.quests.map((q) => questProgress(q, state.private.stats));
  deriveEmployees(state);
  for (const id of newAchievements(state)) state.achievements.push({ id, at: event.at });
  if (note) {
    const { kind = event.type, params, refs = {} } = note;
    state.journal.push({ at: event.at, kind, text: t(company.locale, `journal.${kind}`, params), refs });
    if (state.journal.length > JOURNAL_SIZE) state.journal.splice(0, state.journal.length - JOURNAL_SIZE);
  }
}

// For a journal that lost lines: what speaks of something that is gone is left out as well.
export function replayWhatHolds(events) {
  let state = initialState();
  const kept = events.filter((event) => {
    if (!HANDLERS[event.type]) return false;
    try {
      state = apply(state, event);
      return true;
    } catch {
      return false;
    }
  });
  return { state, kept };
}

export function apply(state, event) {
  const next = structuredClone(state);
  step(next, event);
  return next;
}

export function replay(events, from = initialState()) {
  const state = structuredClone(from);
  for (const event of events) if (event.seq > state.seq) step(state, event);
  return state;
}
