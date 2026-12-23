import test from 'node:test';
import assert from 'node:assert/strict';
import { matchRule, ruleText } from '../src/core/chain.js';
import * as world from '../src/core/commands-world.js';
import { answerQuestion, createMission } from '../src/core/commands-missions.js';
import { scriptedEngine, setup, until } from '../scripts/testing.js';

const QUESTION = 'Which colour for the cover page?';
const asking = (judge) => scriptedEngine({
  judge,
  run: (ctx) => (ctx.input
    ? { kind: 'failed', reason: `got:${ctx.input.text}` }
    : { kind: 'question', text: QUESTION, options: ['Blue', 'Red'], suggestion: 'Blue', session: 1 }),
});

function begin(t, judge, employeeId = 'e3') {
  const game = setup(t, { engine: asking(judge) });
  world.foundCompany(game.company, { name: 'Test' });
  return { ...game, mission: () => createMission(game.company, { title: 'Cover', employeeId }) };
}
const firstQuestion = (company, filter) => until(() => company.state.questions.find(filter), { label: 'question' });

test('a house rule answers before anyone else', async (t) => {
  let judged = 0;
  const { company, runner, mission } = begin(t, () => { judged += 1; return { escalate: '' }; });
  world.addRule(company, { text: ruleText(QUESTION, 'Green') });
  runner.start();
  mission();
  const question = await firstQuestion(company, (q) => q.answer);
  assert.deepEqual([question.answer.by, question.answer.text], ['chief', 'Green']);
  assert.equal(company.state.rules[0].uses, 1);
  assert.equal(judged, 0);
  await until(() => company.state.missions[0].error === 'got:Green', { label: 'engine got the answer' });
});

test('without a rule the question goes up to the boss, with the chief’s note', async (t) => {
  const { company, runner, mission } = begin(t, () => ({ escalate: 'your call' }));
  runner.start();
  mission();
  const question = await firstQuestion(company, (q) => q.level === 'boss');
  assert.equal(question.chiefNote, 'your call');
  assert.equal(company.state.employees.find((e) => e.id === 'e3').status, 'asking');
});

test('below trust 70 the chief may only advise', async (t) => {
  const { company, runner, mission } = begin(t, () => ({ answer: 'Blue' }));
  runner.start();
  mission();
  const question = await firstQuestion(company, (q) => q.level === 'boss');
  assert.equal(question.answer, null);
  assert.equal(question.chiefNote, 'Blue');
});

test('from trust 70 the chief settles it', async (t) => {
  const { company, runner, mission } = begin(t, () => ({ answer: 'Blue' }));
  // The state object is replaced at each event, so trust is set on the live one just before asking.
  runner.start();
  mission();
  company.state.employees.find((e) => e.id === 'e3').trust = 70;
  const question = await firstQuestion(company, (q) => q.answer);
  assert.equal(question.answer.by, 'chief');
});

test('a chief’s own question goes straight to the boss', async (t) => {
  const { company, runner, mission } = begin(t, () => assert.fail('not asked'), 'e2');
  runner.start();
  mission();
  const question = await firstQuestion(company, () => true);
  assert.equal(question.level, 'boss');
});

test('"remember" turns the boss answer into a rule that serves next time', async (t) => {
  const { company, runner, mission } = begin(t);
  runner.start();
  mission();
  const question = await firstQuestion(company, (q) => q.level === 'boss');
  answerQuestion(company, question.id, { text: 'Red', remember: true });
  assert.throws(() => answerQuestion(company, question.id, { text: 'Blue' }), { code: 'answered' });
  createMission(company, { title: 'Second cover', employeeId: 'e4' });
  const next = await firstQuestion(company, (q) => q.id !== question.id && q.answer);
  assert.deepEqual([next.answer.by, next.answer.text], ['chief', 'Red']);
});

test('rules stay in their room and ignore unrelated questions', () => {
  const rules = [{ id: 'r', text: ruleText(QUESTION, 'Green'), roomId: 'studio' }];
  assert.equal(matchRule(rules, QUESTION, 'lab'), null);
  assert.equal(matchRule(rules, 'How long should the report be?', 'studio'), null);
  assert.equal(matchRule(rules, 'Which colour for the cover?', 'studio').answer, 'Green');
});
