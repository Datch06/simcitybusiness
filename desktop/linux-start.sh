#!/bin/sh
# Starts the game from its folder, and says what to do on a system that keeps the engine from locking itself away.
# The protection is never switched off. scripts/linux.js puts the words and the name of the program in their places.
here=$(dirname -- "$(readlink -f -- "$0")")
# @SAID@

# A path as it can be pasted in a terminal, whatever its name holds.
quoted() { printf "'%s'" "$(printf '%s' "$1" | sed "s/'/'\\\\''/g")"; }

program="$here/program/@PROGRAM@"
log=$(mktemp) || exec "$program" "$@"
trap 'rm -f "$log"' EXIT
"$program" "$@" 2>"$log" &
game=$!
# A shell that is asked to end does not tell its program: it is told here, and waited for.
trap 'kill -TERM "$game" 2>/dev/null' HUP INT TERM
wait "$game"
status=$?
while kill -0 "$game" 2>/dev/null; do
  wait "$game"
  status=$?
done
cat "$log" >&2
# The two sentences the engine gives up with when it cannot make its sandbox.
if [ "$status" -ne 0 ] && grep -qE 'SUID sandbox helper|No usable sandbox' "$log"; then
  helper=$(quoted "$here/program/chrome-sandbox")
  tell error "$(printf '%s\n\n  sudo chown root:root %s\n  sudo chmod 4755 %s\n\n%s' "$sandbox" "$helper" "$helper" "$sandboxOther")"
fi
exit "$status"
