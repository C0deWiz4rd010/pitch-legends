
## T (dritter Teil). Spielweisen, Stärken der Spieler und eine Abwehr, die sich die Seite merkt

- **Spielweisen** (`ai/style.ts`): Aus den vorhandenen Taktikreglern entsteht je Team ein kleines Profil, einmal berechnet und erst nach einer Änderung neu. Bei ausgewogener Taktik
  ist es genau neutral, in der Halle immer. Es verschiebt nur, was die Spieler suchen, nie ihr Können.
  - Ballbesitz: kurze Pässe, Rück- und Querpässe auf freie Leute, Innenverteidiger bieten sich länger an. In Tornähe spielt es wie alle.
  - Konter: Nur in den 4 s nach dem Ballgewinn, und nur solange höchstens sieben Gegner hinter dem Ball sind, sprinten die Stürmer in die Tiefe und Bälle nach vorn zählen mehr. Vorher
    standen sie dauernd 8 m weiter vorn.
  - Gegenpressing: drei Mann am Ball in der gegnerischen Hälfte und kurz nach dem Ballverlust, in der eigenen nur noch zwei. Eine hohe Linie weicht zurück, wenn der Ball näher kommt.
  - Tiefer Block: 8 m kürzer, die Kette wartet 16 m vor dem Tor statt auf der Linie, ein Mann bleibt für den langen Ball vorn.
  - Flügelspiel: erkannt an „Breite: breit“ ohne kurzes Passspiel, stärker mit den Rollen Flügelspieler und Schienenspieler. Breite Außen, Überlaufen, frühere Flanken, vier Mann im
    Strafraum. Kein neues Feld im Spielstand.
  - `tactics.passing` zählt jetzt auch bei der Passwahl der KI; das unbenutzte `patience` in `carrier.ts` ist weg.
- **Stärken** (`ai/strengths.ts`): Was ein Spieler deutlich besser kann als seine übrigen Werte und als sein Team, bestimmt seine Entscheidungen mit. Dribbler laufen auf einen allein
  stehenden Verteidiger zu, Schnelle starten weiter vorn, Spielmacher sehen 10 m weiter, Torjäger schießen früher, Kopfballspieler ziehen Flanken an. Wer aus dem Team herausragt, wird
  etwas öfter gesucht (höchstens 0,0012 Torgefahr je Pass). Die Abstände beim Eins gegen eins schrumpfen mit dem Feld.
- **Gedächtnis für die Seite** (`ai/flank.ts`, `football.flankHeat`): Jeder Angriff, der außen ins letzte Drittel und bis an den Strafraum kommt, zählt; durch die Mitte zählt er
  dagegen, nach 15 Spielminuten ist die Hälfte vergessen. Dann schiebt die Abwehr 2 bis 4 m zur Seite, der ferne Außenverteidiger nur halb so weit, und ein Mittelfeldspieler hilft dort.
  „Schwer“ merkt es früher, „leicht“ nie. Liegt der Ball auf der anderen Seite, gilt es nicht. Der Kommentar sagt es dem Spieler einmal je Seite und Halbzeit. Das Feld entsteht erst bei
  Bedarf, gilt in Angriffsrichtung (also auch nach der Pause) und wird mit jeder neuen Spielsituation geleert.
- **Gegnerbericht**: „Spielweise“ nennt jetzt den Stil und einen Satz, wie man dagegen spielt, statt „Mittel · Direct“ (deutsch und englisch).
- **Eine Quelle für die Spielweisen** (`data/philosophies.ts`): Vereine, eigener Verein und die Vorlagen auf der Taktikseite haben dieselben Werte. Die alten Vorlagen lagen
  weit auseinander (Gegenpressing 2,27, Konter 0,65, Tiefer Block 0,62 Punkte gegen Ausgewogen). Taktiken in laufenden Karrieren bleiben unverändert; wer dort eine alte Vorlage außer
  „Ausgewogen“ nutzt, sieht jetzt „Individuell“.
- **Philosophie beim Karrierestart** gilt jetzt auch für den eigenen Verein, nur in neuen Karrieren. Seeds, Gegner, Kader und Spielplan bleiben gleich.

Je Stil gegen dasselbe Team mit ausgewogener Taktik. Vorher 240 Spiele (Stand nach Teil 2), nachher 480. Flügelspiel gab es vorher nicht als Messung.

