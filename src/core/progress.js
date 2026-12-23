// Every number of the game lives here, as pure functions.
export const BASE_REWARD = { xp: 20, companyXp: 10, coins: 15 };
export const FIRST_TRY_BONUS = 1.5;
export const START_TRUST = 50;
export const CHIEF_TRUST = 70;
export const HIRE_COST = 150;
export const FIRST_HIRE_COST = 75;
export const BASE_SLOTS = 5;
export const MAX_SLOTS = 12;

// The first hire comes with the third approved job: a new player should not wait longer to see the team grow.
export const hireCost = (state) => (state.private?.stats?.hires ? HIRE_COST : FIRST_HIRE_COST);

// Seven levels in a first hour: the fourth good approval brings the first one, then a little more work each time.
export const xpForLevel = (level) => 10 * level * level + 40 * level;

export function levelForXp(xp) {
  let level = 0;
  while (xpForLevel(level + 1) <= xp) level += 1;
  return level;
}

// Seeing a mistake and sending the work back pays as much as work that was right the first time:
// reading before approving must never cost anything.
export function rewards({ firstTry, spotted = false }) {
  const factor = firstTry || spotted ? FIRST_TRY_BONUS : 1;
  return {
    xp: Math.round(BASE_REWARD.xp * factor),
    companyXp: Math.round(BASE_REWARD.companyXp * factor),
    coins: Math.round(BASE_REWARD.coins * factor),
  };
}

const TRUST_STEP = { first: 6, fixed: 3, drop: -4 };

export const trustAfter = (trust, outcome) => Math.min(100, Math.max(0, trust + TRUST_STEP[outcome]));

export const roomSlots = (level) => Math.min(MAX_SLOTS, BASE_SLOTS + Math.floor(level / 2));

// Free spots for new offices and, when there are not enough, the level that opens them.
export function officeSlots(level, rooms, needed = 1) {
  const used = new Set(rooms.map((r) => r.slot));
  const free = (at) => [...Array(roomSlots(at)).keys()].filter((n) => !used.has(n)).length;
  if (free(level) >= needed) return { free: free(level), nextLevel: null };
  for (let next = level + 1; next <= 100; next += 1) if (free(next) >= needed) return { free: free(level), nextLevel: next };
  return { free: free(level), nextLevel: null };
}

// The level that brings the next free plot, or null when the land is full.
export const nextPlot = (level) => (roomSlots(level) < MAX_SLOTS ? level + 2 - (level % 2) : null);

// Rooms that are not offices: they cost coins, and open at a level.
export const EXTRA_ROOMS = { lounge: { price: 200, minLevel: 4 }, meeting: { price: 250, minLevel: 6 } };

export const roomLevel = (approvals) => 1 + Math.floor(approvals / 5);

const ACHIEVEMENTS = {
  'first-delivery': (s) => s.private.stats.approved >= 1,
  'ten-deliveries': (s) => s.private.stats.approved >= 10,
  'five-first-try': (s) => s.private.stats.firstTry >= 5,
  'first-rule': (s) => s.private.stats.rules >= 1,
  'first-hire': (s) => s.private.stats.hires >= 1,
  'first-decor': (s) => s.private.stats.decor >= 1,
  'sharp-eye': (s) => s.private.stats.spotted >= 1,
  'level-3': (s) => s.company.level >= 3,
  trusted: (s) => s.employees.some((e) => e.trust >= CHIEF_TRUST),
};

export function newAchievements(state) {
  if (!state.company) return [];
  const owned = new Set(state.achievements.map((a) => a.id));
  return Object.keys(ACHIEVEMENTS).filter((id) => !owned.has(id) && ACHIEVEMENTS[id](state));
}

// In the order they are shown to the player: each one leads to the next.
export const QUESTS = [
  { id: 'first-approval', stat: 'approved', goal: 1, coins: 10 },
  { id: 'first-job', stat: 'given', goal: 1, coins: 10 },
  { id: 'approve-3', stat: 'approved', goal: 3, coins: 30 },
  { id: 'first-hire', stat: 'hires', goal: 1, coins: 15 },
  { id: 'first-decor', stat: 'decor', goal: 1, coins: 15 },
  { id: 'first-try-5', stat: 'firstTry', goal: 5, coins: 50 },
  { id: 'first-rule', stat: 'rules', goal: 1, coins: 20 },
  { id: 'new-office', stat: 'offices', goal: 1, coins: 40 },
  { id: 'spotted-2', stat: 'spotted', goal: 2, coins: 40 },
  { id: 'first-pack', stat: 'packs', goal: 1, coins: 50 },
  { id: 'approve-15', stat: 'approved', goal: 15, coins: 60 },
  { id: 'hires-3', stat: 'hires', goal: 3, coins: 60 },
  { id: 'decor-5', stat: 'decor', goal: 5, coins: 40 },
  { id: 'break-room', stat: 'lounges', goal: 1, coins: 60 },
  { id: 'approve-30', stat: 'approved', goal: 30, coins: 100 },
  { id: 'spotted-6', stat: 'spotted', goal: 6, coins: 80 },
  { id: 'offices-2', stat: 'offices', goal: 2, coins: 80 },
  { id: 'approve-50', stat: 'approved', goal: 50, coins: 150 },
];

// A small goal that comes back every day.
export const DAILY = { goal: 3, coins: 25 };
export const newDaily = (day = null) => ({ day, progress: 0, ...DAILY, done: false, claimed: false });

export const questProgress = (quest, stats) => {
  const def = QUESTS.find((q) => q.id === quest.id);
  const progress = Math.min(def.goal, stats[def.stat]);
  return { ...quest, progress, done: progress >= def.goal };
};
