import { readFileSync, writeFileSync } from 'node:fs';
const p = 'docs/IMPLEMENTATION_4_0_LOG.md'; let s = readFileSync(p, 'utf8'); const crlf = s.includes('\r\n'); s = s.replaceAll('\r\n', '\n'); const cut = s.indexOf('## T (dritter Teil)'); if (cut < 0) throw new Error('section'); const head = s.slice(0, cut); s = s.slice(cut);
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error(s.split(a).length + ' ' + a.slice(0, 90)); s = s.replace(a, () => b); };
const from = (a, z, b) => { const i = s.indexOf(a), j = s.indexOf(z, i); if (i < 0 || j < 0) throw new Error(a); s = s.slice(0, i) + b + s.slice(j); };
from('- **Gedächtnis für die Seite** (`ai/flank.ts`', '- **Gegnerbericht**', `- **Gedächtnis für die Seite** (\`ai/flank.ts\`, \`football.flankHeat\`): Jeder Angriff ins letzte Drittel zählt einmal und zieht einen Wert zu seiner Seite, einer durch die Mitte halb so
  stark zur Null. Es entscheidet also der Anteil und nicht das Tempo der Angriffe. Die Zeit löscht nur langsam (nach 60 Spielminuten die Hälfte statt der geplanten rund zehn Minuten):
  Eine Seite kommt nur auf etwa zehn solche Angriffe je Spiel, sonst wäre jeder vor dem nächsten vergessen. „Schwer“ merkt es nach drei Angriffen in Folge, „normal“ nach vier, „leicht“
  nie. Ein Angriff über die andere Seite nimmt fast die Hälfte wieder weg.
  - Dann schieben alle, die weder pressen noch einen Mann decken, 2 bis 4 m zur Seite, der ferne Außenverteidiger halb so weit, und ein Mittelfeldspieler hilft dort. Das gilt nach dem
    Zustellen der Passwege, das vorher den größten Teil davon aufgehoben hat. Liegt der Ball auf der anderen Seite, gilt es nicht.
  - Der Spieler sieht es im laufenden Spiel als Einblendung („Gegner stellt um: Rechts wird es eng“), einmal je Seite und Halbzeit, dazu im Verlauf. Am PC deutsch und im Handyformat
    englisch im Browser angesehen.
  - Das Feld entsteht erst bei Bedarf, gilt in Angriffsrichtung (also auch nach der Pause) und wird mit jeder neuen Spielsituation geleert.
`);
rep('- **Gegnerbericht**: „Spielweise“ nennt jetzt den Stil und einen Satz, wie man dagegen spielt, statt „Mittel · Direct“ (deutsch und englisch).', `- **Gegnerbericht**: „Spielweise“ nennt jetzt den Stil und einen Satz, wie man dagegen spielt, statt „Mittel · Direct“ (deutsch und englisch). Die Ratschläge zu Breite und Tempo sind
  nachgerechnet (Tabelle unten); die erste Fassung riet gegen den Tiefen Block zur Breite und gegen Gegenpressing zu langen Bällen, beides kostete Punkte.`);
