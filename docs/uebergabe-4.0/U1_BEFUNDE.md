# U1: Befunde der Prüfung

Befunde vom 26.12.2026, Stand der Reparatur vom 2.1.2027 (C1 und C2, Abschnitte „C1“ und „C2. Kamera“ in `docs/IMPLEMENTATION_4_0_LOG.md`).
**Alle 15 behoben, 3, 6, 11, 12 und 14 mit der neuen Kamera in C2.**
**Abgenommen am 2.1.2027 im laufenden Spiel**, siehe „C2. Käfig und Abnahme“ im selben Dokument.
Ein Prüfer (Technik) wurde fertig. Zwei (Spiel und Balance; Blick eines neuen Spielers) wurden mittendrin gestoppt, ihre Befunde sind unvollständig.
Ihre Skripte und Rohdaten liegen auf dem Zweig `sicherung/2026-12-27` unter `tmp-sicherung/review-play/u1`, `review-tech/u1` und `review-newcomer`.

## Muss vor der Veröffentlichung behoben sein

1. **[behoben, 0 von 160 Läufen]** **Absturz nach Rot im freien Training.** Bekommt der einzige eigene Feldspieler Rot, wirft `callFoul` in `src/app/core/football/rules/fouls.ts:58` einen TypeError, weil
   `bestControlledActor()` nichts findet. Offenes Spiel 1 gegen 1 mit ständigem Grätschen: ohne Torwart 39 von 40 Läufen in fünf Minuten, mit Torwart 10 von 40.
2. **[behoben]** **Pass-Lektion mit der Tastatur.** Schräg heißt dort immer 45 Grad. Der Ball rollt am Mitspieler vorbei, der nach dem Pass gesteuert wird und stehen bleibt: 13 von 14 Versuchen
   ohne Erfolg und ohne jede Rückmeldung. Dasselbe in der Schuss-Lektion mit Touch: „Daneben“ in 11 von 12 Versuchen bei schrägem Zielen.
3. **[behoben, Schütze, Ball, Zielkreis und Tor in allen Läufen im Bild]** **Ecken-Lektion, Bildausschnitt.** In Lektion 6, Schritt 1 liegen Zielkreis, Tor und Empfänger (erste Ecke) oder Schütze und Ball (zweite Ecke) außerhalb des Bildes, auch nach 9 s noch.
   Die Ecke im freien Training hat denselben Ausschnitt. Vorschlag: Schütze und Tormitte zusammen ins Bild nehmen, bei Bedarf nur in Übungen (`scenarioActive`); prüfen, dass bei jedem
   Lektionsschritt Marker und gesteuerter Mann im Bild sind.
4. **[behoben]** **Ecken-Lektion hängt.** Wer schießt oder ins Tor läuft statt zu flanken, bekommt nie eine Rückmeldung, die Lektion steht (165 von 165). Ein Anfänger, der unruhig drückt, bleibt in der Torwiederholung hängen.
5. **[behoben]** **Kopfball-Schritt zu schwer.** Mit Touch in 150 s und 35 Versuchen nie geschafft, mit Tastatur nach 7, mit Gamepad nach 1. Die Rückmeldung „Der nächste Ball kommt schon“ sagt nicht, was falsch war.
6. **[behoben, in den ersten 1,2 s jetzt 0,00 s ohne ihn]** **Kamera nach einer Wiederholung.** Spieler und Ball stehen sofort, die Kamera fährt mit höchstens 20 m/s hinterher: im offenen Spiel 1,0 bis 1,2 s ohne den gesteuerten Mann im Bild,
   eins gegen eins 0,3 s. Vorschlag: bei neuem `teleportEpoch` in Übungen Kamera und Breite direkt setzen.

## Sollte behoben werden

