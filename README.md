# <!-- name -->SimCityBusiness<!-- /name -->

[Français](README.fr.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Italiano](README.it.md) · [Português (Brasil)](README.pt-BR.md)

**A management game where your employees are AI agents: they do the work, and you say yes or no.**

![A short game: a lead brings a question to the boss, two pieces of work are approved, then a mistake is spotted and sent back](docs/images/play.gif)


Early version. The demo company works from start to finish. Real work with an AI key works too, but has only been tried on four short jobs so far.

Two things to know before you start. **Nobody has played it on a real Windows computer yet**: only our automatic tests run there. And no native speaker has read the Spanish, German, Italian and Brazilian Portuguese texts. If something breaks or reads wrong, please open an issue.

## Start in two minutes

You need [Node.js](https://nodejs.org/) 20 or later. The game itself has nothing to install.

### Without git, by double-click

1. On the page of this repository, press the green **Code** button, then **Download ZIP**.
2. Unzip the file. On Windows, right-click it and choose **Extract All**: the game does not start from inside the ZIP.
3. In the folder, double-click `Start on Mac.command` or `Start on Windows.bat`. On Linux, right-click `start.sh` and choose **Run as a program** if your file manager offers it, or type `sh start.sh` in a terminal opened in that folder.

A text window opens, then your browser, on the demonstration. Closing the text window stops the game. If Node.js is missing or too old, the window says where to get it: nothing is downloaded or installed for you.

Your computer may warn you, because these files come from the internet and are not signed. **This double-click path has not been tried on a real computer yet**, and the words may differ on yours:

- **Mac:** close the warning, open **System Settings**, then **Privacy & Security**, and press **Open Anyway**. macOS then asks for the password of your computer: this is normal. On an older macOS, right-click the file, choose **Open**, then **Open** again.
- **Windows:** on "Windows protected your PC", press **More info**, then **Run anyway**. On "Open File - Security Warning", press **Run**.

Accept this only for a copy you downloaded from this repository yourself.

### With git

You also need [git](https://git-scm.com/):

```
git clone https://github.com/Datch06/simcitybusiness.git
cd simcitybusiness
node bin/cli.js --demo
```

Press Ctrl+C in the terminal to stop. Add `--lang fr`, `--lang es`, `--lang de`, `--lang it` or `--lang pt-BR` to start a new demo company in French, Spanish, German, Italian or Brazilian Portuguese. The language of a company is changed in its settings.

`node bin/cli.js --help` lists the options. The game uses port 4870, or the next free one; `--port` chooses another, `--no-open` leaves the browser closed, and `--speed 2` makes the demo team work twice as fast.

### Then

Your browser opens on a small company that is already at work. If it does not, open the address printed in the text window or the terminal.

**The demo needs no AI, no key, no account and no network.** Its work is sample text, made to show how the game plays.

## What you do

1. **Give a mission.** Pick an idea, or write one sentence in the box at the bottom. You can attach up to five text files to it (`.txt`, `.md`, `.csv`, `.json`, `.html`, 200 KB each): use the paper clip, or drop them on the box. Real work reads them; the demonstration only says it received them.
2. **Watch who takes it.** Click a person to see what they are doing.
3. **Answer the questions that reach you.** Employees ask their lead first.
4. **Judge the finished piece.** It is shown next to what you asked for; a very long file is cut on screen and can be saved whole. Approve it, ask for a fix, or drop it. In the demo, some pieces hide a mistake: spotting it pays.
5. **Grow.** Approved work pays coins and levels. Each of the first ten levels adds something you can see: a sign, land to build on, a food truck, a pond. Coins hire people and buy rooms and decor. They cannot be bought. Your next goal is always at the top of the desk, and a small one comes back every day.
6. **Bring in a team.** A pack is a ready-made team with its office. You see who comes and a piece of their work before you say yes.
7. **Settle things once.** Tick "Always answer this" to keep an answer as a house rule. A regular task comes back on the days and at the time you choose.

In your own company, two people work at once (1 to 8, in the settings) and 20 new jobs can start each day. The demo company has three at once and 100 jobs.

The game can be played with the keyboard and names its controls for screen readers; it has not been checked with a real screen reader. If your system asks for less motion, nobody walks in the office and there is no confetti.

![A finished piece of work, with the three choices](docs/images/review.png)

![Hiring a new employee](docs/images/hire.png)

![The packs screen: who comes, what they do, and a finished piece](docs/images/packs.png)

![The narrow layout for small screens](docs/images/phone.png)

The last picture is the layout for narrow screens. You cannot open the game from your phone yet: it only listens on your own computer.

## Real work with your own key

The game can call the Anthropic API with **your** API key. Anthropic then bills **you**.
**It has been tried with a real key on one day only**, December 24, 2026, by its authors, on a Mac, with the default model. Four short made-up jobs were all handed in:

| Job | Counted by the game | Time |
|---|---|---|
| A short product page, then one fix | 0.10 $ | 18 s, then 10 s |
| A one-page site for a market stall | 0.15 $ | 41 s |
| A price table, with web searches | 0.39 $ | 55 s |
| A Christmas card, with one question to the boss | 0.06 $ | 21 s, without the wait for the answer |

These amounts have not been compared with Anthropic's bill, and no job has hit a limit with a real key. So check your first bill.

Type these two commands in a terminal opened in the folder of the game (without git: the folder you unzipped):

```
node bin/cli.js key
node bin/cli.js
```

The first command asks for the key and does not show it. The second starts your own company, apart from the demo. Its page takes the language of your browser.
In the game, open **Office book**, then **Settings**, and choose **Real work**. The game says what is sent, what a job usually costs and where it stops, then waits for your yes.

**What you get.** A finished file, with the list of what the employee could not check. When the room has a lead, they read the work of their team before you (you can turn this off), and the page says so when they could not. The employee is told to mark a fact nobody gave as `[to fill in]`, not to invent it. It is still an AI: check figures and facts.

**When something stops** (no network, key refused, limit reached), nothing is lost. The game says why in one sentence, and the work goes on from where it was. If the line is cut after a request has left, it may still be billed: the job stops and you decide whether to go on.

**What it can cost.** By default the game stops before passing 0.50 US dollar for one job or 2 dollars in a day. You can change both. The price is shown before, during and after each job. One thing can go past these limits: a web search, because nobody knows beforehand how much it brings back. It is counted, then the game stops.
These are estimates computed by the game: only Anthropic's invoice counts. Set a spending limit in your Anthropic account too.
Attached files cost money to read, and a large one can stop a job: with the default model, sending a 200 KB file to the AI needs more set aside than the default limit of a job, so the job stops and asks you for more.

| Model | Input, per million tokens | Output, per million tokens |
|---|---|---|
| `claude-opus-5-6` (default) | 4 $ | 20 $ |
| `claude-sonnet-5-6` | 2 $ | 10 $ |
| `claude-haiku-5-5` (prompts up to 100,000 tokens) | 0.10 $ | 0.50 $ |

A web search costs 0.01 $. Prices read on 2026-12-24 on the [official page](https://platform.claude.com/docs/en/about-claude/pricing); they can change. Details in [docs/ENGINES.md](docs/ENGINES.md).

## Where your data stays

- Everything is written in `~/.simcitybusiness`, in your home folder. The demo uses `~/.simcitybusiness/demo`. Use `--data DIR`, or the `SIMCITYBUSINESS_DATA` variable, to choose another folder: the demo is then in `demo` inside it.
- Your key is in the file `key` of that folder. On Mac and Linux it is readable by you only; on Windows the game does not set or check who can read it. The page never receives it.
- When the `ANTHROPIC_API_KEY` variable is set, it is used instead of that file. `node bin/cli.js key --forget` removes the file.
- With the demo, nothing leaves your computer.
- With real work, what the employee needs (the mission, its files, those you attached, your house rules) is sent to Anthropic.
- The files you attach are copied into the folder of the mission, under `attached`. They are not part of the finished work unless the employee changed them.
- The game sends nothing to its authors. There is no telemetry.
- To start over, stop the game and delete the folder.

## The demo as a web page

For people who will not install anything, one command makes the demo as a plain web page:

```
node scripts/build-web.js --serve
```

It opens at the address printed in the terminal, and the files are in `dist-web/`. Put them on any host for static files, in a sub folder if you like. There is no server to run.
The company of each player stays in their own browser. The page sends nothing, and real work is not in it.

In the settings of that page, "Save to a file" gives a file that the installed game opens:

```
node bin/cli.js open FILE
```

This command never replaces a company you already have: add `--data DIR` to open the other one next to it. To come back to that company later, run `node bin/cli.js` (with the same `--data` if you gave one): a double-click opens the demonstration, which is kept apart.

The installed game has both in its settings: "Save to a file" and "Open a saved game". Opening there copies your company to the `backups` folder of your data first. Only a demonstration goes into a file: after real work, close the game and copy its folder instead, without the file `key`, which holds your API key.

## What it does not do

- It does not send, publish or pay anything. Employees only write files in their mission folder.
- They cannot run commands on your computer.
- It does not work when closed. A regular task whose time passed runs if you open the game later the same day; missed days are not made up.
- No phone access, no accounts, no team play.
- So far it has only been tried on macOS.

## Write a pack

A pack adds a trade: its roles, its office, its team, examples of finished work, regular tasks. It is a folder of text files, and nothing in it ever runs:

```
bakery/
  pack.json
  roles/baker-notes.md
```

[docs/PACKS.md](docs/PACKS.md) gives a complete example and the safety check. Four packs come with the game, free: a small shop, a small restaurant, a content studio and the building trades. They are in `packs/`.

## Free and paid

The game on your computer is free and stays free. Later we plan to sell what costs us something to run or keep up to date: deciding from your phone, and maintained trade packs. Neither exists today.

## Help and contribute

[CONTRIBUTING.md](CONTRIBUTING.md) to change the game, [docs/LANGUAGES.md](docs/LANGUAGES.md) to add a language, [SECURITY.md](SECURITY.md) to report a security flaw.

This game is an independent project. It is not made, sponsored or approved by Electronic Arts, the owner of the SimCity trademark.

## License

[Apache 2.0](LICENSE). The 3D view uses [three.js](web/vendor/three/) r187 under the MIT license, with earcut under the ISC license, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
