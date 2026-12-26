#!/bin/bash
# On the Linux machine of GitHub: starts an emulator, installs the trial APK, opens it, and keeps pictures.
# bash phone/try-android.sh app.apk identifier folder [linked.apk]
# linked.apk: built with the relay of this machine, to try the link with a computer.
set -euo pipefail
apk=$1 id=$2 out=$3 linked=${4:-}
image='system-images;android-36;google_apis;x86_64'
tools=$ANDROID_HOME/cmdline-tools/latest/bin
mkdir -p "$out"
# Where avdmanager writes and where the emulator reads differ on these machines unless it is said.
export ANDROID_AVD_HOME=${RUNNER_TEMP:-/tmp}/avd
mkdir -p "$ANDROID_AVD_HOME"

echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules >/dev/null
sudo udevadm control --reload-rules && sudo udevadm trigger --name-match=kvm
yes | "$tools/sdkmanager" --install "$image" emulator platform-tools >/dev/null || true
echo no | "$tools/avdmanager" create avd --force -n try -k "$image" -d pixel_6 >/dev/null
# These machines have less room than an emulator asks for by default: a smaller disk, said once (the first
# line of the file wins), and the tools of other languages, which this machine throws away anyway, make room.
config=$ANDROID_AVD_HOME/try.avd/config.ini
sed -i '/^disk\.dataPartition\.size/d' "$config"
echo 'disk.dataPartition.size=2G' >>"$config"
[ -z "${GITHUB_ACTIONS:-}" ] || sudo rm -rf /usr/share/dotnet /opt/ghc
"$ANDROID_HOME/emulator/emulator" -avd try -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >"$out/emulator.log" 2>&1 &
emulator=$!
sleep 10
kill -0 "$emulator" || { tail -5 "$out/emulator.log"; exit 1; }
adb=$ANDROID_HOME/platform-tools/adb
timeout 300 "$adb" wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done'
computer=
trap '"$adb" logcat -d >"$out/logcat.txt" 2>&1; "$adb" logcat -b events -d -s am_anr >"$out/stuck.txt" 2>&1; "$adb" emu kill >/dev/null 2>&1 || true; [ -z "$computer" ] || kill "$computer"' EXIT
"$adb" install "$apk"

# A system just started is busy with itself, and can say that a part of it does not answer. The application waits for
# the load to fall, 3 minutes at most, and that message is noted and closed: one that shows later has to be explained.
stuck() { "$adb" shell dumpsys window windows | grep -o 'Application Not Responding: [^ }]*' | sort -u || true; }
settle() {
  local since load spot x1 y1 x2 y2
  since=$(date +%s)
  while load=$("$adb" shell cat /proc/loadavg | cut -d. -f1); [ "$load" -ge 2 ] && [ $(($(date +%s) - since)) -lt 180 ]; do sleep 5; done
  echo "Load $load after $(($(date +%s) - since)) s. $(stuck)" | tee "$out/before.txt"
  "$adb" exec-out screencap -p >"$out/0-before.png"
  # They can be several, one on the other.
  for _ in 1 2 3 4 5; do
    [ -n "$(stuck)" ] || return 0
    "$adb" shell uiautomator dump /sdcard/now.xml >/dev/null || true
    spot=$("$adb" shell cat /sdcard/now.xml | sed -n 's/.*aerr_wait"[^>]*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\].*/\1 \2 \3 \4/p')
    [ -n "$spot" ] || return 0
    read -r x1 y1 x2 y2 <<<"$spot"
    "$adb" shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
    sleep 3
    echo "One closed. Left: $(stuck)" | tee -a "$out/before.txt"
  done
}
settle

open() { "$adb" shell am force-stop "$id"; "$adb" shell am start -W -n "$id/app.shell.MainActivity" "$@" >/dev/null; }
picture() { "$adb" exec-out screencap -p >"$out/$1.png"; }
# Nothing is read after a fixed time: what is wanted is waited for, 2 minutes at most.
await() {
  local what=$1 since
  since=$(date +%s)
  shift
  until "$@"; do
    [ $(($(date +%s) - since)) -lt 120 ] || { picture stopped; echo "No $what after $(($(date +%s) - since)) s." | tee -a "$out/waited.txt"; return 1; }
    sleep 2
  done
  echo "$what after $(($(date +%s) - since)) s." >>"$out/waited.txt"
}
# The line the application writes when it has looked. Read whole first: grep must not cut the log short.
line() { [ -n "$("$adb" logcat -d -s try | grep ": $1 ")" ]; }
picker() { [ -n "$("$adb" shell dumpsys activity activities | grep -i documentsui)" ]; }

# The very first start: how long until the first page, 90 seconds at most.
"$adb" logcat -c
since=$(date +%s)
open
until "$adb" logcat -d -s first | grep -q 'page after'; do
  [ $(($(date +%s) - since)) -lt 90 ] || { picture 1-door; echo 'No page after 90 seconds.' | tee "$out/first.txt"; exit 1; }
  sleep 1
done
echo "First page $(($(date +%s) - since)) s after the launch, the application says: $("$adb" logcat -d -s first | grep -o 'page after.*' | head -1)" | tee "$out/first.txt"
sleep 2
picture 1-door
open --es try play
await 'line of play' line play
picture 2-office
"$adb" logcat -d -s try | tee "$out/try.txt"
grep -q 'door=false canvas=true' "$out/try.txt"
# The place to put the saved file is asked by the system.
open --es try save
await 'picker of the system' picker
sleep 3
picture 3-save
"$adb" shell dumpsys activity activities | grep -i documentsui >"$out/picker.txt"

# Open, play, close, open again: the same company, with the job given to it.
"$adb" logcat -c
open --es try keep
await 'line of keep' line keep
open --es try reopen
await 'line of reopen' line reopen
picture 3b-reopened
"$adb" logcat -d -s try | tee "$out/keep.txt"
since() { sed -n "s/.*: $1 .*since=\([^ ]*\).*/\1/p" "$out/keep.txt" | tail -1; }
grep -q ': keep .*job=true unsaved=false' "$out/keep.txt"
grep -q ': reopen .*job=true unsaved=false' "$out/keep.txt"
test -n "$(since keep)" && test "$(since keep)" = "$(since reopen)"

[ -n "$linked" ] || exit 0
"$adb" uninstall "$id" >/dev/null
"$adb" install "$linked"
node phone/try-computer.js "$out/code.txt" >"$out/computer.log" 2>&1 &
computer=$!
timeout 30 sh -c "until [ -s '$out/code.txt' ]; do sleep 1; done"
"$adb" reverse tcp:4891 tcp:4891
"$adb" logcat -c
# The same start as the camera reading the code of the computer.
open -a android.intent.action.VIEW -d "'$(cat "$out/code.txt")'" --es try link
await 'line of link' line link
picture 4-linked
open --es try again
await 'line of again' line again
picture 5-again
"$adb" logcat -d -s try | tee "$out/link.txt"
rm "$out/code.txt"
grep -q 'link .*office=true' "$out/link.txt"
grep -q 'again .*office=true' "$out/link.txt"

# Whoever stopped answering since the start of the system is in stuck.txt. The application never does.
"$adb" logcat -b events -d -s am_anr | tee "$out/stuck.txt"
if grep -q "$id" "$out/stuck.txt"; then echo 'The application stopped answering.'; exit 1; fi
