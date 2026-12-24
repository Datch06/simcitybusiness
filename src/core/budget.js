// Money: what is left today and for one mission, with a hold on every request that is still running.
// The holds are in the journal: a game killed in the middle of a request finds them again.
import { diskReason } from './disk.js';
import { localDay, spentToday } from './state.js';

const round = (usd) => Math.round(usd * 1e6) / 1e6;
// Sums of fractions of a cent: allow for rounding.
const GRAIN = 1e-9;

// A step that found all real work paused by someone else: nothing was sent, and it goes back to the queue.
export const HELD = 'held';

export const heldUsd = (state, missionId) => Object.values(state.private.holds)
  .reduce((sum, hold) => sum + (!missionId || hold.missionId === missionId ? hold.usd : 0), 0);

export const dayLeft = (state, now) => state.settings.dailyBudgetUsd - spentToday(state, now) - heldUsd(state);

// The player may give one mission more than the usual cap.
export const capOf = (state, mission) => state.settings.missionBudgetUsd + (mission?.extraUsd ?? 0);

export function createBudget(company) {
  const spend = (data) => company.emit('mission.spent', { day: localDay(company.now()), ...data, usd: round(data.usd) });

  return {
    dayLeft: () => dayLeft(company.state, company.now()),

    // Nobody knows what a request cut by a crash cost: its worst case is counted.
    // `running`: the missions whose request is still on its way and will be counted by itself.
    recover(running = new Set()) {
      for (const [hold, { missionId, usd, day }] of Object.entries(company.state.private.holds)) {
        if (!running.has(missionId)) spend({ id: missionId, day, usd, estimated: true, hold });
      }
    },

    forMission(missionId) {
      const missionLeft = () => {
        const mission = company.state.missions.find((m) => m.id === missionId);
        return capOf(company.state, mission) - (mission?.costUsd ?? 0) - heldUsd(company.state, missionId);
      };
      const today = () => dayLeft(company.state, company.now());
      const left = () => Math.min(today(), missionLeft());
      return {
        left,
        halted: () => Boolean(company.state.pause),
        // Which of the two budgets is in the way of this amount. The mission's own comes first: tomorrow changes nothing to it.
        shortOf: (usd) => (missionLeft() + GRAIN < usd ? 'budget_mission' : 'budget_day'),
        reserve(usd) {
          if (usd > left() + GRAIN) return null;
          const hold = company.newId('hold');
          // Written before the request leaves. Nothing is sent by a game that is closing.
          if (!company.emit('spend.held', { hold, id: missionId, day: localDay(company.now()), usd: round(usd) })) return null;
          let open = true;
          return {
            // Only the first call counts: a request is paid once.
            settle(actual, { estimated = false } = {}) {
              if (!open) return;
              open = false;
              try {
                if (actual > 0) spend({ id: missionId, usd: actual, estimated, hold });
                else company.emit('spend.released', { hold });
              } catch (error) {
                // The disk refuses: the hold stays, and goes on counting for what was set aside.
                if (!diskReason(error)) throw error;
              }
            },
          };
        },
      };
    },
  };
}
