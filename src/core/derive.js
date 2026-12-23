import { t } from '../i18n/index.js';

const BY_PRIORITY = [
  ['working', 'working'],
  ['question', 'asking'],
  ['review', 'presenting'],
  ['queued', 'waiting'],
];

// Status, mission and activity are always recomputed from the missions, so they cannot drift.
export function deriveEmployees(state) {
  for (const employee of state.employees) {
    const mine = state.missions.filter((m) => m.employeeId === employee.id);
    let mission = null;
    let status = 'idle';
    for (const [missionStatus, employeeStatus] of BY_PRIORITY) {
      mission = mine.find((m) => m.status === missionStatus) ?? null;
      if (mission) {
        status = employeeStatus;
        break;
      }
    }
    employee.status = status;
    employee.missionId = mission?.id ?? null;
    employee.activity = t(state.company.locale, `activity.${status}`, { title: mission?.title });
  }
}
