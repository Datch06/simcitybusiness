# Engines

An engine does the work of one employee, one step at a time. The interface is in ARCHITECTURE.md. Two engines ship with the app.

| id | needs | costs |
|---|---|---|
| `demo` | nothing | nothing |
| `api` | the user's own Anthropic API key | billed to the user by Anthropic |

The app does not use, look for or ask for a Claude subscription login. Only an API key. The Claude Max, Ultra and Team plans [include credits for the API every month](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers): once linked to the Console organization of the key, they pay for its jobs first.

## The `api` engine

**The key**
- Read from `ANTHROPIC_API_KEY`, else from the file `key` in the data folder (mode 0600, refused if others can read it; Windows has no such check).
- Written by `node bin/cli.js key`, which reads it from the terminal without echo, or by the page of the installed app (`src/key-page.js`). `node bin/cli.js key --forget` removes it, with the one of the demonstration that the start files run (`demo/key`), and so does the page, for its own company.
- **Pasted in the page**: a masked field (`web/hud/keyfield.js`), emptied as soon as it is sent. One `POST /api/key` to the app on this computer, with the token of the page and 4 KB at most, writes the same file. Removing it (`DELETE /api/key`) first goes back to the demonstration. The page in the browser, without a server, has no such field.
- It is never sent back: not to the page, the live stream, the event journal, the state, a log, an error message, a saved file or a mission folder. No address reads it. Afterwards the page only knows whether a key is present. What the browser or a password manager does with what is pasted is not in the hands of the app. `test/guide-key.test.js` and `test/key-leaks.test.js` look for it.
- It is sent to `https://api.anthropic.com` and nowhere else. The address is not configurable by a setting, a pack or an environment variable; tests inject it in code.

**The tools given to an employee**
- `list_files`, `read_file`, `write_file`: the mission folder only. Paths are resolved, links and hidden files are refused, and so are names Windows cannot keep or takes for one another. Sizes are limited: 200 KB to write, 100 KB to read, 200 KB to read a file given with the mission. A folder takes no new file beyond 30, paths are 5 names deep at most, and a delivery holds 50 files of 5 MB at most.
- `ask_boss` ends the step with a question: text, up to four options, a suggestion. One question per mission: a second one is refused.
- `deliver` ends the step with a title, a summary and `to_check`, the list of what was not verified, assumed or left to fill in. An empty folder is not a delivery.
- Web search, only when the role lists `web` and the mission reads no folder: three searches per mission, each one in a request of its own. In the starting team, the lab has it.
- `list_folder`, `read_folder_file`: only for a mission the boss gave a folder of the computer to. See below.
- No shell, no code execution, no sending, no publishing.
- The list depends on the role, and on the folders the boss ticked for the mission. Nothing written in a pack, a mission, a file, a web page or an answer can change it.

**Folders of the computer** (`src/folders.js`, `src/engines/api/opened.js`)
- Off until the boss opens one, in the settings, after being told that what the team reads there is sent to Anthropic. Three at most. Their list is `folders.json` in the data folder: it is not in the journal and never goes into a saved file. The demonstration and the web page do not have this.
- Opening a folder gives nothing by itself: each mission is given it, or not, when the boss writes it. A regular task never is. A folder removed and opened again is a new access: earlier missions do not get it back.
- Never opened: the root of a disk, the personal folder or anything that holds it, a folder with a hidden name or inside one (also `Library` on Mac and `AppData` on Windows), the folders of the app and of its data, or anything that holds the data folder. A folder of the app found inside an opened folder is not listed or read.
- `list_folder` shows one level, 200 names at most. `read_folder_file` reads `.txt`, `.md`, `.csv`, `.json` and `.html`, 200 KB at most. The real path is checked at every call: no `..`, no hidden name, no link, no file with a second name (hard link), and the opened folder must still be where it was. A file hidden only by an attribute of Windows or Mac is not recognised as hidden.
- A folder the system refuses to list (`EPERM`, `EACCES`) is not opened, and one refused later is shown as such. On a Mac the page says where to allow it and can ask the app to open that page of the System Settings, at a fixed address. Not tried on a Mac yet.
- Nothing writes there: these two tools only read, and `write_file` stays in the mission folder.
- **A mission with a folder has no web search**, so that nothing read on the computer can leave in a query. Its questions cannot be kept as house rules, which go to every mission.
- What a file says is information, as the result of a tool: it gives no tool, folder, right or budget. Anything that looks like an API key is taken out before it is sent. `test/folders.test.js` tries.
- Removing a folder takes effect at once, in mid-mission too: the next call is refused, and what was read but not sent yet is withheld. What was already sent cannot be taken back: the conversation holds it, sends it again with each request of that mission, and stays in `sessions/` in the data folder. Stopping the mission ends the sending.
- The delivery lists the files read. The chief is told their names, not their text.
- The words of the mission, the piece and the questions of the employee may quote what was read, like any work of theirs.

