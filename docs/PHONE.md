# Your phone and your computer

The phone does not run the team. It drives the office that runs on your computer: it shows what is waiting, lets you
read a piece, approve it, send it back or drop it, answer a question and give a job.

**Off by default, twice.** The two addresses in `src/config.js` (`RELAY`, `PHONE_PAGE`) are empty: the game then shows
nothing about phones and sends nothing. Once they are written, you still have to switch the link on in the settings.

## Why a relay

The game listens on `127.0.0.1` only, and a page served over HTTPS cannot call a computer of the local network. So both
sides call out to a small server in the middle, which passes sealed messages from one to the other.

```
computer  --out-->  relay  <--out--  phone
```

- **Long polling with `fetch`**, not WebSocket: Node 20, the oldest version of the game, has no WebSocket without a flag.
- **The relay** is `relay/`: a Cloudflare Worker with one Durable Object per link, without any dependency.
  `scripts/fake-relay.js` runs the same code on your computer, for the tests.
- **The phone page** is `phone/`, made into a folder of plain files by `scripts/build-phone.js`.

## The applications

The Android and iPhone applications (`phone/android`, `phone/ios`) carry the phone page **inside their own files**, so
nobody can change it on the way. With `RELAY` written in `src/config.js`, their first screen offers two things: link a
computer, or try the demonstration. With `RELAY` empty they have no link, no network and no permission.

- **Linking.** On the computer, "Add a phone", then tick that you have the application: the code then holds an address
  only the application opens (`APP_LINK`). Read it with the camera of the phone, or paste it in the application. The
  application never asks for the camera.
- **It always asks first** when a code arrives from outside: any web page or application can open ours.
- **Network.** Towards the relay written at build time, and nowhere else: the policy of each page, plus the request
  filter of Android and the content rules of iOS. A pasted address cannot change it.
- **Keys.** Android: one file sealed by a key of the Android Keystore, in the folder no backup takes. iOS: the keychain,
  "this device only". An application removed and installed again starts linked to nothing.

## Who can read what

- "Add a phone" draws a new secret of 256 bits in a QR code. It sits after the `#` of the address, which a browser never
  sends to a server. The channel, the pass for the relay and the keys all come from it (HKDF).
- Every message is sealed with AES-GCM: one key for each direction, a new random value each time.
- **At the first meeting both sides make a new pair of keys** (ECDH, sealed with the secret) and move to a new channel.
  The secret of the QR code is then thrown away: an old photo of it, or the history of the phone's browser, opens nothing.
- A QR code nobody used stops working after 10 minutes, and it links one phone only.
- Each message has a number that only grows. A message seen before is ignored, also after a restart.
- A message the relay holds back for more than 10 minutes does nothing.
- "Remove" forgets the keys of that phone on the computer. Nothing it says afterwards can be read, so nothing is done.
  If the disk refuses to write that down (or the switching off), `phone.json` is removed instead and the settings say
  why: after the next start, no phone is linked any more.

## What the phone may ask

A closed list, in `src/remote/actions.js`: see what is waiting, read a file of a piece that is waiting, approve, ask for
a fix or drop it, answer a question of a chief, give a job.

**Never from a phone, even a linked one:** see or change the API key, open or see a folder of the computer, change a
setting or a spending limit, switch on real work, put money back on a stopped job, install a pack, save, restore or
export the company. A job given from the phone keeps the same limits as one given at the desk. If real work is already
on, it spends like any job, and the phone says so.

A piece can be approved on the phone only once every file of it has been shown there. A file too big for the phone
keeps "Approve" closed: open it on the computer. This is a rule of the phone page; the computer checks, as always, that
the files are still the ones that were handed in.

## What the relay still sees

It cannot read or forge anything, but it does see:

- the IP address of the computer and of the phone, and so roughly where they are;
- when they talk, how often, and the size of each message (from which "a long file was read" can be guessed);
- that two addresses belong to the same link.

It can also refuse, delay, repeat or lose messages: the link then stops working, and nothing else happens.

It stores nothing. Messages wait in memory for 60 seconds at most, and there is no log in the code (the host may keep its
own request logs).

## What this does not protect from

- **Whoever serves the phone page can change it, and a changed page can read everything.** Serve it from a place you
  trust, apart from the relay. This is true of any web app that encrypts in the browser.
- A phone removed while it was not looking is not told: it only sees that the computer no longer answers.
- In a browser, the keys are kept in its storage (in the applications, see above). Somebody with your unlocked phone is you. Remove it from the computer.
- The address that opens the application is not reserved to it: another application of the phone could claim it and
  receive the code. It works once and for 10 minutes; the list of phones on the computer shows who took it. An address of
  a domain (App Links, Universal Links) would close this, and needs the domain to serve a file.
- Somebody who already runs a program on your computer, or is signed in to another account of it, can reach the game
  ([SECURITY.md](../SECURITY.md)): with this link switched on, they could also link their own phone. Look at the list of
  phones now and then.
- Somebody who sees the QR code and uses it before you do links their phone instead of yours. Yours then does not
  connect, and the list shows a phone that is not yours: remove it.

## Putting it in service

Nothing here is deployed. It takes: a Cloudflare account, `npx wrangler deploy` in `relay/`, a place for the folder made
by `node scripts/build-phone.js --relay https://…`, then the two addresses in `src/config.js`. The phone applications
need `RELAY` alone: build them again, and read [phone/STORES.md](../phone/STORES.md) first.

The relay has limits on size, pace and waiting messages for each link, but **none on the number of links**: add a rate
limiting rule on the host before opening it to strangers. A waiting request keeps a Durable Object awake, which the host
counts. Check its prices before.
