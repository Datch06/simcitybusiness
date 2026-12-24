#!/bin/sh
# Starts the demo. Nothing is downloaded or installed.
dir=$(dirname "$0")
version=$(node --version 2>/dev/null)
major=${version#v}
major=${major%%.*}
if [ "${major:-0}" -ge 20 ]; then
  exec node "$dir/bin/cli.js" --demo
fi
echo 'To play, install Node.js 20 or later from https://nodejs.org and start this file again.'
echo 'Pour jouer, installe Node.js 20 ou plus depuis https://nodejs.org puis relance ce fichier.'
exit 1
