// Everything a phone may ask of the game, and nothing else. No setting, no key, no folder, no money, no pack, no save:
// there is no way from here to any of them. Each action picks the fields it knows and leaves the rest.
import fs from 'node:fs';
import { answerQuestion, createMission, decideDelivery, requireCompany } from '../core/commands-missions.js';
import { pieceDir } from '../core/delivery.js';
import { GameError, notFound } from '../core/errors.js';
import { resolveInside } from '../server/static.js';
import { toText } from './protocol.js';

// One message of the relay carries one part of a file.
export const PART_BYTES = 64 * 1024;
export const FILE_BYTES = 1536 * 1024;
const SHOWN = 12;
const STATE_BYTES = 100 * 1024;

const cut = (value, max) => String(value ?? '').slice(0, max);

const waitingDelivery = (state, id) => {
  const delivery = state.deliveries.find((d) => d.id === id);
  const mission = delivery && state.missions.find((m) => m.id === delivery.missionId);
  if (!delivery) throw notFound('delivery', cut(id, 40));
  if (delivery.decision || mission.status !== 'review' || mission.deliveryId !== id) {
    throw new GameError('decided', 'This delivery is no longer waiting for a decision.', 409);
  }
  return delivery;
};

const bossQuestions = (state) => state.questions.filter((q) => !q.answer && q.level === 'boss'
  && state.missions.some((m) => m.id === q.missionId && m.status === 'question'));

// What the phone shows. Written out field by field: what the page of the computer knows is not sent as it is.
function look(company) {
  const view = company.view();
  if (!view.company) return { company: null };
  const who = (id) => view.employees.find((e) => e.id === id)?.name ?? '';
  const deliveries = view.missions.filter((m) => m.status === 'review')
    .map((m) => view.deliveries.find((d) => d.id === m.deliveryId)).filter((d) => d && !d.decision);
  const questions = bossQuestions(view);
  const seen = {
    company: { name: view.company.name, locale: view.company.locale },
    real: view.settings.engine === 'api',
    paused: Boolean(view.pause || view.disk),
    working: view.missions.filter((m) => m.status === 'working' || m.status === 'queued').length,
    // Stopped jobs are dealt with at the desk: going on may take money.
    stuck: view.missions.filter((m) => m.status === 'failed' && m.needsYou).length,
    total: deliveries.length + questions.length,
    deliveries: deliveries.slice(0, SHOWN).map((d) => ({
      id: d.id, version: d.version, seal: d.seal, title: cut(d.title, 200), summary: cut(d.summary, 2000), who: who(d.employeeId),
      files: d.files.map(({ path, kind, bytes, sha256 }) => ({ path, kind, bytes, sha256 })),
      checks: (d.checks ?? []).slice(0, 10).map((c) => cut(c, 300)),
      review: d.review ? { by: who(d.review.by), note: cut(d.review.note, 600) } : null,
    })),
    questions: questions.slice(0, SHOWN).map((q) => ({
      id: q.id, who: who(q.employeeId), text: cut(q.text, 4000), options: (q.options ?? []).slice(0, 6).map((o) => cut(o, 300)),
      chiefNote: q.chiefNote ? cut(q.chiefNote, 600) : null,
    })),
    people: view.employees.filter((e) => e.roleId !== 'receptionist').slice(0, 60).map(({ id, name, title }) => ({ id, name, title })),
  };
  // One message must hold it: what is shown first is kept, the rest comes once these are dealt with.
  while (new TextEncoder().encode(JSON.stringify(seen)).length > STATE_BYTES && seen.deliveries.length + seen.questions.length > 1) {
    (seen.deliveries.length > seen.questions.length ? seen.deliveries : seen.questions).pop();
  }
  return seen;
}

function read(company, { delivery: id, path, from = 0 }) {
  const delivery = waitingDelivery(requireCompany(company), id);
  // Only a file the delivery lists: pieceDir refuses the others.
  const dir = pieceDir(company, delivery.id, path);
  const file = resolveInside(dir, path);
  const size = fs.statSync(file).size;
  if (size > FILE_BYTES) throw new GameError('phone_too_big', 'This file is too big for the phone.', 413);
  if (!Number.isInteger(from) || from < 0 || from > size) throw new GameError('invalid', '"from" is a place in the file.');
  return { size, from, data: toText(new Uint8Array(fs.readFileSync(file).subarray(from, from + PART_BYTES))) };
}

function decide(company, { delivery, version, seal, decision, note }) {
  decideDelivery(company, delivery, { version, seal, decision, note });
  return { done: true };
}

// An answer from the phone is for this once: a house rule, which holds for every job to come, is written at the desk.
function answer(company, { question, text }) {
  if (!bossQuestions(requireCompany(company)).some((q) => q.id === question)) {
    throw new GameError('answered', 'This question is not waiting for you.', 409);
  }
  answerQuestion(company, question, { text, remember: false });
  return { done: true };
}

// A job like one given at the desk, without files and without folders. It keeps the limits that are set.
function mission(company, { title, brief, employeeId }) {
  return { id: createMission(company, { title, brief, ...(employeeId && { employeeId }) }).id };
}

export const ACTIONS = { state: look, read, decide, answer, mission };
// Those that change something: one held back on the way does nothing.
export const CHANGES = ['decide', 'answer', 'mission'];

export function act(company, name, args) {
  if (!Object.hasOwn(ACTIONS, name)) throw new GameError('phone_forbidden', 'A phone cannot ask for this.', 403);
  return ACTIONS[name](company, args && typeof args === 'object' ? args : {});
}
