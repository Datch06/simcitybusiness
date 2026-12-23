# Write a pack in ten minutes

A pack is a folder of text files. It adds roles, offices, decor or regular tasks. Nothing in it ever runs.

## The smallest complete pack

```
bakery/
  pack.json
  roles/baker-notes.md
  roles/baker-notes.fr.md      (optional)
```

`pack.json`

```json
{
  "id": "bakery",
  "version": "0.1.0",
  "name": "Bakery",
  "author": "Your name",
  "license": "Apache-2.0",
  "kinds": ["roles", "rooms", "decor", "rounds"],
  "roles": ["roles/baker-notes.md"],
  "rooms": [{ "id": "bakehouse", "name": "Bakehouse", "kind": "office", "color": "#c98a3d" }],
  "decor": [{ "itemId": "bread-basket", "name": "Bread basket", "price": 20 }],
  "rounds": [
    { "id": "friday-order", "title": "Flour order", "brief": "Count what is left and write the order.", "roleId": "baker-notes", "days": ["fri"], "at": "09:00" }
  ],
  "fr": {
    "name": "Boulangerie",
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

Try it: open the Packs tab, paste the full path of the folder, and click "Look inside".

## The rules

- `id`, role ids and entry ids: lower case letters, digits and dashes, 2 to 49 characters. Ids are unique in their list.
- `version` is `1.2.3`. `name` is 60 characters at most, `author` 80, `license` 40.
- `kinds` names exactly the lists that are present: `roles`, `rooms`, `decor`, `rounds` (1 to 50 entries each). Unknown keys are refused.
- Role front matter: `id`, `title`, `room` (`office`, `reception`, `meeting`, `lounge`), `description`, `tools` (`read`, `write`, `web`). All required.
- Room: `id`, `name` (40), `kind` (`office`, `meeting`, `lounge`), `color` (`#rrggbb`).
- Decor: `itemId`, `name` (40), `price` (1 to 10000).
- Task: `id`, `title` (140), `brief` (2000), `roleId` (a role of this pack), `days` (`mon` to `sun`, no repeat), `at` (`09:00`).
- French: everything is optional and falls back to English. A translation may only name entries that exist.

## What the player decides

Installing adds the roles and the decor. Offices are opened and tasks are added only if the player ticks them.
Tasks arrive paused. Removing the pack leaves people, offices and tasks in place, and pauses the tasks whose role is gone.

## What the safety check refuses

Every file is scanned, translations included.

- Programs and scripts, executable bits, binaries behind another name.
- Hidden files, symbolic links, file types other than `.json`, `.md`, `.txt`, `.png`, `.jpg`, `.jpeg`, `.webp`.
- A file over 200 KB, a pack over 2 MB, more than 100 files or folders nested deeper than 4.
- Text that is not UTF-8, invisible or direction-changing characters.
- Words that ask to ignore instructions, to read keys, passwords or `.env` files, to send data out, or to run a shell command.

It warns, without refusing, about web links, long encoded blocks and roles that ask for web access.
