# Security

## Report a flaw

Please do not open a public issue. Use GitHub's private security advisories:
open the **Security** tab of this repository, then **Report a vulnerability**.

Say what you did, what happened, and what an attacker could get. Never include a real API key.

## What we care about most

- Another web page, or another machine, reaching the game.
- The API key leaving the data folder, except towards the API provider.
- An agent, a pack or a mission file reading or writing outside its folder, or running something.
- A saved company file writing outside its folder, or making the game spend money.
- Text written by an agent becoming markup or script in the page.

## Known limit

The game answers on this computer only, but it does not ask who is there. While it runs, somebody signed in to another
account of the same computer can open its page, and spend with your key up to the limits you set. On a shared computer,
stop the game when you leave.

This is an early version with no guaranteed response time.
