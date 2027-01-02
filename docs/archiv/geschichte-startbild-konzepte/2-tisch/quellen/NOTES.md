# Konzept "Der Tisch von oben"

Ergebnis: haupt.png, nah.png (1920 x 1080), handy.png (780 x 1688), IDEE.md. Runden: r1, r2, r3.

Neu erzeugen, im Ordner des Projekts: `bash tmp/d/konzepte/tisch/src/alles.sh r5 haupt 1 224 neu`, danach dasselbe ohne `neu` für `handy` und `nah`.
- src/malen.mjs: Karte (hand.js, karte.js, orte.js). src/blaetter.mjs: Papiere. src/mann.mjs: Männer aus dem Bestand, nur gelesen; gibt Form und reine Farbe ab, beleuchtet wird in Blender.
- src/tisch.py mit src/blend.sh: Blender, Cycles CPU, mit Platz in der Schlange. src/seite.mjs und src/worte.mjs: Worte über dem Bild.

Was die Runden geändert haben
- r1: Zettel lag unter der Karte, Zaun war ein Knäuel, Namen verdeckt, Armstumpf, Licht flach. Telefon: Heft unter dem Bus, Worte unten abgeschnitten.
- r2: Arm und Hand auf dem Tisch, Abendsonne mit Fensterkreuz, Gummiband und "Erst aufsteigen!", Armbinde neu. Telefon neu geordnet.
- r3: "Ihr seid hier", Pokal, Kalenderschild sichtbar, Loch im Handrücken gefüllt, Dellen im Zettel weg, Männer doppelt so groß gerechnet.
- Nach dem Urteil (Stand davor: r-judged, mit seinen Skripten in r-judged/src):
- r4: Stulle, Münzen, Radiergummi, Filzstift und Pfeife weg. Drei ganze Wege: Wolle, Kette, Bäckergarn. Käfig als Drahtmodell um den gemalten Platz statt Zaunstück. Zettel mit Ausrufezeichen, liegender Pokal, Gegner angestrichen und mit Schlinge, "Rivale". Arm statt Kopf, in Blender beleuchtet. Worte ohne Perspektive gesetzt, dadurch scharf. Karte meldet Worte, die sich treffen.
- r5: Haut ohne Risse, Fingernägel, Schweißband, Kerbe im Handrücken weg; Zettel in nah gibt den Weg frei; Telefon mit Bezirksband, lesbarem Gegner und eigenem Kartenausschnitt (karte-handy, karte-nah).