7. **[behoben, es zählen nur Schüsse vor den Hütchen]** **Herausforderung „Abschluss“.** Nur geradeaus ins Tor sprinten, nie schießen: 8 von 8, immer Gold. Das war vor U1 schon so.
8. **[behoben]** **Gehaltene Taste nach der Rücktaste tot.** `repeatDrill` leert mit `resetInputs` auch die gehaltenen Lauftasten; der Spieler steht, bis man neu drückt. Nur gepufferte Drücker leeren.
9. **[behoben, das zuletzt benutzte Gerät zählt; nach dem Neuladen zuerst wieder die Tastennamen]** **Gamepad sieht erst Tastennamen.** Zu Beginn jeder Lektion steht „W A S D“ oder „J“, bis der Stick bewegt wird.
10. **[behoben; Rest: ein Mann ohne Mitspieler, den niemand angreift, hält den Ball bis zu 50 s]** **Dribbling, Schritt 2 und 1 gegen 1.** Nach einem Pass steht der Gegner bis zu 25 s neben dem freien Ball, im offenen 1 gegen 1 hält er ihn bis zu 48 s. Vermutung: `interceptTried` und
    `lastPasser` laufen nie ab, in der alten Engine auch nicht. Achtung, eine Änderung bewegt die Referenz-Hashes.
11. **[behoben; der Sprintkreis liegt 34 m weg, am PC zeigt ein Pfeil mit Meterzahl hin]** **Ziele außerhalb des Bildes.** Sprintkreis in „Laufen“, Schritt 2 (alle Größen); in „Pass“ der markierte Mitspieler oder Kreis der zweiten Runde (Telefon). Pfeil am Bildrand oder nähere Ziele.
12. **[behoben, das Feld steht links oben, das zweite Schild entfällt]** **Trainingsfeld verdeckt Spieler.** Bei Ecken stehen zwei Schilder mit demselben Wort übereinander, genau über den Männern im Strafraum.
13. **[behoben, mit keinem Vorleseprogramm gehört]** **Rückmeldung für Vorleseprogramme.** `lesson-panel.component.ts` legt das Element mit `role="status"` erst zusammen mit dem Text an. Muster aus `training-panel.component.ts` nehmen.
14. **[behoben, mit Test]** **Ring um einen markierten Mann** folgt dem letzten Simulationsschritt statt der gezeichneten Figur und läuft ihm über 60 Hz bis 13 cm voraus (nur im Code gesehen).
15. **[behoben]** **Fokus.** Nach einem Seitenwechsel und auf dem Ergebnis mancher Lektionen (Verteidigen, Standard) liegt er auf `body` statt auf „Weiter“.

## In Ordnung

- Referenz-Hashes und 60 ganze Spiele alt gegen neu sind gleich, die Balance ist unberührt. 1.451 Unit-Tests und 16 betroffene E2E-Tests bestehen.
- 60 Wiederholungen ohne Leck in der Grafik, 100 ohne Rest im Spielstand. Der Startumfang wächst um knapp 5 kB.
- Seiten in drei Größen, Deutsch und Englisch: nichts abgeschnitten, keine Schrift unter 13 px außer dem Zeichen der Rücktaste (12,35 px).

## Bei der Abnahme gefunden

16. **[behoben, mit Test]** **Wiederholung im Käfig war schwarz**, wenn die Kamera hinter dem Tor stand: Sie stand hinter dem undurchsichtigen Zaun.
17. **[behoben, mit Test]** **„1. Hz.“ in der zweiten Halbzeit** während Pause, Unterbrechung und Torwiederholung.
18. **[behoben, mit Test]** **Torwiederholung ließ sich mit dem Controller nicht überspringen**, mit der Tastatur nur über den Knopf.
19. **[behoben]** **Übungen begannen mit einem Kameraflug**, während die Uhr schon lief.
20. **[behoben]** **Browser-Test `left-match`** konnte mit dem fertigen Spiel nie bestehen.

## Mit C1 und C2 geprüft

Im Browser mit Tasten, Berührungen und nachgebildetem Controller, Deutsch und Englisch: Neuladen, Zurück, umbelegte Tasten und Pause in einer Lektion; das Angebot vor dem ersten Karrierespiel;
alle Lektionen, Herausforderungen und Übungen; ganze Spiele als Schnellspiel, im Käfig, in der Karriere und im Pokal mit Elfmeterschießen; alle Prüfungen von `node tools/full-test.mjs --gameplay --animation`.
Was davon rot ist und warum, steht im Abschnitt der Abnahme.

## Drei Prüfungen von C2 (2.1.2027)

