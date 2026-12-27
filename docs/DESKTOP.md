# The program with its own window

For Mac, Windows and Linux: the official Electron with the app inside. Nothing else to install, no terminal.
The files of each version are on the page of the releases.

## Make it

Node.js 20 or later, a clone of the repository (only the files git follows go inside), and the network for Electron.
Each system makes its own, in `dist-package/`, with a `.sha256` file next to it.

| Command | Where | What comes out |
|---|---|---|
| `node scripts/desktop.js mac-arm64` | a Mac | `SimCityBusiness-mac-apple-silicon.dmg` |
| `node scripts/desktop.js mac-x64` | a Mac | `SimCityBusiness-mac-intel.dmg` |
| `node scripts/desktop.js windows-x64` | Windows with Inno Setup 6 | `SimCityBusiness-windows.exe` |
| `node scripts/desktop.js windows-arm64` | Windows with Inno Setup 6 | `SimCityBusiness-windows-arm.exe`, not part of a release |
| `node scripts/desktop.js windows-x64 msix` | Windows with its SDK | `SimCityBusiness-windows.msix` for the Microsoft Store |
| `node scripts/desktop.js linux-x64` | Linux | `SimCityBusiness-linux.deb` and `SimCityBusiness-linux.tar.gz`, Intel and AMD |
| `node scripts/desktop.js linux-arm64` | Linux | `SimCityBusiness-linux-arm.deb` and `.tar.gz`, ARM, not part of a release |

The names carry no version, so that `releases/latest/download/<name>` on GitHub always leads to the last one. The version
is written in the properties of the program.

On Linux nothing else is needed: the script opens the archive and writes the two files by itself.

The window of the Mac disk image (the program, an arrow, Applications, on cream) is drawn and laid out by
`scripts/dmg.js`, without Finder and without any other tool. The pictures `the-disk` and `the-disk-dark` (dark appearance) of the workflow show it.

The workflow `smartscreen` (by hand, or on a branch named `try-desktop-smartscreen...`, Windows alone) tries to show the
warning of Windows on an installer marked as downloaded.

The workflow `desktop` does it on the machines of GitHub, by hand or on a branch named `try-desktop...`
(one ending in `-linux` tries Linux alone). It can read the
repository and nothing else, and publishes nothing.

The version of Electron and the fingerprints of its archives are in `scripts/electron-pinned.json`. An archive with
another fingerprint is refused before it is opened.

## Release it

The workflow `release` is started by hand, on the branch or the tag of the version, and asks for the version number as
confirmation: it must be the one of `src/config.js`. It runs the workflows `checks` and `desktop`, then leaves a
**draft** of the release `v<version>` with five files (two for Mac, one for Windows, two for Linux) and `SHA256SUMS.txt`. Nothing is published until a
person opens the draft and presses the button.
`releases/latest/download/…` answers only once the release is published, on a public repository.
A release that exists already, or a tag of the version on another commit, stops everything. When one system fails, no
draft is made: run the failed jobs again, or take that system out of the release.

The entry **Check for a New Version** of the menu opens the page of the releases in the browser. The app calls nothing
by itself. The package of the Microsoft Store has no such entry: the Store brings it up to date.

Installing a newer file over an older one keeps the company: it is in the personal folder of the user, and the
installer writes and removes only in the folder of the program.

## Check it

- That the file is whole: `sha256sum <file>` on Linux, `shasum -a 256 <file>` on a Mac, `Get-FileHash <file>` on Windows, and
  compare with its line in `SHA256SUMS.txt` (or the `.sha256` file next to a file you made). It does not say who made the
  file: only a signature does.
- That it starts: `scripts/check-desktop.js` installs it as a person does, starts it, asks for its page, takes pictures
  and removes it. It runs on the machines of GitHub only. What it does on Linux is said below.
- That the code still holds: `node --test`, `node scripts/build-web.js`, `node scripts/leak-scan.js`.
- After signing, on a Mac: `codesign --verify --deep --strict <app>` and `spctl --assess --type execute -v <app>`.
  On Windows: `Get-AuthenticodeSignature <file>` says `Valid`.

