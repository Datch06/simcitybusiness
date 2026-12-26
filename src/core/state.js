import { newDaily, QUESTS } from './progress.js';
import { quote } from './quote.js';
import { DEFAULT_MODEL } from '../engines/api/pricing.js';

export const DEFAULT_SETTINGS = {
  engine: 'demo', energyMax: 20, concurrency: 2, chiefAnswers: true, chiefReviews: true, sound: true,
  model: DEFAULT_MODEL, dailyBudgetUsd: 2, missionBudgetUsd: 0.5,
  // The questions of the reception (web/hud/steps.js): null until one of them was answered or all were put off.
  setup: null,
  // Sheets of know-how (skills/) that no job receives.
  skillsOff: [],
};

export function initialState() {
  return {
    seq: 0,
    company: null,
    settings: { ...DEFAULT_SETTINGS },
    energy: { used: 0, max: DEFAULT_SETTINGS.energyMax, resetsAt: null },
    // Estimated from the token counts of the API and its public prices.
    spend: { todayUsd: 0 },
    // Why no real work starts for now, or null: { reason, missionId, at, retryAt, … }
    pause: null,
    rooms: [], employees: [], missions: [], questions: [], deliveries: [],
    rules: [], rounds: [], decor: [], packs: [], achievements: [],
    quests: QUESTS.map((q) => ({ id: q.id, progress: 0, goal: q.goal, coins: q.coins, done: false, claimed: false })),
    daily: newDaily(),
    journal: [],
    // Everything the reducer needs to remember but clients never see.
    private: {
      energyDay: null, spentByDay: {}, lastDate: null, sessions: {}, inputs: {}, fixed: {}, roomApprovals: {},
      flaws: {}, spotted: {},
      // Requests on their way: { [hold]: { missionId, usd, day } }
      holds: {},
      stats: { approved: 0, firstTry: 0, rules: 0, hires: 0, decor: 0, given: 0, spotted: 0, offices: 0, packs: 0, lounges: 0 },
    },
  };
}

// A mission keeps the way it was given: what began in the demonstration never becomes paid work.
export const isReal = (mission) => mission.engine === 'api';

// Real work waits while the demonstration is on, and while something stops all of it.
export const asleep = (state, mission) => isReal(mission) && (state.settings.engine !== 'api' || Boolean(state.pause));

export const localDay = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const spentToday = (state, now) => state.private.spentByDay[localDay(now)] ?? 0;

export const nextMidnight = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).toISOString();

export function publicState(state, now, activities = new Map(), searchers = new Set()) {
  const { private: hidden, ...view } = structuredClone(state);
  if (hidden.energyDay !== localDay(now)) {
    view.energy = { ...view.energy, used: 0, resetsAt: nextMidnight(now) };
  }
  view.spend = { todayUsd: spentToday(state, now) };
  view.quote = quote(state, now, searchers);
  // Nothing has happened yet today: it is a new day all the same.
  if (view.company && hidden.lastDate !== localDay(now)) {
    view.company.day += 1;
    view.daily = newDaily(localDay(now));
  }
  for (const employee of view.employees) {
    if (employee.status === 'working' && activities.has(employee.id)) employee.activity = activities.get(employee.id);
  }
  return view;
}
