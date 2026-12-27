// Pure reading of the state: no DOM here, so that it can be tested.
import { language } from '../languages.js';
import { format } from './i18n.js';

const byId = (list, id) => list.find((item) => item.id === id) ?? null;

export const chiefOfRoom = (state, roomId) => state.employees.find((e) => e.isChief && e.roomId === roomId) ?? null;

function item(state, type, data, at) {
  const mission = byId(state.missions, data.missionId);
  const employee = byId(state.employees, data.employeeId);
  const roomId = employee?.roomId ?? mission?.roomId;
  const chief = chiefOfRoom(state, roomId) ?? employee;
  return { key: `${type}:${data.id}`, type, data, at, mission, employee, chief, room: byId(state.rooms, roomId) };
}

// What is waiting for the boss, oldest first. Questions still with a chief do not show.
export function waiting(state) {
  if (!state?.company) return [];
  const questions = state.questions
    .filter((q) => !q.answer && q.level === 'boss' && byId(state.missions, q.missionId)?.status === 'question')
    .map((q) => item(state, 'question', q, q.askedAt));
  const deliveries = state.deliveries
    .filter((d) => {
      const mission = byId(state.missions, d.missionId);
      return !d.decision && mission?.status === 'review' && mission.deliveryId === d.id;
    })
    .map((d) => item(state, 'delivery', d, d.submittedAt));
  // A job that stopped before the end, and that only the boss can put back on its way.
  const troubles = state.missions.filter((m) => m.status === 'failed' && m.needsYou)
    .map((m) => item(state, 'trouble', { id: m.id, missionId: m.id, employeeId: m.employeeId }, m.closedAt));
  return [...questions, ...deliveries, ...troubles].sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

// Real work given earlier, while the demonstration is on or something stops all of it.
const asleep = (state, m) => m.engine === 'api' && (state.settings?.engine !== 'api' || Boolean(state.pause));
export const onHold = (state) => state.missions.filter((m) => m.status === 'queued' && asleep(state, m));

// Jobs that have not started, each with the reason: a new job must never seem to vanish.
export function notStarted(state) {
  const busy = (m, other) => other.id !== m.id && other.employeeId === m.employeeId
    && (['working', 'question', 'review'].includes(other.status) || (other.status === 'queued' && other.startedAt && !asleep(state, other)));
  const spent = state.energy.used >= state.energy.max;
  // Stopped by something bigger than one job: the notice at the top speaks for all of them.
  const told = (m) => state.pause && asleep(state, m) && state.settings.engine === 'api';
  return state.missions.filter((m) => m.status === 'queued' && (!m.startedAt || asleep(state, m)) && !told(m)).map((mission) => {
    if (asleep(state, mission)) return { mission, employee: byId(state.employees, mission.employeeId), blocker: null, why: 'real' };
    const blocker = state.missions.find((other) => busy(mission, other)) ?? null;
    const why = spent ? 'tomorrow' : !blocker ? 'seat' : ['question', 'review'].includes(blocker.status) ? 'you' : 'other';
    return { mission, employee: byId(state.employees, mission.employeeId), blocker, why };
  });
}

// The card in front of the boss stays there while it is pending. "Later" sends one to the back.
export function currentItem(items, key, later = []) {
  const kept = items.find((i) => i.key === key);
  if (kept) return kept;
  const rank = (i) => later.indexOf(i.key);
  return [...items].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

// The note given on the version before this one, if this piece is coming back.
export const previousVersion = (state, delivery) => state.deliveries
  .filter((d) => d.missionId === delivery.missionId && d.decision === 'fix' && d.version < delivery.version)
  .sort((a, b) => b.version - a.version)[0] ?? null;

export const previousNote = (state, delivery) => previousVersion(state, delivery)?.note ?? null;

export function personStatus(state, employee, now = Date.now()) {
  const mine = state.missions.filter((m) => m.employeeId === employee.id);
  const first = (status) => mine.find((m) => m.status === status);
  const working = first('working');
  if (working) {
    const minutes = Math.max(0, Math.floor((now - Date.parse(working.startedAt)) / 60000));
    return { kind: 'working', mission: working, minutes };
  }
  const asking = first('question');
  if (asking) {
    const open = state.questions.find((q) => q.missionId === asking.id && !q.answer);
    return { kind: open?.level === 'chief' ? 'askingChief' : 'forYou', mission: asking };
  }
  const review = first('review');
  if (review) return { kind: 'forYou', mission: review };
  const queued = first('queued');
  if (queued) {
    if (asleep(state, queued)) return { kind: 'onHold', mission: queued };
    const out = state.energy.used >= state.energy.max && !queued.startedAt;
    return { kind: out ? 'noEnergy' : 'waitingTurn', mission: queued };
  }
  const last = mine.at(-1);
  if (last?.status === 'failed') return { kind: 'stuck', mission: last };
  return { kind: 'free', mission: null };
}

// All that was approved, the latest first.
export const approvedWork = (state) => state.deliveries.filter((d) => d.decision === 'approve')
  .sort((a, b) => String(b.decidedAt).localeCompare(String(a.decidedAt)));

export const pastMissions = (state, employeeId, currentId, limit = 3) => state.missions
  .filter((m) => m.employeeId === employeeId && m.id !== currentId)
  .slice(-limit)
  .reverse();

// Goals that need a free plot of land, and the level of the rooms that open later.
const NEEDS_PLOT = { 'new-office': 0, 'first-pack': 0, 'break-room': 4, 'offices-2': 0 };

export const freePlots = (state) => state.company.slots - state.rooms.length;

// The level a goal waits for, or 0 when it can be reached now.
function waitsFor(state, id) {
  if (!(id in NEEDS_PLOT)) return 0;
  const { level, nextPlot } = state.company;
  const opens = Math.max(NEEDS_PLOT[id], freePlots(state) > 0 ? 0 : nextPlot ?? Infinity);
  return opens > level ? opens : 0;
}

// The one goal to show: a reward to collect first, then the next step, then the goal of the day.
// A step the company is too small for waits behind the goal of the day.
export function currentGoal(state) {
  const daily = { ...state.daily, id: 'daily' };
  const ready = [...state.quests, daily].find((q) => q.done && !q.claimed);
  if (ready) return { ...ready, kind: 'collect' };
  const steps = state.quests.filter((q) => !q.done)
    .map((q) => ({ ...q, locked: waitsFor(state, q.id) }));
  const next = [...steps.filter((q) => !q.locked), ...(daily.done ? [] : [daily]), ...steps.filter((q) => q.locked)][0];
  return next ? { ...next, kind: 'next' } : { id: 'tomorrow', kind: 'rest', coins: state.daily.coins };
}

// Ideas not used yet come first, for different people when that is possible, and for whoever has not worked yet.
// Each day starts further down the list.
export function pickIdeas(ideas, missions, day = 1, { count = 3, isNew = () => false } = {}) {
  const used = (idea) => missions.filter((m) => m.title === idea.title).length;
  const start = ((day - 1) * count) % (ideas.length || 1);
  const sorted = [...ideas.slice(start), ...ideas.slice(0, start)]
    .map((idea, i) => ({ idea, i, used: used(idea) }))
    .sort((a, b) => a.used - b.used || isNew(b.idea) - isNew(a.idea) || a.i - b.i);
  const least = sorted.filter((x) => x.used === sorted[0].used);
  const other = least.filter((x, i) => x.idea.roleId && least.findIndex((y) => y.idea.roleId === x.idea.roleId) !== i);
  return [...least.filter((x) => !other.includes(x)), ...other, ...sorted.slice(least.length)].slice(0, count).map((x) => x.idea);
}

// Whoever holds this role and has the least to do.
export function whoFor(state, roleId) {
  const load = (e) => state.missions.filter((m) => m.employeeId === e.id && !['approved', 'dropped', 'failed'].includes(m.status)).length;
  return state.employees.filter((e) => e.roleId === roleId).sort((a, b) => load(a) - load(b))[0] ?? null;
}

// Back after at least one night and nothing done yet today: what was approved the last time.
export function lastVisit(state, now = new Date()) {
  const days = state.missions.map((m) => m.closedAt ?? m.createdAt).filter(Boolean).map((at) => new Date(at).toDateString());
  const last = days.at(-1);
  if (!last || days.includes(now.toDateString())) return null;
  return { approved: state.missions.filter((m) => m.status === 'approved' && new Date(m.closedAt).toDateString() === last).length };
}

export function levelProgress({ xp, xpFrom, xpNext }) {
  const span = xpNext - xpFrom;
  return span > 0 ? Math.min(1, Math.max(0, (xp - xpFrom) / span)) : 0;
}

// The files that may go with a job. The game checks them again: src/core/attach.js.
export const ATTACH = { files: 5, bytes: 200 * 1024, types: ['.txt', '.md', '.csv', '.json', '.html'] };

// Why a file cannot join the ones already there, known before it is read: an error code, or null.
export function attachRefusal({ name, size }, already) {
  if (already >= ATTACH.files) return 'file_count';
  if (name.startsWith('.')) return 'file_name';
  if (!ATTACH.types.some((type) => name.toLowerCase().endsWith(type))) return 'file_type';
  return size > ATTACH.bytes ? 'file_size' : null;
}

// Spreadsheets often save in the older Windows alphabet. -> the text, or null when it is not one.
export function decodeText(bytes) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes);
  }
  return text.includes('\0') ? null : text;
}

