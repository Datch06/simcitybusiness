import fs from 'node:fs';
import { createBudget, HELD } from './budget.js';
import { collectFiles, missionDir } from './delivery.js';
import { chiefOf, consultChief, firstLevel } from './chain.js';
import { createMission, submitDelivery } from './commands-missions.js';
import { diskReason } from './disk.js';
import { orphanReason } from './commands-world.js';
import { PRIVATE_DIR } from './store.js';
import { asleep, isReal, localDay, nextMidnight } from './state.js';
import { roleFor, roles } from '../templates/index.js';
import { getEngine } from '../engines/index.js';
import { keyStamp } from '../engines/api/key.js';

// What stops all real work, not one job. The team then waits, and nothing is lost.
export const PAUSES = ['key_missing', 'key_unsafe', 'key_invalid', 'key_refused', 'no_credit', 'model_unavailable',
  'budget_day', 'network', 'overloaded', 'rate_limited'];
// These cost nothing to try again: the team does it by itself, less and less often.
const TRIED_AGAIN = ['network', 'overloaded', 'rate_limited'];
const WAITS_MS = [30_000, 60_000, 2 * 60_000, 5 * 60_000, 15 * 60_000];

const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const plannedOn = (day, at) => {
  const [hours, minutes] = at.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);
};

