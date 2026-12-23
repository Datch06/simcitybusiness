import fs from 'node:fs';
import { createBudget } from './budget.js';
import { collectFiles, missionDir } from './delivery.js';
import { consultChief, firstLevel } from './chain.js';
import { createMission, submitDelivery } from './commands-missions.js';
import { orphanReason } from './commands-world.js';
import { localDay, nextMidnight } from './state.js';
import { roles } from '../templates/index.js';
import { getEngine } from '../engines/index.js';

const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const plannedOn = (day, at) => {
  const [hours, minutes] = at.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);
};

export function createRunner(company, { engines = getEngine, chiefDelayMs = 3000, tickMs = 5000, onActivity = () => {} } = {}) {
  const running = new Map(); // missionId -> AbortController
  const judging = new Map(); // questionId -> AbortController
  let timer = null;
  let unsubscribe = null;
  let scheduled = false;
  const budget = createBudget(company);

  const engine = () => engines(company.state.settings.engine);
  const missionOf = (id) => company.state.missions.find((m) => m.id === id);

  function isBusy(mission) {
    return company.state.missions.some((other) => other.id !== mission.id && other.employeeId === mission.employeeId
      && (['working', 'question', 'review'].includes(other.status)
        || (other.status === 'queued' && other.startedAt && !mission.startedAt)));
  }

  function canStart(mission) {
    const { energy, private: hidden } = company.state;
    const used = hidden.energyDay === localDay(company.now()) ? energy.used : 0;
    return !isBusy(mission) && (Boolean(mission.startedAt) || used < energy.max);
  }

  function fill() {
    const queued = company.state.missions.filter((m) => m.status === 'queued');
    queued.sort((a, b) => Boolean(b.startedAt) - Boolean(a.startedAt));
    for (const { id } of queued) {
      if (running.size >= company.state.settings.concurrency) return;
      const mission = missionOf(id);
      if (!running.has(id) && mission.status === 'queued' && canStart(mission)) start(mission);
    }
  }

  function start(mission) {
    const controller = new AbortController();
    running.set(mission.id, controller);
    const now = company.now();
    company.emit('mission.started', {
      id: mission.id, day: localDay(now), resetsAt: nextMidnight(now), first: !mission.startedAt,
    });
    step(mission.id, controller).finally(() => {
      if (running.get(mission.id) === controller) running.delete(mission.id);
      schedule();
    });
  }

  async function step(id, controller) {
    const state = company.state;
    const mission = missionOf(id);
    const employee = state.employees.find((e) => e.id === mission.employeeId);
    const stale = () => controller.signal.aborted || missionOf(id).status !== 'working';
    try {
      const dir = missionDir(company.dir, id);
      fs.mkdirSync(dir, { recursive: true });
      const result = await engine().run({
        mission, employee, dir,
        dataDir: company.dir,
        model: state.settings.model,
        meter: budget.forMission(id),
        role: roles(company.dir, state).find((r) => r.id === employee.roleId) ?? null,
        room: state.rooms.find((r) => r.id === mission.roomId),
        rules: state.rules,
        packs: state.packs,
        locale: state.company.locale,
        session: state.private.sessions[id] ?? null,
        input: state.private.inputs[id] ?? null,
        signal: controller.signal,
        onActivity(text, tool) {
          if (stale()) return;
          company.activities.set(employee.id, text);
          onActivity({ employeeId: employee.id, missionId: id, text, tool });
        },
      });
      if (!stale()) settle(mission, employee, result);
    } catch (error) {
      if (!stale()) company.emit('mission.failed', { id, error: String(error.code ?? error.message).slice(0, 300) });
    } finally {
      company.activities.delete(employee.id);
    }
  }

  function settle(mission, employee, result) {
    if (result.kind === 'question') {
      company.emit('question.asked', {
        id: company.newId('q'), missionId: mission.id, employeeId: employee.id,
        text: result.text, options: result.options ?? [], suggestion: result.suggestion ?? null,
        level: firstLevel(company.state, employee), session: result.session ?? null,
      });
    } else if (result.kind === 'delivery') {
      const files = collectFiles(missionDir(company.dir, mission.id));
      if (!files.length) company.emit('mission.failed', { id: mission.id, error: 'empty_delivery' });
      else submitDelivery(company, mission, result, files);
    } else {
      company.emit('mission.failed', { id: mission.id, error: String(result.reason ?? 'failed') });
    }
  }

  async function judge(questionId, controller) {
    const { signal } = controller;
    await new Promise((resolve) => {
      const wait = setTimeout(resolve, chiefDelayMs);
      signal.addEventListener('abort', () => { clearTimeout(wait); resolve(); }, { once: true });
    });
    const pending = () => !signal.aborted
      && company.state.questions.find((q) => q.id === questionId && !q.answer && q.level === 'chief');
    const question = pending();
    if (!question) return;
    let verdict;
    try {
      verdict = await consultChief({
        state: company.state, question, engine: engine(), signal,
        dataDir: company.dir, meter: budget.forMission(question.missionId),
      });
    } catch {
      verdict = { escalate: null };
    }
    if (!pending()) return;
    if (verdict.answer === undefined) company.emit('question.escalated', { id: questionId, chiefNote: verdict.escalate });
    else {
      if (verdict.ruleId) company.emit('rule.used', { id: verdict.ruleId });
      company.emit('question.answered', { id: questionId, by: 'chief', text: verdict.answer, ruleId: verdict.ruleId });
    }
  }

  function dispatchQuestions() {
    for (const question of company.state.questions) {
      if (question.answer || question.level !== 'chief' || judging.has(question.id)) continue;
      const controller = new AbortController();
      judging.set(question.id, controller);
      judge(question.id, controller).finally(() => judging.delete(question.id));
    }
  }

  function runRounds() {
    const now = company.now();
    const clock = now.toTimeString().slice(0, 5);
    for (const round of company.state.rounds) {
      const ranToday = round.lastRunAt && localDay(new Date(round.lastRunAt)) === localDay(now);
      if (!round.active || ranToday || !round.days.includes(WEEK[now.getDay()]) || clock < round.at) continue;
      if (plannedOn(now, round.at) <= new Date(round.since)) continue;
      const reason = orphanReason(company, round);
      if (reason) {
        company.emit('round.changed', { id: round.id, patch: { active: false, paused: reason } });
        continue;
      }
      const mission = createMission(company, round, 'round');
      company.emit('round.ran', { id: round.id, missionId: mission.id });
    }
  }

  function pass() {
    scheduled = false;
    if (!unsubscribe || !company.state.company) return;
    for (const [id, controller] of running) if (missionOf(id).status !== 'working') controller.abort();
    runRounds();
    dispatchQuestions();
    fill();
  }

  function schedule() {
    if (scheduled || !unsubscribe) return;
    scheduled = true;
    queueMicrotask(pass);
  }

  return {
    start() {
      // Whatever was working when the game stopped goes back to the queue, session kept.
      for (const mission of company.state.missions.filter((m) => m.status === 'working')) {
        company.emit('mission.requeued', { id: mission.id });
      }
      unsubscribe = company.on(schedule);
      timer = setInterval(schedule, tickMs);
      timer.unref();
      schedule();
    },
    stop() {
      unsubscribe?.();
      unsubscribe = null;
      clearInterval(timer);
      for (const controller of [...running.values(), ...judging.values()]) controller.abort();
    },
  };
}