// Work that is right the first time pays 15 points. Rounded up: a promise the game can keep.
export const approvalsLeft = ({ xp, xpNext }) => Math.max(1, Math.ceil((xpNext - xp) / 15));

// The finest thing within reach, and the next one to save for. Things already owned are not offered again.
export function wishes(state, items, { hireCost, extraRooms = [] }) {
  const { coins, level } = state.company;
  const owned = new Set(state.decor.map((d) => d.itemId));
  const land = freePlots(state) > 0;
  const all = [
    { kind: 'hire', price: hireCost, minLevel: 0 },
    ...extraRooms.filter((r) => land && !state.rooms.some((have) => have.kind === r.kind)),
    ...items.filter((i) => !owned.has(i.itemId)).map((item) => ({ kind: 'decor', item, price: item.price, minLevel: item.minLevel })),
  ].sort((a, b) => a.price - b.price);
  const open = all.filter((w) => w.minLevel <= level);
  const later = open.find((w) => w.price > coins);
  const locked = all.filter((w) => w.minLevel > level).sort((a, b) => a.minLevel - b.minLevel || a.price - b.price)[0];
  return {
    now: open.filter((w) => w.price <= coins).at(-1) ?? null,
    later: later ? { ...later, missing: later.price - coins } : locked ? { ...locked, level: locked.minLevel } : null,
  };
}

