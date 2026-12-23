// Money: what is left today and for one mission, with a hold on requests that are still running.
import { localDay } from './state.js';

const round = (usd) => Math.round(usd * 1e6) / 1e6;

export function createBudget(company) {
  const holds = new Set();
  const held = (missionId) => [...holds].reduce((sum, h) => sum + (!missionId || h.missionId === missionId ? h.usd : 0), 0);

  return {
    forMission(missionId) {
      function left() {
        const { settings, spend, missions, private: hidden } = company.state;
        const today = hidden.spendDay === localDay(company.now()) ? spend.todayUsd : 0;
        const mission = missions.find((m) => m.id === missionId);
        return Math.min(
          settings.dailyBudgetUsd - today - held(),
          settings.missionBudgetUsd - (mission?.costUsd ?? 0) - held(missionId),
        );
      }
      return {
        left,
        reserve(usd) {
          // Sums of fractions of a cent: allow for rounding.
          if (usd > left() + 1e-9) return null;
          const hold = { missionId, usd };
          holds.add(hold);
          return {
            // Only the first call counts: a request is paid once.
            settle(actual, { estimated = false } = {}) {
              if (!holds.delete(hold) || !(actual > 0)) return;
              company.emit('mission.spent', { id: missionId, day: localDay(company.now()), usd: round(actual), estimated });
            },
          };
        },
      };
    },
  };
}
