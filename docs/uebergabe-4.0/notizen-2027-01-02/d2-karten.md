# Kartenbauer (D2) - Notizen
- KARTE UEBERGEBEN stand in tmp/d/NOTES.md (db5ce50). Arbeite in src/app/core/schoolworld/map und src/app/features/story/map.
- Plan: wall.ts (Datentypen), lands.ts (Gelaende je Landschaftsart), wall-district.ts, wall-wide.ts, wall-words.ts (Witze, Namen), slips.ts (Zettel/Wege zur Laufzeit); features/story/map: ink, pen, signs, schools, print, worker, service. Altes district.ts/wide.ts bleibt, bis das Neue steht.
- Fertig: ink.ts, pen.ts (Portierung aus dem Entwurf).

## Stand 02.01.2027, nach Runde 4 (Commits c2f9d1e, 9b797e0, 5070dfe)
- Alles Alte oben ist fertig. Endbilder: tmp/d2/map/final (blatt-alles, blatt-bezirke, blatt-weit, blatt-zeiten, blatt-handy, blatt-demo).
- Werkzeuge: big.sh <bahnen> <je bahn> <ab> (viele Welten), check.sh, shot.mjs, demo.mjs, live.mjs (Zeiten in Chrome), alles.mjs (Kontaktbogen), prof.mjs (langsame Bezirke), missing.mjs (Handyzettel ohne Platz).
- Gefunden durch Hinsehen, nicht durch Tests: Wege liefen ueber den Blattrand hinaus (341 von 800 Bezirken), Wimpel hingen auf der eigenen Schule (Test hatte eine Ausnahme). Beides behoben, beides jetzt Regel im Test.
- Fruehere Seitenstopps von 1 bis 1,7 s in live.mjs kamen aus der Messschleife (je Takt ein neuer MessageChannel), nicht aus dem Maler.
- Schwach: siehe Uebergabe. Seltene Bezirke brauchen viele Anlaeufe (allein gemessen bis 2,7 s), Handyfaeden kreuzen manchmal Wimpel, Gebaeude sind in allen Bezirken dieselben Zeichen.

## Zweite Runde nach dem Urteil (02.01.2027)
- Stand v1 des Codes liegt in tmp/d2/map/v1. Neu: plans.ts (4-6 Grundplaene je Landschaft), waters.ts (Ufer, Fluesse), wall-titles.ts (Namen der Gewaesser einmal je Welt, zweite Titelzeile), ways.ts (mehrere Tore, Umweg-Mass).
- Naechstes: wall-district auf Tore/Namen umstellen, dann wall-wide aus dem Bezirk ableiten, Handy-Ausschnitt zur Laufzeit, Test, Bilder nach tmp/d2/map/final2.
- Bezirke fertig umgestellt (tries.py = Anlaeufe zaehlen, plan.sh = Umwege). Jetzt die weiten Blaetter: wall-lie.ts (Land aus dem Bezirk abgeleitet: Richtung vom eigenen Haus bleibt, Abstand gestaucht 150+0,3r), wall-roads.ts (Strassen mit Tueren auf drei Seiten), wall-city.ts (Altstadtring, grosse Flaechen, Bezirksgrenzen). Alte Fassung: v1/wall-wide.ts.
- Weite Blaetter laufen (wall-lie/roads/city/wide neu, tsc nur noch slips.ts offen). wwhy.py <blatt> <ab> <je bahn> zaehlt Gruende fuers Scheitern, weit.ts Zeiten und Umwege. Erste Bilder p6/blatt.png: gleicher Fluss, gleiches Ufer auf allen Blaettern.
- slips.ts fertig: Faden hoechstens 2 Zettelhoehen (THREAD), eigene Schule/naechstes Spiel close=0,6 (CLOSE) sonst null; plaqueSpot fuer das kleine Schild; Platzwahl weiter Blaetter rechnet Fussweg voraus (walkFrom). tsc sauber. Naechstes: wall.spec.ts neue Regeln, big.sh 300 Welten, Bilder Runde 2.
