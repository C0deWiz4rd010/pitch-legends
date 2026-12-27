import { readFileSync, writeFileSync } from 'node:fs';
const file = 'docs/IMPLEMENTATION_4_0_LOG.md';
const text = readFileSync(file, 'utf8');
if (text.includes('## O. Materialien')) throw new Error('already there');
writeFileSync(file, text.trimEnd() + `

## O. Materialien und Detailstufen

Nur Darstellung. Keine neuen Modelldateien; Simulation und Golden-Hashes sind unverändert.

- **Oberflächen** (\`footballer/surface-texture.ts\`): eine im Code erzeugte Kachel (256 x 256) mit Poren, Strick und Ledernarbung, von drei Seiten nach der
  Ruhelage aufgelegt. Sie blendet mit dem bisherigen Gewebe aus. Schuhe und Torwarthandschuhe sind jetzt Leder. Klassische Figuren (Handy,
  Software-Rendering) bekommen sie nicht; das steht beim Anlegen des Materials fest, im Spiel wird nichts neu übersetzt.
- **Haut**: weiches, warmes Kantenlicht aus dem Licht, das auf die Haut fällt; das kalte Randlicht ist dort um 65 % schwächer. Dunkle Haut leuchtet nachts nicht.
- **Zeichen auf der Haut** (\`footballer/skin-marks.ts\`): Tape am Oberschenkel aus dem vorhandenen Merkmal, fünf eigene Tattoo-Motive (etwa jeder Sechste),
  Narben an Braue, Wange oder Knie (etwa jeder Zwölfte, nur in der nahen Stufe). Langarm, Unterzieher, hohe Stutzen und Hosen verdecken sie. Sie kommen aus
  eigenen Würfen: Kein bisheriges Merkmal ändert sich, gespeichert wird nichts. Bestehende Spieler können dadurch ein Tattoo oder eine Narbe zeigen.
- **Detailstufen** (\`player-traces.ts\`): eine Rechnung für Platz und Seitenlinie, mit echter Höhe in Gerätepixeln. Nah ab 240 (zurück unter 205), mittel ab 40
  (zurück unter 34); klassische Figuren 96/80 und 32/26. Mindestens 0,3 s je Stufe, außer bei einem Kameraschnitt.
- **Rückendruck, Absicherung**: einmalige Warnung mit Zahlen, wenn kein Feld frei ist; doppeltes Freigeben schadet nicht; \`printCells\` in der Diagnose; jeder
  Punkt des Trikots kennt sein Feld.
- **Gelenke**: Erhobene Arme, Grätsche, Hechten und tiefe Kniebeuge aus der Nähe angesehen, kein sichtbarer Fehler, nichts geändert.
- **Werkzeuge**: \`DEVICE_SCALE\` in \`tools/scene-capture.mjs\`; Galerien \`arms\`, \`marks\`, \`bends\` im Pilot-Betrachter.

| Messung (1600 x 900) | vorher | nachher |
|---|---|---|
| Ganzes Spiel: Draw-Calls / Dreiecke | 86 / 311.596 | 86 / 311.596 |
| Alle nah: Draw-Calls / Dreiecke | 124 / 1.554.826 | 124 / 1.554.826 |
| Bildzeit im Wechsel gemessen, gleiche Stufen (Match / Nahaufnahme / alle nah) | 100 % | 101,9 / 101,8 / 101,5 % |
| Bildzeit beim Anstoß mit den neuen Schwellen (11 statt 1 Figur mittel) | 100 % | 103,4 % |
| Modelldaten | 5,56 MB | 5,56 MB (Grenze 6 MB, mit Test) |

- **Zur Bildzeit**: Auf dem Rechner liefen fremde Programme. Einzelne Läufe derselben Fassung lagen zwischen 3,7 und 22,6 ms, ein Vergleich mit 6,0 und 8,1 ms ist
  damit nicht belastbar. Die Prozente sind Mediane aus 40 abwechselnden Paaren; die mittlere Hälfte streut um etwa 10 %, alt gegen alt wich um 2 % ab.
- **Offen**: Die Ursache des einmal fehlenden Namens ist nicht bewiesen. Bildzeit auf ruhigem Rechner und die nahe Stufe bei hoher Pixeldichte in V nachmessen.
  Vierte Stufe: Entscheidung in V. Klassische Figuren zeigen keine Tattoos und Narben. Die Ränder von Handgelenk-Tape und Schweißband sind aus der Nähe
  weiterhin unscharf. Nicht getestet: echtes Handy, echter hochauflösender Bildschirm, andere Grafikkarten.
`);
