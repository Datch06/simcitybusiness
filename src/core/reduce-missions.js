import { DAILY, rewards, trustAfter } from './progress.js';

// How many days of spending are remembered, the last ones written.
const SPENT_DAYS = 31;

const byId = (list, id) => list.find((item) => item.id === id);
const nameOf = (state, employeeId) => byId(state.employees, employeeId)?.name ?? '';

function forget(state, missionId) {
  delete state.private.sessions[missionId];
  delete state.private.inputs[missionId];
}

function approve(state, delivery, mission) {
  // A mistake that went through unseen: paid as plain work, and told to the player.
  const missed = Boolean(delivery.flaw);
  const firstTry = !missed && !state.private.fixed[mission.id];
  const gain = rewards({ firstTry, spotted: !missed && Boolean(state.private.spotted[mission.id]) });
  delivery.reward = gain;
  const employee = byId(state.employees, delivery.employeeId);
  if (employee) {
    employee.xp += gain.xp;
    employee.trust = trustAfter(employee.trust, firstTry ? 'first' : 'fixed');
  }
  state.company.xp += gain.companyXp;
  state.company.coins += gain.coins;
  state.private.stats.approved += 1;
  if (firstTry) state.private.stats.firstTry += 1;
  state.daily.progress = Math.min(DAILY.goal, state.daily.progress + 1);
  state.daily.done = state.daily.progress >= DAILY.goal;
  state.private.roomApprovals[mission.roomId] = (state.private.roomApprovals[mission.roomId] ?? 0) + 1;
}

