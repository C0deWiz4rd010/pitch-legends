# Klassenzimmer (Raumbauer), Stand 02.01., fertig und committet (99830d6)
- Quelle des Skripts: src.py + part-*.txt, `python tmp/d2/room/assemble.py` schreibt tools/blender/build_classroom.py.
- Alle Endbilder: `bash tmp/d2/room/all.sh` (raw/, etwa 90 Minuten), dann `RAW=tmp/d2/room/raw bash tmp/d2/room/b.sh pack public/assets/story/room`.
- Rohbilder (.npy) sind geloescht, sie entstehen mit all.sh neu. Logs und json liegen noch in raw/.
- Probebild: `node tmp/d2/room/test.mjs <wide|flat|upright> <season> <BxH> <out.png> [men=1] [club=#..] [pieces=a,b] [dpr=2]`, Bilder in probe/.
- Maenner im Probebild: konzept/men.mjs, gebaut gegen figure-shape.ts aus c8056df, weil die neue Fassung applyWarps nicht mehr hat.
- Vergleich mit haupt.png: compare.py (Farben an 23 Stellen), pair.py (Ausschnitte 1:1).
- Offen fuer die Seite: ngsw-config.json laedt /assets/** im Voraus, story/room gehoert dort in die Gruppe "rooms".
