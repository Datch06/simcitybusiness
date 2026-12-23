import { QUESTS } from './progress.js';
import { DEFAULT_MODEL } from '../engines/api/pricing.js';

export const DEFAULT_SETTINGS = {
  engine: 'demo', energyMax: 20, concurrency: 2, chiefAnswers: true, sound: true,
  model: DEFAULT_MODEL, dailyBudgetUsd: 2, missionBudgetUsd: 0.5,
};

export function initialState() {
  return {
    seq: 0,
    company: null,
    settings: { ...DEFAULT_SETTINGS },
    energy: { used: 0, max: DEFAULT_SETTINGS.energyMax, resetsAt: null },
    // Estimated from the token counts of the API and its public prices.
    spend: { todayUsd: 0 },
    rooms: [], employees: [], missions: [], questions: [], deliveries: [],
    rules: [], rounds: [], decor: [], packs: [], achievements: [],
    quests: QUESTS.map((q) => ({ id: q.id, progress: 0, goal: q.goal, done: false, claimed: false })),
    journal: [],
    // Everything the reducer needs to remember but clients never see.
    private: {
      energyDay: null, spendDay: null, lastDate: null, sessions: {}, inputs: {}, fixed: {}, roomApprovals: {},
      stats: { approved: 0, firstTry: 0, rules: 0, hires: 0, decor: 0 },
    },
  };
}

export const localDay = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const nextMidnight = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).toISOString();

export function publicState(state, now, activities = new Map()) {
  const { private: hidden, ...view } = structuredClone(state);
  if (hidden.energyDay !== localDay(now)) {
    view.energy = { ...view.energy, used: 0, resetsAt: nextMidnight(now) };
  }
  if (hidden.spendDay !== localDay(now)) view.spend = { todayUsd: 0 };
  for (const employee of view.employees) {
    if (employee.status === 'working' && activities.has(employee.id)) employee.activity = activities.get(employee.id);
  }
  return view;
}
