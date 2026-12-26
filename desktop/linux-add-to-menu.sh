#!/bin/sh
# Adds the game to the applications menu of this player, with no administrator. With --remove, takes it out again.
# The entry leads to the folder of this file. scripts/linux.js puts the words and the entry in their places.
here=$(dirname -- "$(readlink -f -- "$0")")
# @SAID@

apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
file="$apps/@PROGRAM@.desktop"
if [ "$1" = --remove ]; then
  rm -f "$file" || exit 1
  tell info "$removed"
  exit 0
fi

# A path as the rules of a menu entry ask for it: alone, and in a command.
in_value() { printf '%s' "$1" | sed 's/\\/\\\\/g'; }
in_command() { printf '%s' "$1" | sed -e 's/[\\"`$]/\\&/g' -e 's/\\/\\\\/g' -e 's/%/%%/g'; }

mkdir -p "$apps" || exit 1
{
  cat <<'END'
# @ENTRY@
END
  printf 'Exec="%s"\n' "$(in_command "$here/start.sh")"
  printf 'Icon=%s\n' "$(in_value "$here/icon.png")"
} > "$file" || exit 1
tell info "$added"
