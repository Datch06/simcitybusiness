import { GameError, notFound, text } from './errors.js';
import { collectFiles, missionDir, sealOf } from './delivery.js';
import { ruleText } from './chain.js';
import { roles } from '../templates/index.js';

const find = (list, id, what) => {
  const item = list.find((x) => x.id === id);
  if (!item) throw notFound(what, id);
  return item;
};

export const requireCompany = (company) => {
  if (!company.state.company) throw new GameError('no_company', 'Create a company first (POST /api/company).', 409);
  return company.state;
};

const plain = (value) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

// The reception picks by role keywords, then prefers whoever is least busy.
function pickEmployee(company, title, brief, roomId) {
  const state = company.state;
  const wanted = new Set(plain(`${title} ${brief}`).split(/[^a-z0-9]+/));
  const keywords = new Map(roles(company.dir, state).map((r) => [r.id, r.keywords]));
  const open = (m) => !['approved', 'dropped', 'failed'].includes(m.status);
  const people = state.employees.filter((e) => (roomId ? e.roomId === roomId : e.roleId !== 'receptionist'));
  const ranked = people.map((e) => ({
    e,
    score: (keywords.get(e.roleId) ?? []).filter((k) => wanted.has(k)).length,
    load: state.missions.filter((m) => m.employeeId === e.id && open(m)).length,
  })).sort((a, b) => b.score - a.score || a.load - b.load || a.e.isChief - b.e.isChief);
  if (!ranked.length) throw new GameError('nobody', 'Nobody can take this mission here.', 409);
  return ranked[0].e;
}

export function createMission(company, input, from = 'boss') {
  const state = requireCompany(company);
  const title = text(input.title, 'title', { max: 140 });
  const brief = text(input.brief, 'brief', { max: 8000, required: false });
  if (input.roomId) find(state.rooms, input.roomId, 'room');
  const employee = input.employeeId
    ? find(state.employees, input.employeeId, 'employee')
    : pickEmployee(company, title, brief, input.roomId);
  const mission = {
    id: company.newId('m'), title, brief, employeeId: employee.id, roomId: employee.roomId, from,
  };
  company.emit('mission.created', { mission });
  return company.state.missions.find((m) => m.id === mission.id);
}

export function stopMission(company, id) {
  const mission = find(requireCompany(company).missions, id, 'mission');
  if (['approved', 'dropped'].includes(mission.status)) {
    throw new GameError('closed', 'This mission is already closed.', 409);
  }
  company.emit('mission.closed', { id, status: 'dropped' });
}

export function answerQuestion(company, id, input) {
  const state = requireCompany(company);
  const question = find(state.questions, id, 'question');
  if (question.answer) throw new GameError('answered', 'This question already has an answer.', 409);
  const answer = text(input.text, 'text', { max: 2000 });
  let ruleId = null;
  if (input.remember === true) {
    ruleId = company.newId('rule');
    company.emit('rule.added', { rule: { id: ruleId, text: ruleText(question.text, answer), roomId: null } });
  }
  company.emit('question.answered', { id, by: 'boss', text: answer, ruleId });
}

export function submitDelivery(company, mission, { title, summary, session, flaw }, files) {
  const version = company.state.deliveries.filter((d) => d.missionId === mission.id).length + 1;
  company.emit('delivery.submitted', {
    id: company.newId('d'), missionId: mission.id, employeeId: mission.employeeId, version,
    title, summary, files, seal: sealOf(files), session, ...(flaw && { flaw }),
  });
}

const DECISIONS = ['approve', 'fix', 'drop'];
const changed = (message) => new GameError('changed', message, 409);

export function decideDelivery(company, id, { version, seal, decision, note }) {
  const state = requireCompany(company);
  const delivery = find(state.deliveries, id, 'delivery');
  const mission = find(state.missions, delivery.missionId, 'mission');
  if (!DECISIONS.includes(decision)) throw new GameError('invalid', `"decision" is one of ${DECISIONS.join(', ')}.`);
  const comment = text(note, 'note', { max: 2000, required: false });
  if (delivery.decision || mission.status !== 'review' || mission.deliveryId !== id) {
    throw new GameError('decided', 'This delivery is no longer waiting for a decision.', 409);
  }
  if (version !== delivery.version || seal !== delivery.seal) {
    throw changed('You looked at another version. Open the delivery again.');
  }
  // Only an approval depends on the files: turning a piece down or asking for a fix is always possible.
  if (decision === 'approve') {
    const files = collectFiles(missionDir(company.dir, mission.id));
    if (sealOf(files) !== delivery.seal) {
      if (files.length) {
        const session = state.private.sessions[mission.id];
        submitDelivery(company, mission, { ...delivery, session, flaw: state.private.flaws[id] }, files);
      } else company.emit('mission.failed', { id: mission.id, error: 'files_gone' });
      throw changed('The files changed after they were handed in. Nothing was approved: look at the new version.');
    }
  }
  company.emit('delivery.decided', { id, decision, note: comment });
  if (decision !== 'fix') {
    company.emit('mission.closed', { id: mission.id, status: decision === 'approve' ? 'approved' : 'dropped' });
  }
}
