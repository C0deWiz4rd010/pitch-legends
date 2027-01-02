#!/bin/bash
# go.sh <round folder> <view> [options]   renders, lays the page over it and photographs
cd "<projekt>"; W=tmp/d/konzepte/wimmelbild; R=$1; V=$2; shift 2
bash $W/r.sh $V $W/$R/welt-$V.png "$@" 2>&1 | grep -E "exit|Error|line |RENDERED|MISSING"; OUT=$R/ node $W/shot.mjs $V=$R/welt-$V.png
