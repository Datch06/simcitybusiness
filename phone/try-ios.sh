#!/bin/bash
# On the Mac of GitHub: installs the application in an iPhone simulator, opens it, and keeps pictures.
# bash phone/try-ios.sh App.app identifier folder [Linked.app]
# Linked.app: built with the relay of this machine, to try the link with a computer.
set -euo pipefail
app=$1 id=$2 out=$3 linked=${4:-}
mkdir -p "$out"
device=$(xcrun simctl list devices available -j | node -e '
  const { devices } = JSON.parse(require("fs").readFileSync(0, "utf8"));
  const newest = Object.keys(devices).filter((k) => /iOS-/.test(k)).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).reverse();
  console.log(newest.flatMap((k) => devices[k]).find((d) => d.name.startsWith("iPhone")).udid);')
xcrun simctl boot "$device"
xcrun simctl bootstatus "$device" -b >/dev/null
xcrun simctl install "$device" "$app"

open() { xcrun simctl terminate "$device" "$id" >/dev/null 2>&1 || true; xcrun simctl launch "$device" "$id" "$@" >/dev/null; }
picture() { xcrun simctl io "$device" screenshot "$out/$1.png" >/dev/null; }
said() { cat "$(xcrun simctl get_app_container "$device" "$id" data)/Documents/try.txt" 2>/dev/null; }
# Nothing is read after a fixed time: the line the application writes is waited for, 2 minutes at most.
await() {
  local since
  since=$(date +%s)
  until [ -n "$(said | grep "^$1 ")" ]; do
    [ $(($(date +%s) - since)) -lt 120 ] || { picture stopped; echo "No line of $1 after $(($(date +%s) - since)) s." | tee -a "$out/waited.txt"; return 1; }
    sleep 2
  done
  echo "line of $1 after $(($(date +%s) - since)) s." >>"$out/waited.txt"
}

# The very first start: how long until the first page, 90 seconds at most.
since=$(date +%s)
open
first=$(xcrun simctl get_app_container "$device" "$id" data)/Documents/first.txt
until [ -s "$first" ]; do
  [ $(($(date +%s) - since)) -lt 90 ] || { picture 1-door; echo 'No page after 90 seconds.' | tee "$out/first.txt"; exit 1; }
  sleep 1
done
echo "First page $(($(date +%s) - since)) s after the launch, the application says: $(cat "$first")" | tee "$out/first.txt"
sleep 2
picture 1-door
open -try play
await play
picture 2-office
said | tee "$out/try.txt"
grep -q 'play door=false' "$out/try.txt"
# The place to put the saved file is asked by the system.
open -try save
await save
picture 3-save

# Open, play, close, open again: the same company, with the job given to it.
open -try keep
await keep
said | tee "$out/keep.txt"
open -try reopen
await reopen
picture 3b-reopened
said | tee -a "$out/keep.txt"
since() { sed -n "s/^$1 since=\([^ ]*\).*/\1/p" "$out/keep.txt"; }
grep -q '^keep .*job=true unsaved=false' "$out/keep.txt"
grep -q '^reopen .*job=true unsaved=false' "$out/keep.txt"
test -n "$(since keep)" && test "$(since keep)" = "$(since reopen)"

[ -n "$linked" ] || exit 0
xcrun simctl uninstall "$device" "$id"
xcrun simctl install "$device" "$linked"
node phone/try-computer.js "$out/code.txt" >"$out/computer.log" 2>&1 &
computer=$!
trap 'kill "$computer"' EXIT
for _ in $(seq 30); do [ -s "$out/code.txt" ] && break; sleep 1; done
code=$(sed 's/.*#//' "$out/code.txt")
rm "$out/code.txt"
open -try link -secret "$code"
await link
picture 4-linked
said | tee "$out/link.txt"
open -try again
await again
picture 5-again
said | tee -a "$out/link.txt"
# What the keychain answered, if it refused.
xcrun simctl spawn "$device" log show --last 3m --style compact --predicate 'eventMessage BEGINSWITH "vault:"' | tee "$out/vault.txt" || true
grep -q 'link .*office=true' "$out/link.txt"
grep -q 'again .*office=true' "$out/link.txt"
