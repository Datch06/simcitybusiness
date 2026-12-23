// Pure reading of the state: no DOM here, so that it can be tested.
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
  return [...questions, ...deliveries].sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

// Jobs that have not started, each with the reason: a new job must never seem to vanish.
export function notStarted(state) {
  const busy = (m, other) => other.id !== m.id && other.employeeId === m.employeeId
    && (['working', 'question', 'review'].includes(other.status) || (other.status === 'queued' && other.startedAt));
  const spent = state.energy.used >= state.energy.max;
  return state.missions.filter((m) => m.status === 'queued' && !m.startedAt).map((mission) => {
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
export function previousNote(state, delivery) {
  const before = state.deliveries
    .filter((d) => d.missionId === delivery.missionId && d.decision === 'fix' && d.version < delivery.version)
    .sort((a, b) => b.version - a.version)[0];
  return before ? before.note : null;
}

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
    const out = state.energy.used >= state.energy.max && !queued.startedAt;
    return { kind: out ? 'noEnergy' : 'waitingTurn', mission: queued };
  }
  const last = mine.at(-1);
  if (last?.status === 'failed') return { kind: 'stuck', mission: last };
  return { kind: 'free', mission: null };
}

export const pastMissions = (state, employeeId, currentId, limit = 3) => state.missions
  .filter((m) => m.employeeId === employeeId && m.id !== currentId)
  .slice(-limit)
  .reverse();

// Same curve as the game: level n starts at 25 n (n + 1) points.
export function levelProgress(company) {
  const floor = 25 * company.level * (company.level + 1);
  const span = company.xpNext - floor;
  return span > 0 ? Math.min(1, Math.max(0, (company.xp - floor) / span)) : 0;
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

export const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

// 1 January 2024 was a Monday.
export const dayName = (day, locale, width = 'long') => new Intl.DateTimeFormat(locale, { weekday: width, timeZone: 'UTC' })
  .format(Date.UTC(2024, 0, 1 + WEEK.indexOf(day)));

export function clock(at, locale) {
  const [hours, minutes] = at.split(':');
  if (locale === 'fr') return `${Number(hours)} h${minutes === '00' ? '' : ` ${minutes}`}`;
  return `${Number(hours)}:${minutes}`;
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
