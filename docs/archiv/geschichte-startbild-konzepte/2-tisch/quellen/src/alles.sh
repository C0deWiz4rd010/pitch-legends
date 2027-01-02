#!/bin/bash
# bash src/alles.sh <ordner> <ansicht> <skala> <samples> [neu]   Karte, Blätter, Männer, Blender, Seite
cd "$(dirname "$0")/../../../../.." || exit 1; T=tmp/d/konzepte/tisch
mkdir -p $T/work; if [ "$5" = neu ]; then node $T/src/mann.mjs; node $T/src/malen.mjs $T/work/karte.jpg 3; node $T/src/malen.mjs $T/work/karte-handy.jpg 3 handy; node $T/src/malen.mjs $T/work/karte-nah.jpg 3 nah; node $T/src/blaetter.mjs > /dev/null; fi
bash $T/src/blend.sh $T/$1/$2-roh.png $2 scale=$3 samples=$4 hell=.18 | grep -E "FERTIG|Error|error|line"
node $T/src/seite.mjs $2 $T/$1/$2-roh.png $T/$1/$2.png
