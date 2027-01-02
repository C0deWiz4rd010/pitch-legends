#!/bin/bash
# bash final.sh   the three pictures in full, one after the other, then the live lettering
cd "<projekt>"; M=tmp/d/konzepte/modell
for v in ${1:-haupt nah handy}; do bash $M/r.sh $M/r5/$v.png $v scale=1 samples=${2:-110}; node $M/ui.mjs $v $M/r5/$v.png $M/$v.png; rm -f $M/r5/$v.exr; done
