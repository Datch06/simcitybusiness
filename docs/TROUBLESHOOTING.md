# It does not start

Find what you see, then do what is written under it. If nothing here helps, open an issue on this repository: say your system, the file you downloaded and the exact words on the screen. Never paste your API key, nor the address that ends with a long secret.

**What your computer needs for the application:** macOS 13 or later, 64-bit Windows 10 or 11, or a 64-bit Linux with a desktop (Intel or AMD). The other way, with Node.js, needs Node.js 20 or later.

## Mac

**"Apple could not verify ..." the program.** It is not signed yet. Press **Done**, not the blue button (it moves the file to the Trash). Open **System Settings**, **Privacy & Security**, press **Open Anyway**, confirm in the next window, then give Touch ID or your password. A Mac managed by a company may refuse: ask who manages it. Apple explains it [here](https://support.apple.com/en-us/102445).

**The application does not open at all, or the Mac says it cannot be used on this Mac.** Check two things in the Apple menu, **About This Mac**. The version must be macOS 13 or later. **Chip** means you need the file for Apple chips, **Processor** means you need the file for Intel ([Apple](https://support.apple.com/en-us/116943)).

**The Mac refuses to replace the old version.** Quit <!-- name -->SimCityBusiness<!-- /name --> first, then drag the new one to **Applications**.

## Windows

**"Windows protected your PC".** The program is not signed yet. Press **More info**, then **Run anyway**.

**Smart App Control blocked it.** Windows 11 can block every unsigned program, and [Microsoft says](https://support.microsoft.com/en-us/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003) no single program can be let through. We do not advise you to turn that protection off for us: use [the demonstration in a web page](https://simcitybusiness.com/play/) and wait for a signed version.

**Your antivirus removed the file or blocked it.** Accept only a file from the releases page of this repository. Do not switch your antivirus off. Tell us its name and the words it showed. For Microsoft Defender, you can [send the file to Microsoft](https://www.microsoft.com/en-us/wdsi/filesubmission) as wrongly detected.

**The installer says it cannot run on this computer.** It needs 64-bit Windows. On a computer with an ARM processor it needs Windows 11: [Windows 10 on ARM cannot run it](https://learn.microsoft.com/en-us/windows/arm/apps-on-arm-x86-emulation).

**"Extract the whole ZIP first".** You started a file from inside the ZIP. Right-click the ZIP, choose **Extract All**, then start the file in the new folder.

**An update says "Setup was unable to automatically close all applications".** <!-- name -->SimCityBusiness<!-- /name --> is still open. Close its window with the cross, then choose **Try again**. Do not choose to ignore the error. Your company is kept.

**Files are missing, or the start file is not there.** The folder is too deep for Windows, which can leave files out without saying so. Delete that copy and extract the ZIP again in **Downloads**.

**"Cannot find module" with the start file.** Rename the folders that have a `%` in their name, or move the folder to **Downloads**.

## Linux

**Nothing happens.** The application needs a desktop. On a server without one, use the way with Node.js: the program prints its address.

**It says its sandbox cannot start** (the `.tar.gz` on a recent Ubuntu). Type the two lines it shows, once, or install the `.deb`.

## With Node.js, or from a start file

**"To start, install Node.js 20 or later", and you have it already.** Either your version is older than 20, or it was installed with a tool such as nvm that a double-click does not see. Open a terminal in the folder and type `sh start.sh`.

**The text window opens but no browser.** Copy the whole address printed in that window into your browser.

## The application says why

**"... is already running on this computer".** Close the other window, or the text window of the start file. If nothing is open (after a power cut, for instance), delete the file named `lock` in the folder the message gives, then open the program again.

**"Your account is not allowed to read or write this".** The message names the folder or file. Give your account the right to write there.

**"The disk is full."** Free some space, then start again. Nothing recorded is lost.

**"The disk refuses to write."** The drive that holds your folder is read-only or failing. Restart the computer. If it says it again, check the drive, or start the program from a terminal with `--data` and a folder on another drive.

**"This company was saved by a newer version".** Download the latest version and install it over this one.

## The demonstration works, real work does not

**"The AI service could not be reached".** Check your connection. A hotel or public network may ask you to sign in first. The program does not use the proxy settings of a company network: on such a network, real work may not get through. The demonstration needs no network.

## Removing it

See [the README](../README.md#start-in-two-minutes). Your company and your key are kept in the folder `.simcitybusiness` of your personal folder until you delete it yourself.
