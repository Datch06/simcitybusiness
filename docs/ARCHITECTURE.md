# Architecture

> The name of the app lives in one place only: `src/config.js` (`APP_NAME`, `SLUG`). Never hard-code it elsewhere; `scripts/set-name.js` changes it.

## The idea in five lines

You run a company. Your employees are real AI agents, and the work they do is real.
You hand out missions, people walk to their desk and get to work, and when they are stuck they do not
interrupt you: they ask their chief first. Only what a chief cannot settle reaches your office.
Finished work is brought to you, you look at it and you decide. Approved work makes the company grow.

It is a 3D office on the surface and a decision system underneath. The app is never decorative:
**every animation, badge and coin is caused by something that really happened.**

## Rules that never bend

1. **Local first.** The server listens on `127.0.0.1` only. No account, no telemetry, no outgoing call except the ones the chosen engine makes, those to a market when an address is written for one ([MARKET.md](MARKET.md)), and those to the relay of the phone link when its addresses are written and the user switched it on ([PHONE.md](PHONE.md)). No address is.
2. **Zero runtime dependency.** Node 20 or later, plain ES modules, no build step for the installed app. The only vendored library is three.js (MIT), which holds a copy of earcut (ISC).
3. **Safe by default.** An employee works inside its own mission folder. No shell command, and no access to the rest of the disk, except reading the folders the boss opened and gave to that mission ([ENGINES.md](ENGINES.md)).
4. **The seal.** An approval is worth only for the exact version the boss saw: it carries the SHA-256 of the files. If anything changes, the approval is void and the piece comes back.
5. **Nothing leaves without the boss.** No level, no trust score and no pack can ever unlock sending, publishing, paying or deleting outside the mission folder.
6. **Try it for free.** The `demo` engine runs a whole company without any AI and without any key.
7. **Several languages**, listed in `web/languages.js` alone; English takes over wherever one says nothing ([LANGUAGES.md](LANGUAGES.md)). No user-facing string in the code: the page reads `web/i18n/*.json`, the terminal and the company journal `src/i18n/*.json`. The start files, which run before Node, hold their own lines.

## Layout