## What a user sees the first time, while nothing is signed

**Mac.** The disk image opens, the app is dragged to Applications. On the first double-click macOS says it could not
confirm the program is free of malware. The user presses **Done**, never the blue button (it moves the app to the
Trash), opens **System Settings**, **Privacy & Security**, presses **Open Anyway**, then **Open Anyway** again in a
second window, and gives Touch ID or the password of an administrator. Once only, for each new version. A Mac managed
by a company may refuse altogether. Seen on macOS 26.6.2, in French, up to the password, on a copy marked as downloaded.

**Windows.** The browser may first ask to keep the file. On the double-click: "Windows protected your PC", unknown
publisher. The user presses **More info**, then **Run anyway**. The installer asks for no administrator. Where Smart
App Control is on (some new Windows 11 computers), an unsigned program is blocked with no way through for that program.

Seen on a machine of GitHub (Windows Server 2025), in English, on an installer marked as downloaded: the warning, then
**More info**, which shows the name of the file, **Unknown publisher** and the button **Run anyway**, which opens the
installer. It was stopped there: nothing was installed.
Not seen yet: a person doing this on a real Windows computer.

## Linux

### What a user does

**Debian, Ubuntu and the systems made from them: the `.deb`.** A double-click opens it in the software centre of the
system, which asks for the password of an administrator. The app is then in the applications menu. Removing it, from the
same place or with `sudo apt remove <package>`, takes out the program, the menu entry and the icon. The company of the
user is in their own folder and stays. No script of the package runs as root.

Not seen yet: the double-click. Some software centres refuse a file that does not come from their shop, or show a
warning: `sudo apt install ./<file>.deb` does the same from a terminal.

**The other systems: the `.tar.gz`.** Unpack it where it will stay, then run `start.sh`. `add-to-menu.sh` adds the app to the
menu of this user, with no administrator. `add-to-menu.sh --remove` takes it out, then the folder can be deleted.
Many file managers open a script instead of running it on a double-click: choose **Run as a program**, or type
`./add-to-menu.sh` in a terminal opened in the folder. The system needs the libraries listed below.

### The sandbox

The engine locks its pages away from the computer, and this is never switched off. Recent Ubuntu keeps a program from
doing so by itself. The `.deb` installs `chrome-sandbox` as root with the rights 4755, which is what the engine needs
there. A `.tar.gz` cannot: the engine then refuses to start, and `start.sh` says so in the language of the user, with
the two commands that give that right once (an administrator password), or the advice to take the `.deb`. From the menu,
these words come in a window of `zenity` or `kdialog`, or a notification; with none of the three, nothing shows.

### The libraries of the system

The `Depends` field is in `scripts/linux.js`. It is the list Chromium gives for Google Chrome on Debian
(`chrome/installer/linux/debian`: `dist_package_versions.json` and `additional_deps`), without the version numbers
and without what only Chrome uses (`wget`, `libcurl`).

It was written from memory of that list. `check-desktop.js` compares it on Ubuntu with the libraries the engine is linked
with, and fails if one is brought by no package of the list: it passed on a machine of GitHub on 25 December 2026. It does
not see what the engine only loads when it needs it. Nothing was tried on Debian itself, nor on an ARM computer.

### What the machine of GitHub tries

`check-desktop.js`, under a virtual screen, with the restriction of recent Ubuntu switched on: it installs the `.deb`,
starts the app from the line of its menu entry, asks for its page, takes a picture, looks that the page runs in the
sandbox, closes it, installs it again over itself and looks that the company is the same, tries the shut doors, unpacks the `.tar.gz`, adds and removes its menu entry, sees it refuse
and say what to do, gives the right as told and starts it, then removes the package and looks that the company is
still there. The ARM files are made there and never started. No menu, dock or file manager is looked at: the virtual
screen has none.

Nothing is signed for Linux. The `Maintainer` of the package is a stand-in address ending in `.invalid`: write
to us through the issues of the repository.

