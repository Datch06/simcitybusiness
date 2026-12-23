// What a real job usually costs, said before it is given. An estimate, never a promise: the cap is the promise.
import { dayLeft } from './budget.js';
import { guessCost } from '../engines/api/pricing.js';

// Under this number of finished jobs, their middle price says too little.
const ENOUGH = 3;
const RECENT = 10;

export function quote(state, now) {
  const { settings } = state;
  const paid = state.missions
    .filter((m) => m.engine === 'api' && m.model === settings.model && ['review', 'approved'].includes(m.status) && m.costUsd > 0)
    .slice(-RECENT).map((m) => m.costUsd).sort((a, b) => a - b);
  const known = paid.length >= ENOUGH;
  return {
    usualUsd: known ? paid[Math.floor(paid.length / 2)] : guessCost(settings.model),
    from: known ? 'jobs' : 'guess',
    leftTodayUsd: Math.max(0, Math.round(dayLeft(state, now) * 1e6) / 1e6),
  };
}
