#!/bin/bash
# r.sh <view> <out.png> [options]   waits for one of the two Blender slots of the concept artists, gives it back in any case
cd "<projekt>"; K=tmp/d/konzepte; W=$K/wimmelbild
while true; do for s in slot1 slot2; do if mkdir $K/$s 2>/dev/null; then SLOT=$K/$s; break 2; fi; done; sleep 5; done
echo wimmelbild > $SLOT/wer.txt; trap 'rm -rf "$SLOT"' EXIT
timeout 1200 "/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python-exit-code 1 --threads 8 --python $W/city.py -- "$@" > $W/raw/blender-$1.log 2>&1
echo "exit $?"; grep -vE "^Fra:|^Saved|^Blender|^$" $W/raw/blender-$1.log | tail -${TAIL:-14}
