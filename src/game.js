import fs from 'node:fs';
import path from 'node:path';
import { openCompany } from './core/company.js';
import { diskError, diskReason } from './core/disk.js';
import { GameError } from './core/errors.js';
import { createRunner } from './core/runner.js';
import { stageSave } from './save-file.js';
import { replaceCompany, writeSave } from './save-keeping.js';
import { createServer } from './server/http.js';

const PORT_TRIES = 30;

// Wires the company, the runner and the server together, and takes the next free port if needed.
export async function startGame({ dir, port, webRoot, runner: runnerOptions, prepare }) {
  let company = openCompany({ dir });
  let runner;
  let opening = false;
  let closed = false;
  const saves = {
    write: () => writeSave(company),
    // Another company takes the place of this one, without stopping the game. -> { name, copy }
    async open(text) {
      if (opening || closed) throw new GameError('opening', 'A company is being opened already.', 409);
      opening = true;
      const aside = path.join(dir, '.opening');
      try {
        // Refused here, nothing has moved.
        const name = stageSave(text, aside);
        // What is on its way ends in the company it began in, its cost included.
        await runner.stop();
        if (closed) throw new GameError('opening', 'The game is closing.', 409);
        company.close();
        let copy;
        try {
          copy = replaceCompany(dir, aside, company.state, company.now());
        } finally {
          company = openCompany({ dir });
          runner = newRunner();
          server.replaced(company, copy && { name, copy });
          runner.start();
        }
        return { name, copy };
      } catch (error) {
        throw diskReason(error) ? diskError(error) : error;
      } finally {
        fs.rmSync(aside, { recursive: true, force: true });
        opening = false;
      }
    },
  };
  const server = createServer(company, { saves, ...(webRoot && { webRoot }) });
  const newRunner = () => createRunner(company, { ...runnerOptions, onActivity: server.activity });
  runner = newRunner();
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
    get company() { return company; },
    token: server.token,
    port: actual,
    url: `http://127.0.0.1:${actual}/`,
    async close() {
      closed = true;
      runner.stop();
      await server.close();
      company.close();
    },
  };
}
