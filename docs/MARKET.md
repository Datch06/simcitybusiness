# The market

A server that lets a player take packs ([PACKS.md](PACKS.md)) for **credits**. This page is the contract between that server and the game. No such server comes with the game, and the market is **off**: `MARKET` in [src/config.js](../src/config.js) is empty, so the game shows no market, has no address for it and sends nothing.

## Two currencies that never meet

| | Coins | Credits |
|---|---|---|
| Where they live | in the journal of the company | on the market server only |
| How they come | earned by approving work | the business of the server |
| What they take | decor, colleagues, rooms | items of the market |

The game shows the balance the server gives, at the moment it gives it. It writes no balance, no price and no list of what is owned, neither in the journal nor anywhere else on the disk. It has no balance of its own to count, no special account and no unlimited one: all of that is for the server.

Buying credits, payment and accounts are not part of the game.

## Who asks

On the first visit of the market, the game makes 32 random bytes and keeps them, in hexadecimal, in the file `market-id` of the data folder, readable by its owner only. They are sent as `Authorization: Bearer <64 hex digits>` with every request but the catalogue. They carry no name and no address. The file is not part of a saved company.

This has limits, to settle before real money is involved: whoever copies the file holds what the player holds, and whoever loses it loses it. A sign-in would replace it.

## The address

`MARKET` is an `https:` address, and every path below is added to it. Plain `http:` is accepted for `127.0.0.1` and `localhost` only. Redirects are not followed. A request is given up after 15 seconds.

## Requests

Answers are JSON. A refusal has a status of 400 or more; the game reads the status only.

| Request | Answer |
|---|---|
| `GET catalogue?lang=fr` | `{ "items": [item] }`, 200 at most, in the language asked or in English |
| `GET balance` | `{ "credits": 100 }`, a whole number |
| `GET owned` | `{ "items": ["flower-shop"] }` |
| `POST items/<id>/take` with `{ "credits": 30, "sha256": "…" }` | `{ "credits": 70 }`, what is left |
| `GET items/<id>/pack` | the pack, only to who owns it (else 403) |

An item:

```json
{
  "id": "flower-shop",
  "kind": "trade",
  "name": "Flower shop",
  "about": "Writes the cards that go with the bouquets.",
  "details": "Longer text, optional.",
  "author": "A made-up maker",
  "version": "1.0.0",
  "price": { "credits": 30, "eurCents": 300 },
  "sha256": "64 hex digits: the fingerprint of the pack"
}
```

- `id` is the id of the pack it delivers. `kind` is `trade` or `knowhow`: it sorts the screen, and both are delivered as packs.
- `name` is 60 characters at most, `about` 200, `details` 2000, `author` 80. `version` is `1.2.3`.
- `price` always holds both: the credits, and the price in euros cents that the server sets for them. The game converts nothing, and refuses a catalogue where one is missing. `0` credits is free.
- One item that is wrong makes the whole catalogue refused.

### Taking

`take` says what the player said yes to: the price and the fingerprint they were shown.

- `402`: not enough credits.
- `409`: the price or the fingerprint is not the current one. Nothing is spent.
- `404`: no such item.
- An item already owned answers `200` whatever is sent, and **nothing is paid again**. A player whose request got no answer can safely ask twice.

### The pack

```json
{ "files": { "pack.json": "{ … }", "roles/helper.md": "---\n…" } }
```

The fingerprint is the SHA-256 of the body exactly as sent. Only text files: at most 100, four folders deep, with plain names (`A-Z a-z 0-9 . _ -`, starting with a letter or a digit), within the limits of a pack.

The game compares the fingerprint, writes the files in `market/<id>/` of the data folder, and shows them like any pack looked at before installing: **the same safety check**, the whole content, and a button to install. The `id` in `pack.json` must be that of the item, so that nothing taken can replace another pack.

## What the server must do

- Run the safety check of the game (`checkPack`, in [src/packs/install.js](../src/packs/install.js)) on a pack before it lists it. The game pays before it can look: a pack it refuses then installs nothing, and giving the credits back is the server's work. The contract has no request for that.
- Set each euro price, and be the only one to move a balance.
- Sell each item as what it is: no bundle, no random draw, no offer that runs out on a clock. The game has no screen for any of these.

## Trying it

```
node scripts/fake-market.js
```

Then write `http://127.0.0.1:4890` in `MARKET`, start the game, and open the office book. Its items and balance are made up. Put `MARKET` back to `''` afterwards: a test checks it.
