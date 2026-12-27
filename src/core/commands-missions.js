import { GameError, notFound, text } from './errors.js';
import { checkFiles, dropFiles, writeFiles } from './attach.js';
import { collectFiles, keepVersion, missionDir, sealOf } from './delivery.js';
import { ruleText } from './chain.js';
import { roleFor, roles, searchesWeb } from '../templates/index.js';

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
  const all = roles(company.dir, state);
  const open = (m) => !['approved', 'dropped', 'failed'].includes(m.status);
  const people = state.employees.filter((e) => (roomId ? e.roomId === roomId : e.roleId !== 'receptionist'));
  const ranked = people.map((e) => ({
    e,
    score: (roleFor(all, e)?.keywords ?? []).filter((k) => wanted.has(k)).length,
    load: state.missions.filter((m) => m.employeeId === e.id && open(m)).length,
  })).sort((a, b) => b.score - a.score || a.load - b.load || a.e.isChief - b.e.isChief);
  if (!ranked.length) throw new GameError('nobody', 'Nobody can take this mission here.', 409);
  return ranked[0].e;
}

// Folders of the computer are given job by job, by the boss, and only to real work.
function grantFolders(company, ids, from) {
  if (ids === undefined) return [];
  if (!Array.isArray(ids)) throw new GameError('invalid', '"folders" is a list.');
  if (!ids.length) return [];
  if (from !== 'boss' || company.state.settings.engine !== 'api' || !company.folders) {
    throw new GameError('folder_demo', 'Only real work can read a folder.', 409);
  }
  const open = company.folders.list();
  return [...new Set(ids)].map((id) => {
    const found = open.find((f) => f.id === id);
    if (!found) throw new GameError('folder_closed', 'This folder is not open any more.', 409);
    return { id, name: found.name };
  });
}

export function createMission(company, input, from = 'boss') {
  const state = requireCompany(company);
  const title = text(input.title, 'title', { max: 140 });
  const brief = text(input.brief, 'brief', { max: 8000, required: false });
  if (input.roomId) find(state.rooms, input.roomId, 'room');
  const employee = input.employeeId
    ? find(state.employees, input.employeeId, 'employee')
    : pickEmployee(company, title, brief, input.roomId);
  const files = checkFiles(input.files);
  const folders = grantFolders(company, input.folders, from);
  const mission = {
    id: company.newId('m'), title, brief, employeeId: employee.id, roomId: employee.roomId, from,
    engine: state.settings.engine,
    // Kept on the job: its price stays of its kind, even once the person has left.
    // Never with a folder open: nothing read on the computer can leave in a search.
    web: !folders.length && searchesWeb(roleFor(roles(company.dir, state), employee)),
    ...(folders.length && { folders }),
    // The journal keeps their names and seals, not what they say.
    ...(files.length && { attached: files.map(({ data, ...file }) => file) }),
  };
  if (files.length) writeFiles(company.dir, mission.id, files);
  try {
    company.emit('mission.created', { mission });
  } catch (error) {
    if (files.length) dropFiles(company.dir, mission.id);
    throw error;
  }
  return company.state.missions.find((m) => m.id === mission.id);
}

export function stopMission(company, id) {
  const mission = find(requireCompany(company).missions, id, 'mission');
  if (['approved', 'dropped'].includes(mission.status)) {
    throw new GameError('closed', 'This mission is already closed.', 409);
  }
  company.emit('mission.closed', { id, status: 'dropped' });
}

// A job that stopped goes on where it was, with the same conversation and the same files.
export function retryMission(company, id, { moreUsd = 0 } = {}) {
  const state = requireCompany(company);
  const mission = find(state.missions, id, 'mission');
  if (mission.status !== 'failed') throw new GameError('closed', 'This mission is not waiting to go on.', 409);
  find(state.employees, mission.employeeId, 'employee');
  if (typeof moreUsd !== 'number' || !(moreUsd >= 0 && moreUsd <= 1000)) throw new GameError('invalid', '"moreUsd" is an amount from 0 to 1000.');
  company.emit('mission.retried', { id, ...(moreUsd && { extraUsd: moreUsd }) });
}

export function resumeWork(company) {
  if (requireCompany(company).pause) company.emit('work.resumed', {});
}

export function answerQuestion(company, id, input) {
  const state = requireCompany(company);
  const question = find(state.questions, id, 'question');
  if (question.answer) throw new GameError('answered', 'This question already has an answer.', 409);
  // Long enough to paste a price list or some notes. A document is not a house rule.
  const answer = text(input.text, 'text', { max: 8000 });
  let ruleId = null;
  // The question of a job that reads folders may quote them: it does not follow the team into other jobs.
  const { folders } = find(state.missions, question.missionId, 'mission');
  if (input.remember === true && answer.length <= 2000 && !folders) {
    ruleId = company.newId('rule');
    company.emit('rule.added', { rule: { id: ruleId, text: ruleText(question.text, answer), roomId: null } });
  }
  company.emit('question.answered', { id, by: 'boss', text: answer, ruleId });
}

export function submitDelivery(company, mission, { title, summary, session, flaw, checks, review, read }, files) {
  const version = company.state.deliveries.filter((d) => d.missionId === mission.id).length + 1;
  company.emit('delivery.submitted', {
    id: company.newId('d'), missionId: mission.id, employeeId: mission.employeeId, version,
    title, summary, files, seal: sealOf(files), session, ...(flaw && { flaw }),
    ...(checks?.length && { checks }), ...(review && { review }), ...(read?.length && { read }),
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
    const files = collectFiles(missionDir(company.dir, mission.id), mission.attached);
    if (sealOf(files) !== delivery.seal) {
      if (files.length) {
        const session = state.private.sessions[mission.id];
        submitDelivery(company, mission, { ...delivery, review: null, session, flaw: state.private.flaws[id] }, files);
      } else company.emit('mission.failed', { id: mission.id, error: 'files_gone', ask: true });
      throw changed('The files changed after they were handed in. Nothing was approved: look at the new version.');
    }
  }
  // Before the decision is written down: from then on, the next version may be written at any moment.
  if (decision === 'fix') keepVersion(company.dir, delivery);
  company.emit('delivery.decided', { id, decision, note: comment });
  if (decision !== 'fix') {
    company.emit('mission.closed', { id: mission.id, status: decision === 'approve' ? 'approved' : 'dropped' });
  }
}
