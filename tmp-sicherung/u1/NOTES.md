# U1 Teil 1 "base"
- 26.12. gelesen: Restplan, Log, scout-U, scout-critique. Ausgangsstand = develop (924b153), tmp/u1/challenge-old.mjs ist die alte Engine mit den geskripteten Spielern.
- neu: tools/challenge-players.ts, tools/challenge-check.ts (drei Koennensstufen fuer die fuenf Aufgaben)
- gemessen (alte Engine): Slalom geradeaus sprinten = 10,0 s = immer Gold (Huetchen stehen bei +-4 m, Mitte ist ueberall die richtige Seite); Passen blind 82 % Bronze; Elfmeter blind 60 % Bronze, kein Gold; Abschluss 0; Freistoesse 0-10 % Bronze.
- Freistoesse: 60-70 % bleiben in der 4er-Mauer haengen (Mauer 2,5 m breit, darueber geht physikalisch nicht). Auch Torwart 50 hilft allein nicht. Raster in tmp/u1/fkgrid.ts (Mauer, Torwart, Schuss).
- tmp/u1/engine-old.mjs = alte Engine als Modul fuer Vorher/Nachher.
- fertig (Code): core/football/scenario.ts (setupScenario, freshFootball), core/football/drill.ts (DrillController, DrillHud, DrillMarker), practice.ts fixStrength, challenges.ts challengeTeams + strength, Freistossmauer 2 statt 4 Mann; ArcadeMatch.lead(); keine Halbzeit/Einwechslung/Fuehrungseffekte in Szenarien.
- gemessen 200 Spieler je Stufe: tmp/u1/o-*.txt (alt) und n-*.txt (neu). Slalom/Passen/Elfmeter unveraendert, Abschluss sensible 61 % Bronze, good 12 % Gold; Freistoss sensible 68 % Bronze, good 13 % Gold.
- naechstes: match.page.ts (Gamepad-Slot, startAnimation finally, DrillController), Exhibition difficulty, Specs, Log.
- fertig: match.page.ts (drill, drillHud, startWaitingMatch, connectedGamepad), Exhibition.difficulty, Specs scenario.spec, connected-gamepad.spec, game-modes, match.page.spec; e2e gameplay-movement hat das Pad jetzt in Platz 1. Golden unveraendert gruen.
- naechstes: e2e (game-modes, gameplay-movement), Bilder, betroffene Specs/Tools, Log-Abschnitt U1.
- alle Unit-Tests gruen (124 Dateien, 1357), typecheck/styles/i18n/format gruen, e2e movement+game-modes gruen, npm-Skript challenge:check neu.
- naechstes: scene-capture pruefen, englische Bilder, Log-Abschnitt U1, Restplan-Zeile, Bericht. Eigener Server auf Port 4291 stoppen.
- U1 Teil 1 (Grundlage) fertig, Log-Abschnitt U1 geschrieben, Server gestoppt. Es folgen Teil 2 und 3 (Tutorial, Training).

# U1 Teil 2 "tutorial"
- 26.12. gelesen: alles Obige, match.page, hints, bindings, Aktionen. Plan: shared/components/icon.component.ts; core/football/tutorial.ts (Lektionen, TutorialController), core/football/tutorial-progress; features/match/live/lesson-panel.component.ts; features/match/drill-markers.ts; Seite /tutorial; tools/lesson-players.ts; Specs tutorial.spec, e2e/tutorial.spec.
- fertig (Code): src/app/shared/icons.ts + components/icon.component.ts(+spec), Navigation, Startseite, Match-Knoepfe laufen darueber.
- Naechstes: core/controls/action-names.ts (Tasten/Knopf/Touch-Namen im Satz), core/football/tutorial.ts, tools/lesson-players.ts zum Einstellen, dann drill-markers, Panel, Seite.
- fertig (Code): core/controls/action-names.ts, core/football/tutorial.ts (6 Lektionen, TutorialController, Fortschritt, lessonRequest), tools/lesson-players.ts + lesson-check.ts (npm run lesson:check), drill-markers.ts, live/lesson-panel + lesson-result, features/tutorial/tutorial.page.ts, Route /tutorial, Match-Seite (createDrill, finishDrill, repeatDrill: Ruecktaste, Steuerkreuz hoch, Knopf). carrier.ts: Einzelner Angreifer behaelt den Ball.
- gemessen (60 Personen, 4 Einstellungen): alle Lektionen werden geschafft, Nichtstun nie; 10 bis 24 s fuer den geskripteten Anfaenger.
- naechstes: Pausenmenue ohne Taktik/Wechsel, Specs (tutorial, action-names, panel), e2e/tutorial.spec.ts, Bilder (eigener Port 4292), Log-Abschnitt "### Tutorial".
- U1 Teil 2 (Tutorial) fertig: Specs, e2e/tutorial.spec.ts, Bilder (tmp/u1/shots), Log-Abschnitt "### Tutorial", Pausenmenue in Uebungen verkleinert, Panel weicht vergroesserten Touch-Knoepfen aus. Unit 127 Dateien / 1413 gruen, Golden unveraendert, typecheck/styles/i18n/format/build gruen. Server 4292 gestoppt.
- naechstes (Teil 3): freies Training (Punkt 4) auf DrillController, Einstiege (Punkt 5: Modi-Seite, Handbuch, Angebot vor dem ersten Karrierespiel).

# U1 Teil 3 "training"
- 26.12. gelesen: alles Obige, Match-Seite, Tutorial, Handbuch, Modi, e2e. Plan: core/football/training.ts (TrainingSettings, trainingSetup, TrainingController, trainingRequest), Seite /free-training mit Vorschau des Aufbaus, live/training-panel, Pausenmenue "Noch mal von vorn", Einstiege (Modi-Kacheln, Reiter, Startseite oben neben Steuerung, Handbuch, Karte vor dem ersten Karrierespiel, Schluessel pitch-legends:tutorial-offer:v1). Specs training.spec, match.page.spec, e2e/free-training.spec. Eigener Port 4293.
- fertig (Code, ungeprueft): training.ts, Seite free-training (+Brett), live/training-panel + repeat-button, tutorial-offer, Einstiege. Naechstes: Specs, e2e/free-training, Bilder (Port 4293), Log.
- gruen: training.spec (31), scenario.spec, match.page.spec, tutorial.spec, typecheck. e2e/free-training.spec.ts und tmp/u1/shots3.mjs geschrieben, noch nicht gelaufen. Gemessen (400 Versuche, leicht/normal/schwer, guter Spieler): Abschluss 86/65/26 %, Freistoss 24/16/15 %, Elfmeter 84/81/81 %.
- e2e/free-training 5/5 gruen (Dev-Server 4293, gestoppt). Bilder angesehen, Reihenfolge am Telefon korrigiert, app.ts: neue Seite beginnt oben. Naechstes: alle Unit-Tests, Checks, Build + alle e2e (tools/full-test.mjs), Log.
- gruen: Unit 128/1449, typecheck/styles/i18n/format, Build, alle e2e ausser perf (28 Dateien, 0 instabil, tmp/u1/full.log). Naechstes: perf, Lektionsbilder, Log-Abschnitt, Bericht.
- U1 Teil 3 fertig: Log-Abschnitt 'Freies Training und Einstiege', Restplan-Zeilen, alles gruen, Server 4293 gestoppt. Offen: nur Bericht.
- Masse der Uebungen fest auf FULL_PITCH (Kleinfeld-Rest), Unit 128/1451 zweimal gruen, e2e erneut. Fertig, nur Bericht.
