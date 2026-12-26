// A local stand-in for the Messages API, and a game wired to it. For the tests only.
import http from 'node:http';
import { createMission } from '../src/core/commands-missions.js';
import { changeSettings, foundCompany } from '../src/core/commands-world.js';
import { createApiEngine } from '../src/engines/api/index.js';
import { writeKey } from '../src/engines/api/key.js';
import { cleanup, scriptedEngine, setup, tempDir, until } from './testing.js';

export const FAKE_KEY = 'fake-key-for-tests-only-000000';

export const reply = (content, stop = 'tool_use', usage = { input_tokens: 1000, output_tokens: 200 }) =>
  ({ body: { type: 'message', role: 'assistant', content, stop_reason: stop, usage } });
export const call = (id, name, input = {}) => ({ type: 'tool_use', id, name, input });
export const write = (id, file = 'result.md', content = '# Done\n') => call(id, 'write_file', { path: file, content });
export const deliver = (id, checks = []) => call(id, 'deliver', { title: 'Result', summary: 'All written.', to_check: checks });
export const passOn = (note = 'Clear and complete.') => reply([call('c1', 'pass_on', { note })]);
export const sendBack = (problems, told) => reply([call('c1', 'send_back', { problems, ...(told && { for_boss: told }) })]);
export const delivered = () => reply([write('w1'), deliver('d1')]);
export const failure = (status, type, message = 'no', headers = {}, details) =>
  ({ status, headers, body: { type: 'error', error: { type, message, details } } });

// An answer on its way: it leaves when the test calls `send`.
export function later(answer) {
  let send;
  const after = new Promise((resolve) => { send = resolve; });
  return { ...answer, after, send };
}

// `script` is a list consumed one answer per request. 'hang' never answers, 'drop' cuts the line before the answer,
// 'half' in the middle of it.
export async function fakeApi(t, script = []) {
  const requests = [];
  const api = { requests, script, closed: 0 };
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      requests.push({ url: req.url, headers: req.headers, body: JSON.parse(Buffer.concat(chunks)) });
      const next = script.shift() ?? failure(400, 'invalid_request_error', 'script is over');
      if (next === 'drop') return req.socket.destroy();
      if (next === 'hang') return res.on('close', () => { api.closed += 1; });
      if (next === 'half') {
        res.writeHead(200, { 'content-type': 'application/json', 'content-length': 500 });
        return res.write('{"type":"message","content":[', () => req.socket.destroy());
      }
      const answer = () => {
        res.writeHead(next.status ?? 200, { 'content-type': 'application/json', ...next.headers });
        res.end(JSON.stringify(next.body));
      };
      return next.after ? next.after.then(answer) : answer();
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  cleanup(t, () => { server.closeAllConnections(); server.close(); });
  api.url = `http://127.0.0.1:${server.address().port}`;
  return api;
}

export async function apiGame(t, script, { settings = {}, key = FAKE_KEY, env = {}, dir = tempDir(t), now, baseUrl, sleep, folders } = {}) {
  const api = await fakeApi(t, script);
  const waits = [];
  if (key) writeKey(dir, key);
  const engine = createApiEngine({ baseUrl: baseUrl ?? api.url, env, sleep: async (ms) => { waits.push(ms); await sleep?.(ms); } });
  const game = setup(t, { engines: (id) => (id === 'api' ? engine : scriptedEngine()), dir, now, folders });
  if (!game.company.state.company) foundCompany(game.company, { name: 'Test' });
  // The chief is asked for by the tests that are about it: each of its readings is a request.
  changeSettings(game.company, { engine: 'api', chiefAnswers: false, chiefReviews: false, ...settings });
  game.runner.start();
  const mission = () => game.company.state.missions.at(-1);
  return {
    ...game, api, waits, mission,
    start: (title = 'Write a note', employeeId = 'e3') => createMission(game.company, { title, employeeId }),
    paused: (reason) => until(() => game.company.state.pause?.reason === reason, { label: `pause: ${reason}` }),
    settled: (status) => until(() => mission().status === status, { label: status }),
  };
}