export function createRunner(company, { engines = getEngine, chiefDelayMs = 3000, tickMs = 5000, onActivity = () => {} } = {}) {
  const running = new Map(); // missionId -> AbortController
  const judging = new Map(); // questionId -> { mission, controller }
  const underWay = new Set(); // the promises of both
  let timer = null;
  let unsubscribe = null;
  let scheduled = false;
  let ticked = false;
  const budget = createBudget(company);
  let tries = 0;
  let keySeen = null; // the key that was there when the work stopped, as a date: never the key itself

  const engineOf = (mission) => engines(mission.engine);
  const missionOf = (id) => company.state.missions.find((m) => m.id === id);

  // The disk refuses to write: the team stops where it is, and goes on from there once there is room.
  function stalled(error) {
    const reason = diskReason(error);
    if (reason) company.stall(reason);
    return Boolean(reason);
  }

  function safely(work) {
    try {
      work();
    } catch (error) {
      if (!stalled(error)) throw error;
    }
  }

  // Whatever was working when the game or the disk stopped goes back to the queue, session kept.
  function pickUp() {
    const busy = new Set([...running.keys(), ...[...judging.values()].map((j) => j.mission.id)]);
    budget.recover(busy);
    for (const { id } of company.state.missions.filter((m) => m.status === 'working' && !running.has(m.id))) {
      company.emit('mission.requeued', { id });
    }
  }

  function isBusy(mission) {
    return company.state.missions.some((other) => other.id !== mission.id && other.employeeId === mission.employeeId
      && (['working', 'question', 'review'].includes(other.status)
        || (other.status === 'queued' && other.startedAt && !mission.startedAt && !asleep(company.state, other))));
  }

  function canStart(mission) {
    const { energy, private: hidden } = company.state;
    const used = hidden.energyDay === localDay(company.now()) ? energy.used : 0;
    return !asleep(company.state, mission) && !isBusy(mission) && (Boolean(mission.startedAt) || used < energy.max);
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
    const now = company.now();
    company.emit('mission.started', {
      id: mission.id, day: localDay(now), resetsAt: nextMidnight(now), first: !mission.startedAt,
      ...(isReal(mission) && { model: company.state.settings.model }),
    });
    running.set(mission.id, controller);
    track(step(mission.id, controller).finally(() => {
      if (running.get(mission.id) === controller) running.delete(mission.id);
      schedule();
    }));
  }

  function track(work) {
    underWay.add(work);
    work.finally(() => underWay.delete(work));
  }

  async function step(id, controller) {
    const state = company.state;
    const mission = missionOf(id);
    const employee = state.employees.find((e) => e.id === mission.employeeId);
    const stale = () => controller.signal.aborted || missionOf(id).status !== 'working';
    try {
      const dir = missionDir(company.dir, id);
      fs.mkdirSync(dir, { recursive: true, mode: PRIVATE_DIR });
      const chief = chiefOf(state, employee);
      const result = await engineOf(mission).run({
        mission, employee, dir,
        // Who reads the piece before the boss does.
        chief: state.settings.chiefReviews && chief && chief.id !== employee.id ? chief : null,
        dataDir: company.dir,
        model: state.settings.model,
        meter: budget.forMission(id),
        role: roleFor(roles(company.dir, state), employee),
        room: state.rooms.find((r) => r.id === mission.roomId),
        rules: state.rules,
        packs: state.packs,
        locale: state.company.locale,
        skillsOff: state.settings.skillsOff,
        session:state.private.sessions[id] ?? null,
        input: state.private.inputs[id] ?? null,
        folders: company.folders,
        signal: controller.signal,
        onActivity(text, tool) {
          if (stale()) return;
          company.activities.set(employee.id, text);
          onActivity({ employeeId: employee.id, missionId: id, text, tool });
        },
      });
      if (!stale()) settle(mission, employee, result);
    } catch (error) {
      if (!stalled(error) && !stale()) safely(() => fail(id, String(error.code ?? error.message).slice(0, 300)));
    } finally {
      company.activities.delete(employee.id);
    }
  }

  const fail = (id, error, more) => company.emit('mission.failed', { id, error, ask: true, ...more });

  // A step that may cost more than a whole day allows: no day will ever do. It is that job's trouble, not the team's.
  const overDay = ({ reason, needUsd }) => reason === 'budget_day' && needUsd > company.state.settings.dailyBudgetUsd + 1e-6;

  function pause(mission, { reason, needUsd, waitMs = 0 }) {
    const { pause: before, settings } = company.state;
    keySeen = keyStamp(company.dir);
    const wait = Math.max(waitMs, WAITS_MS[Math.min(tries, WAITS_MS.length - 1)]);
    // Two employees stopped by the same cause count once.
    if (!before) tries += 1;
    company.emit('work.paused', {
      id: mission.id, reason,
      ...(reason === 'budget_day' && { needUsd, leftUsd: budget.dayLeft() }),
      ...(reason === 'model_unavailable' && { model: settings.model }),
      ...(TRIED_AGAIN.includes(reason) && { retryAt: new Date(company.now().getTime() + wait).toISOString() }),
    });
  }

  // Ends the pause as soon as its reason is gone.
  function wake() {
    const { pause: why, settings } = company.state;
    if (!why) return;
    const over = () => {
      if (why.reason === 'model_unavailable') return settings.model !== why.model;
      if (why.retryAt) return company.now() >= new Date(why.retryAt);
      if (why.reason !== 'budget_day') return keyStamp(company.dir) !== keySeen;
      // A new day, a higher budget, or money set aside by someone else and not used in the end.
      const left = budget.dayLeft();
      return left > why.leftUsd + 1e-6 && left >= Math.min(why.needUsd, settings.dailyBudgetUsd);
    };
    if (over()) company.emit('work.resumed', {});
  }

  function settle(mission, employee, result) {
    if (result.kind === 'failed' && stalled({ code: result.reason })) return undefined;
    if (result.kind === 'failed' && overDay(result)) return fail(mission.id, 'over_day', { needUsd: result.needUsd });
    if (result.kind === 'failed' && PAUSES.includes(result.reason)) return pause(mission, result);
    if (result.kind === 'failed' && result.reason === HELD) {
      company.emit('mission.requeued', { id: mission.id });
      return undefined;
    }
    tries = 0;
    if (result.kind === 'question') {
      company.emit('question.asked', {
        id: company.newId('q'), missionId: mission.id, employeeId: employee.id,
        text: result.text, options: result.options ?? [], suggestion: result.suggestion ?? null,
        level: firstLevel(company.state, employee), session: result.session ?? null,
      });
    } else if (result.kind === 'delivery') {
      const files = collectFiles(missionDir(company.dir, mission.id), mission.attached);
      if (!files.length) fail(mission.id, 'empty_delivery');
      else submitDelivery(company, mission, result, files);
    } else fail(mission.id, String(result.reason ?? 'failed'), result.needUsd && { needUsd: result.needUsd });
    // What was done is handed over, and the wall it met on the way still stops the others.
    if (result.halt && PAUSES.includes(result.halt.reason)) pause(mission, result.halt);
    return undefined;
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
    const mission = missionOf(question.missionId);
    let verdict;
    try {
      verdict = await consultChief({
        state: company.state, question, mission, engine: engineOf(mission), signal,
        dataDir: company.dir, meter: budget.forMission(question.missionId),
      });
    } catch {
      verdict = { escalate: null };
    }
    if (!pending()) return;
    // The chief met a wall: the question stays with them, and is asked again once work goes on.
    if (verdict.stopped === HELD) return;
    if (PAUSES.includes(verdict.stopped)) {
      pause(mission, { reason: verdict.stopped, waitMs: verdict.waitMs });
      return;
    }
    if (verdict.answer === undefined) company.emit('question.escalated', { id: questionId, chiefNote: verdict.escalate });
    else {
      if (verdict.ruleId) company.emit('rule.used', { id: verdict.ruleId });
      company.emit('question.answered', { id: questionId, by: 'chief', text: verdict.answer, ruleId: verdict.ruleId });
    }
  }

  function dispatchQuestions() {
    for (const question of company.state.questions) {
      if (question.answer || question.level !== 'chief' || judging.has(question.id)) continue;
      const mission = missionOf(question.missionId);
      if (asleep(company.state, mission)) continue;
      const controller = new AbortController();
      judging.set(question.id, { mission, controller });
      track(judge(question.id, controller).catch((error) => { if (!stalled(error)) throw error; }).finally(() => judging.delete(question.id)));
    }
  }

  function runRounds() {
    // Real work is stopped: a task whose time comes waits with it, instead of piling up.
    if (company.state.pause) return;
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
    // Asked at each tick only: a disk that takes a small file and refuses the journal must not be asked without end.
    const mayAsk = ticked;
    ticked = false;
    if (company.disk) {
      if (!mayAsk || !company.recheckDisk()) return;
      pickUp();
    }
    for (const [id, controller] of running) {
      const mission = missionOf(id);
      // Back to the demonstration: from this moment on, nothing more is paid for.
      if (mission.status === 'working' && isReal(mission) && company.state.settings.engine !== 'api') company.emit('mission.requeued', { id });
      if (missionOf(id).status !== 'working') controller.abort();
    }
    for (const { mission, controller } of judging.values()) {
      if (isReal(mission) && company.state.settings.engine !== 'api') controller.abort();
    }
    wake();
    runRounds();
    dispatchQuestions();
    fill();
  }

  function schedule() {
    if (scheduled || !unsubscribe) return;
    scheduled = true;
    queueMicrotask(() => safely(pass));
  }

  return {
    start() {
      safely(pickUp);
      // Starting the game again is not the boss saying that the account has credit again.
      if (company.state.pause?.reason === 'no_credit') keySeen = keyStamp(company.dir);
      unsubscribe = company.on(schedule);
      timer = setInterval(() => { ticked = true; schedule(); }, tickMs);
      // A timer of a web page has nothing to let go of.
      timer.unref?.();
      schedule();
    },
    stop() {
      unsubscribe?.();
      unsubscribe = null;
      clearInterval(timer);
      for (const controller of running.values()) controller.abort();
      for (const { controller } of judging.values()) controller.abort();
      // Settled once nothing of this runner can write any more.
      return Promise.allSettled([...underWay]);
    },
  };
}
