# Security

## Report a flaw

Please do not open a public issue. Use GitHub's private security advisories:
open the **Security** tab of this repository, then **Report a vulnerability**.

Say what you did, what happened, and what an attacker could get. Never include a real API key.

## What we care about most

- Another web page, another machine, or another account of the computer reaching the app.
- The API key leaving the data folder, except towards the API provider. It may come in from the page, once; nothing gives it back.
- An agent, a pack or a mission file reading or writing outside its folder, or running something.
- A job reading a folder of the computer it was not given, a hidden file, or anything through a link; writing there; or searching the web while it can read one.
- A saved company file writing outside its folder, or making the app spend money.
- Text written by an agent becoming markup or script in the page.
- The phone link ([docs/PHONE.md](docs/PHONE.md), off unless addresses are written and it is switched on): anything read or done without a linked phone, or a linked phone doing more than the closed list allows.
- A market ([docs/MARKET.md](docs/MARKET.md), off unless an address is written) spending without a yes, writing outside its folder, or getting a pack past the safety check.

## Folders opened to the team

By default the team reads nothing of your computer but its mission folders. You can open up to three folders, for reading only, and give them job by job. What is read there is sent to Anthropic with your key, and a job with a folder has no web search. What is refused, and what removing a folder cannot undo, is in [docs/ENGINES.md](docs/ENGINES.md).

This protects against what a model asks for, including when a file tells it to. It is no wall against another program that already runs on your computer under your account. A file can still try to mislead the employee about the work itself: read the piece before you approve it. Open only folders whose content you accept to send.

## The package with Node.js inside

No package is published yet. When one is made (`scripts/package.js`), it holds the app without its tests, the official Node.js for one system in `runtime/` with its license, and the start file of that system. It installs nothing on your computer.

- The Node.js archive is asked from `https://nodejs.org/dist/` only, and its SHA-256 is compared with [scripts/node-pinned.json](scripts/node-pinned.json) before it is opened. A different fingerprint stops everything.
- Each package has a `.sha256` file next to it. [README.md](README.md#one-file-with-nodejs-inside) says how to check it. It shows that the file is whole, not who made it: the packages are not signed.
- The Node.js in a package does not update itself. After a security fix in Node.js, take a new package.

## Who can open the page

The app answers on this computer only, and only to a browser it has let in. The state of your company, the live
stream, the files of a piece and every command ask for a key that only that browser holds. The files of the page itself
are the same for everybody and hold nothing of yours. Without the key, the page only says to open the app from its
window.

- At the first start the app writes a random secret in the file `page-secret` of your data folder, readable by you
  only on Mac and Linux. The demonstration and your own company share it.
- The address the app prints and opens carries that secret. Its page keeps a key made from it (one for each port) in
  the storage of your browser (`localStorage`), then goes on to the bare address. A browser gives that storage to the
  pages of that address and port, and never sends it by itself. No cookie is used.
- The page of the app sends the key itself, in a header. Before each time, it asks whoever answers on the port to prove
  it already knows the key: a program that took the port of your app after it stopped gets nothing from a tab left
  open, and nothing it says is followed.
- On Mac and Linux other accounts can read the command line of a program, so the app does not put the address there:
  the browser is given a file of your data folder, `open-<port>.html`, removed when the app stops.
- To shut out every browser that was let in: stop the app, delete `page-secret`, **and** clear the data your browser
  keeps for the site `127.0.0.1` with your port, then start again.

## Known limits

- **A page served on your port while the app is stopped.** For your browser it is the same address as your app. If you
  open or reload that address then (your bookmark, or a tab that the browser loads again), the page of that other
  program can read the key, and leave a "service worker" behind, which stays on the address and can read a new key too:
  deleting `page-secret` alone does not remove it. On a computer shared with people you do not trust, if that address
  ever shows something else than your company, stop the app, delete `page-secret` and clear the data of that site in
  your browser.
- The proof is asked just before the key is sent: a program that took the port in the instant between the two would
  still receive it.
- **Windows:** the app does not set or check who can read `page-secret`, nor `key`: the rights of the folder decide.
  Keep the data in your user folder, where it goes by default, not on a shared disk. There the address is handed to the
  browser on its command line, counting on Windows not to show it to another account; we have not checked this.
- If you click the address in a terminal instead of copying it, the program that opens it may show it on its command
  line.
- An administrator of the computer, or a program running under your account, can read all of this.
- On a disk that keeps no file rights, a new secret is made at each start: the bare address then stops working.
- The address with the secret may stay in the history of your browser, which only your account reads. Tried in
  Chromium only, not in Firefox or Safari.

This is an early version with no guaranteed response time.