## Sign it

Everything is read from variables. All empty: nothing changes. A group given by half stops the making before anything is
downloaded. No value is ever printed.

### Mac: a Developer ID and the notary of Apple

Needs a paid account of the Apple Developer Program.

| Variable | What it is |
|---|---|
| `MAC_SIGN_IDENTITY` | the name of the "Developer ID Application" certificate |
| `MAC_CERTIFICATE_P12`, `MAC_CERTIFICATE_PASSWORD` | the certificate in base64 and its password, for a machine that does not hold it |
| `MAC_NOTARY_KEY`, `MAC_NOTARY_KEY_ID`, `MAC_NOTARY_ISSUER` | a key of App Store Connect (the text of the `.p8` file), its identifier and its issuer |

The program is signed from the inside out, with the hardened runtime and one right only,
`com.apple.security.cs.allow-jit` (`desktop/entitlements.mac.plist`), for the program and its helpers. Then the disk
image is signed, sent to `notarytool`, and the ticket stapled to it. The user is then only asked to confirm that the
program comes from the internet.

The ticket is on the disk image, not on the program inside: the first start of a copy asks Apple, so it needs the
network.

The options of `notarytool`, read at Apple on 25 December 2026:

- `submit <file>`, `--wait` (waits for the end and says the status), `log <id>`, and `stapler staple`:
  [Customizing the notarization workflow](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow).
- `--key`, `--key-id`, `--issuer` for a key of App Store Connect:
  [TN3147](https://developer.apple.com/documentation/technotes/tn3147-migrating-to-the-latest-notarization-tool).
- `--output-format json`, which the script uses to read the status, is on neither page: it is in
  `xcrun notarytool submit --help`, read on a Mac of GitHub on 25 December 2026.

### Windows: Azure Artifact Signing

| Variable | What it is |
|---|---|
| `AZURE_SIGN_ENDPOINT`, `AZURE_SIGN_ACCOUNT`, `AZURE_SIGN_PROFILE` | the region address, the account and the certificate profile |
| `AZURE_SIGN_DLIB` | the path of `Azure.CodeSigning.Dlib.dll`, from the package `Microsoft.ArtifactSigning.Client` |
| `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET` | read by that library itself |

The program, the installer and what removes the app are signed and timestamped. The library also needs the .NET 8
runtime. Check first that the account can be opened from your country. A signature does not remove the warning of
SmartScreen at once: it fades as the file gets known.

### Windows: SignPath, not wired

SignPath signs what a GitHub workflow sends to it, not what a script holds, and its free certificate is for open source
projects already published, each signature approved by hand. It would take two sendings, the program before the
installer is made and the installer after it. Nothing is written for it yet.

### Plug it into the workflow

The workflow is given no secret today. Once an account exists, add to the step that makes the program:

```yaml
        env:
          MAC_SIGN_IDENTITY: ${{ secrets.MAC_SIGN_IDENTITY }}
```

and the same line for each variable above. A secret that does not exist is empty. Azure also needs a step that fetches
its library.

## The Microsoft Store

The Store refuses an `.exe` that nobody signed, but signs an `.msix` itself. Three variables, the values that Partner
Center shows under the identity of the product, after the name is reserved:

| Variable | In Partner Center |
|---|---|
| `MSIX_IDENTITY_NAME` | Package/Identity/Name |
| `MSIX_PUBLISHER` | Package/Identity/Publisher |
| `MSIX_PUBLISHER_NAME` | Package/Properties/PublisherDisplayName |

Empty: the package is made with a stand-in identity, to try the making. The Store refuses it, and Windows does not
install an unsigned package by a double-click.

The Store wants versions whose first number is not 0: the package of the app `0.1.0` starts with 1, and so on, one more
than the app. The fourth number is 0.

The package asks for one right, `runFullTrust`, as every desktop program in the Store: the Store asks why when it is
submitted. The company of the user stays in the same folder as with the installer.

Not tried: installing this package, and the judgement of the Store.