```
bin/cli.js              start the app: node bin/cli.js [--demo] [--port 4870] [--data DIR] [--lang en|fr|es|de|it|pt-BR] [--speed N] [--no-open]
                        also: key [--forget], open FILE
Start on Mac.command, Start on Windows.bat, start.sh   the demo by double-click
src/config.js           name, slug, version, public addresses, data folder
src/game.js             wires the company, the runner and the server
src/demo-setup.js       the demo company of a first launch
src/core/store.js       append-only event log (events.jsonl) + snapshot, crash safe
src/core/company.js     opens a company: the only place events are born
src/core/commands-*.js  what the user can ask: each one checks, then emits events
src/core/reducer.js, reduce-*.js   the pure reducer apply(state, event)
src/core/state.js, derive.js       initial and public state, what each employee is doing
src/core/delivery.js    the files handed in, and their seal
src/core/options.js     what the page reads to build its forms
src/core/disk.js        what happens when the disk refuses to write
src/core/held.js        renaming and deleting what another program holds for a moment (Windows)
src/core/names.js       file names every system can keep
src/core/chain.js       the decision chain: employee -> chief -> boss, house rules
src/core/attach.js      the text files given with a mission: names, sizes, where they go
src/core/progress.js    XP, levels, coins, trust, achievements, quests (pure functions)
src/core/runner.js      gives missions to the engine, respects energy and concurrency
src/engines/index.js    engine interface and registry
src/engines/demo.js     simulated company, deterministic with a seed
src/engines/api/        real work through the user's own API key (see ENGINES.md)
src/core/budget.js      money left today and per mission, and what is put aside for requests on their way
src/core/quote.js       what the next job will probably cost
src/key-command.js      `node bin/cli.js key [--forget]`
src/key-page.js         the key pasted in the page: written like the command does, never given back
src/market.js           the market: what it offers, what was said yes to, the pack checked against its fingerprint
src/open-browser.js     the command that opens the browser, on each system
src/save-file.js        a demo company in one file: `node bin/cli.js open FILE`
src/save-keeping.js     the same from the settings of the installed app, with a safety copy
src/start-trouble.js    why the app cannot start, said in the user's language (window and start files)
src/packs/*.js          manifest validation, safety scan, install, remove, translations (format: PACKS.md)
src/templates/          the starting team, the roles and the shop
src/skills.js           the basic know-how: which sheet a job calls for, and the list of the office book
skills/                 skills.json, one short sheet per kind of job in English and French, and per language its names and cues. Not in the web page
src/i18n/               texts of the terminal and of the company journal
src/server/http.js      static files, REST, Server-Sent Events
src/server/door.js      the secret of the data folder, the key it is exchanged for, the page shown without it
src/server/security.js  who may ask what, and how big
src/server/routes.js    the table of commands, without a word about HTTP: the web page uses it too
src/remote/             the phone link: what the two ends say, and the closed list of what a phone may ask (PHONE.md)
relay/                  the blind relay between them, a Cloudflare Worker. Not deployed by the app
phone/                  the page the phone opens, made into a folder by scripts/build-phone.js
web/index.html          one page
web/app.js              wires state, scene and HUD together
web/scene/*.js          three.js office
web/hud/*.js            panels, badges, sounds
web/hud/api.js          the only door between the page and the app
web/hud/guide.js        the questions of the reception, at the first launch and from the settings
web/hud/phone.js        "Link my phone" in the settings, only when the app has a relay. Its texts: web/i18n/phone/
web/hud/work.js         all that was approved, in the office book: read again, saved
web/hud/market.js       the market tab of the office book, only when the app has a market. Its texts: web/i18n/market/
web/hud/steps.js        their list and where each one stands, also the places kept for what is not built yet
web/languages.js        the only list of languages
web/i18n/*.json         texts of the page
web/vendor/three/       three.js, LICENSE, PROVENANCE.txt
play/                   what the demo needs to run in a page without a server (see below)
scripts/build-web.js    makes that page: dist-web/
scripts/fake-market.js  a local stand-in for the market, for the tests and to try the screen
scripts/leak-scan.js    refuses keys and personal data before they are published
scripts/set-name.js     changes the name of the app and its public addresses
scripts/package.js      makes the download with Node.js inside: dist-package/ (see below)
scripts/archive.js      reads and writes the ZIP and tar.gz files of the package
scripts/node-pinned.json   the Node.js a package carries: its version and the fingerprints
scripts/check-package.js   starts the demo from an unpacked package and asks for the page
packs/                  packs shipped with the app
test/                   node --test
```

## The package with Node.js inside

`scripts/package.js <system>` puts in one folder the files git follows (without `test/` and the files of git), the start file of that system, and `runtime/`: the Node.js program and its license, taken from the official archive. The archive is checked against `node-pinned.json` before it is opened. To change the version of Node.js, change that file alone, with the fingerprints of the `SHASUMS256.txt` of the new version.

- **No tool and no dependency.** `archive.js` writes the ZIP and tar.gz itself, and gives the right to run by name, so a package made on Windows still starts on a Mac.
- **Start.** The start files try `runtime/` first, then the Node.js of the computer. The app shows `./runtime/node …` for its key command when it runs on the one it carries.
- **Workflow.** `.github/workflows/package.yml`, started by hand, makes the six packages and starts the demo from one on Mac, Windows and Linux. It can only read the repository.
- **Tools for a trade: a place kept, nothing built.** Some trades will need programs of their own (for video: ffmpeg and whisper). They would go in `tools/<trade>/`, next to `runtime/`, one set for each system, and be fetched only when the user takes that trade, with the same rule as Node.js: address and fingerprint written in the repository, checked before anything is opened. Their licenses have to be read first. Today nothing fetches or runs them, a pack never runs anything, and employees cannot run commands: that would be a decision of its own.

## The demo in a web page

