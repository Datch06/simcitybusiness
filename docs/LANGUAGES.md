# Add a language

English is the base. Whatever another language does not say is said in English, without an error: you can add a language a piece at a time.

## 1. One line in the list

In [web/languages.js](../web/languages.js), the only list of languages:

```js
{ code: 'nl', name: 'Nederlands', english: 'Dutch', address: 'Say "je" to the boss, never "u".' },
```

- `code` names the files. A system set to `nl-BE` or `nl_NL` gets `nl`. A code with a region, such as `pt-BR`, is taken for the whole language (`pt`, `pt-PT`); its files keep the code as written, and its web page is in lower case (`pt-br.html`).
- `name` is how the language calls itself: it is what the player picks.
- `english` is what the agents are told to write in.
- `address` is optional: how the people of a company speak to the player.
- `spaced` and `hour` are only for a language with habits of its own, as French has.

## 2. Its files of text

Copy each English file, translate the values, keep the keys and every `{blank}`.

| File | What it holds |
|---|---|
| `web/i18n/<code>.json` | the page |
| `web/i18n/market/<code>.json` | the market, fetched only when it is opened |
| `src/i18n/<code>.json` | the terminal and the company journal |
| `src/templates/i18n/<code>.json` | trades, rooms and decorations; the words that send a job to a trade, without accents |
| `src/engines/demo/<code>.json` | what the simulated team says and writes |
| `src/engines/demo/pieces.<code>.json` | its pieces of work, with the same ids. `starters` stays in English only |
| `packs/*/pack.json` | a `"<code>"` block: name, about, rooms, tasks |
| `packs/*/roles/*.<code>.md`, `packs/*/samples/*.<code>.md` | the roles and examples of each pack |
| `README.<code>.md` | with a link to every other README at the top, and theirs to it. Its first section says how to start |

A piece that hides a mistake must still hide it: `right` is found in the translated text, `wrong` breaks what the translated brief asks.

A plural is two keys, `name.one` and `name.other`. A language with more forms adds them (`name.few`): which number takes which comes from `Intl`. Numbers, amounts, days and times are written by `Intl` too.

## 3. Check

```
node --test test/languages.test.js
node --test
```

The first says which key, `{blank}` or sentence is missing or still in English, and which button or title is too long. A sentence that is right to leave as in English goes in the short list at the top of that test.

## Optional

- `play/cover.<code>.webp` and `play/share.<code>.jpg`: the pictures of the web page. Without them, the English ones.
- `Start on Windows.bat` and `start.sh` speak before Node runs: each holds its own lines (plain ASCII in the `.bat`). So does the `<noscript>` of `web/index.html`.
- `src/packs/patterns.js`: the safety check of packs looks for dangerous requests in the words of each language. Add yours, with a case in `test/languages.test.js`: a language without them has a weaker check.
