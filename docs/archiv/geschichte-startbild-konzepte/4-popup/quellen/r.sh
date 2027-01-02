#!/bin/bash
# bash tmp/d/konzepte/popup/r.sh <out.png> <view> [options]   waits for one of two places in the queue, renders, gives it back
cd "<projekt>"; K=tmp/d/konzepte; S=; mkdir -p $K/popup/raw
while [ -z "$S" ]; do for s in slot1 slot2; do if mkdir $K/$s 2>/dev/null; then S=$K/$s; echo popup > $S/popup; break; fi; done; [ -z "$S" ] && sleep 3; done
trap 'rm -f $S/popup; rmdir $S' EXIT
timeout 1200 "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python-exit-code 1 --threads 8 --python $K/popup/popup.py -- "$@" > $K/popup/raw/log.txt 2>&1; echo "exit $?"; grep -E "FACES|RENDERED|Error|line " $K/popup/raw/log.txt | tail -12