`scripts/build-web.js` copies the files of the app, unchanged, next to a page. There is no second app to maintain: only two thin borders are replaced, by the import map of the page.

| Border | On the computer | In the page |
| --- | --- | --- |
| between the page and the app | `web/hud/api.js`: HTTP and Server-Sent Events | `play/api.js`: calls the same table of commands directly |
| between the app and the machine | `node:fs`, `node:crypto`, `node:path`… | `play/node/`: a disk in memory, SHA-256, paths |

`src/engines/index.js` is replaced too, by a list with the demo engine alone: the code that does real work is not in the folder.

- **Start.** `play/start.js` puts the texts and the packs on the disk in memory (`game-files.json`), then the company kept in the browser, and only then loads the app. `game-files.json` holds English; each other language has its `game-files.<code>.json`, fetched when a user takes it, and all of them before a pack is installed, so that it is copied whole.
- **Weight.** The 3D library comes last. The simple view is used meanwhile, and stays if the browser asks to save data. The comments of three.js are left out, its license is not.
- **Keeping the company.** Every write on the disk goes to IndexedDB (`play/keep.js`). The last tab opened owns the company, and each write checks the owner in the same transaction: an older tab can stop, never overwrite.
- **No storage.** The app works all the same, and the strip at the top says that nothing is kept.
- **On a phone.** The build also writes `sw.js` next to the pages, and in the folder one manifest per language and the icons of `play/icons/`. The service worker keeps all of it, in a cache named after the version and the content: the demo then opens with no network, and a new version replaces the old one once no page of it is open. `play/install.js` registers it, says what a phone can do, and offers to install until refused. The installed app of a computer has none of this.
- **Nothing leaves.** The page has a strict content security policy: scripts and data from its own address only, no form, no frame to elsewhere.
- **Publishing.** All addresses are relative. Everything but the pages (`index.html`, then one per language: `fr.html`, `es.html`, `de.html`, `it.html`, `pt-br.html`) and their pictures sits in a folder named after its content (`v-…`): that folder may be cached for ever, the pages should not. Set the public addresses with `scripts/set-name.js … --repo URL --site URL`, then build again: without them the page has no link to the installation and no picture for networks.
- **The save file.** The journal, the files of the missions and the packs, as text. `src/save-file.js` replays it aside before accepting it, and refuses anything that touches real work or its budgets. A rule written by hand is left out: the page writes none, and it would enter the system prompt.
- **Saving and opening in the installed app** (`src/save-keeping.js`). The file is read back before it is given. The engine, the model and the budgets are left out, and anything that looks like an API key is taken out. Opening checks the file first, waits for the work under way to stop, gives the new company the model, the budgets and the spending of this computer, copies the company and its conversations to `backups/<date>/` (a data folder like any other, for `--data`), then puts the new one in its place. While it does, `opening.json` names that copy: a start that finds it brings the copy back and says so. A company that did real work is not saved to a file.

## State

`GET /api/state` returns this object. The reducer is the single source of truth: replaying `events.jsonl` from zero must give the same state.

