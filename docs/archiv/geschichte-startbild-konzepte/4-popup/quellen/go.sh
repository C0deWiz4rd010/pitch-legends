#!/bin/bash
# bash tmp/d/konzepte/popup/go.sh <name> <view> [options]   render, letter, done
cd "<projekt>"; D=tmp/d/konzepte/popup; n=$1; v=$2; shift 2
bash $D/r.sh $D/raw/$n.png $v "$@"; node $D/compose.mjs $D/raw/$n.png $v $D/raw/c-$n.png
