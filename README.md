# <!-- name -->SimCityBusiness<!-- /name -->

[Français](README.fr.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Italiano](README.it.md) · [Português (Brasil)](README.pt-BR.md)

**Organize your AI agents and run your business from A to Z.**

A free, open source program, installed on your computer. Your AI agents each have their post and their desk, they hand work to one another, they prepare it, and you say yes or no. You see the whole company at a glance, like a building seen from above.

Messages, social networks and invoices are on the way: they are not there yet.

![A short sequence: a finished piece is read and approved, someone asks the boss a question, then a web page is sent back for a fix](docs/images/play.gif)


Early version. The demo company works from start to finish. Real work with an AI key works too, but has only been tried on four short jobs so far.

Two things to know before you start. **Nobody has used it on a real Windows computer yet**: only our automatic tests run there. And no native speaker has read the Spanish, German, Italian and Brazilian Portuguese texts. If something breaks or reads wrong, please open an issue.

## What you do with it

1. **Give a mission.** Pick an idea, or write one sentence in the box at the bottom. You can attach up to five text files to it (`.txt`, `.md`, `.csv`, `.json`, `.html`, 200 KB each): use the paper clip, or drop them on the box. Real work reads them; the demonstration only says it received them.
2. **Watch who takes it.** Click a person to see what they are doing.
3. **Answer the questions that reach you.** Employees ask their lead first.
4. **Judge the finished piece.** It is shown next to what you asked for; each file can be saved whole, even when a very long one is cut on screen. Approve it, ask for a fix, or drop it. When it comes back fixed, the version before can still be saved. What you approve stays in the office book, on the Work page. In the demo, some pieces hide a mistake: spotting it pays.
5. **Grow.** Approved work pays coins and levels. Each of the first ten levels adds something you can see: a sign, land to build on, a food truck, a pond. Coins hire people and buy rooms and decor. They cannot be bought. Your next goal is always at the top of the desk, and a small one comes back every day.
6. **Bring in a team.** A pack is a ready-made team with its office. You see who comes and a piece of their work before you say yes.
7. **Settle things once.** Tick "Always answer this" to keep an answer as a house rule. A regular task comes back on the days and at the time you choose.

In your own company, two people work at once (1 to 8, in the settings) and 20 new jobs can start each day. The demo company has three at once and 100 jobs.

The app can be used with the keyboard and names its controls for screen readers; it has not been checked with a real screen reader. If your system asks for less motion, nobody walks in the office and there is no confetti.

![A finished piece of work, with the three choices](docs/images/review.png)

![Hiring a new employee](docs/images/hire.png)

![The packs screen: who comes, what they do, and a finished piece](docs/images/packs.png)

![The narrow layout for small screens](docs/images/phone.png)

The last picture is the layout for narrow screens. You cannot open the app from your phone yet: it only listens on your own computer.

<!-- install -->
## Start in two minutes

**You need** macOS 13 or later, 64-bit Windows 10 or 11, or a 64-bit Linux with a desktop. Something does not start? See [It does not start](docs/TROUBLESHOOTING.md).

### The application, for Mac, Windows and Linux

It has its own window: no Node.js, no terminal, no browser to open. Download the file for your computer. [docs/DESKTOP.md](docs/DESKTOP.md) says how the files are made.

| Your computer | File |
|---|---|
| Mac with an Apple chip | [`SimCityBusiness-mac-apple-silicon.dmg`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-mac-apple-silicon.dmg) |
| Mac with an Intel processor | [`SimCityBusiness-mac-intel.dmg`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-mac-intel.dmg) |
| Windows (a computer with an ARM processor takes the same file) | [`SimCityBusiness-windows.exe`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-windows.exe) |
| Linux, Intel or AMD: Debian, Ubuntu and alike | [`SimCityBusiness-linux.deb`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-linux.deb) |
| Linux, Intel or AMD: the other systems | [`SimCityBusiness-linux.tar.gz`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-linux.tar.gz) |

