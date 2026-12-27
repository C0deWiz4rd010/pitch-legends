import { readFileSync, writeFileSync } from 'node:fs';
const f='docs/IMPLEMENTATION_4_0_LOG.md'; let s=readFileSync(f,'utf8'); const nl=s.includes('\r\n')?'\r\n':'\n';
const t=`
### Freies Training und Einstiege

- **Freies Training** (\`core/football/training.ts\`, Seite \`/free-training\`, Reiter unter „Modi“): sieben Situationen (offenes Spiel, eins gegen eins, Abschluss, Flanke, Ecke, Freistoß,
  Elfmeter), 1 bis 10 eigene Feldspieler, 0 bis 10 Gegner, deren Stärke, mit oder ohne Torwart. Flanke und Ecke brauchen zwei eigene. Jede Situation merkt sich ihre Zahlen, alles liegt unter
  \`pitch-legends:free-training:v1\`. Die Zeichnung auf der Seite kommt aus demselben Aufbau wie das Spiel.
- **Nächster Versuch**: von selbst nach Tor, Parade, Ballverlust oder Aus, oder erst auf Knopfdruck. Im offenen Spiel beendet ein Ballverlust den Versuch nicht. Nach einem Tor geht es immer
  sofort weiter, ohne Jubel. Von Versuch zu Versuch wechselt die Seite oder die Stelle; ein abgebrochener Versuch beginnt genau wie zuvor.
- **Von vorn** mit Rücktaste, Steuerkreuz hoch (wenn nicht anders belegt), Knopf im Feld oder Pausenmenü. Spiel und Grafik bleiben dabei dieselben. Das Pausenmenü kann es jetzt auch im Tutorial.
- **Einstiege**: Kacheln auf der Modi-Seite, „Tutorial“ oben auf der Startseite neben „Steuerung“ (die Einträge des Hauptmenüs sind unverändert), ein Link in den ersten Schritten des Handbuchs
  (nicht während eines Spiels). Vor dem ersten Karrierespiel bietet eine Karte das Tutorial einmal an und führt danach zum Spiel zurück (\`pitch-legends:tutorial-offer:v1\`).
- Nebenbei: Eine neue Seite beginnt oben statt so weit unten, wie die vorige gescrollt war. „Sofort spielen“ bringt nach einer Übung wieder ein Spiel statt der letzten Übung.

Tore je Versuch in Prozent, rund 240 bis 400 Versuche je Feld mit den geskripteten Spielern der Herausforderungen („überlegt“ / „gut“). Vorher gab es kein freies Training.

| Situation | leicht | normal | schwer |
|---|---|---|---|
| Abschluss, 1 gegen Torwart | 64 / 86 | 30 / 65 | 12 / 26 |
| Freistoß, Mauer aus zwei | 20 / 24 | 14 / 16 | 10 / 15 |
| Elfmeter | 81 / 84 | 77 / 81 | 75 / 81 |

- **Referenz-Hashes** unverändert, das Training greift nicht in die Engine ein.
- Tests: \`training.spec.ts\` (31: genaue Spielerzahl, Abstände, kein Abseits am Anfang, 100 Wiederholungen ohne Rest, zehn Minuten ohne Halbzeit, gleiche Eingaben gleicher Hash, nie eine
  Unterbrechung ab zehn Sekunden), Ergänzungen in \`match.page.spec.ts\`, \`e2e/free-training.spec.ts\` (5, einer mit Controller an zweiter Stelle).
- **Offen**:
  - Beim Elfmeter macht die Stärke kaum einen Unterschied, beim Freistoß wenig.
  - Bei Ecke, Freistoß und Elfmeter steht der Name kurz doppelt da: auf dem Schild der Regel und im Feld darunter.
  - Offenes Spiel, eins gegen eins, Flanke und Ecke sind nur auf Hänger geprüft, nicht auf ihre Schwierigkeit.
  - Nicht geprüft: echte Menschen, echter Controller, echtes Telefon, echte Bildzeiten.
`;
s=s.replace(/\s*$/,nl)+t.replaceAll('\n',nl); writeFileSync(f,s);
