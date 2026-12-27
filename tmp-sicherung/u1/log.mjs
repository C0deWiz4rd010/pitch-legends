import { readFileSync, writeFileSync } from 'node:fs';
const f = 'docs/IMPLEMENTATION_4_0_LOG.md', raw = readFileSync(f, 'utf8'), crlf = raw.includes('\r\n');
let s = raw.replaceAll('\r\n', '\n');
const old = '  - Die Anzeige der Übung verdeckt das Schild „Freistoß“ oder „Elfmeter“, beide stehen unter dem Spielstand. Das war schon so.\n';
if (s.split(old).length !== 2) throw new Error('old line');
s = s.replace(old, '').trimEnd() + `

### Tutorial

- **Sechs Lektionen** (\`core/football/tutorial.ts\`, Seite \`/tutorial\`, Reiter unter „Modi“): Laufen und anhalten, Pass und Steilpass, Schuss, Dribbling und Trick, Verteidigen, Standard und
  Kopfball. Je zwei oder drei Schritte. Ein misslungener Versuch wird sofort neu aufgebaut, verlieren kann man nicht. Gegner immer auf „leicht“. Der Fortschritt liegt unter
  \`pitch-legends:tutorial:v1\`, getrennt von der Karriere.
- **Ein Satz je Schritt mit den eigenen Tasten** (\`core/controls/action-names.ts\`): \`{Press:pass}\` wird zu „Drücke J“, zum Knopf des Controllers oder zu „Tippe auf Pass“, bei Gesten zu
  „Wische auf Pass nach oben“. Umbelegte Tasten, Linkshänder und alle Knöpfe einzeln sind berücksichtigt. Wechselt das Eingabegerät, wechselt der Satz mit.
- **Im Spiel**: Das Feld unten in der Mitte (\`live/lesson-panel.component.ts\`) zeigt Schritt, Satz und Fortschritt. Von vorn geht es mit der Rücktaste, Steuerkreuz hoch oder dem Knopf im Feld.
  Das Pausenmenü bietet in Übungen weder Taktik und Wechsel noch „Rest simulieren“ und „Aufgeben“ an.
- **Markierungen** (\`drill-markers.ts\`): Hütchen, Kreis, Mann und Torecke statt nur Hütchen. Von mehreren Kreisen leuchtet der nächste.
- **Symbole** (\`shared/icons.ts\`, \`app-icon\`): eine Datei mit eigenen Pfaden. Navigation, Startseite und die Knöpfe im Spiel laufen schon darüber.
- Ein Szenario kann mit einem Ball in der Luft beginnen (\`ball.flight\`). Ein KI-Spieler ohne einen einzigen Mitspieler schießt den Ball nicht mehr ins Leere, sondern behält ihn. Beides kommt im
  normalen Spiel nicht vor.
- Die Anzeige der Herausforderungen steht jetzt unter dem Schild „Freistoß“ oder „Elfmeter“ und verdeckt es nicht mehr.

Je 60 geskriptete Anfänger, die ungenau tun, was der Satz sagt (\`npm run lesson:check -- 60\`). Reine Spielzeit in Sekunden, Median und längste. Alle 60 schaffen jede Lektion in jeder
Einstellung. Wer nichts drückt, hat in keiner Lektion einen Erfolg. Vorher gab es nur das Handbuch, also keinen Vergleichswert.

| Lektion | Wechsel ruhig, Hilfe mittel | Wechsel ruhig, viel Hilfe | Wechsel von Hand, Hilfe mittel | Wechsel automatisch, ohne Hilfe |
|---|---|---|---|---|
| Laufen und anhalten | 22; 23 | 22; 23 | 22; 23 | 22; 23 |
| Pass und Steilpass | 15; 18 | 15; 18 | 17; 22 | 18; 23 |
| Schuss | 14; 28 | 14; 23 | 14; 28 | 24; 34 |
| Dribbling und Trick | 20; 36 | 20; 36 | 20; 36 | 20; 36 |
| Verteidigen | 19; 42 | 19; 42 | 14; 74 | 19; 42 |
| Standard und Kopfball | 11; 29 | 11; 29 | 11; 29 | 27; 71 |

- **Referenz-Hashes** unverändert. Die Werte der Herausforderungen oben kommen mit 200 Durchgängen genauso wieder heraus.
- Tests: \`tutorial.spec.ts\` (jede Lektion in vier Einstellungen lösbar, Nichtstun reicht nie, gleiche Eingaben gleicher Hash, Fortschritt auch bei kaputtem Eintrag), \`action-names.spec.ts\`,
  \`icon.component.spec.ts\`, Ergänzungen in \`match.page.spec.ts\`. \`e2e/tutorial.spec.ts\` spielt die erste Lektion mit Tastatur und mit einem Controller an zweiter Stelle durch.
- **Offen**:
  - Ein bis zwei Minuten je Lektion sind für Menschen eine Schätzung: Die geskripteten Anfänger lesen nicht und brauchen 11 bis 27 Sekunden. Noch hat kein Mensch die Lektionen gespielt.
  - Ohne Zielhilfe trifft man die Torecke mit der Tastatur nur, wenn man sich vor die Ecke stellt, denn schräg heißt dort immer 45 Grad.
  - Auf kleinen Bildschirmen scheint die Rückennummer eines Mitspielers außerhalb des Bildes schwach durch das Feld mit dem Satz.
  - Im Hochformat steht wie überall „Gerät drehen“ vor dem Spiel.
  - Nicht geprüft: echter Controller, echtes Telefon, echte Bildzeiten.
`;
writeFileSync(f, crlf ? s.replaceAll('\n', '\r\n') : s);