[All versions, and the fingerprints of the files](https://github.com/Datch06/simcitybusiness/releases).

Nothing is signed yet, so your computer warns you the first time. Accept only a file you got from this repository.

- **Mac:** open the `.dmg`, drag the app to **Applications** and open it there. A message says "Apple could not verify" the program. Press **Done**, not the blue button: it moves the app to the Trash. Then open **System Settings**, **Privacy & Security**, press **Open Anyway**, then **Open Anyway** again in the next window, and confirm with Touch ID or the password of your Mac: that is normal.
- **Windows:** open the file. Expect "Windows protected your PC": press **More info**, then **Run anyway**. **We have seen this warning on a GitHub machine, in English, not yet on a real PC.** The installation asks for no administrator.
- **Linux:** for the `.deb`, double-click it, or type `sudo apt install ./SimCityBusiness-linux.deb` in a terminal opened next to it. For the `.tar.gz`, unpack it where it will stay and run `start.sh`; `add-to-menu.sh` adds the app to your menu. On a recent Ubuntu, the `.tar.gz` asks once for two commands with an administrator password, and says which. None of this has been seen on a real computer.

So far only automatic machines have installed and started the application, on a Mac with an Apple chip and on Windows with an Intel or AMD processor. The file for Intel Macs has never been started, and the Windows file has never been tried on a processor of the ARM kind. A machine of GitHub, with Ubuntu and a virtual screen, has installed, started and removed the Linux files. **Nobody has tried them on a real computer**, neither on Debian nor on another system, and no file is published for Linux on ARM.

**A newer version:** choose **Check for a New Version** in the menu (on Windows and Linux, press Alt to see it): it opens the page of the releases. Install the new file over the old one: your company is not inside the program, so it stays.

**Where your company is kept:** in `~/.simcitybusiness/demo` on a Mac, `%USERPROFILE%\.simcitybusiness\demo` on Windows, with your API key if you gave one. The application stays on that folder, also for real work.

**To remove the app:** on a Mac, move `SimCityBusiness.app` from Applications to the Trash. On Windows, open **Settings**, **Apps**, find <!-- name -->SimCityBusiness<!-- /name --> and choose **Uninstall**. Your company stays. To erase it too, delete the folder `.simcitybusiness` of your personal folder. The window also keeps its own settings in `~/Library/Application Support/SimCityBusiness` or `%APPDATA%\SimCityBusiness`. On Linux, with the `.deb`, `sudo apt remove simcitybusiness`; with the `.tar.gz`, run `add-to-menu.sh --remove`, then delete its folder. The company is kept in `~/.simcitybusiness/demo` there too, and the window settings in `~/.config/SimCityBusiness`.

**On a phone:** the demonstration in a web page ([below](#the-demo-as-a-web-page)) is online: [simcitybusiness.com/play](https://simcitybusiness.com/play/). A phone does not run the agents.

### With Node.js, without the application

You need [Node.js](https://nodejs.org/) 20 or later. The app itself has nothing to install.

### Without git, by double-click

1. On the page of this repository, press the green **Code** button, then **Download ZIP**.
2. Unzip the file. On Windows, right-click it and choose **Extract All**: the app does not start from inside the ZIP.
3. In the folder, double-click `Start on Mac.command` or `Start on Windows.bat`. On Linux, right-click `start.sh` and choose **Run as a program** if your file manager offers it, or type `sh start.sh` in a terminal opened in that folder.

A text window opens, then your browser, on the demonstration. Closing the text window stops the app. If Node.js is missing or too old, the window says where to get it: nothing is downloaded or installed for you.

Your computer may warn you, because these files come from the internet and are not signed. **This double-click path has not been tried on a real computer yet**, and the words may differ on yours:

- **Mac:** close the warning with **Done**, not the blue button: it moves the file to the Trash. Open **System Settings**, then **Privacy & Security**, press **Open Anyway**, then **Open Anyway** again in the next window. macOS then asks for Touch ID or the password of your computer: this is normal. On an older macOS, right-click the file, choose **Open**, then **Open** again.
- **Windows:** on "Windows protected your PC", press **More info**, then **Run anyway**. On "Open File - Security Warning", press **Run**.

Accept this only for a copy you downloaded from this repository yourself.

### One file with Node.js inside

**No such package is published yet.** The repository can make one for each system, to be unzipped and started with a double-click, with no Node.js to install and no Docker:

```
node scripts/package.js mac-arm64
```

The systems are `mac-arm64` (Apple chip), `mac-x64` (Intel Mac), `windows-x64`, `windows-arm64`, `linux-x64` and `linux-arm64`. The command downloads Node.js from [nodejs.org/dist](https://nodejs.org/dist/) and writes a folder and a ZIP (`tar.gz` for Linux) in `dist-package/`. The **package** workflow, started by hand in the Actions tab, makes all six and keeps them as files of the run.

**What is in it:**

- the app, without its tests;
- the official Node.js, unchanged, in `runtime/`, with its license in `runtime/LICENSE` and the address it came from in `runtime/ORIGIN.txt`;
- the start file of that system. It takes the Node.js in `runtime/` first, then the one of your computer, and says what to install when neither works.

For real work, type `./runtime/node` (Mac and Linux) or `.\runtime\node.exe` (Windows) where this page says `node`, in a terminal opened in the folder of the app: `./runtime/node bin/cli.js key`.

**Check the file you got.** Each package comes with a second file, the same name ending in `.sha256`. With both in one folder:

- Mac: `shasum -a 256 -c NAME.zip.sha256`
- Linux: `sha256sum -c NAME.tar.gz.sha256`
- Windows, in PowerShell: `Get-FileHash NAME.zip`, then compare with the letters and digits in `NAME.zip.sha256` (capitals do not matter).

This shows that the file arrived whole, not who made it: take both from a place you trust. The Node.js inside is checked when the package is made: its archive must have the fingerprint written in [scripts/node-pinned.json](scripts/node-pinned.json), or nothing is made. You can compare that file with the `SHASUMS256.txt` that nodejs.org publishes for the same version.

The packages are not signed, so your computer may warn you as above. **No package has been made with the real Node.js or tried on a real computer yet.**

### With git

You also need [git](https://git-scm.com/):

```
git clone https://github.com/Datch06/simcitybusiness.git
cd simcitybusiness
node bin/cli.js --demo
```

Press Ctrl+C in the terminal to stop. Add `--lang fr`, `--lang es`, `--lang de`, `--lang it` or `--lang pt-BR` to start a new demo company in French, Spanish, German, Italian or Brazilian Portuguese. The language of a company is changed in its settings.

`node bin/cli.js --help` lists the options. The app uses port 4870, or the next free one; `--port` chooses another, `--no-open` leaves the browser closed, and `--speed 2` makes the demo team work twice as fast.

### Then

Your browser opens on a small company that is already at work. If it does not, copy into it the whole address printed in the text window or the terminal.

**That address is your way in.** It ends with a secret of your computer: do not share it. It lets your browser in, then leaves the address bar. From then on `http://127.0.0.1:4870/` (with the port printed) is enough in that browser: bookmark it if you like, it still works after a restart. A browser that was never let in only gets a page that says to open the app from its window. A browser that erases the data of sites when it closes, or a private window, needs the whole address again. On Linux, when your browser is a "snap" (Firefox on Ubuntu), copy the whole address the first time: the app cannot let it in by itself. What this does not protect against is in [SECURITY.md](SECURITY.md#known-limits).

**The demo needs no AI, no key, no account and no network.** Its work is sample text, made to show how the app works.

## Real work with your own key

The app can call the Anthropic API with **your** API key. Anthropic then bills **you**.
**With a Claude Max, Ultra or Team plan**, API credits are included every month ([100 $ on Max, 200 $ on Ultra](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers), read on December 27, 2026). Link them to your Console account once, in the billing settings of claude.ai: your jobs are then paid from them first. The Free, Pro and Enterprise plans have none.

**It has been tried with a real key on one day only**, December 24, 2026, by its authors, on a Mac, with the default model. Four short made-up jobs were all handed in:

| Job | Counted by the app | Time |
|---|---|---|
| A short product page, then one fix | 0.11 $ | 18 s, then 10 s |
| A one-page site for a market stall | 0.15 $ | 41 s |
| A price table, with web searches | 0.39 $ | 55 s |
| A Christmas card, with one question to the boss | 0.06 $ | 21 s, without the wait for the answer |

These amounts have not been compared with Anthropic's bill, and no job has hit a limit with a real key. So check your first bill.

Type these two commands in a terminal opened in the folder of the app (without git: the folder you unzipped):

```
node bin/cli.js key
node bin/cli.js
```

The first command asks for the key and does not show it. The second starts your own company, apart from the demo. Its page takes the language of your browser.

You can also skip the first command and paste the key in the page, in a masked field. At the first launch, the person at the reception asks you, one question at a time: demonstration or real work, the name of your company, your key, what the team may read, and your spending limit. Each question can be skipped, answered again or taken back. It is a fixed list written in the app: no AI is called and no key is needed to go through it. To come back to it: **Office book**, **Settings**, **Access and tools**.

In the settings, you can also choose **Real work** directly. The app says what is sent, what a job usually costs and where it stops, then waits for your yes. These questions have not been tried in a real browser yet.

**What you get.** A finished file, with the list of what the employee could not check. When the room has a lead, they read the work of their team before you (you can turn this off), and the page says so when they could not. The employee is told to mark a fact nobody gave as `[to fill in]`, not to invent it. It is still an AI: check figures and facts.

**When something stops** (no network, key refused, limit reached), nothing is lost. The app says why in one sentence, and the work goes on from where it was. If the line is cut after a request has left, it may still be billed: the job stops and you decide whether to go on.

**What it can cost.** By default the app stops before passing 0.50 US dollar for one job or 2 dollars in a day. You can change both. The price is shown before, during and after each job. One thing can go past these limits: a web search, because nobody knows beforehand how much it brings back. It is counted, then the app stops.
These are estimates computed by the app: only Anthropic's invoice counts. Set a spending limit in your Anthropic account too.
Attached files cost money to read, and a large one can stop a job: with the default model, sending a 200 KB file to the AI needs more set aside than the default limit of a job, so the job stops and asks you for more.

| Model | Input, per million tokens | Output, per million tokens |
|---|---|---|
| `claude-opus-5-6` (default) | 4 $ | 20 $ |
| `claude-sonnet-5-6` | 2 $ | 10 $ |
| `claude-haiku-5-5` (prompts up to 100,000 tokens) | 0.10 $ | 0.50 $ |

A web search costs 0.01 $. Prices read on 2026-12-24 on the [official page](https://platform.claude.com/docs/en/about-claude/pricing); they can change. Details in [docs/ENGINES.md](docs/ENGINES.md).

### Folders opened to the team

With real work only. In **Settings**, under **Folders opened to the team**, write the path of a folder, or press **Documents**, **Desktop** or **Downloads**. The app says that what the team reads there is sent to Anthropic with your key, then waits for your yes. Three folders at most.
On a Mac, the system can refuse the app a folder. The app then says where to allow it, offers to open those settings, and checks again when you ask. This has not been tried on a Mac yet.

A folder is not read by every job: when you write one, tick **Can read** under the box. Such a job **has no web search**. It can list the folder and read its `.txt`, `.md`, `.csv`, `.json` and `.html` files, 200 KB each. It cannot change anything there, and hidden files and links are refused. The finished piece lists the files that were read. Reading costs money, like attached files.

**Remove** closes a folder at once, in mid-job too. What was already sent cannot be taken back, and goes again with each request of that job until you stop it. The demonstration and the web page do not have this, and it has not been tried with a real key yet.

## Where your data stays

- Everything is written in `~/.simcitybusiness`, in your home folder. The demo uses `~/.simcitybusiness/demo`. Use `--data DIR`, or the `SIMCITYBUSINESS_DATA` variable, to choose another folder: the demo is then in `demo` inside it.
- Your key is in the file `key` of that folder. On Mac and Linux it is readable by you only; on Windows the app does not set or check who can read it. If you paste it in the page, it is sent once to the app on your computer and written in that file: the app never sends it back to the page, and keeps it out of its state, its journal, its messages and its saved files. A password manager or your browser might still offer to keep what you paste.
- The file `page-secret` of that folder is what lets a browser into your company. Do not share it.
- When the `ANTHROPIC_API_KEY` variable is set, it is used instead of that file. `node bin/cli.js key --forget` removes the file.
- With the demo, nothing leaves your computer.
- With real work, what the employee needs (the mission, its files, those you attached, your house rules, and what it reads in a folder you gave to that job) is sent to Anthropic.
- The files you attach are copied into the folder of the mission, under `attached`. They are not part of the finished work unless the employee changed them.
- The app sends nothing to its authors. There is no telemetry.
- To start over, stop the app and delete the folder.

## The demo as a web page

For people who will not install anything, one command makes the demo as a plain web page:

```
node scripts/build-web.js --serve
```

It opens at the address printed in the terminal, and the files are in `dist-web/`. Put them on any host for static files, in a sub folder if you like. There is no server to run.
Each person’s company stays in their own browser. The page sends nothing, and real work is not in it.

In the settings of that page, "Save to a file" gives a file that the installed app opens:

```
node bin/cli.js open FILE
```

This command never replaces a company you already have: add `--data DIR` to open the other one next to it. To come back to that company later, run `node bin/cli.js` (with the same `--data` if you gave one): a double-click opens the demonstration, which is kept apart.

The installed app has both in its settings: "Save to a file" and "Open a saved file". Opening there copies your company to the `backups` folder of your data first. Only a demonstration goes into a file: after real work, close the app and copy its folder instead, without the files `key`, which holds your API key, and `page-secret`, which opens your company.

## What it does not do

- It does not send, publish or pay anything. Employees only write files in their mission folder.
- They cannot run commands on your computer.
- They read nothing else on it, unless you open a folder to them and give it to a job.
- It does not work when closed. A regular task whose time passed runs if you open the app later the same day; missed days are not made up.
- No phone access, no accounts, no shared use by several people.
- A person has only tried it on a Mac. On Windows, only automatic machines have started it.

## Write a pack

A pack adds a trade: its roles, its office, its team, examples of finished work, regular tasks. It is a folder of text files, and nothing in it ever runs:

```
bakery/
  pack.json
  roles/baker-notes.md
```

[docs/PACKS.md](docs/PACKS.md) gives a complete example and the safety check. Four packs come with the app, free: a small shop, a small restaurant, a content studio and the building trades. They are in `packs/`.

## Free and paid

The app on your computer is free and stays free. Later we plan to sell what costs us something to run or keep up to date: deciding from your phone, and maintained trade packs. Neither exists today.

## Help and contribute

[CONTRIBUTING.md](CONTRIBUTING.md) to change the app, [docs/LANGUAGES.md](docs/LANGUAGES.md) to add a language, [SECURITY.md](SECURITY.md) to report a security flaw.

This is an independent project. It is not made, sponsored or approved by Electronic Arts, the owner of the SimCity trademark.

## License

[Apache 2.0](LICENSE). The 3D view uses [three.js](web/vendor/three/) r187 under the MIT license, with earcut under the ISC license, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