rep('ist es genau neutral, auf dem Kleinfeld immer.', 'ist es genau neutral, auf dem Kleinfeld immer; auch die neuen Regeln für hohe und tiefe Linien gelten dort nicht.');
rep('Breite Außen, Überlaufen, frühere Flanken, vier Mann im\n    Strafraum.', 'Breite Außen, Überlaufen, frühere Flanken (nur wenn\n    im Strafraum jemand frei ist, sonst läuft er weiter), vier Mann im Strafraum.');
from('| Ausgewogen | 1,45 →', '\n| Messung | vorher', `| Ausgewogen | 1,45 → 1,45 | 2,86 → 2,85 | 49,9 → 50,2 | 17,6 → 18,1 | 1,4 → 1,0 | 18,6 → 16,4 | 43,4 → 42,8 |
| Ballbesitz | 1,05 → 1,07 | 2,78 → 2,56 | 66,4 → 72,0 | 15,6 → 15,1 | 1,9 → 1,4 | 21,2 → 18,6 | 41,3 → 39,9 |
| Gegenpressing | 2,31 → 1,72 | 2,41 → 3,06 | 39,4 → 41,9 | 16,1 → 17,2 | 1,6 → 1,9 | 17,7 → 17,3 | 49,6 → 45,9 |
| Konter | 0,78 → 1,05 | 2,93 → 2,36 | 40,8 → 37,5 | 19,8 → 21,5 | 0,8 → 0,8 | 20,5 → 22,1 | 41,4 → 41,9 |
| Tiefer Block | 0,63 → 1,06 | 3,03 → 2,62 | 55,6 → 54,2 | 18,0 → 19,0 | 0,3 → 0,3 | 10,1 → 10,3 | 36,4 → 37,3 |
| Flügelspiel | – → 1,02 | – → 2,19 | – → 54,5 | – → 19,4 | – → 2,5 | – → 38,5 | – → 42,0 |
`);
from('| 500 KI-Spiele: Tore', '\nGestellter Angreifer', `| 500 KI-Spiele: Tore / Passquote / Fouls | 2,85 / 68,6 % / 0,59 | 2,85 / 67,5 % / 0,63 |
| Aufs Tor / Paraden / Schüsse je Team | 8,56 / 5,70 / 10,3 | 9,20 / 6,34 / 10,8 |
| Unentschieden / Heimsiege | 28,2 / 46,0 % | 25,6 / 47,2 % |
| Klassenunterschied, 300 Spiele: Tore je Seite / Punkte | 3,21 : 0,56 / 2,81 | 3,08 : 0,52 / 2,76 |
| Leicht, 300 Spiele: Tore je Seite / Punkte | 0,74 : 2,23 / 0,52 | 0,75 : 2,14 / 0,54 |
| Schwer, 300 Spiele: Tore je Seite / Punkte | 1,63 : 1,22 / 1,69 | 1,65 : 1,19 / 1,74 |
| Kleinfeld, 300 Spiele, Gegenpressing: Tore je Seite / Punkte | 1,25 : 0,83 / 1,71 | 1,32 : 0,88 / 1,75 |
| Kleinfeld, 300 Spiele, Tiefer Block: Tore je Seite / Punkte | 0,27 : 3,50 / 0,10 | 0,34 : 3,28 / 0,12 |

Ratschläge im Gegnerbericht: Punkte gegen den Stil mit ausgewogener Taktik und mit nur der geratenen Änderung, KI gegen KI, gleiche Kader, je 960 Spiele (auf rund 0,06 genau).

| Gegner | ausgewogen | wie geraten |
|---|---|---|
| Ballbesitz | 1,65 | eng und hohes Tempo 2,04 |
| Gegenpressing | 1,03 | hohes Tempo 1,21 |
| Konter | 1,64 | eng 1,78 |
| Tiefer Block | 1,79 | eng 2,01 |
| Flügelspiel | 1,77 | eng 1,92 |

Wie weit die Abwehr bei voller Verschiebung im Mittel wirklich rückt (12 KI-Spiele, alle Feldspieler, auch die 20 bis 28 %, die pressen und stehen bleiben): Abwehr 2,4 bis 2,7 m (vorher 1,1 bis 1,5),
Mittelfeld 3,2 bis 4,5 m (vorher 1,6 bis 1,7), Sturm 3,3 bis 3,8 m. Beim ersten Bemerken die Hälfte.

Wann sie es merkt, 32 Spiele je Fall mit einem geskripteten Spieler: Wer fast nur über rechts kommt (rund 53 % rechts, 10 % links), hört es auf „normal“ 8-mal und auf „schwer“ 16-mal; wer alle
25 s die Seite wechselt, 1-mal und 7-mal. Vorher gab es auf „normal“ zwischen beiden keinen Unterschied.
`);
from('| ohne Gedächtnis | 8,8', '\n- **`balance-check --styles`**', `| ohne Gedächtnis | 8,2 % (0,92 Tore) | 8,3 % (0,93 Tore) |
| mit Gedächtnis | 8,3 % (0,90) | 7,3 % (0,91) |
| dauernd voll verschoben | 10,4 % (0,99) | 10,0 % (0,97) |
`);
rep('Alle Grenzen eingehalten, `solo-check` besteht.', 'Alle Grenzen eingehalten.');
rep(`- **Rechenzeit**: plus 3,5 % Prozessorzeit je Tick im Mittel aus 18 Vergleichen (23,0 gegen 23,8 µs), alte und neue Engine gleichzeitig. Einzelne Paare streuen von minus 4 bis plus 24 %.
- **Offen**:
`, `- **Rechenzeit**: plus 2,4 % Prozessorzeit je Tick im Mittel aus 12 Vergleichen, alte und neue Engine gleichzeitig. Einzelne Paare streuen von minus 1 bis plus 9 %.
- **Offen**:
  - **\`solo-check\` schlägt mit den üblichen 12 Spielen in einer Zeile an**: Kleinfeld, allein laufen und aus der Ferne schießen, 6,0 Tore bei einer Grenze von 5. Mit 500 Spielen sind es 5,20 und in
    der Engine vor diesem Schritt 5,17: Die Zeile liegt schon länger knapp über der Grenze, ob sie anschlägt, ist Zufall. Prüfung und Kleinfeld sind nicht geändert.
  - Die **Abseitsfalle** schlägt jede Spielweise und war schon vorher so: allein 2,32 Punkte gegen Ausgewogen, zusammen mit Gegenpressing 2,58 (je 240 Spiele). Die Vorlage setzt sie nicht mehr,
    ein Häkchen bringt sie zurück, und die Grenzen von \`--styles\` sehen das nicht. Sie braucht später ein echtes Risiko.
  - **„Eng“ ist gegen jede Spielweise besser** als die normale Breite (0,1 bis 0,2 Punkte), nicht nur dort, wo der Bericht es rät. Gegen Gegenpressing ist das nur mit 160 Spielen gemessen.
`);
from('  - Die verschobene Abwehr macht die ferne Seite', '  - Kein erzeugter Verein', `  - Die verschobene Abwehr macht die ferne Seite nicht zum offenen Tor. Selbst dauernd voll verschoben kommen von dort 10 statt 8 % der Tore, das liegt an der Grenze des Zufalls. Sie verhindert
    gegen den gestellten Angreifer aber auch keine messbare Zahl von Toren. KI-Angreifer sind selten so einseitig, dass sie anspringt (2 bis 5 % der Zeit beim gestellten). Gedacht ist sie für
    Menschen; das hat niemand gespielt.
  - Das Flügelspiel verfehlt mit 2,19 Toren das Ziel von 2,2 knapp. Das liegt an der Rolle „Flügelspieler“: Sie allein, ohne Breite, kam in einer früheren Messung auf 0,90 Punkte und 2,16 Tore.
  - Der Tiefe Block schwankt je Stichprobe zwischen 0,9 und 1,1 Punkten. Auf dem Kleinfeld ist er chancenlos (0,12 Punkte), das war schon vorher so.
`);
from('  - Nicht geprüft: ob man die Spielweisen beim Spielen erkennt, und', '\n', '  - Nicht geprüft: ob man die Spielweisen beim Spielen erkennt, und ob die Ratschläge auch mit dem Controller in der Hand helfen.');
s = head + s; writeFileSync(p, s.replaceAll('\n', '\r\n'));