Technik (T), Spiel (S) und neuer Spieler (N). Commits in Klammern, Zahlen im Protokoll unter „C2. Nacharbeit nach drei Prüfungen“.

| | Befund | Stand |
|---|---|---|
| T1 | Käfigspiel nach einem Wechsel des Gegners nicht ladbar, dann still ein neues Spiel | behoben (`dbb3539`, `cc12d5c`) |
| T2 | Ruhender Ball auf der Seitenlinie wurde nie geholt | behoben (`dbb3539`) |
| T3 | Schüsse aus der Nähe flogen mit bis zu 68 m/s nach oben | behoben (`dbb3539`), Abpraller von der Latte bleiben hoch |
| T4 | Test zum zweiten Mann im Käfig war auch ohne die Regel grün | behoben (`dbb3539`), die Regel selbst nicht neu gemessen |
| T5 | Grenze von 4 Toren stand nur im Protokoll | behoben (`dbb3539`) |
| T6 | Gut 2 Tore Vorsprung für den Alleinläufer im Käfig | begrenzt (`dbb3539`), Ursache offen für C4 |
| T7 | Alterung der Eingabe im Halt ohne Test | behoben (`cc12d5c`) |
| S1 | Wiederholung hinter dem falschen Tor, Sprünge | behoben (`246c17d`, `cc12d5c`) |
| S2 | „Nah“ verliert Passempfänger aus dem Bild | behoben (`246c17d`), hinter dem Ball bleibt ein Preis |
| S3 | Ball unter Stick, Tasten, Karte und Spielerkarte | behoben (`246c17d`) |
| S4, N6 | Kopfball-Lektion am Telefon: Mann hinter dem Feld, Ziel hinter „Geschafft!“ | behoben (`246c17d`) |
| S5 | Hinweise über dem Schützen | behoben (`cc12d5c`) |
| S6 | Kameraflug, während die Uhr läuft | behoben (`246c17d`) |
| S7 | Dreieck hinter dem Namen, Name auf fremder Figur | Dreieck behoben (`246c17d`), Name offen |
| S8 | Ring und Dreieck in der Wiederholung | behoben (`246c17d`) |
| S9 | Wiederholung im Käfig: Bande davor, Ball verloren | behoben (`246c17d`, `cc12d5c`) |
| S10 | „Kamera im Spiel“ meinte die Stufe | behoben (`6702743`) |
| N1 | B nach dem Pfiff verlässt das Spiel (Blocker) | behoben (`af66c92`, `cc12d5c`, `c6e2cc1`) |
| N2 | Steuerkreuz bleibt an zugeklappten Abschnitten hängen | behoben (`af66c92`) |
| N3 | Kein Fokus in Halbzeit und Bericht | behoben (`cc12d5c`) |
| N4 | Trikots schwer zu unterscheiden | behoben (`92e957e`), 2 % bleiben |
| N5 | Schütze an der hinteren Ecke hinter dem Spielstand | behoben (`246c17d`) |
| N7 | Anderes Wetter im Spiel als in der Übersicht | behoben (`cc12d5c`), die Übersicht rechnet noch mit eigener Kopie |
| N8 | Steuerkreuz springt zwischen sich berührenden Zeilen | behoben (`af66c92`) |
| N9 | Beim Einlaufen steht „↵“ auch am Controller und am Telefon | behoben (`cc12d5c`); „Enter öffnet“ im Titel offen, Menü |
| N10 | Vorleseprogramme hören Spruchbänder nicht, Name des Spielfelds nur englisch | behoben (`cc12d5c`), mit keinem Programm gehört |
| N11 | Pass ins Tor wird in der Lektion gerügt | behoben (`cc12d5c`) |
| N12 | Knöpfe der Herausforderungen ohne eigenen Namen | behoben (`cc12d5c`) |
| N13 | Vereinsgründung: Beispielnamen sehen aus wie Eingaben, nach „Karriere starten“ springt der Fokus nicht ins leere Feld | offen, Menü |

## Noch nicht geprüft

Firefox und WebKit; echte Menschen, Gamepads, Telefone und Vorleseprogramme; Ton und Bild an einer echten Grafikkarte; `averageMatchMs` auf einem ruhigen Rechner.