```js
{
  seq: 128,                                  // last event number
  company: { name, locale: 'en'|'fr', createdAt, level, xp, xpFrom, xpNext, coins, day: 3,
             slots, nextPlot: level|null },      // rooms the land can hold, and the level that adds a plot
  settings: { engine: 'demo'|'api', energyMax: 20, concurrency: 2, chiefAnswers: true, chiefReviews: true, sound: true,
              model: 'claude-opus-5-6'|'claude-sonnet-5-6'|'claude-haiku-5-5',
              dailyBudgetUsd: 2, missionBudgetUsd: 0.5,
              setup: null | { answered: [questionId], closed, real },   // the reception: put off, and real work asked for and not started
              skillsOff: [id] },                      // sheets of know-how that no job receives
  spend: { todayUsd: 0 },                     // estimate; each mission also carries costUsd
  quote: { usualUsd, from: 'guess'|'jobs',    // what the next real job will probably cost,
           web: { usualUsd, from },           // and what it will if its trade searches the web
           searchers: [employeeId], leftTodayUsd },
  pause: null | { reason, at, missionId, retryAt?, needUsd?, model? },   // real work stopped, for all jobs at once
  disk: null | 'disk_full' | 'disk_error',    // the disk refuses to write: the team waits, and goes on by itself
  repaired: null | { lost, copy },            // the journal was damaged and put right at this start; the old file is kept under that name
  apiKeyPresent: false,                       // all the page learns about the key, even when it sent it
  market?: true,                              // an address is written for a market. No balance is ever in the state
  folders?: [{ id, name, path }],             // opened to the team: kept in folders.json, not in the journal; not in the web page
  energy: { used: 4, max: 20, resetsAt },     // missions allowed per day: keeps the pace of the app; money is bounded by the budgets
  rooms: [{ id, name, kind: 'office'|'reception'|'boss'|'meeting'|'lounge', color, slot: 0, level: 1, theme? }],
  employees: [{
    id, name, roleId, title, roomId, isChief,
    look: { seed: 1234 },                     // everything visual derives from the seed
    xp, level, trust: 0..100,
    status: 'idle'|'working'|'asking'|'waiting'|'presenting',
    missionId: null|id, activity: 'short sentence, what they are doing now'
  }],
  missions: [{
    id, title, brief, employeeId, roomId, from: 'boss'|'round'|'start', createdAt, startedAt, closedAt,
    status: 'queued'|'working'|'question'|'review'|'approved'|'dropped'|'failed',
    deliveryId: null|id, questionIds: [], error: null|string,
    engine: 'demo'|'api',                     // chosen when the mission is created, never changed: simulated work is never paid
    web: false,                               // its trade searches the web: priced apart
    model?: 'claude-…',                       // real work: the model of its last start
    needsYou, costUsd, unsureUsd, extraUsd, needUsd,  // failed but can go on; spent; of which only an upper bound; money added; missing
    attached?: [{ path: 'attached/notes.txt', bytes, sha256 }],  // files given with the job, in its folder
    folders?: [{ id, name }]                  // folders of the computer this job may read: then no web search
  }],
  questions: [{
    id, missionId, employeeId, text, options: [string], suggestion: string|null,
    level: 'chief'|'boss', chiefNote: string|null,
    answer: null | { by: 'chief'|'boss', text, ruleId }, askedAt, answeredAt
  }],
  deliveries: [{
    id, missionId, employeeId, version: 1, title, summary,
    files: [{ path, kind: 'markdown'|'text'|'html'|'image'|'code'|'other', bytes, sha256 }],
    seal,                                     // sha256 over the sorted list of path + sha256
    decision: null|'approve'|'fix'|'drop', note, submittedAt, decidedAt,
    checks?: [string],                        // what the employee could not verify, assumed, or left to fill in
    read?: [{ path: 'Documents/prices.csv', bytes }],  // files read in opened folders
    review?: { by, verdict: 'ok'|'fixed'|'skipped', note },    // what the chief said before the boss
    reward?: { coins, xp, companyXp },        // once approved
    flaw?: 'short sentence'                   // a mistake the demo hid in this version, told only after the decision
  }],
  rules: [{ id, text, roomId: null|id, createdAt, uses: 0 }],   // what the boss decided once and for all
  rounds: [{ id, title, brief, employeeId, days: ['mon',…], at: '09:00', active, lastRunAt,
             since, paused: null|'role_gone'|'no_one'|'real_work', roleId?, roleTitle? }],   // since: times before it never run
  decor: [{ id, itemId, roomId, x, z, r }],
  packs: [{ id, version, name, kinds: ['roles','rooms','decor','rounds','samples'], source, enabled }],
  achievements: [{ id, at }],
  quests: [{ id, progress, goal, coins, done, claimed }],       // in the order they are shown, one at a time
  daily: { day, progress, goal, coins, done, claimed },        // the same small goal, back every day
  journal: [{ at, kind, text, refs }]         // the last 200 lines, human readable
}
```