| Stil | Punkte vorher → nachher | Tore je Spiel | Ballbesitz (%) | Passlänge (m) | Flanken | Angriffe außen (%) | Ballgewinne: m vom eigenen Tor |
|---|---|---|---|---|---|---|---|
| Ausgewogen | 1,45 → 1,43 | 2,86 → 2,78 | 49,9 → 50,1 | 17,6 → 18,1 | 1,4 → 1,1 | 18,6 → 16,2 | 43,4 → 42,9 |
| Ballbesitz | 1,05 → 1,05 | 2,78 → 2,48 | 66,4 → 71,9 | 15,6 → 15,1 | 1,9 → 1,4 | 21,2 → 18,7 | 41,3 → 40,0 |
| Gegenpressing | 2,31 → 1,72 | 2,41 → 3,02 | 39,4 → 41,9 | 16,1 → 17,2 | 1,6 → 2,0 | 17,7 → 17,6 | 49,6 → 46,0 |
| Konter | 0,78 → 1,08 | 2,93 → 2,30 | 40,8 → 37,6 | 19,8 → 21,4 | 0,8 → 0,9 | 20,5 → 22,7 | 41,4 → 41,9 |
| Tiefer Block | 0,63 → 1,06 | 3,03 → 2,59 | 55,6 → 54,3 | 18,0 → 19,0 | 0,3 → 0,3 | 10,1 → 10,1 | 36,4 → 37,3 |
| Flügelspiel | – → 0,96 | – → 2,21 | – → 54,3 | – → 19,3 | – → 2,4 | – → 38,4 | – → 41,7 |

| Messung | vorher | nachher |
|---|---|---|
| 500 KI-Spiele: Tore / Passquote / Fouls | 2,85 / 68,6 % / 0,59 | 2,77 / 67,4 % / 0,63 |
| Aufs Tor / Paraden / Schüsse je Team | 8,56 / 5,70 / 10,3 | 9,11 / 6,33 / 10,7 |
| Unentschieden / Heimsiege | 28,2 / 46,0 % | 25,6 / 47,2 % |
| Klassenunterschied, 300 Spiele: Tore je Seite / Punkte | 3,21 : 0,56 / 2,81 | 3,00 : 0,53 / 2,76 |
| Leicht, 300 Spiele: Tore je Seite / Punkte | 0,74 : 2,23 / 0,52 | 0,73 : 2,19 / 0,51 |
| Schwer, 300 Spiele: Tore je Seite / Punkte | 1,63 : 1,22 / 1,69 | 1,70 : 1,21 / 1,74 |

Gestellter Angreifer, der fast nur über rechts kommt (Kader 10 Punkte besser, je 600 Spiele): Anteil seiner Tore über die ferne Seite.

| Abwehr | normal | schwer |
|---|---|---|
| ohne Gedächtnis | 8,8 % (0,93 Tore) | 7,5 % (0,93 Tore) |
| mit Gedächtnis | 7,6 % (0,94) | 8,6 % (0,92) |
| dauernd voll verschoben | 8,4 % (0,97) | 9,5 % (0,86) |

- **`balance-check --styles`** misst auch das Flügelspiel und hat jetzt Grenzen für die Unterschiede, die Punkte (0,8 bis 2,0) und die Tore (2,1 bis 3,5). Die sind etwas weiter als
  das Ziel (0,9 bis 1,9 und 2,2 bis 3,4), weil 240 Spiele nur auf rund 0,1 genau sind. Alle Grenzen eingehalten, `solo-check` besteht.
- **Referenz-Hashes**: alle 15 erneuert, das Verhalten ändert sich mit Absicht (Stärken in jedem Spiel, Spielweisen bei Vereinen mit Philosophie, neues Feld). 24 Spielstände der alten
  Engine laden und spielen zweimal gleich zu Ende.
- **Rechenzeit**: plus 2,6 % Prozessorzeit je Tick (zwölf Vergleiche, alte und neue Engine gleichzeitig; sechs davor ergaben plus 5,4 % bei stärkerer Streuung).
- **Offen**:
  - Die verschobene Abwehr macht die ferne Seite nicht zum offenen Tor, sie verhindert gegen den gestellten Angreifer aber auch keine messbare Zahl von Toren. KI-Angreifer sind selten so
    einseitig, dass sie anspringt (1 bis 3 % der Zeit beim gestellten). Gedacht ist sie für Menschen; das hat niemand gespielt.
  - Das Flügelspiel liegt mit 2,21 Toren am unteren Rand. Das liegt an der Rolle „Flügelspieler“: Sie allein, ohne Breite, kommt auf 0,90 Punkte und 2,16 Tore.
  - Der Tiefe Block schwankt je Stichprobe zwischen 0,9 und 1,1 Punkten.
  - Kein erzeugter Verein spielt breit; Flügelspiel gibt es vorerst nur, wenn der Spieler es einstellt.
  - Ergebnisse der anderen Liga und Pokalspiele ohne den eigenen Verein kennen weiter nur die Stärke, nicht die Spielweise.
  - Die KI sucht nicht gezielt die schwächere Seite des Gegners.
  - Ein Kommentar zu Breite und Konterschalter im Spiel hat keine Übersetzung (`match.width`, `match.counter`); das war schon vorher so.
  - Nicht geprüft: ob man die Spielweisen beim Spielen erkennt, und der englische Gegnerbericht im Browser.
