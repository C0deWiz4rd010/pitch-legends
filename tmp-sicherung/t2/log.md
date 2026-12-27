
## T (zweiter Teil). Schwierigkeit nur über Entscheidungen, faires „leicht“, Kreisläufer

- **Eine Streuung für alle**: Pässe der KI streuen auf jeder Stufe gleich (Faktor 0,30; vorher 0,54 / 0,30 / 0,24), ebenso der gezielte Punkt beim Schuss (0,20; vorher 0,34 / 0,20 /
  0,12). Gleicher Pass, gleicher Seed, gleiche Stelle: Das prüft jetzt `difficulty-decisions.spec.ts`.
- **„Leicht“ sieht weniger** (`T.ai.sight`): Der Ballführer sieht Mitspieler hinter sich erst nach bis zu 0,5 s, spielt auch durch einen zugestellten Passweg und nimmt den nur zu 80 %
  ernst, und er überschätzt Bälle nach vorn um ein Fünftel. Sieht er unter Druck niemanden, spielt er auf gut Glück nach vorn. In 35 % der Schüsse wählt er die falsche Ecke.
- **„Leicht“ verteidigt mit Ordnung**: Der Block (zusammenrücken, Länge, Abstand der Mittelfeldreihe) gilt auf jeder Stufe. Herausrücken, Passwege zustellen, Gegenpressing und
  Stellen fehlen weiter. Wer presst, läuft einem davonziehenden Mann jetzt nach wie auf den anderen Stufen, zielt aber nur alle 6 Ticks neu; der Torwart findet seinen Platz alle
  12 Ticks. Dafür schießt „leicht“ etwas früher (Schwelle 0,13 statt 0,16).
- **Wer nirgends hinkommt** (`ai/settled.ts`): Zusätzlich zur 12-m-Regel zählt, wie lange der Ballführer dem Tor nicht mehr um 3 m näher gekommen ist als je zuvor in diesem
  Ballbesitz: nach 3,3 s (schwer), 4 s (normal) oder 7 s (leicht) kommen die zwei Mann, egal wie groß der Kreis ist. Jeder Pass und jeder Raumgewinn setzt die Uhr zurück. Im Lauf
  hingen beide nur an den Fersen; jetzt überholt ihn der erste und steht vor dem Ball, und beide gehen dort bei der ersten Gelegenheit hinein. Steht jemand nach neun weiteren
  Sekunden immer noch, grätscht auch im freien Feld einer (gefunden: 45 s, weil der eigene Torwart im Weg stand).
- **Text** in der Spielvorbereitung (deutsch und englisch) sagt jetzt, was die Stufe ändert: was der Gegner sieht und wie schnell und klug er entscheidet, nicht Attribute, Passgenauigkeit
  oder Ballphysik. Das Handbuch und die übrigen Menüs nennen nur die Namen der Stufen.

**Ursache der vielen Tore auf „leicht“** (300 Spiele, Stand nach dem ersten Teil): 2,56 der 3,44 Tore schießt die Seite auf „normal“, 0,88 die leichte. Der Block allein half nicht.
Einzeln auf „normal“ gestellt (je 160 Spiele, Ausgangspunkt 2,65 Gegentore) wirkten am stärksten der Entscheidungstakt (2,12), das Bild beim Passen (2,26), der gesetzte Torwart (2,29)
und das Nachzielen beim Pressen (2,34). Beim Solisten `run` war es das Nachlaufen: 8,9 gegen 5,3 Tore.

| Gemessene Seite / Gegner auf „normal“, je 300 Spiele | leicht vorher | leicht nachher | schwer vorher | schwer nachher |
|---|---|---|---|---|
| Tore je Spiel | 3,44 | 2,94 | 2,90 | 3,00 |
| Tore je Seite | 0,88 / 2,56 | 0,71 / 2,23 | 1,57 / 1,33 | 1,70 / 1,30 |
| Punkte | 0,42 / 2,40 | 0,50 / 2,32 | 1,53 / 1,18 | 1,67 / 1,08 |
| Schüsse | 5,1 / 14,2 | 5,9 / 14,4 | 12,0 / 9,7 | 12,0 / 9,7 |
| Passquote (%) | 63,8 / 68,5 | 65,9 / 68,8 | 70,0 / 67,9 | 71,0 / 67,7 |

| Normal | vorher | nachher |
|---|---|---|
| 500 KI-Spiele: Tore / Passquote / Fouls | 2,90 / 68,5 % / 0,65 | 2,85 / 68,4 % / 0,66 |
| Aufs Tor / Paraden / gewonnene Zweikämpfe | 8,61 / 5,70 / 2,57 | 8,47 / 5,61 / 2,58 |
| Unentschieden / Heimsiege | 27,0 / 44,6 % | 28,2 / 44,8 % |
| Kleinfeld, 600 Spiele: Tore | 2,33 | 2,50 |

Solist nach der Änderung, je Zelle 12 Spiele, gleiche Seeds wie oben: Tore · Ballbesitz im Mittel / längster (s) / Anteil über 12 s (%).

