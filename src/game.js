import { openCompany } from './core/company.js';
import { createRunner } from './core/runner.js';
import { createServer } from './server/http.js';

const PORT_TRIES = 30;

// Wires the company, the runner and the server together, and takes the next free port if needed.
export async function startGame({ dir, port, webRoot, runner: runnerOptions, prepare }) {
  const company = openCompany({ dir });
  const server = createServer(company, webRoot ? { webRoot } : undefined);
  const runner = createRunner(company, { ...runnerOptions, onActivity: server.activity });
  let actual;
  try {
    for (let offset = 0; actual === undefined; offset += 1) {
      try {
        actual = await server.listen(port && port + offset);
      } catch (error) {
        if (error.code !== 'EADDRINUSE' || offset >= PORT_TRIES) throw error;
      }
    }
    prepare?.(company);
    runner.start();
  } catch (error) {
    await server.close();
    company.close();
    throw error;
  }
  return {
    company,
    token: server.token,
    port: actual,
    url: `http://127.0.0.1:${actual}/`,
    async close() {
      runner.stop();
      await server.close();
      company.close();
    },
  };
}
