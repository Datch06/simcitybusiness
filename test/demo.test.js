import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { answerQuestion, createMission, decideDelivery } from '../src/core/commands-missions.js';
import { prepareDemo } from '../src/demo-setup.js';
import { missionDir } from '../src/core/delivery.js';
import { demoAt, setup, tempDir, until } from '../scripts/testing.js';

const filesOf = (dir, delivery) =>
  delivery.files.map((f) => fs.readFileSync(path.join(missionDir(dir, delivery.missionId), f.path), 'utf8'));

async function play(t, locale) {
  const { company, runner, dir } = setup(t, { engine: demoAt(3000) });
  prepareDemo(company, locale);
  createMission(company, { title: '<script>x</script> =1+1 */ end', brief: 'Odd title', employeeId: 'e7' });
  // A text and a script, so that every kind of file is produced.
  for (const [title, roleId] of [['Write a welcome email', 'writer'], ['Write a script', 'developer']]) {
    createMission(company, { title, employeeId: company.state.employees.find((e) => e.roleId === roleId).id });
  }
  runner.start();
  await until(() => {
    for (const q of company.state.questions) if (!q.answer && q.level === 'boss') answerQuestion(company, q.id, { text: 'Go' });
    for (const d of company.state.deliveries) {
      const mission = company.state.missions.find((m) => m.id === d.missionId);
      if (!d.decision && mission.status === 'review') decideDelivery(company, d.id, { ...d, decision: 'approve', note: '' });
    }
    return company.state.missions.every((m) => m.status === 'approved');
  }, { label: `demo ${locale}`, timeout: 30000 });
  return { company, dir };
}

for (const [locale, sample] of [['en', /Sample (produced by the demo engine|written in advance)/], ['fr', /Exemple (produit par le moteur|écrit d’avance)/]]) {
  test(`the demo plays from start to end in ${locale}`, async (t) => {
    const { company, dir } = await play(t, locale);
    const { state } = company;
    assert.equal(state.employees.length, 9);
    assert.equal(state.rooms.filter((r) => r.kind === 'office').length, 3);
    assert.equal(state.deliveries.length, 5);
    for (const delivery of state.deliveries) {
      const bodies = filesOf(dir, delivery);
      assert.ok(bodies.some((b) => sample.test(b)), 'says it is a sample');
      assert.ok(bodies.every((b) => !/\{(title|brief|decision|fix|sample|author)\}/.test(b)), 'no unfilled placeholder');
      for (const b of bodies) if (b.startsWith('<!doctype')) assert.ok(!b.includes('<script>x'));
    }
    const types = new Set(state.deliveries.flatMap((d) => d.files.map((f) => path.extname(f.path))));
    for (const ext of ['.md', '.html', '.csv', '.js']) assert.ok(types.has(ext), ext);
    assert.ok(state.company.coins > 0 && state.achievements.some((a) => a.id === 'first-delivery'));
    assert.ok(state.quests.find((q) => q.id === 'approve-3').done);
  });
}

test('the first job a newcomer gives to the demo starts at once', async (t) => {
  for (const [locale, title] of [['en', 'Write a welcome message for new customers'], ['fr', 'Écris un message de bienvenue']]) {
    const { company, runner } = setup(t, { engine: demoAt(0.001) });
    prepareDemo(company, locale);
    runner.start();
    const mission = createMission(company, { title });
    await until(() => company.state.missions.find((m) => m.id === mission.id).status === 'working', { label: locale });
  }
});

async function outcome(engine, index, dir) {
  const ctx = {
    mission: { id: `m${index}`, title: `Task ${index}`, brief: '' }, employee: { name: 'A' }, role: { output: 'document' },
    locale: 'en', session: null, input: null, signal: new AbortController().signal, onActivity() {}, dir,
  };
  return (await engine.run(ctx)).kind;
}

test('about one mission in three asks, and the same seed asks the same ones', async (t) => {
  const dir = tempDir(t);
  const run = async () => Promise.all([...Array(90).keys()].map((i) => outcome(demoAt(1e6, 7), i, dir)));
  const first = await run();
  const share = first.filter((k) => k === 'question').length / first.length;
  assert.ok(share > 0.2 && share < 0.47, String(share));
  assert.deepEqual(await run(), first);
});
