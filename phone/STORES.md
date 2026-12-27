# The two shops

Nothing here is submitted. This file is for the day the owner of the project opens the accounts.
Figures marked **read** were read on the official page on 25 or 27 December 2026. The others were not: read them again before acting.

## What the applications are

The software with every file inside, and agents that are simulated: no AI service is called on a phone. A phone does not run the agents. With the link, it also drives the office running on a computer. The application says so on its first screen, and the listings must say it too.

There are two states, decided by `RELAY` in `src/config.js` when the applications are built:

- **empty (today):** no link, no first screen, no network, no permission;
- **written:** first screen with "Link my computer" and "Try it on this phone" (the words of the screen are in `phone/words.json`), network towards that address only.

`node phone/prepare.js` writes both projects in `dist-package/phone/`. The workflow `phone` builds and tries them on GitHub. It gives a trial APK (debug key), an unsigned bundle (`.aab`) and pictures. Nothing it makes can be sent to a shop as it is.

## Accounts: to open by the owner

| | Google Play | App Store |
| --- | --- | --- |
| Price | 25 US dollars, once (**read**) | 99 US dollars a year (**read**) |
| As a company | D-U-N-S number | D-U-N-S number (**read**) |
| Before going public | a new *personal* account must first run a closed test (12 testers for 14 days in a row); a company account does not | review of each version |

Open them in the name of the company: no testers to find, and the company is the one that publishes.

Both shops ask a trader in the European Union for contact details that are **shown to the public** (address, phone, e-mail). For a company, Apple shows the address tied to the D-U-N-S number (**read**).

## Still to do before a first upload

1. **Sign.** Google Play: an upload key, kept outside the repository, and Play App Signing. Apple: a distribution certificate and a profile, then an archive made by Xcode on a Mac or on GitHub. The private keys never go in the repository.
2. **Privacy policy.** Both shops ask for its public address, and for a link to it inside the application: the link is in the settings and on the phone link, to the pages of the site, which must be online before a review. The texts are in `phone/store/privacy/`, to read by someone who knows the law.
3. **iOS privacy manifest.** `UserDefaults` is declared with reason CA92.1 (`phone/ios/project.js`, `test/phone-ios-privacy.test.js`). A new use of a required reason API must be declared there.
4. **Raise the version** in `src/config.js` for each upload: the build number comes from it and must grow.
5. **Try on real devices**: saving a company to a file, opening it again, the keyboard, a notch, an iPad turned sideways.

## Listings

| Field | Google Play (**read**) | App Store (**read**) |
| --- | --- | --- |
| Name | 30 | 30 |
| Short line | short description, 80 | subtitle, 30 |
| Long text | 4000 | description 4000, promotional text 170 |
| Search words | none | keywords, 100 bytes |

The texts are written: `phone/store/listings/<language>.json`, and a short page of privacy in `phone/store/privacy/`. Nobody whose language it is has read the four new ones. `{app}` stands for the name.

Apple takes no demonstration and no trial (guideline 2.2): neither word is in the App Store texts, nor on the first screen of an application built without a relay. Read the first screen built with a relay again before an App Store upload.

**Name and identifier.** `--shop-name "Another Name"`, given to `phone/prepare.js` and to `phone/store/shoot.js`, changes the name in the two applications, their pages, the listings and the pictures. The name of the project, its web addresses and the address that opens the application stay. 30 characters at most, no price. The identifier is `com.datchsolutions.office` under any name, and can never change after a first upload.

`node phone/store/shoot.js DIR` writes in one folder, outside the repository, everything to send: texts, privacy pages, the icon, the banner and the pictures. Take them again when the software changes.

Also asked: category (Google: Productivity; App Store: Productivity first, Business second), a support address, an age rating questionnaire (no violence, no purchase, no chat), price: free. On Google Play an application offered free can never become paid (**read**).

## Pictures

| | Google Play (not read) | App Store (**read**) |
| --- | --- | --- |
| Icon | 512 × 512, made in `dist-package/phone/store/` | inside the application, 1024 × 1024 |
| Banner | 1024 × 500, made | none |
| Phone | 2 to 8 | 1179 × 2556 or 1206 × 2622, at least one |
| Tablet | 7 and 10 inch, advised | 13 inch iPad, 2064 × 2752 or 2048 × 2732, required |

Made by `shoot.js` from the pages the applications carry, in a Chrome at these sizes (Google: phone 1080 × 1920, 10 inch tablet 1920 × 1200). They are not taken on a device: look at each one, and replace them with device pictures if a shop objects.

## Declarations

- **Data safety (Google) and privacy labels (Apple):** today, nothing collected, nothing shared, no tracking. With the link: what passes is sealed end to end and the relay stores nothing, but it and its host see IP addresses, times and sizes. Read both definitions of "collected" again that day, and check what the host logs.
- **Backup:** Android may copy the saved company to the person's own Google backup, and iOS to iCloud or a computer. It is theirs, not ours. The keys of the link are left out on Android, and tied to the device on iOS.
- **Encryption (Apple):** today none. The link uses AES-GCM, ECDH and HKDF of the system's own web engine, nothing written here; `ITSAppUsesNonExemptEncryption` is false. Answer the export questions again with the link.
- **Permissions:** none on Android and no usage description on iOS. With the link, Android declares `INTERNET`, and nothing else; no camera on either.
- **Target (Google):** API 36 or higher since 31 August 2026 (**read**). The application targets 37.
- **Tools (Apple):** Xcode 26 or later with the iOS 26 SDK since 28 April 2026 (**read**).

## The day the relay has an address

1. Write `RELAY` (https) in `src/config.js`, raise `VERSION`, build and try again.
2. Privacy policy: name the relay and its host, what they see, how long they keep it.
3. Answer again data safety, privacy labels and export compliance.
4. Listings: say that driving the office needs the app installed on a computer.
5. **Reviewers need a way to try the link**: a video of it, or a computer left running for them with a code.
6. Decide whether to move to App Links and Universal Links (a file served by the domain).