export const missionHandlers = {
  'mission.created'(state, { mission }, event) {
    if (mission.from === 'boss') state.private.stats.given += 1;
    state.missions.push({
      // Older journals do not say it: the way of working of that moment stands in.
      engine: state.settings.engine,
      ...mission, createdAt: event.at, startedAt: null, closedAt: null,
      status: 'queued', deliveryId: null, questionIds: [], error: null, needsYou: false,
      costUsd: 0, unsureUsd: 0, extraUsd: 0, needUsd: null,
    });
    return { params: { title: mission.title }, refs: { missionId: mission.id } };
  },

  'mission.started'(state, { id, day, resetsAt, first, model }, event) {
    const mission = byId(state.missions, id);
    mission.status = 'working';
    mission.startedAt ??= event.at;
    if (model) mission.model = model;
    if (state.private.energyDay !== day) state.energy.used = 0;
    state.private.energyDay = day;
    state.energy.resetsAt = resetsAt;
    if (first) state.energy.used += 1;
    return { params: { name: nameOf(state, mission.employeeId), title: mission.title }, refs: { missionId: id } };
  },

  // The worst case of a request, set aside before it leaves.
  'spend.held'(state, { hold, id, usd, day }) {
    state.private.holds[hold] = { missionId: id, usd, day };
  },

  'spend.released'(state, { hold }) {
    delete state.private.holds[hold];
  },

  // "estimated": a request cut on its way, counted at the most it can cost.
  'mission.spent'(state, { id, day, usd, hold, estimated }) {
    const add = (total = 0) => Math.round((total + usd) * 1e6) / 1e6;
    if (hold) delete state.private.holds[hold];
    const mission = byId(state.missions, id);
    if (mission) mission.costUsd = add(mission.costUsd);
    if (mission && estimated) mission.unsureUsd = add(mission.unsureUsd);
    // Each day keeps its own total: the date of a computer can go back, and yesterday's request can be found again after a crash.
    const { [day]: before, ...others } = state.private.spentByDay;
    state.private.spentByDay = Object.fromEntries([...Object.entries(others).slice(1 - SPENT_DAYS), [day, add(before)]]);
    state.spend.todayUsd = state.private.spentByDay[state.private.lastDate] ?? 0;
  },

  // Something stops all real work: the mission goes back to the queue, and the others wait with it.
  // A piece or a question that was already handed over stays where it is.
  'work.paused'(state, { id, ...why }, event) {
    const mission = byId(state.missions, id);
    if (mission.status === 'working') mission.status = 'queued';
    // A second employee stopped by the same cause is not news.
    const known = state.pause?.reason === why.reason;
    state.pause = known ? { ...state.pause, ...why } : { missionId: id, at: event.at, ...why };
    return known ? undefined : { refs: { missionId: id } };
  },

  'work.resumed'(state) {
    state.pause = null;
    return {};
  },

  'mission.requeued'(state, { id }) {
    const mission = byId(state.missions, id);
    mission.status = 'queued';
    return { params: { title: mission.title }, refs: { missionId: id } };
  },

  // The conversation and the files stay: the player may have it go on from there.
  // "ask": shown to the player as something to settle. Failures of older journals are only told.
  'mission.failed'(state, { id, error, ask = false, needUsd = null }, event) {
    const mission = byId(state.missions, id);
    Object.assign(mission, { status: 'failed', error, needUsd, needsYou: ask, closedAt: event.at });
    return { params: { title: mission.title }, refs: { missionId: id } };
  },

  'mission.retried'(state, { id, extraUsd = 0 }) {
    const mission = byId(state.missions, id);
    // Nothing is left to go on from: the work starts again.
    if (mission.error === 'files_gone') forget(state, id);
    Object.assign(mission, { status: 'queued', error: null, needUsd: null, needsYou: false, closedAt: null, extraUsd: mission.extraUsd + extraUsd });
    return { params: { title: mission.title }, refs: { missionId: id } };
  },

  'mission.closed'(state, { id, status }, event) {
    const mission = byId(state.missions, id);
    Object.assign(mission, { status, needsYou: false, closedAt: event.at });
    state.questions = state.questions.filter((q) => q.missionId !== id || q.answer);
    mission.questionIds = mission.questionIds.filter((qid) => byId(state.questions, qid));
    forget(state, id);
    return { kind: `mission.${status}`, params: { title: mission.title }, refs: { missionId: id } };
  },

  'question.asked'(state, data, event) {
    const { session, ...question } = data;
    state.questions.push({ ...question, chiefNote: null, answer: null, askedAt: event.at, answeredAt: null });
    const mission = byId(state.missions, data.missionId);
    mission.status = 'question';
    mission.questionIds.push(data.id);
    state.private.sessions[mission.id] = session ?? null;
    delete state.private.inputs[mission.id];
    return { params: { name: nameOf(state, data.employeeId) }, refs: { questionId: data.id, missionId: mission.id } };
  },

  'question.escalated'(state, { id, chiefNote }) {
    const question = byId(state.questions, id);
    Object.assign(question, { level: 'boss', chiefNote });
    return { params: { name: nameOf(state, question.employeeId) }, refs: { questionId: id } };
  },

  'question.answered'(state, { id, by, text, ruleId }, event) {
    const question = byId(state.questions, id);
    Object.assign(question, { answer: { by, text, ruleId }, answeredAt: event.at });
    const mission = byId(state.missions, question.missionId);
    mission.status = 'queued';
    state.private.inputs[mission.id] = { kind: 'answer', text };
    return { kind: `question.${by}`, params: { name: nameOf(state, question.employeeId) }, refs: { questionId: id } };
  },

  'delivery.submitted'(state, data, event) {
    const { session, flaw, ...delivery } = data;
    state.deliveries.push({ ...delivery, decision: null, note: '', submittedAt: event.at, decidedAt: null });
    // Known to the engine, hidden from the page until the player has decided.
    if (flaw) state.private.flaws[data.id] = flaw;
    const mission = byId(state.missions, data.missionId);
    Object.assign(mission, { status: 'review', deliveryId: data.id });
    state.private.sessions[mission.id] = session ?? null;
    delete state.private.inputs[mission.id];
    return { params: { name: nameOf(state, data.employeeId), title: mission.title }, refs: { deliveryId: data.id, missionId: mission.id } };
  },

  'delivery.decided'(state, { id, decision, note }, event) {
    const delivery = byId(state.deliveries, id);
    Object.assign(delivery, { decision, note, decidedAt: event.at });
    const mission = byId(state.missions, delivery.missionId);
    const flaw = state.private.flaws[id];
    delete state.private.flaws[id];
    if (flaw && decision !== 'drop') delivery.flaw = flaw;
    if (decision === 'approve') approve(state, delivery, mission);
    if (decision === 'fix') {
      mission.status = 'queued';
      state.private.fixed[mission.id] = true;
      if (flaw) {
        state.private.spotted[mission.id] = true;
        state.private.stats.spotted += 1;
      }
      state.private.inputs[mission.id] = { kind: 'fix', note };
    }
    if (decision === 'drop') {
      const employee = byId(state.employees, delivery.employeeId);
      if (employee) employee.trust = trustAfter(employee.trust, 'drop');
    }
    return { kind: `delivery.${decision}`, params: { title: mission.title }, refs: { deliveryId: id, missionId: mission.id } };
  },
};
