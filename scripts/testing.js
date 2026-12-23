// Shared helpers for the tests. Kept out of test/ so the test runner does not run it.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { openCompany } from '../src/core/company.js';
import { createRunner } from '../src/core/runner.js';
import { createDemoEngine } from '../src/engines/demo.js';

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

export function setup(t, { engine = scriptedEngine(), dir = tempDir(t), now, chiefDelayMs = 1 } = {}) {
  const company = openCompany({ dir, now });
  const runner = createRunner(company, { engines: () => engine, chiefDelayMs, tickMs: 20 });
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
