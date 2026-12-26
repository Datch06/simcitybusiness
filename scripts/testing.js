// Shared helpers for the tests. Kept out of test/ so the test runner does not run it.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { openCompany } from '../src/core/company.js';
import { createRunner } from '../src/core/runner.js';
import { createDemoEngine } from '../src/engines/demo.js';

// The tests play whole working days in seconds, in folders thrown away at the end. Waiting for the disk to hold each
// line of a journal protects nothing there, and on a slow disk that wait alone outlasts the time limits.
// test/disk.test.js sees to it that the game still asks for it, with the real call.
export const realSync = fs.fsyncSync;
fs.fsyncSync = () => {};

// Cleanups run last in, first out: a game is closed before its folder is removed.
const stacks = new WeakMap();
export function cleanup(t, task) {
  if (!stacks.has(t)) {
    const stack = [];
    stacks.set(t, stack);
    t.after(async () => { for (const run of stack.reverse()) await run(); });
  }
  stacks.get(t).push(task);
}

export function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'game-test-'));
  cleanup(t, () => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export async function until(check, { timeout = 10000, label = 'condition' } = {}) {
  const end = Date.now() + timeout;
  for (;;) {
    const value = check();
    if (value) return value;
    if (Date.now() > end) throw new Error(`Timed out waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}

// An engine whose answers the test writes itself.
export function scriptedEngine(script = {}) {
  return {
    id: 'demo',
    async run(ctx) {
      if (script.run) return script.run(ctx);
      fs.writeFileSync(path.join(ctx.dir, 'result.md'), `# ${ctx.mission.title}\n`);
      return { kind: 'delivery', title: ctx.mission.title, summary: 'done', session: { done: true } };
    },
    judge: async (ctx) => (script.judge ? script.judge(ctx) : { escalate: 'your call' }),
  };
}

export const demoAt = (speed, seed = 1) => createDemoEngine({ speed, seed });

export function setup(t, { engine = scriptedEngine(), engines = () => engine, dir = tempDir(t), now, chiefDelayMs = 1, folders } = {}) {
  const company = openCompany({ dir, now, folders });
  const runner = createRunner(company, { engines, chiefDelayMs, tickMs: 20 });
  cleanup(t, () => { runner.stop(); company.close(); });
  return { company, runner, dir };
}

export function request(port, { method = 'GET', path: target = '/', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: target, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

// A company that has already played: as many approvals and coins as asked, without waiting for them.
export function grow(company, { level = 0, coins = 0 }) {
  const { state } = company;
  while (company.state.company.level < level) {
    const [id, delivery] = [company.newId('m'), company.newId('d')];
    const { id: employeeId, roomId } = state.employees.at(-1);
    company.emit('mission.created', { mission: { id, title: 'Earlier work', brief: '', employeeId, roomId, from: 'start' } });
    company.emit('delivery.submitted', { id: delivery, missionId: id, employeeId, version: 1, title: 'Earlier work', summary: '', files: [], seal: 'x' });
    company.emit('delivery.decided', { id: delivery, decision: 'approve', note: '' });
    company.emit('mission.closed', { id, status: 'approved' });
  }
  while (company.state.company.coins < coins) company.emit('quest.claimed', { id: 'approve-50' });
}
