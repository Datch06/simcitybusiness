import { CHIEF_TRUST } from './progress.js';

const SEPARATOR = ' → ';
const MATCH = 0.6;

const words = (value) => new Set(
  value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2),
);

export const ruleText = (question, answer) => `${question}${SEPARATOR}${answer}`;

// A rule born from an answer reads "question → answer": the question is what gets
// compared. A rule written by hand is compared as a whole and is its own answer.
export function matchRule(rules, question, roomId) {
  const asked = words(question);
  let best = null;
  for (const rule of rules) {
    if (rule.roomId && rule.roomId !== roomId) continue;
    const cut = rule.text.indexOf(SEPARATOR);
    const known = words(cut < 0 ? rule.text : rule.text.slice(0, cut));
    const shared = [...known].filter((w) => asked.has(w)).length;
    const score = shared / Math.min(known.size, asked.size || 1);
    if (shared >= 2 && score >= MATCH && score > (best?.score ?? 0)) {
      best = { rule, score, answer: cut < 0 ? rule.text : rule.text.slice(cut + SEPARATOR.length) };
    }
  }
  return best && { rule: best.rule, answer: best.answer };
}

export function chiefOf(state, employee) {
  return state.employees.find((e) => e.isChief && e.roomId === employee.roomId) ?? null;
}

export function firstLevel(state, employee) {
  const chief = chiefOf(state, employee);
  return state.settings.chiefAnswers && chief && chief.id !== employee.id ? 'chief' : 'boss';
}

// -> { answer, ruleId } or { escalate: note }
export async function consultChief({ state, question, engine, signal, ...extra }) {
  const employee = state.employees.find((e) => e.id === question.employeeId);
  const chief = chiefOf(state, employee);
  const match = matchRule(state.rules, question.text, employee.roomId);
  if (match) return { answer: match.answer, ruleId: match.rule.id };
  const verdict = await engine.judge({
    question, chief, rules: state.rules, locale: state.company.locale, signal,
    model: state.settings.model, ...extra,
  });
  // Without a matching rule, the chief only decides for someone who has earned it.
  if (typeof verdict.answer === 'string') {
    return employee.trust >= CHIEF_TRUST ? { answer: verdict.answer, ruleId: null } : { escalate: verdict.answer };
  }
  return { escalate: verdict.escalate ?? null };
}
