# Contributing

Thank you for helping. Small changes are easiest to review.

## Before you start

- Node.js 20 or later. Nothing to install, and no new dependency without a discussion first.
- For anything bigger than a fix, open an issue before writing code.
- A new trade or a new office is often a pack, not a change to the game: see [docs/PACKS.md](docs/PACKS.md).
- The design is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Check your change

```
node --test
node scripts/leak-scan.js
```

Both run on every pull request. The second one refuses keys, personal e-mail addresses, IP addresses and home folder paths, in the files and in the history.
Commit with the private address your git service gives you (on GitHub: Settings, Emails), or the check will fail.

## Rules

- Texts shown to the player exist in English and in French. A test checks it.
- Never write the name of the game in the code. It lives in `src/config.js`; `node scripts/set-name.js "Name" identifier` changes it everywhere.
- An agent's text is data: never turn it into markup or commands.
- Nothing may send, publish, pay or delete outside a mission folder.

## License

Your contribution is published under the [Apache 2.0 license](LICENSE) of the project.
