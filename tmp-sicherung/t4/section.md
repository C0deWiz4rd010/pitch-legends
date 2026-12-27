
## T (vierter Teil). Balance: Torwarttiefe, Elfmeter, Kleinfeld, Abseitsfalle und Breite

- **Torwart gegen einen freien Mann** (`oneOnOneDepth` in `keeper-ai.ts`): Wer anläuft oder näher als 14 m ist, dem kommt er entgegen wie bisher. Gegen einen, der weiter weg steht oder
  trabt, bleibt er 2,5 m vor dem Tor statt 6 m, mit weichem Übergang (14 bis 17 m, 3 bis 5,5 m/s). Er sieht nur Abstand und Tempo, nie den Ladebalken.
- **Elfmeter** (`keeper.penaltyStay`): In 33 statt 20 % der Fälle bleibt er in der Mitte, im Spiel und im Elfmeterschießen gleich.
- **Kleinfeld** (`tuning.cage`): Ein kleines Tor zählt bei der Torgefahr jetzt wie ein großes aus größerer Entfernung (`xg.ts`). Bisher hielt die KI fast jede Stelle für eine gute Chance.
  Doppelpass, Steilpass, Schussart und Sprint rechnen mit dem Maß des Feldes, ein Pass kommt auch knapp an einem Gegner vorbei, und die KI nimmt Zuspiele direkt. Auf dem großen
  Feld ist jeder Faktor genau 1.
- **Abseitsfalle** (`tuning.trap`): Bisher stand die Abwehr immer 8 m hinter dem Ball, das machte das Spiel nur eng. Jetzt rückt sie 30 % des Weges dorthin auf und nur, solange der
  Ballführende gestört wird. Geht der Pass zu einem Mann an der Linie, steht sie 0,6 s still und reklamiert.
- **Enge Breite** (`tuning.narrow`): eng mit Ball wie bisher, ohne Ball nur noch leicht (0,90 statt 0,72), weil die Äußeren zu den Flügeln hinausmüssen.
- **Klare Führung** (`easesOff`): Ab drei Toren Vorsprung presst ein Mann weniger, und die Mannschaft steht tiefer, so wie bisher schon ab der 75. Minute bei jeder Führung.
- **Texte**: Die Aufgabe „Elfmeter“ sagt, dass der Torwart auch stehen bleibt. Die Taktikseite erklärt die Falle und warnt bei niedrigem Pressing. Vier Ratschläge im Gegnerbericht sind neu.
- **`solo-check`** spielt auf dem Kleinfeld die Zeilen „run“ und „far“ immer mit mindestens 100 Spielen. Die Grenze bleibt 5.

Gestellte Schüsse, Schütze und Torwart 75, je 1.000: Tore.

| Lage | vorher | nachher |
|---|---|---|
| steht, voller Balken, 18 / 20 m | 8,9 / 4,7 % | 13,6 / 9,6 % |
| steht, voller Balken, 24 m | 2,6 % | 6,3 % |
| kommt an, bleibt stehen, 19 m | 2,8 % | 10,2 % |
| Lauf, 13 / 10 m | 19,8 / 44,6 % | 19,8 / 44,6 % |
| KI läuft aus 20 m allein durch, normal / schwer | 30,1 / 30,3 % | 30,1 / 30,3 % |

Elfmeter, je 1.000: Tore. „Tippen“ ist der kürzeste Druck, „voll“ der ganze Balken.

| Ziel | vorher | nachher |
|---|---|---|
| Mitte, tippen / voll | 70,2 / 57,8 % | 60,1 / 52,7 % |
| Ecke, tippen / voll | 57,8 / 54,4 % | 63,5 / 56,6 % |
| Elfmeterschießen: Mitte / Ecke (40.000) | 86,1 / 72,4 % | 78,8 / 75,7 % |

| Messung | vorher | nachher |
|---|---|---|
| 500 KI-Spiele: Tore / Passquote / Fouls | 2,85 / 67,5 % / 0,63 | 2,83 / 67,5 % / 0,63 |
| Aufs Tor / Paraden / Schüsse je Team | 9,20 / 6,34 / 10,8 | 9,21 / 6,37 / 10,9 |
| Kleinfeld, 600 Spiele: Tore / Schüsse / Passquote | 2,38 / 39,5 / 69,2 % | 2,61 / 20,7 / 66 % |
| Kleinfeld allein, „run“ / „far“, 200 und 100 Spiele | 5,24 / 5,39 | 3,50 / 3,77 |
| Klassenunterschied, 300 Spiele: Tore je Seite / Punkte | 3,08 : 0,52 / 2,76 | 2,91 : 0,50 / 2,78 |
| Leicht, 300 Spiele: Tore je Seite / Punkte | 0,75 : 2,14 / 0,54 | 0,79 : 2,13 / 0,53 |
| Schwer, 300 Spiele: Tore je Seite / Punkte | 1,65 : 1,19 / 1,74 | 1,54 : 1,13 / 1,71 |
| Punkte der Spielweisen (240): Ballbesitz / Gegenpressing / Konter / Tiefer Block / Flügel | 1,05 / 1,75 / 1,04 / 1,13 / 1,10 | 0,91 / 1,71 / 1,02 / 0,90 / 1,10 |