| Spielweise | normal | schwer | leicht | Kleinfeld |
|---|---|---|---|---|
| `run` | 1,5 · 2,9 / 12 / 0,2 | 1,2 · 2,8 / 12 / 0,0 | 4,4 · 2,9 / 16 / 0,8 | 4,8 · 0,8 / 6 / 0,0 |
| `far` | 1,4 · 2,8 / 13 / 0,7 | 1,1 · 2,6 / 16 / 0,2 | 4,2 · 2,7 / 16 / 0,6 | 5,5 · 0,8 / 7 / 0,0 |
| `patient` | 2,8 · 0,3 / 2 / 0,0 | 2,3 · 0,3 / 1 / 0,0 | 4,6 · 0,3 / 2 / 0,0 | 3,2 · 0,4 / 3 / 0,0 |
| `circle` | 0,1 · 3,0 / 18 / 0,5 | 0,0 · 2,8 / 16 / 0,2 | 0,1 · 4,2 / 42 / 3,8 | 0,7 · 1,7 / 14 / 0,2 |
| `wide` | 0,0 · 3,5 / 39 / 0,9 | 0,0 · 3,1 / 16 / 1,2 | 0,0 · 4,8 / 20 / 5,9 | 0,3 · 1,7 / 52 / 0,4 |
| `zigzag` | 0,2 · 2,8 / 15 / 0,1 | 0,3 · 2,5 / 14 / 0,1 | 1,1 · 4,9 / 43 / 10,8 | 1,0 · 1,0 / 13 / 0,1 |
| `stand` | 0,0 · 2,3 / 12 / 0,0 | 0,0 · 2,2 / 11 / 0,0 | 0,0 · 3,2 / 17 / 3,3 | 0,0 · 1,7 / 10 / 0,0 |
| `shield` | 0,3 · 3,7 / 12 / 0,0 | 0,0 · 3,3 / 11 / 0,0 | 1,3 · 6,1 / 16 / 6,6 | 0,4 · 3,1 / 12 / 0,0 |
| `line` | 0,0 · 2,3 / 13 / 0,4 | 0,0 · 1,9 / 20 / 0,1 | 0,1 · 3,9 / 18 / 2,6 | 0,3 · 1,8 / 10 / 0,0 |
| `lineShield` | 0,0 · 3,1 / 23 / 0,2 | 0,0 · 2,7 / 13 / 0,2 | 0,0 · 5,3 / 16 / 4,2 | 0,2 · 2,9 / 10 / 0,0 |
| `corner` | 0,0 · 3,2 / 7 / 0,0 | 0,0 · 2,4 / 9 / 0,0 | 0,2 · 4,6 / 13 / 1,0 | 0,3 · 2,8 / 11 / 0,0 |
| `ownCorner` | 0,0 · 3,4 / 9 / 0,0 | 0,0 · 2,9 / 11 / 0,0 | 0,0 · 5,3 / 16 / 3,1 | 0,0 · 3,4 / 12 / 0,0 |

Die Kreise in der größeren Stichprobe (40 Spiele je Zelle), Mittel / Anteil über 12 s:

| | normal | schwer | leicht | Kleinfeld |
|---|---|---|---|---|
| `circle` | 3,0 s / 0,5 % | 3,0 s / 0,4 % | 4,1 s / 2,7 % | 1,7 s / 0,2 % |
| `wide` | 3,5 s / 1,0 % | 3,1 s / 0,8 % | 4,5 s / 4,6 % | 1,5 s / 0,2 % |

- **`solo-check`** prüft jetzt auch die Kreise (höchstens 2 % über 12 s bei 12 Spielen, Ziel ist 1 %) und „leicht“ (im Mittel 8 s, höchstens 6 Tore). Alle vier Zellen bestehen.
- **Referenz-Hashes**: alle 15 erneuert, weil `football.settled` drei wahlfreie Felder mehr hat. `auto-303`, `auto-606`, `auto-rain`, `auto-snow` und `play-manual` zeigen denselben
  Spielverlauf wie vorher. `auto-101`, `-202`, `-404`, `-505`, `auto-no-effects`, `auto-small`, `play-assisted` und `play-balanced` weichen ab der ersten Stelle ab, an der die neue
  Regel greift; `auto-easy` und `auto-hard` von Anfang an, wegen der Streuung und der Entscheidungen. 36 Spielstände der alten Engine laden und spielen zweimal gleich zu Ende.
- **Rechenzeit**: in vier Vergleichen, alte und neue Engine gleichzeitig, brauchte die neue 2 bis 7 % mehr Prozessorzeit je Tick (25,7 gegen 26,4 bis 40,6 gegen 41,6 µs). Der Rechner war
  belastet; die Grenze von 600 ms je Spiel im `balance-check` wurde deshalb wieder verfehlt (1633 ms).
- **Offen**:
  - Einzelne Kreise dauern weiter lange: in 40 Spielen je Zelle bis 39 s (normal) und 38 s (schwer), auf dem Kleinfeld bis 52 s. Die zwei sind dann am Mann, aber die Zweikämpfe misslingen.
  - `wide` liegt mit 1,0 und 0,8 % genau an der Grenze; in der kleinen Stichprobe waren es auf schwer 1,2 %.
  - Die 12-m-Regel aus dem ersten Teil trifft auch, wer langsam vorwärts dribbelt: Wer auf normal in 2,5 s keine 12 m weit kommt, bekommt Besuch von zwei Mann.
  - Auf leicht hält `zigzag` noch in 11 % der Fälle länger als 12 s; er kommt dabei dem Tor näher.
  - „Schwer“ und „normal“ wählen beide immer die offenere Ecke. Der Unterschied liegt im Takt, in der Schussschwelle, den Finten und der Bereitschaft zum Zweikampf.
  - Nicht geprüft: wie sich „leicht“ von Hand für Anfänger anfühlt, und der längere Hinweistext in der Spielvorbereitung wurde nicht im Browser angesehen.
