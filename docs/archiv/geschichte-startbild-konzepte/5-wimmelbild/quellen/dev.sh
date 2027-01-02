#!/bin/bash
cd "<projekt>"; "/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --threads 8 --python tmp/d/konzepte/wimmelbild/dev.py -- "$@" 2>&1 | grep -E "Error|line|DEVELOPED"
