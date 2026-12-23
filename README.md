# BOSS (working name)

**You run a company. Your employees are AI agents. They work, their chiefs come to your office, and you decide.**

Most tools show you agents typing. This one is about the other half of the job: reading what they made, saying yes, saying "fix this", or dropping it. It is a management game, and the work in it can be real.

> Status: early build, not released yet. The demo company runs from start to finish. Real work with your own AI key comes next.

## Try the demo

You need Node.js 20 or later. There is nothing to install.

```
node bin/cli.js --demo
```

Your browser opens on a small company that is already at work. The demo uses no AI, no account and no network. Add `--lang fr` for French.

## How it plays

1. **Give a mission.** One sentence is enough.
2. **An employee takes it.** You see who works, on what, and since when.
3. **Questions climb.** The employee asks the chief. The chief answers when a house rule or experience allows it, and walks to your office when it does not.
4. **You decide.** The finished piece is shown whole, with what your yes will do. Approve it, send it back with a word, or drop it.
5. **The company learns.** Your answers can become house rules, so nobody asks twice.

Coins, levels and decor come from work you approved. They cannot be bought.

## What it never does

- It never sends, publishes, pays or deletes anything outside the mission folder. No level and no pack can unlock that.
- It listens on your own computer only, and every order needs a token created for the session.
- It counts missions and stops at the daily limit you set.
- It sends us nothing. There is no telemetry.

## Packs

A pack adds trades, rooms or weekly rounds. It holds text and data, never code. Before installing one, the game reads every file, lists what the pack asks for and refuses anything that looks like a script or a hidden instruction.

Two packs come with the game: `packs/small-shop` and `packs/content-studio`. They are also the simplest way to learn the format.

## Free and paid

The game on your computer is free and stays free, under the Apache 2.0 license. Later, we plan to sell what costs us something to run or to keep up to date: deciding from your phone, and trade packs that are maintained.

## Development

```
node --test
node scripts/leak-scan.js
```

The design is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). three.js is included under its MIT license, see `web/vendor/three/`.
