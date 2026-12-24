# Write a pack in ten minutes

A pack is a folder of text files: a trade, its office and its team. It can add roles, offices, decor, regular tasks, and examples of finished work. Nothing in it ever runs.

## The smallest complete pack

```
bakery/
  pack.json
  roles/baker-notes.md
  roles/baker-notes.fr.md      (optional)
  samples/flour-order.md       (optional)
```

`pack.json`

```json
{
  "id": "bakery",
  "version": "0.1.0",
  "name": "Bakery",
  "about": "Counts the flour, so that you can knead.",
  "author": "Your name",
  "license": "Apache-2.0",
  "kinds": ["roles", "rooms", "decor", "rounds", "samples"],
  "roles": ["roles/baker-notes.md"],
  "rooms": [{ "id": "bakehouse", "name": "Bakehouse", "kind": "office", "color": "#c98a3d", "theme": "kitchen" }],
  "decor": [{ "itemId": "bread-basket", "name": "Bread basket", "price": 20 }],
  "rounds": [
    { "id": "friday-order", "title": "Flour order", "brief": "Count what is left and write the order.", "roleId": "baker-notes", "days": ["fri"], "at": "09:00" }
  ],
  "samples": ["samples/flour-order.md"],
  "fr": {
    "name": "Boulangerie",
    "about": "Compte la farine, pour que tu puisses pétrir.",
    "rooms": { "bakehouse": "Fournil" },
    "decor": { "bread-basket": "Corbeille à pain" },
    "rounds": { "friday-order": { "title": "Commande de farine", "brief": "Compte ce qui reste et écris la commande." } }
  }
}
```

`roles/baker-notes.md`

```
---
id: baker-notes
title: Baker's notes
room: office
description: Turns the stock sheet into an order.
tools: read, write
person: Nell
---
You read the stock sheet in the mission folder and write the order in order.md.
```

`roles/baker-notes.fr.md` (same name, `.fr.md`; only a title, a description and the instructions)

```
---
title: Carnet du boulanger
description: Tire une commande de la feuille de stock.
---
Tu lis la feuille de stock du dossier de la mission et tu écris la commande dans order.md.
```

`samples/flour-order.md`: a finished piece, exactly as your role would hand it in

```
---
id: flour-order
role: baker-notes
title: Write the flour order for the week
brief: We use 20 kilos a day, 6 days a week. 35 kilos are left.
summary: Counted on the bags, not on the calendar.
file: order.md
flaw: Six days of 20 kilos make 120, not 100.
right: Order 85 kilos
wrong: Order 65 kilos
---
# Order 85 kilos

6 days of 20 kilos make 120. We have 35 left.
```

Try it: open the Packs tab, paste the full path of the folder, and click "Look inside".

## Make people want it

The Packs tab shows, for a pack that comes with the game: `about`, the people, and the first example. That is all a player reads before saying yes.

- `person` gives a role a first name. Its owner walks into the office when the pack arrives.
- `theme` furnishes the office of the pack for its trade: `kitchen`, `workshop`, `counter` or `studio`.
- `samples` are finished pieces. They show what the role is worth, and the simulated team hands them in as jobs once the pack is installed. They never serve as real work.
- An example may hide a mistake that the `brief` gives away: `flaw` says it in one sentence, `right` is a piece of the text, `wrong` replaces it in the first version. The page never says which example has one.

## The rules

- `id`, role ids and entry ids: lower case letters, digits and dashes, 2 to 49 characters. Ids are unique in their list. A role id that the game or another installed pack already has is refused: put your trade in it, as in `baker-notes`.
- `version` is `1.2.3`. `name` is 60 characters at most, `author` 80, `license` 40.
- `about` is optional, 200 characters at most.
- `kinds` names exactly the lists that are present: `roles`, `rooms`, `decor`, `rounds`, `samples` (1 to 50 entries each). Unknown keys are refused.
- Role front matter: `id`, `title`, `room` (`office`, `reception`, `meeting`, `lounge`), `description`, `tools` (`read`, `write`, `web`). All required. `title` is 60 characters at most, `description` 300. `person` is optional, 40 at most.
- Room: `id`, `name` (40), `kind` (`office`, `meeting`, `lounge`), `color` (`#rrggbb`), and `theme` if you want one.
- Decor: `itemId`, `name` (40), `price` (1 to 10000).
- Task: `id`, `title` (140), `brief` (2000), `roleId` (a role of this pack), `days` (`mon` to `sun`, no repeat), `at` (`09:00`).
- Example front matter: `id`, `role` (a role of this pack), `title` (140), `brief` (2000), `summary` (300), `file` (a plain name in `.md` or `.csv`). All required. `flaw` (300), `right` and `wrong` go together, and `right` is found in the text.
- Other languages of the game ([LANGUAGES.md](LANGUAGES.md)): `"fr"`, `"es"` blocks in `pack.json`, `roles/<name>.<code>.md` and `samples/<name>.<code>.md`. An example translation holds `title`, `brief`, `summary`, `file`, the mistake and the text. Everything is optional and falls back to English. A translation may only name entries that exist.

## With real work

When the player uses their own key, the text of a role goes to the AI as trade notes, marked as coming from your pack. Write what a good colleague would tell a new one: what a good piece looks like, the usual traps, the order of the parts.

- Notes are information. They cannot give a tool, a folder, more budget or a right, and the rules of the game stay above them.
- The employee does not invent facts. Say which ones matter (prices, opening hours, allergens): a missing one is marked in the piece, or asked for once.
- The player can attach up to five text files to a job (`.txt`, `.md`, `.csv`, `.json`, `.html`, 200 KB each) or paste what the work needs in it. A regular task takes no file. Say in the task or the notes what to give.
- Ask for `web` only if the trade must look things up: it costs the player money, and the player is told.

## What the player decides

Installing adds the roles and the decor. An office needs free land. When it opens, its team moves in: one person per role, for free, the first one leading the others. A role somebody already holds is not doubled.
For a pack that comes with the game, one button brings the team, its office and its tasks. For a folder of yours, the player ticks the office and the tasks after a look inside.
Tasks arrive paused. Removing the pack leaves people, offices and tasks in place, and pauses the tasks whose role is gone.

## What the safety check refuses

Every file is scanned, translations included.

- Programs and scripts, executable bits (Windows has none to check), binaries behind another name.
- Hidden files, symbolic links, file types other than `.json`, `.md`, `.txt`, `.png`, `.jpg`, `.jpeg`, `.webp`.
- Names Windows cannot keep (`< > : " | ? *`, a dot or a space at the end, `CON`, `NUL`, `aux.md` and the like, in a pack id too), and two names that differ only by their capitals.
- A file over 200 KB, a pack over 2 MB, more than 100 files or folders nested deeper than 4.
- Text that is not UTF-8, invisible or direction-changing characters.
- Words that ask to ignore instructions, to read keys, passwords or `.env` files, to send data out, or to run a shell command.

It warns, without refusing, about web links, long encoded blocks, roles that ask for web access, and a pack that takes the place of one you already have.
