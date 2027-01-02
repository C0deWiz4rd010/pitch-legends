#!/bin/bash
cd "<projekt>"; W=tmp/d/konzepte/wimmelbild
bash $W/go.sh r5 haupt size=1920 samples=56; bash $W/go.sh r5 nah size=1920 samples=32; bash $W/go.sh r5 handy size=780 samples=56; echo FERTIG
