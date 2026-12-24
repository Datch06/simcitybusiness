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
node scripts/build-web.js
node scripts/leak-scan.js
```

All three run on every pull request, on Linux and Windows, with Node 20 and 22. The second one makes the page that plays in the browser. The last one refuses keys, personal e-mail addresses, IP addresses and home folder paths, in the files, in that page and in the history.
Commit with the private address your git service gives you (on GitHub: Settings, Emails), or the check will fail.

## Rules

- Texts shown to the player exist in every language of `web/languages.js`. A test checks it. To add a language: [docs/LANGUAGES.md](docs/LANGUAGES.md).
- Never write the name of the game in the code. It lives in `src/config.js`; `node scripts/set-name.js "Name" identifier` changes it everywhere. `--repo` and `--site` do the same for the two public addresses.
- The game also runs in a web page, with the same files. Code it uses may only call what `play/node/` offers: the build or a test tells you.
- An agent's text is data: never turn it into markup or commands.
- Nothing may send, publish, pay or delete outside a mission folder.

## Before the repository becomes public

For the owner: turn on **Private vulnerability reporting** in the security settings of the repository, then check that the **Report a vulnerability** button is there. It is off by default, and [SECURITY.md](SECURITY.md) sends people to it.

## License

Your contribution is published under the [Apache 2.0 license](LICENSE) of the project.
