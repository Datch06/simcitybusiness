import { spawn } from 'node:child_process';
import path from 'node:path';
import { openCompany } from './core/company.js';
import { diskError, diskReason } from './core/disk.js';
import { GameError } from './core/errors.js';
import { discard } from './core/held.js';
import { createRunner } from './core/runner.js';
import { createFolders } from './folders.js';
import { createMarket } from './market.js';
import { PHONE_PAGE, RELAY } from './config.js';
import { createRemote } from './remote/computer.js';
import { removeKey, saveKey } from './key-page.js';
import { privacyCommand } from './open-browser.js';
import { stageSave } from './save-file.js';
import { replaceCompany, writeSave, restoreCut } from './save-keeping.js';
import { createDoor, readSecret } from './server/door.js';
import { createServer } from './server/http.js';

const PORT_TRIES = 30;
// Taken by another program, or set aside by the system: Windows with Hyper-V or WSL refuses whole ranges of ports.
const PORT_REFUSED = ['EADDRINUSE', 'EACCES'];

// The port asked for, else one of the next ones, else any the system has free: the program starts in every case.
export async function listenFrom(server, port) {
  for (let offset = 0; port && offset <= PORT_TRIES; offset += 1) {
    try {
      return await server.listen(port + offset);
    } catch (error) {
      if (!PORT_REFUSED.includes(error.code)) throw error;
    }
  }
  return server.listen(0);
}

// Failing to open a window of the system is harmless: the page says where to look.
const start = ({ command, args, env }) => spawn(command, args, { stdio: 'ignore', detached: true, env }).on('error', () => {}).unref();

// Wires the company, the runner and the server together, and takes the next free port if needed.
// `doorDir` holds the secret of the page: the demonstration and the company of the player share one.
// `home`, `platform`, `peek` and `launch` exist for the tests only: the personal folder of the player, the system,
// how a folder is tried, and how a program is started. And market and phone: the addresses of a fake market or relay.
export async function startGame({ dir, doorDir = dir, port, webRoot, runner: runnerOptions, prepare, home, platform, peek, launch = start, market: marketOptions, phone: phoneOptions }) {
  // First: nothing to close when it cannot be written.
  const door = createDoor(readSecret(doorDir));
  const folders = createFolders(dir, { home, platform, peek });
  const market = createMarket(dir, marketOptions);
  // Both addresses or no phone link at all.
  const addresses = { relay: RELAY, page: PHONE_PAGE, ...phoneOptions };
  const linkable = Boolean(addresses.relay && addresses.page);
  let company = openCompany({ dir, folders, market, phone: linkable, recover: () => restoreCut(dir) });
  let runner;
  let opening = false;
  let closed = false;
  const phone = linkable ? createRemote({ dir, ...addresses, company: () => (opening || closed ? null : company) }) : null;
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
        if (closed) throw new GameError('opening', 'The app is closing.', 409);
        company.close();
        let copy;
        try {
          copy = replaceCompany(dir, aside, company.state, company.now());
        } finally {
          company = openCompany({ dir, folders, market, phone: linkable });
          runner = newRunner();
          server.replaced(company, copy && { name, copy });
          runner.start();
        }
        return { name, copy };
      } catch (error) {
        throw diskReason(error) ? diskError(error) : error;
      } finally {
        discard(aside);
        opening = false;
      }
    },
  };
  const keys = { save: (body) => saveKey(company.dir, body), remove: () => removeKey(company) };
  const privacy = privacyCommand({ platform });
  const server = createServer(company, { door, saves, keys, phone, ...(privacy && { openPrivacy: () => launch(privacy) }), ...(webRoot && { webRoot }) });
  const newRunner = () => createRunner(company, { ...runnerOptions, onActivity: server.activity });
  runner = newRunner();
  let actual;
  try {
    actual = await listenFrom(server, port);
    prepare?.(company);
    runner.start();
    phone?.start();
  } catch (error) {
    await server.close();
    company.close();
    throw error;
  }
  // Written for the browser to start from (open-browser.js). One per port: two games may be open.
  const opener = path.join(doorDir, `open-${actual}.html`);
  return {
    get company() { return company; },
    // The key the page of this port sends back.
    token: server.token,
    port: actual,
    url: `http://127.0.0.1:${actual}/`,
    link: door.link(actual),
    opener,
    async close() {
      closed = true;
      phone?.stop();
      runner.stop();
      await server.close();
      company.close();
      discard(opener);
    },
  };
}
