#!/bin/sh
# Starts the demo. Nothing is downloaded or installed.
dir=$(dirname "$0")
# The Node.js of a package first, in runtime/, when there is one and it runs here. Then the one of the computer.
for node in "$dir/runtime/node" node; do
  version=$("$node" --version 2>/dev/null)
  major=${version#v}
  major=${major%%.*}
  if [ "${major:-0}" -ge 20 ]; then
    exec "$node" "$dir/bin/cli.js" --demo
  fi
done
echo 'To play, install Node.js 20 or later from https://nodejs.org and start this file again.'
echo 'Pour jouer, installe Node.js 20 ou plus depuis https://nodejs.org puis relance ce fichier.'
echo 'Para jugar, instala Node.js 20 o posterior desde https://nodejs.org y vuelve a abrir este archivo.'
echo 'Zum Spielen installiere Node.js 20 oder neuer von https://nodejs.org und starte diese Datei erneut.'
echo 'Per giocare, installa Node.js 20 o successivo da https://nodejs.org e riapri questo file.'
echo 'Para jogar, instale o Node.js 20 ou mais novo em https://nodejs.org e abra este arquivo de novo.'
exit 1