## Events

Every change is one line of `events.jsonl`: `{ seq, at, day, type, data }`. `day` is the user's own calendar day; journals written by 0.1.0 do not have it and use the date of `at`. Types:

`company.created` `company.renamed` `settings.changed` `room.added` `room.renamed` `employee.hired` `employee.moved` `employee.renamed` `employee.left`
`mission.created` `mission.started` `mission.requeued` `mission.spent` `mission.failed` `mission.retried` `mission.closed`
`spend.held` `spend.released` `work.paused` `work.resumed`
`question.asked` `question.escalated` `question.answered`
`delivery.submitted` `delivery.decided`
`rule.added` `rule.removed` `rule.used`
`round.added` `round.changed` `round.ran` `round.removed`
`decor.bought` `decor.moved` `pack.installed` `pack.removed` `quest.claimed` `daily.claimed`

The reducer reads `room.renamed`, `employee.moved`, `employee.renamed`, `employee.left` and `decor.moved`, but no command writes them today.

A line is written whole or not at all. When the disk refuses, the command fails with `disk_full` or `disk_error` (507), nothing new starts, and the runner asks the disk again at each tick. A journal found damaged is repaired at the start: the lines that can be read stay, what depended on a lost line goes with it, sequence numbers are kept (there may be holes), and the old file stays next to it as `events.damaged-<date>.jsonl`.

XP, coins, levels, trust and achievements are **computed by the reducer** from these events. They are never sent by a client.

Fine-grained activity (one line per tool used by an agent) is not stored in the log. It travels on the live stream only.

## HTTP

Every request must carry a `Host` of `127.0.0.1` or `localhost`. JSON bodies, 256 KB at most, except a mission with its files.

