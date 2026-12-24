// What a real job usually costs, said before it is given. An estimate, never a promise: the cap is the promise.
import { dayLeft } from './budget.js';
import { guessCost } from '../engines/api/pricing.js';

// Under this number of finished jobs, their middle price says too little.
const ENOUGH = 3;
const RECENT = 10;

// A trade that searches the web costs far more: each kind is priced from its own jobs.
// `searchers` are the ids of the people in place whose trade searches.
export function quote(state, now, searchers = new Set()) {
  const { settings } = state;
  const done = state.missions
    .filter((m) => m.engine === 'api' && m.model === settings.model && ['review', 'approved'].includes(m.status) && m.costUsd > 0);
  const usual = (web) => {
    // Jobs given before this was written down on them go by who did them.
    const paid = done.filter((m) => (m.web ?? searchers.has(m.employeeId)) === web)
      .slice(-RECENT).map((m) => m.costUsd).sort((a, b) => a - b);
    const known = paid.length >= ENOUGH;
    return {
      usualUsd: known ? paid[Math.floor(paid.length / 2)] : guessCost(settings.model, web),
      from: known ? 'jobs' : 'guess',
    };
  };
  return {
    ...usual(false),
    web: usual(true),
    searchers: [...searchers],
    leftTodayUsd: Math.max(0, Math.round(dayLeft(state, now) * 1e6) / 1e6),
  };
}