Eine einzige Einstellung gegen ihr ausgewogenes Doppel, je 480 Spiele (auf 0,06 genau). Ausgewogen gegen ausgewogen ergab hier 1,43.

| Einstellung | Punkte | Abseits der Gegner |
|---|---|---|
| Abseitsfalle (vorher 2,20, 240 Spiele) | 1,53 | 2,04 statt 1,33 |
| Enge Breite (vorher 1,67, 240 Spiele) | 1,50 | 1,41 |
| Hohe Linie | 1,48 | 1,67 |
| Gegenpressing | 1,41 | 1,57 |
| Falle und eng / Falle und hohe Linie | 1,44 / 1,50 | 2,18 / 2,39 |

Mit niedrigem Pressing bringt die Falle nichts (1,10 statt 1,15 Punkte, 360 Spiele).

Ratschläge im Gegnerbericht, Punkte mit ausgewogener Taktik und wie geraten (480 Spiele, Ballbesitz 720).

| Gegner | ausgewogen | wie geraten |
|---|---|---|
| Ballbesitz | 1,71 | eng und hohes Tempo 1,89 |
| Gegenpressing | 1,09 | hohes Tempo und hohe Linie 1,29 |
| Konter | 1,70 | nicht breit; breit gespielt 1,46 |
| Tiefer Block | 1,89 | eng und hohe Linie 2,05 |
| Flügelspiel | 1,71 | eng und hohes Tempo 1,92 |

- **Schüsse aufs Tor und Paraden bleiben, wie sie sind.** Seit dem dritten Teil sind es 9,2 und 6,4 (vor Schritt H 9,7 und 7,1). 42 % der KI-Schüsse gehen aufs Tor, zu viele Fehlschüsse sind
  es nicht. Der Rest ist die gewollte Streuung aus H; mehr Treffer aufs Tor hieße mehr Tore.
- **Der große Klassenunterschied bleibt deutlich.** 20 Punkte in jedem Wert sind eine andere Liga. In einem Vergleich über 480 Spiele fallen durch die Ruhe ab drei Toren 2,96 statt 3,11 Tore,
  Siege mit vier und mehr Toren gehen von 29 auf 25 % zurück, die Punkte bleiben gleich.
- **Versucht und verworfen**: klügere Stürmer gegen die Falle (an der Linie warten, mehr Steilpässe) und eine KI, die gegen enge Teams über außen spielt. Beides half den Gegnern der Falle
  oder der engen Teams nicht. Auf dem Kleinfeld senkt eine höhere Schussschwelle allein die Tore (1,7).
- **Referenz-Hashes**: 12 von 15 erneuert, das Verhalten ändert sich mit Absicht. 24 Spielstände der alten Engine laden und spielen zweimal gleich zu Ende.
- **Rechenzeit**: plus 3 % Prozessorzeit je Tick im Mittel aus 12 Vergleichen, alte und neue Engine gleichzeitig (minus 0,3 bis plus 6 %).
- Tests: `balance-v5.spec.ts` (13). Alle Unit-Tests, `solo-check` auf allen Feldern, die Grenzen von `--styles` und vier e2e-Dateien bestehen.
- **Offen**:
  - Der Preis der Falle ist vor allem, dass sie weniger bringt. Das Stillstehen selbst kostet gegen die KI messbar nichts, weil die ihre freien Läufe schlecht nutzt; gedacht ist es für Menschen.
  - Tiefer Block und Ballbesitz liegen mit 0,90 und 0,91 Punkten am unteren Rand des Ziels (0,9). Der Tiefe Block spielt eng und verliert dort etwas.
  - Die Aufgaben „Abschluss“ und „Freistöße“: Mit einfachen, immer gleichen Eingaben gibt es fast nie eine Medaille (höchstens 1 Tor von 8 und 1 von 5), vorher wie nachher. Die Torhüter
    dieser Startwerte haben 94 und 90. Der Startwert der Elfmeter bleibt, blindes Tippen ohne Zielen bringt 1 bis 2 von 5 Toren und kein Gold. Dribbel-Parcours und Passkombination sind
    nicht nachgespielt.
  - Bei echten Kadern (Schütze 67 bis 73, Torwart 78) treffen Gewaltschüsse weiter seltener: 7,2 % aus 18 m, 5,4 % aus 20 m.
  - Die Passquote auf dem Kleinfeld liegt mit 66 % nah an der unteren Grenze von 65 %.
  - Nicht geprüft: wie sich all das mit Controller, Tastatur oder Touch anfühlt; das Aussehen der neuen Hinweise auf der Taktikseite; echte Bildzeiten.