Every request under `/api/`, and every write, must also carry the key of the page in the header `x-<id>-token` (from `src/config.js`): an HMAC of the port with the secret of the data folder (`page-secret`, `src/server/door.js`). A write must have a same-origin `Origin` too. `GET /enter/<secret>` answers with a page whose one script keeps the key in the `localStorage` of this origin and goes on to `/`. No cookie carries it: a browser sends a cookie to every port of `127.0.0.1`. The files of the page are public, the same for everybody. Without the key, everything else under `/api/` answers 401 `bad_token`, and the page then goes to `GET /closed`, a short text in every language with no script. The live stream is read with `fetch`, an `EventSource` cannot send a header. Before each request that carries the key, the page draws a number and asks `GET /api/proof?n=<64 hex>`, which answers without a key with an HMAC of `proof <n>` made with the key of the page: until it is right, the key does not leave (`web/hud/api.js`). Every answer carries `Cross-Origin-Resource-Policy: same-origin`. The limits are in [SECURITY.md](../SECURITY.md#known-limits).

| Method and path | Body | Answer |
|---|---|---|
| `GET /api/state` | | state |
| `GET /api/options` | | models, key command, hiring price, roles, office slots, rooms to buy |
| `GET /api/live` | | SSE: `change` `{seq, event, state}`, `activity` `{employeeId, missionId, text, tool}`, `reload` `{name, copy}` when another company was opened |
| `GET /api/save` | | the company as a file, `{name, text}`. 400 `{error:'bad_save', reason}` when it could not be opened again |
| `POST /api/save` | the file itself, 100 MB at most | opens it in place of the company, `{name, copy}` |
| `GET /api/ideas` | | jobs to give in one click, `{ideas: [{id, title, brief, roleId}]}`, with the examples of the installed packs. Empty when the work is real |
| `GET /api/skills` | | the sheets of know-how, `{skills: [{id, title, about, enabled, closest: [name]}]}`. Turned off with `skillsOff` in the settings. Empty in the web page |
| `POST /api/quests/:id/claim` | | collect a reward. `daily` is the goal of the day |
| `POST /api/company` | `{name, locale, template}` | first launch |
| `PATCH /api/company` | `{name}` | another name for the company |
| `POST /api/key` `DELETE /api/key` | `{key}` | installed app only. `{ok}`, never the key. Refused with `key_invalid`, `key_twice` or `key_unsaved`. See ENGINES.md |
| `GET /api/phone` `PATCH /api/phone` | `{on}` | only with a relay address, else 404: `{on, devices}`. See PHONE.md |
| `POST /api/phone/devices` `DELETE /api/phone/devices/:id` | | a new code to scan, `{id, link}`, and removing a phone |
| `POST /api/privacy` | | installed app on a Mac only: opens the settings where reading a folder is allowed |
| `POST /api/missions` | `{title, brief, employeeId? , roomId?, files?: [{name, text}]}` | mission. Without a person, the reception picks the best role. Files: see ENGINES.md. Refused with `file_count`, `file_name`, `file_type`, `file_size` or `file_text`, and nothing is created |
| `POST /api/missions/:id/stop` | | |
| `POST /api/missions/:id/retry` | `{moreUsd?}` | a job that stopped goes on from where it was, with more money if given |
| `POST /api/work/resume` | | ends a pause of real work. It comes back if nothing changed |
| `POST /api/questions/:id/answer` | `{text, remember: bool}` | `text` is 8000 characters at most. `remember` keeps "question → answer" with the house rules when the answer is 2000 at most: the question on one line, 300 characters at most |
| `POST /api/deliveries/:id/decide` | `{version, seal, decision, note}` | 409 `{error:'changed'}` if the seal no longer matches the files on disk |
| `GET /api/deliveries/:id/file?path=` | | raw file, inside the mission folder only, `Content-Security-Policy: sandbox` |
| `POST /api/employees` | `{roleId, roomId, name?}` | hire (costs coins above the starting team) |
| `POST /api/rooms` | `{name, color, kind?}` | needs a free plot. An `office` is free, a `lounge` or a `meeting` room costs coins and opens at a level |
| `POST /api/rules` `DELETE /api/rules/:id` | | |
| `POST /api/folders` `DELETE /api/folders/:id` | `{path}` | opens a folder of the computer to the team, for reading, `{id, name, path}`. Installed app, real work only. See ENGINES.md for what is refused |
| `POST /api/rounds` `PATCH /api/rounds/:id` `DELETE …` | | |
| `GET /api/shop` `POST /api/shop/buy` | `{itemId, roomId, x, z, r}` | decor bought with coins |
| `GET /api/market` | | only with a market address, else 404: `{items, credits, owned}`, asked of the market each time, kept nowhere. See MARKET.md |
| `POST /api/market/:id/take` | `{credits, sha256}` | what was said yes to: `{path, credits}`, a folder to check and install like any pack |
| `GET /api/packs/shipped` | | the packs that come with the app: folder, team, examples, and whether their office has a plot |
| `GET /api/packs` `POST /api/packs/check` `POST /api/packs/install` `DELETE /api/packs/:id` | `{path, openRooms?, addRounds?}` | check returns the full list of what the pack contains and asks for. Install opens its rooms with their team, and adds its tasks (paused), only when asked |
| `PATCH /api/settings` | partial settings | |

Errors: `{ error: 'code', message }` with a 4xx status.

## Engine interface

```js
export default {
  id: 'demo',
  async probe() {},                        // -> { ok, label, detail }  can it run on this machine?
  // Runs one step of a mission until it delivers, asks, or fails.
  // ctx: { mission, employee, role, room, rules, packs, dir, locale, session, input, signal, onActivity(text, tool),
  //        chief, dataDir, model, meter, skillsOff }     chief: who reads the piece first, or null
  //   meter   : { left(), shortOf(usd) -> 'budget_mission'|'budget_day', reserve(usd) -> { settle(usd, { estimated }) } | null, halted() }
  //             halted(): all real work is paused, send nothing more and fail the step with 'held' (it goes back to the queue)
  //   dir     : the mission folder, the only place it may write
  //   folders : the folders of the computer opened to the team (src/folders.js), to be read only, by a mission that lists them
  //   session : opaque value returned by the previous step, to continue the same conversation
  //   input   : null at first, then { kind:'answer', text } or { kind:'fix', note }
  async run(ctx) {},
  // -> { kind:'question', text, options, suggestion, session }
  // -> { kind:'delivery', title, summary, session, checks?, review?, flaw? }     files are read from dir by the core, never trusted from the engine
  // -> { kind:'failed', reason, session, needUsd?, waitMs? }    a reason of PAUSES in runner.js pauses real work instead of failing the mission
  // A question or a delivery may carry halt: { reason, waitMs? }: it is handed over, then the reason pauses real work.
  // A chief answers a question from the team, or passes it up. ctx also has the mission.
  async judge(ctx) {}                      // ctx: { question, chief, rules, locale, signal, dataDir, model, meter } -> { answer } or { escalate: note }, with stopped: code when its request met a wall
}
```

## Progress

- Approving a delivery: 20 XP to the employee, 10 XP to the company, 15 coins. First try without a fix: XP and coins x1.5.
- Some demo pieces hide a mistake against the brief (`src/engines/demo/pieces.*.json`). The core keeps it in `private.flaws`: it is on disk, never in the page before the decision. Approved unseen, the piece pays 15 coins and the page says what was missed. Sent back, the next version still pays x1.5: reading must never cost anything.
- `QUESTS` is an ordered chain, each goal leading to the next. A new one appears in old saves too. The goal of the day (3 approvals) comes back every morning.
- When the reducer computes something new, raise `SNAPSHOT_FORMAT` in `store.js`: old snapshots are dropped and the log is replayed. `test/fixtures/journal-0.1.0.jsonl` proves that a first save still opens.
- Asking for a fix costs no coins and no XP. Dropping a mission gives none and takes none; a piece turned down lowers trust.
- **Trust** (per employee): +6 on an approval at first try, +3 after a fix, -4 on a drop. At 70, their questions may be settled by their chief without a matching house rule. Trust never opens anything listed in rule 5.
- Level n needs `10 * n * n + 40 * n` XP in total: the fourth good approval brings the first level, and a first hour about seven.
- Each level from 1 to 10 brings something to see (`web/levels.js`): a plot of land at each even level, and in between a sign, a food truck, a pond, a balloon, a statue (`web/scene/landmarks.js`). The next one is announced in the office, near the goal and on the road of the book. Roles, rooms and decor open along the way.
- There is always something to buy now and something to save for: `wishes` in `web/hud/model.js`, checked at every level by `test/progression.test.js`.
- The demo knows more than fifty jobs. A role nobody holds shows none, so that a new trade brings its own. A new colleague's ideas come first.
- Coins are earned, never bought. There is no real money inside the app loop. The credits of a market are another currency, held by its server alone ([MARKET.md](MARKET.md)).

## Scene API

```js
const scene = await createScene(container, { onPick, onSlow, locale, t, quality: 'auto'|'low'|'high', arrival: true });
// reducedMotion: taken from the system unless given. Then nobody walks.
// onSlow: ten seconds under 20 images a second. The page then opens the 'low' office, and the flat view only if that is still slow.
scene.update(state);                 // full state, idempotent
scene.activity({ employeeId, text }); // screen flickers, bubble over the head
scene.focus('employee:ID' | 'room:ID' | 'decor:ID' | 'mark:LEVEL' | 'boss' | null);
scene.celebrate(employeeId, { coins, xp });
scene.stats();                       // { fps, drawCalls, triangles }
scene.dispose();
// onPick({ type:'employee'|'room'|'boss'|'decor'|'desk'|'lot'|'soon', id })
```

Who walks, and why:
- `asking` with level `chief`: the employee gets up and goes to the chief's desk.
- `asking` with level `boss`, or `presenting`: **the chief** walks to the boss's office and queues there. The boss only ever sees chiefs, and each chief brings the questions of the whole room.
- `working`: at the desk, typing, the screen shows the real activity.
- `idle`: coffee, lounge, chat. Calm, never frantic.