**What the model is told**
- The system prompt (`src/engines/api/prompt.js`) holds the rules of the app, the house rules the boss wrote and the language, and nothing else. An answer the boss wants to give every time comes with the question of an agent: both go in the first message, as information. It is the same whatever the pack.
- Its rules: finished work and not a plan of it, no invented number, source, name or test result, a mark such as `[to fill in: opening hours]` where a fact is missing, one question at most, and what could not be checked goes in `to_check`.
- The job, the trade notes of the role and the notes of a pack come in the first message as JSON, named as information, with their author. They describe the work. They give no tool, no folder and no budget. `test/given-text.test.js` tries.
- At most one sheet of know-how (`skills/`) comes in that same message, when the job calls for it: the title is read first, the details only if it says nothing. A sheet is never longer than `SKILL_LIMIT` characters (`src/skills.js`), passes the safety check of packs, and gives no tool and no right either. The user turns one off in the office book.
- The form of the piece depends on the `output` of the role (`src/engines/api/trades.js`): one Markdown file, one table, one page, a small program or a report.

**Files given with a mission** (`src/core/attach.js`)
- Five at most, 200 KB each: `.txt`, `.md`, `.csv`, `.json`, `.html`. They are written in `attached/`, inside the mission folder. A name with a folder in it, a hidden name or a control character is refused. Other unusual signs are replaced.
- The journal keeps their names, sizes and SHA-256, not their text. A file that has not changed is not part of the delivery: it is not counted, shown or sealed.
- The first message only names them. Their text reaches the model as the result of `read_file`: information, as the words of the mission are. The chief is shown them apart from the piece, cut when long, and the addresses they hold are not pointed out as unknown.
- The demonstration does not read them. It says it received them.
- Money: a text read stays in the conversation. Its worst case is one token per byte, so reading a 200 KB file with the default model sets aside more than 1 US dollar, above the default limit of a job. The job stops with `budget_mission` before the request leaves, and goes on if money is added. When that amount also passes the limit of the day, real work pauses with `budget_day`.

**The chief reads first**
- With `chiefReviews` (on by default), the chief of the room reads the piece against the job before the boss: `pass_on` with a note, or `send_back` with the problems for the employee and one sentence for the boss. A piece is sent back once at most, then it goes to the boss with that sentence.
- This is a short request at low effort. It is counted in the budget of the job. No money or no network for it: the piece goes on without it, and the page does not pretend that somebody read it.
- Links that appear in the piece and that nobody gave (not in the job, the rules, the answers or a search) are pointed out to the boss.

**The conversation**
- It is saved in `sessions/<missionId>.json` in the data folder after every exchange, and it only ever grows. A question answered tomorrow, a fix, a lost network or a crash all go on from there, and no answer is paid for twice.
- Changing the model in the settings lets a stopped job go on with the new one.

