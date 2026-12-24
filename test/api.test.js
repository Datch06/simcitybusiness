import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { answerQuestion, decideDelivery, stopMission } from '../src/core/commands-missions.js';
import { costOf } from '../src/engines/api/pricing.js';
import { apiGame, call, deliver, delivered, reply, write } from '../scripts/fake-api.js';
import { until } from '../scripts/testing.js';

const lastMessage = (request) => request.body.messages.at(-1);

test('a mission is delivered, counted and saved', async (t) => {
  const game = await apiGame(t, [delivered()]);
  game.start();
  await game.settled('review');
  const [{ headers, body, url }] = game.api.requests;
  assert.equal(url, '/v1/messages');
  assert.equal(headers['anthropic-version'], '2026-10-21');
  assert.ok(headers['x-api-key']);
  assert.equal(body.model, 'claude-opus-5-6');
  assert.deepEqual(body.output_config, { effort: 'medium' });
  assert.deepEqual(body.cache_control, { type: 'ephemeral' });
  assert.ok(body.max_tokens > 0 && body.max_tokens <= 16000);
  assert.equal(body.thinking, undefined);
  assert.equal(body.temperature, undefined);
  assert.ok(!body.tools.some((tool) => tool.name === 'web_search'), 'the role has no web access');
  assert.match(body.system, /English/);

  const cost = costOf('claude-opus-5-6', { input_tokens: 1000, output_tokens: 200 });
  assert.equal(cost, 0.008);
  assert.equal(game.mission().costUsd, cost);
  assert.equal(game.company.view().spend.todayUsd, cost);
  const ref = game.company.state.private.sessions[game.mission().id];
  assert.deepEqual(Object.keys(ref).sort(), ['sid', 'turn']);
  const file = path.join(game.dir, 'sessions', `${game.mission().id}.json`);
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  const log = fs.readFileSync(path.join(game.dir, 'events.jsonl'), 'utf8');
  assert.ok(!log.includes('write_file'), 'the conversation is not in the journal');
});

test('a question, then the same conversation goes on; a fix does too', async (t) => {
  const thinking = { type: 'thinking', thinking: '', signature: 'opaque' };
  const game = await apiGame(t, [
    reply([thinking, write('w1'), call('q1', 'ask_boss', { text: 'Which tone?', options: ['warm', 'dry'], suggestion: 'warm' })]),
    reply([deliver('d1')]),
    reply([write('w2', 'result.md', '# Shorter\n'), deliver('d2')]),
  ]);
  game.start();
  await game.settled('question');
  const [question] = game.company.state.questions;
  assert.deepEqual([question.text, question.options, question.suggestion], ['Which tone?', ['warm', 'dry'], 'warm']);
  answerQuestion(game.company, question.id, { text: 'warm', remember: true });
  await game.settled('review');

  const [first, second] = game.api.requests.map((r) => r.body);
  assert.equal(second.system, first.system, 'the system prompt never changes');
  assert.deepEqual(second.tools, first.tools);
  assert.deepEqual(second.messages[0], first.messages[0]);
  assert.deepEqual(second.messages[1].content[0], thinking, 'thinking goes back untouched');
  const results = lastMessage(game.api.requests[1]).content;
  assert.deepEqual(results.map((r) => [r.type, r.tool_use_id]), [['tool_result', 'w1'], ['tool_result', 'q1']]);
  assert.match(results[1].content, /warm/);
  assert.match(results[1].content, /"an_employee_asked":"Which tone\?","the_boss_answered":"warm"/);

  const [d] = game.company.state.deliveries;
  decideDelivery(game.company, d.id, { version: 1, seal: d.seal, decision: 'fix', note: 'make it shorter' });
  await until(() => game.company.state.deliveries.length === 2, { label: 'second version' });
  const third = game.api.requests[2].body;
  assert.deepEqual(third.messages.slice(0, second.messages.length), second.messages, 'append only');
  const [fix] = lastMessage(game.api.requests[2]).content;
  assert.equal(fix.tool_use_id, 'd1');
  assert.match(fix.content, /make it shorter/);
});

test('stopping a mission cuts the request and keeps an estimate of its cost', async (t) => {
  const game = await apiGame(t, ['hang']);
  game.start();
  await until(() => game.api.requests.length === 1, { label: 'request' });
  stopMission(game.company, game.mission().id);
  await until(() => game.api.closed === 1, { label: 'connection closed' });
  assert.equal(game.mission().status, 'dropped');
  await until(() => game.mission().costUsd > 0, { label: 'estimate' });
  assert.ok(game.mission().costUsd <= 0.5);
});

test('an empty folder is not a delivery, and silence is nudged once', async (t) => {
  const game = await apiGame(t, [
    reply([deliver('d1')]),
    reply([{ type: 'text', text: 'Done.' }], 'end_turn'),
    reply([{ type: 'text', text: 'Really.' }], 'end_turn'),
  ]);
  game.start();
  await game.settled('failed');
  assert.equal(game.mission().error, 'no_delivery');
  assert.equal(lastMessage(game.api.requests[1]).content[0].is_error, true);
  assert.equal(typeof lastMessage(game.api.requests[2]).content, 'string');
});

test('a cut answer is lost, asked again in smaller files, and its tools are not run', async (t) => {
  const cut = reply([write('w0', 'partial.md', 'half')], 'max_tokens');
  const game = await apiGame(t, [cut, delivered()], { settings: { missionBudgetUsd: 2 } });
  game.start();
  await game.settled('review');
  assert.deepEqual(game.api.requests.map((r) => r.body.max_tokens), [16000, 16000]);
  const [first, second] = game.api.requests.map((r) => r.body.messages);
  assert.deepEqual(second.slice(0, first.length), first);
  assert.match(lastMessage(game.api.requests[1]).content, /smaller files/);
  assert.deepEqual(game.company.state.deliveries[0].files.map((f) => f.path), ['result.md']);

  const twice = await apiGame(t, [cut, cut], { settings: { missionBudgetUsd: 2 } });
  twice.start();
  await twice.settled('failed');
  assert.equal(twice.mission().error, 'truncated');
});

test('a refusal ends the mission', async (t) => {
  const game = await apiGame(t, [reply([], 'refusal')]);
  game.start();
  await game.settled('failed');
  assert.equal(game.mission().error, 'refused');
});

test('the chief judges through the same budget, and escalates for a newcomer', async (t) => {
  const game = await apiGame(t, [
    reply([call('q1', 'ask_boss', { text: 'Blue or red?' })]),
    reply([call('j1', 'answer', { answer: 'Blue' })]),
  ], { settings: { chiefAnswers: true } });
  game.start();
  await until(() => game.company.state.questions[0]?.level === 'boss', { label: 'escalation' });
  assert.equal(game.company.state.questions[0].chiefNote, 'Blue');
  assert.deepEqual(game.api.requests[1].body.tools.map((tool) => tool.name), ['answer', 'pass_up']);
  assert.equal(game.mission().costUsd, 0.016);
});
