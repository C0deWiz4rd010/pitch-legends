#!/bin/bash
# bash src/blend.sh <out.png> <ansicht> [optionen]   wartet auf einen Platz in der Schlange und gibt ihn immer zurück
cd "$(dirname "$0")/../../../../.." || exit 1
Q=tmp/d/konzepte; S=""
while [ -z "$S" ]; do for k in slot1 slot2; do if mkdir "$Q/$k" 2>/dev/null; then S="$Q/$k"; echo tisch > "$S/tisch"; break; fi; done; [ -z "$S" ] && sleep 5; done
trap 'rm -f "$S/tisch"; rmdir "$S"' EXIT
timeout 1200 "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python-exit-code 1 --threads 8 --python tmp/d/konzepte/tisch/src/tisch.py -- "$@" 2>&1 | grep -v -E "^(Fra:|Blender|Read |$)" | tail -25