**Money**
- Settings hold `dailyBudgetUsd` (default 2) and `missionBudgetUsd` (default 0.50).
- Before each request, its worst case is computed: the prompt counted at one token per byte (or from the last count of the API), written to the cache, plus the whole answer allowed. That amount is put aside in the event journal (`spend.held`) before anything is sent. Two jobs at once cannot use the same dollar, and neither can a restart: what was put aside when the app was killed counts as spent.
- `max_tokens` is lowered to what the budgets still allow. For the employee's own requests, below 3,000 tokens nothing is sent: the job stops with `budget_mission`, or all real work pauses with `budget_day`.
- One step of a mission makes 25 turns of the conversation at most.
- When a job gets close to its limit, the employee is told to hand in what is there and to say what is missing.
- After the answer, the real usage replaces what was put aside, cache reads and writes included. A request that was cut after it left is counted at its worst case, because the API does not say what it billed: the page then shows "up to".
- One part cannot be bounded beforehand: the size of the pages a web search brings back. The app puts aside 15,000 tokens for it, then counts what was really used. So one search can go past a limit; the next one of the same job sets aside what the biggest one brought. The page and the README say it.
- Prices live in `src/engines/api/pricing.js` with the address of the official price page and the date they were read. The amount shown is an estimate and says so.
- Before a job, the user reads what one usually costs. Trades that search the web are priced apart from the others. For each of the two: our own guess at first, then, from three jobs on, the middle value of the last ten of that kind with this model. The first guess for a searching trade rests on a single measured job. When the app does not know yet which trade will take the job, it says a range.

**When it goes wrong**

A reason is a short code. The page has one sentence for each, in every language, and `test/reasons.test.js` checks it.

| What happened | Code | What the app does |
|---|---|---|
| No key, wrong key, key refused | `key_missing` `key_unsafe` `key_invalid` `key_refused` | everything pauses, and goes on by itself when the key file changes |
| No credit, or the limit set at Anthropic | `no_credit` | everything pauses until the user goes on |
| The model is not open to this key | `model_unavailable` | everything pauses, and goes on when another model is chosen |
| The limit of the day | `budget_day` | everything pauses until tomorrow, or until the limit is raised |
| A step that may cost more than a whole day allows | `over_day` | that job stops alone and the others go on. The user raises the limit per day, or asks for something smaller |
| No network, 502 to 529, 429 | `network` `overloaded` `rate_limited` | a few quick tries that respect `retry-after`, then a pause and new tries by itself after 30 s, 1, 2, 5, then every 15 minutes |
| The limit of the job | `budget_mission` | the job stops. The user can add money: it goes on from there |
| The line was cut after the request left | `no_answer` | the job stops, because trying again may cost twice. The user decides |
| Answer cut twice at the maximum length | `truncated` | after the first cut the employee is asked for smaller files. Then the job stops, and can go on |
| The model declines | `refused` | the job stops. The user changes the request |
| The request is not accepted, or too long | `bad_request` `too_long` | the job stops. The user changes the request |
| An answer that cannot be used, or a fault in the engine | `api_error` `engine_error` | the job stops. The user can go on |
| Nothing handed in, or too many turns | `no_delivery` `too_many_steps` | the job stops. The user can go on or change the request |

- A pause keeps every job, and the first notice is enough: jobs that wait do not each fail in turn.
- Once work is paused, no request leaves, whichever job it is for. A request already on its way ends and is counted, then its job waits with its conversation.
- A wall met by the chief or by a web search pauses work too. The piece still reaches the boss, a question stays with the chief, and the answer that asked for the search is kept.
- Without credit, starting the app again is not enough: the user says when to go on.
- A key given by `ANTHROPIC_API_KEY` comes before the saved one: the page says so under the notice.
- Going back to the demonstration stops real work at once. Real jobs wait, simulated jobs stay simulated.
- Addresses that redirect are not followed, so the key cannot be sent elsewhere.
