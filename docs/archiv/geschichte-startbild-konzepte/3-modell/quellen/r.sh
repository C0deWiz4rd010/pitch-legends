#!/bin/bash
# bash r.sh <out.png> <cam> [options]   one render in one of the two places of the queue
cd "<projekt>"; K=tmp/d/konzepte; M=$K/modell
while :; do for s in slot1 slot2; do if mkdir $K/$s 2>/dev/null; then S=$K/$s; break 2; fi; done; sleep 02; done
echo modell > $S/modell; trap 'rm -f $S/modell; rmdir $S' EXIT
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python-exit-code 1 --threads 8 --python $M/world.py -- "$@" > $M/render-$2.log 2>&1; E=$?
grep -E "COUNTS|TIME|Error|error|line [0-9]+" $M/render-$2.log | tail -12; exit $E