export const TITLE_MAX = 140;

// One box for a mission: the first line is the title, everything is kept as the brief when it is longer.
export function splitMission(value) {
  const whole = value.trim();
  const line = whole.split('\n')[0].trim();
  if (line.length <= TITLE_MAX && line === whole) return { title: whole, brief: '' };
  const cut = line.length <= TITLE_MAX ? line : `${line.slice(0, TITLE_MAX - 1).replace(/\s+\S*$/, '')}…`;
  return { title: cut, brief: whole };
}

// What a brief says that the title above it does not: a first line that is the title is not read twice.
export function beyondTitle({ title, brief = '' } = {}) {
  const [first, ...rest] = brief.split('\n');
  return first.trim() === title ? rest.join('\n').trim() : brief;
}

// Who may take the next job: the person named, or anyone the reception may choose.
export const takers = ({ employees }, { employeeId, roomId } = {}) => employees.filter((e) => {
  if (employeeId) return e.id === employeeId;
  return roomId ? e.roomId === roomId : e.roleId !== 'receptionist';
});

export const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

// 1 January 2024 was a Monday.
export const dayName = (day, locale, width = 'long') => new Intl.DateTimeFormat(locale, { weekday: width, timeZone: 'UTC' })
  .format(Date.UTC(2024, 0, 1 + WEEK.indexOf(day)));

// The 24 hour clock of the language, or its own way of saying a time.
export function clock(at, locale) {
  const [hours, minutes] = at.split(':').map(Number);
  const own = language(locale).hour;
  if (own) return format(own[minutes ? 1 : 0], { h: String(hours), m: String(minutes).padStart(2, '0') }, locale);
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' })
    .format(Date.UTC(2024, 0, 1, hours, minutes)).replace(/^0(?=\d)/, '');
}

// The schedule of a regular task, as a person would say it: which sentence, and what goes in it.
export function schedule(days, at, locale) {
  const chosen = WEEK.filter((d) => days.includes(d));
  const is = (list) => chosen.join() === list.join();
  const kind = !chosen.length ? 'never' : is(WEEK) ? 'every' : is(WEEK.slice(0, 5)) ? 'weekdays' : is(WEEK.slice(5)) ? 'weekend' : 'list';
  const names = new Intl.ListFormat(locale).format(chosen.map((d) => dayName(d, locale)));
  return { key: `schedule.${kind}`, params: { days: names, time: clock(at, locale) } };
}

// The next time an active task will run, seen from "now". Same rules as the game: a time that had
// already passed when the task was set up does not count.
export function nextRun(round, now = new Date()) {
  if (!round.active) return null;
  const [hours, minutes] = round.at.split(':').map(Number);
  const ran = round.lastRunAt && new Date(round.lastRunAt).toDateString();
  for (let ahead = 0; ahead <= 7; ahead += 1) {
    const when = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead, hours, minutes);
    const day = WEEK[(when.getDay() + 6) % 7];
    if (!round.days.includes(day) || when.toDateString() === ran || when <= new Date(round.since ?? 0)) continue;
    return { day, at: round.at };
  }
  return null;
}
