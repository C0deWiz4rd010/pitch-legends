# Pitch Legends 4.0: Verbesserungsplan von A bis Z

## Context

Du möchtest wissen, was sich am Spiel verbessern lässt, mit Schwerpunkt auf Gameplay und Charaktermodellen, dazu UI/UX, Grafik und neue Möglichkeiten. Version 3.0 ist weitgehend umgesetzt. Der Plan baut darauf auf und wiederholt nichts, was schon da ist (Ausholphase, gerichtete Annahme, Rasen-Shader, Einlauf, Erfolge usw.).

**Deine Entscheidungen**
- Modelle: ein modelliertes Basismodell statt reiner Code-Geometrie
- Look: stilisiert und hochwertig
- UI: moderner Broadcast-Look statt Pixel-Stil
- Geräte: PC zuerst mit 60 FPS, Handy mit reduzierten Details

**Größte Schwächen laut Code**

| Bereich | Befund | Fundstelle |
|---|---|---|
| Zweikampf | Das Tackling wird beim Tastendruck ausgewürfelt, bevor das Bein den Ball sichtbar erreicht | `actions/tackle.ts:63` |
| Körperkontakt | Spieler sind Kreise mit festem Abstand von 1,05 m; Blickrichtung und Standbein zählen bei der Kollision nicht | `core/football/collisions.ts` |
| Ballannahme | Gelungen oder misslungen entscheidet ein Zufallswurf | `actions/reception.ts:91` |
| Modelle | Nur 16 Knochen, ohne Hals, Schlüsselbein, Zehen und Finger; Hände sind Kugeln, Schnürsenkel ein Quader, keine Texturen | `three-player.factory.ts`, `player-body.ts` |
| Detailstufe | Das volle Modell erscheint erst ab 72 px Figurhöhe; auf dem 720p-Bild vom September sind Spieler etwa 60 px groß, also sieht man meist die vereinfachte Figur | `player-traces.ts`, `figureDetail` |
| Animation | Nur 5 Clips (Stehen, Gehen, Joggen, Sprint, Tanz), alles Fußballerische sind Sinuskurven | `public/assets/anim/clips.json` |
| UI | Zwei Stile nebeneinander, 56 Stellen mit 10-px-Schrift, rund 20 verschiedene Umbruchbreiten | `src/styles/_tokens.scss` |
| UI-Fehler | `--font-pixel` wird in 8 Dateien benutzt, ist aber nirgends definiert; diese Schriftangaben greifen nicht | u. a. `talent-tree.component.ts` |

**Grenzen der Analyse:** Ich habe Code, Doku und ältere Screenshots (September/Oktober) ausgewertet, das Spiel aber nicht gestartet. Die Figuren wurden im November noch überarbeitet. Schritt B hält deshalb zuerst den echten Ist-Stand fest.

## Reihenfolge

| Etappe | Schritte | Ergebnis |
|---|---|---|
| 1 Fundament | A–B | Gesicherter Stand und Vergleichsbilder |
| 2 Gameplay-Kern | C–H | Zweikampf, Ball, Schuss und Torwart fühlen sich verdient an |
| 3 Charaktermodelle | I–P | Neue Spielerfiguren im Match |
| 4 Animation | Q–S | Bewegungen passen zu den neuen Figuren |
| 5 Spieltiefe | T–U | Klügere KI, Training, neue Modi |
| 6 Grafik | V–W | Kamera, Licht, Stadion |
| 7 UI/UX | X–Y | Ein Look für Menüs und Match |
| 8 Abschluss | Z | Release |

Etappe 2 und 3 berühren kaum gemeinsame Dateien und können parallel laufen. **Empfohlener Start: A, B, C und der Modell-Pilot I.** Danach weißt du, ob sich beide Schwerpunkte richtig anfühlen, bevor viel Arbeit hineinfließt.

---

## Etappe 1: Fundament

### A. Ausgangsstand sichern
- `node_modules` fehlt im Projektordner: `npm ci` ausführen.
- Die 24 geänderten, nicht committeten Dateien (Schusswinkel, Torwartreaktion, kurze Standards, Kamera) prüfen, testen und als eigenen Commit auf `develop` sichern.
- Diesen Plan als `docs/PITCH_LEGENDS_4_0_PLAN.md` ablegen, dazu ein Umsetzungslog.

### B. Vergleichsszenen festhalten
- Acht feste Szenen: Antritt mit Haken, Doppelpass, Zweikampf, Grätsche, Schuss mit Parade, Flanke mit Kopfball, Ecke, Torjubel.
- Je Szene ein Bild in Spielkamera und Nahaufnahme, dazu Bildzeit, Draw-Calls und Dreiecke.
- Grundlage: `movement:check`, `ball:check`, `setupScenario`, `renderer.diagnostics()`.
- **Fertig, wenn** jeder spätere Schritt ein echtes Vorher/Nachher zeigen kann.

---

## Etappe 2: Gameplay-Kern (Schwerpunkt 1)

### C. Zweikampf neu: Timing statt Würfel
1. Tackling bekommt Ausholzeit und Trefferfenster (`ACTION_CONTACT_TICKS`: Stellungstackling etwa 4 Ticks, Grätsche etwa 7).
2. Zum Kontakt-Tick wird geprüft, ob die Fußbahn den Ball trifft. Attribute bestimmen Reichweite, Fenstergröße und wie sauber der Ball gewonnen wird.
3. Fünf erkennbare Ergebnisse: Ball gewonnen, weggespitzelt, Pressball, verfehlt, Foul. Ein Foul entsteht, wenn der Gegner vor dem Ball getroffen wird.
4. Der Kontaktfuß richtet sich nach der Ballseite; heute ist er bei gewonnenen Tacklings fest `right`.
5. Der Ballführer kann mit Haken oder Abschirmen im richtigen Moment ausweichen.
- **Fertig, wenn** gleiche Eingabe und Stellung immer gleich ausgehen und Fouls pro Spiel im bisherigen Rahmen bleiben.

### D. Körper mit Gewicht
1. Kollision mit Schulterachse statt Kreis: seitlich breiter, frontal schmaler.
2. Balance-Wert je Spieler aus Tempo, Standbein und Physis. Er entscheidet zwischen Weiterlaufen, Straucheln und Sturz.
3. Abschirmen als echte Position: Der Körper blockiert den Weg zum Ball.
4. Schulterduelle über mehrere Ticks, in denen Gegenlenken zählt (`actions/duel.ts`).
5. Luftduelle: Absprungzeitpunkt und Stellung vor Attributen.

### E. Ballführung und erster Kontakt
1. Annahme mit stufenloser Qualität statt Erfolg/Fehlschlag: Balltempo, Höhe, Winkel, Druck und Technik ergeben Weite und Richtung des ersten Kontakts.
2. Drei klar spürbare Führungsarten: eng, normal, Vorlegen im Sprint.
3. Tricks erweitern: Übersteiger, Schussfinte mit Haken, Roulette, Tunnel, Lupfer. Jeder Trick hat eine Stärke und eine Gegenmaßnahme.
4. Mittelstarkes Tempo, etwa 80 % beim Joggen mit Ball, damit Tempowechsel zum Werkzeug werden.

### F. Pässe und Abschluss
1. Passhilfe zeigt den angepeilten Empfänger dezent am Boden, bevor du loslässt.
2. Getrennte Kraftkurven für Flachpass, scharfen Pass, Steilpass und Chip.
3. Schuss: Stellung, Standbein und Balllage bestimmen den Streukegel. Er ist in der Zielvorschau sichtbar (`aim-preview.ts`).
4. Direktabnahmen aus dem Lauf, abgefälschte Schüsse, Nachschüsse.
5. Trefferwirkung abgestuft: Ton, Kamera-Impuls, Netz, Gamepad-Vibration. Vibration gibt es bisher nicht.

### G. Verteidigen und Spielerwechsel
1. Wechsel nach erreichbarer Abfangzeit statt nur Abstand, mit Sperre nach manueller Wahl.
2. Die nächsten zwei Wechselziele sichtbar markieren.
3. Stellen (Jockey) mit klarer Seitwärtsbewegung und Zugriff zur Ballseite.
4. Zweiten Verteidiger gezielt schicken: pressen oder Raum schließen.
5. Eine Wechselmöglichkeit nach Richtung auch auf Touch.

### H. Torwart
1. Fünf getrennte Phasen: Stellung, Vorspannung, Absprung, Kontakt, Aufstehen.
2. Fangen oder Abwehren hängt von Erreichbarkeit und Ballwucht ab; heute entscheidet ein Zufallswurf (`ai/keeper.ts:47`).
3. Abpraller in glaubhafte Richtungen, sichtbare Fehler bei Nässe.
4. Optional selbst steuern: Stellung und Sprungrichtung im Eins-gegen-eins und beim Elfmeter.
5. Spieleröffnung: abrollen, werfen, Abschlag mit Zielvorschau.

**Abnahme Etappe 2:** Szenariotests je Aktion, neue Referenz-Hashes, höhere Checkpoint-Version bei geändertem Zustand, `balance:check` im Korridor (2,2–3,4 Tore, 65–88 % Pässe, höchstens 600 ms pro Match) und eine Spielprobe von dir.

---

## Etappe 3: Charaktermodelle (Schwerpunkt 2)

### I. Stilvorgabe und Pilotfigur (Entscheidungspunkt)
1. Stilblatt: Kopf leicht vergrößert, kräftige Waden und Schultern, klare Flächen, lesbare Hände, keine Fotohaut.
2. Blender installieren; auf den üblichen Pfaden ist es nicht vorhanden. Größe und Quelle nenne ich dir vor dem Download.
3. Ausgangstopologie: bevorzugt ein CC0-Körper (z. B. aus dem MakeHuman-Umfeld, Lizenz vorher prüfen), dann per Blender-Skript stilisiert. Ich kann skripten und kontrollieren, aber nicht frei von Hand sculpten. Für ein besonders markantes Gesicht wäre ein 3D-Künstler die bessere Wahl.
4. Eine Figur mit Trikot in vier Ansichten, beim Sprint und beim Schuss neben der heutigen Figur zeigen.
- **Du entscheidest hier:** weiter, Stil ändern oder beim verbesserten Code-Modell bleiben.

### J. Skelett von 16 auf 31 Knochen
1. Neu: obere Wirbelsäule, Hals, Schlüsselbeine, Unterarm-Drehung, Zehen, Fingergruppe und Daumen, Kiefer, Augen.
2. Die 16 bisherigen Namen bleiben erhalten, damit Posen, IK, Studio und Tests weiterlaufen.
3. Vier statt zwei Knochengewichte pro Vertex; Korrekturformen für Schulter, Hüfte und Knie.
4. `tools/bake-animations.mjs` auf das neue Skelett erweitern.

### K. Körper und Vielfalt
1. Formvarianten (Morphs): schlank, athletisch, kräftig, kompakt, dazu Schultern, Brust, Oberschenkel, Waden und Alter.
2. Größe 165–200 cm mit angepassten Proportionen statt bloßer Skalierung.
3. Morphs werden beim Laden einmal pro Spieler eingerechnet, kosten im Match also keine Bildzeit.
4. Weibliche und männliche Körperbasis; Kader und Namen legen fest, welche gilt.

### L. Gesicht, Haare, Bart
1. Gesicht aus etwa 12 Reglern (Kiefer, Wangen, Nase, Lippen, Augen, Brauen, Ohren) statt 8 fester Formen.
2. Echte Augäpfel mit Lidern, Blinzeln und Blick zum Ball.
3. Alle 29 Frisuren als modellierte Haarstücke mit je drei Detailstufen; vorhandene Nummern behalten ihre Bedeutung, damit Spielstände gleich aussehen.
4. Bärte, Augenbrauen, Sommersprossen, Narben und Tattoos über Texturmasken.
5. Mimik: Anstrengung, Jubel, Ärger, Schmerz, Konzentration.

### M. Hände, Schuhe, Ausrüstung
1. Hände mit echten Fingern und fünf Haltungen: locker, Faust, zeigen, greifen, Torwart gespreizt.
2. Torwarthandschuhe als eigenes Modell.
3. Sechs Schuhmodelle mit Stollen, Sohle und Schnürung; bestehende Farben und Freischaltungen übernehmen.
4. Schienbeinschoner unter dem Stutzen, Kapitänsbinde, Tape, Stirnband, Schutzmaske.

### N. Trikot und Stoff
1. Trikot, Hose und Stutzen als eigene Formen in zwei Passformen (eng, locker).
2. Faltenwurf über eine Normalmap, die sich mit Rumpfdrehung und Armhebung verstärkt.
3. Leichtes Nachschwingen von Saum, Ärmeln und Hosenbein per Shader.
4. Muster, Wappen, Name und Nummer aus dem vorhandenen Druck-Atlas weiterverwenden (`player-material.ts`), dazu Sponsor- und Ärmelpatch.
5. Neue Muster: Verlauf, Karos, Tonstreifen, Retro-Kragen.

### O. Materialien und Detailstufen
1. Gemeinsame Texturen für alle Spieler: Haut, Stoff, Leder. Hautton und Farben kommen weiter aus Vertexdaten.
2. Hautshader mit weichem Randlicht; Schweiß, Schlamm und Nässe aus dem jetzigen Shader übernehmen.
3. Vier Stufen als Zielwerte:

| Stufe | Einsatz | Dreiecke |
|---|---|---|
| Nah | Menü, Replay, Jubel | bis 25.000 |
| Spiel | Normale Kamera | bis 9.000 |
| Mittel | Handy, Hintergrund | bis 3.500 |
| Fern | Taktikkamera | bis 900 |

4. Umschaltung nach echten Bildschirmpixeln, damit in der normalen Kamera die Spielstufe sichtbar ist.
5. Budget: eine Zeichnung pro Spieler, Modelldaten zusammen höchstens 6 MB. Große Dateien im Service Worker erst bei Bedarf laden, denn heute wird `/assets/**` komplett vorgeladen.

### P. Einbau ohne Bruch
1. Neues Modul `features/match/footballer/` hinter der bestehenden Schnittstelle `ProceduralFootballer` (`mesh`, `joints`, `setDetail`, `setTraces`, `setExpression`).
2. Schalter Alt/Neu in der Spielerwerkstatt; die alte Figur bleibt Rückfallebene für Software-Rendering und Ladefehler.
3. Bestehende Aussehensdaten (`PlayerLook`, Seeds) eindeutig auf neue Regler abbilden.
4. Werkstatt erweitern: Gesichtsregler, Bühnenlicht, Posenwahl, Vorher/Nachher.
5. Porträts, Legends-Karten und Spielerakte aus demselben Modell rendern, damit überall dieselbe Person zu sehen ist.
- **Fertig, wenn** 128 Testfiguren keine Lücken oder Durchdringungen zeigen und 22 Spieler am PC mit 60 FPS laufen.

---

## Etappe 4: Animation

### Q. Laufen und Richtungswechsel
1. Neue Clips: Antritt, Abbremsen, Haken 45/90/180°, Seitwärts, Rückwärts, Lauf mit Ball, müder Lauf.
2. Clip wird nach Tempo, Richtung und Schrittphase gewählt; Fuß-IK hält den Standfuß (Rutschen unter 3 cm).
3. Quelle: CC0-Clips, wo passend; Fußballbewegungen werden in Blender geschlüsselt und mit demselben Werkzeug gebacken.
4. Laufstile aus dem Profil bleiben als Überlagerung.

### R. Ballaktionen
1. Pass, Schuss, Schlenzer, Volley, Kopfball, Annahme mit Fuß, Oberschenkel und Brust als Clips mit Kontaktmarke.
2. Kontaktmarke liegt auf dem Kontakt-Tick der Simulation; die IK korrigiert nur die letzten Zentimeter.
3. Zwei bis drei Varianten je häufiger Aktion, linker und rechter Fuß.
4. Zehen, Hüfte und Schulter arbeiten sichtbar mit.

### S. Körperkontakt, Torwart, Emotionen
1. Rempler, Straucheln, Sturz nach Richtung und Aufstehen passend zu den Ergebnissen aus C und D.
2. Torwart: Hechten flach, halbhoch und hoch, Fangen, Fausten, Abrollen.
3. Zwölf Jubel, Mannschaftsjubel, Enttäuschung, Reklamieren, Schulterklopfen.
4. Umgebung lebt: Trinken an der Linie, Aufwärmen, Einwechslung mit Handschlag.

---

## Etappe 5: Spieltiefe und Möglichkeiten

### T. KI mit erkennbarem Stil
1. Teams mit Identität: Ballbesitz, Konter, Pressing, Flügelspiel, tiefer Block, jeweils mit typischen Laufwegen.
2. Starspieler spielen nach ihren Stärken, z. B. Dribbler sucht das Eins-gegen-eins.
3. Anpassung im Spiel: Die KI reagiert auf wiederholte Angriffe über dieselbe Seite.
4. Schwierigkeit weiterhin nur über Entscheidungen, nie über bessere Werte.

### U. Lernen und neue Modi
1. Spielbares Tutorial mit sechs kurzen Lektionen; heute gibt es nur das Handbuch.
2. Freies Training mit einstellbaren Gegnern und Wiederholung per Knopfdruck.
3. Standards: Laufwege und einstudierte Varianten im Taktikbereich wählen.
4. Lokales Spiel zu zweit mit zwei Gamepads, gegeneinander oder zusammen. Heute wird nur das erste Gamepad gelesen (`match.page.ts:1356`).
5. Weitere Ideen: Turniermodus, tägliche Herausforderung mit festem Seed, Fotomodus, Replay-Editor mit Videoexport.

---

## Etappe 6: Grafik

### V. Kamera und Licht
1. Arcade-Kamera etwas näher, sodass Spieler mindestens 10 % der Bildhöhe einnehmen, und Zoom als Einstellung.
2. Ruhiges Folgen, sanftes Herauszoomen bei langen Bällen, engerer Ausschnitt im Strafraum.
3. Weichere Schatten, Kontaktschatten an den Füßen, abgestimmtes Randlicht je Tageszeit.
4. Eigene Farbstimmung für Tag, Abend, Flutlicht, Regen und Schnee.
5. Replay mit Tiefenschärfe und drei Schnittfolgen.

### W. Stadion und Stimmung
1. Halme nur im Nahbereich, feinere Linien, Fußspuren im nassen Rasen.
2. Zuschauer in drei Qualitätsstufen mit Welle, Schals, Fahnen und Reaktion auf Chancen.
3. Trainerbank, Ersatzspieler, Ordner, Fotografen, Balljungen.
4. Stadionausbau sichtbar von Dorfplatz bis Arena.
5. Tonkulisse: Gesänge je Verein, Raunen bei Chancen, Stadionsprecher. Ein kleines CC0-Samplepaket nur nach deiner Freigabe.

---

## Etappe 7: UI und UX

### X. Neues Designsystem und Menüs
1. Fehler sofort beheben: `--font-pixel` durch ein definiertes Token ersetzen.
2. `_tokens.scss` neu: kräftige schmale Überschriftenschrift, gut lesbare Textschrift, mindestens 13 px, abgestufte Abstände, weiche Kanten. Pixel nur noch im Logo.
3. Feste Bausteine statt Einzellösungen: Knopf, Karte, Reiter, Tabelle, Balken, Dialog, Tooltip. Vier einheitliche Umbruchbreiten.
4. SVG-Symbole statt Unicode-Zeichen wie ♟ und ¤.
5. Navigation von 15 auf 6 Bereiche: Zentrale, Mannschaft, Spieltag, Transfer, Verein, Modi. Unterseiten als Reiter.
6. Seiten in dieser Reihenfolge umstellen: Start, Zentrale, Kader, Spielerakte, Taktik, Transfer, danach der Rest.
7. 3D-Figuren im Startbildschirm, in Kader und Spielerakte; Vereinsfarben als Akzent.
8. Weniger Klicks: nächster sinnvoller Schritt immer sichtbar, Aufstellung per Ziehen, Vergleich direkt im Transfermarkt.

### Y. Match-Oberfläche, Touch, Barrierefreiheit
1. Untere Leiste mit bis zu zehn Knöpfen entfernen; alles Seltene ins Pausenmenü. Im Spiel bleiben Spielstand, Spielerkarte, Minikarte.
2. Kontexthinweise: Tasten zeigen, was sie gerade tun (z. B. Pass oder Tackling), abschaltbar.
3. HUD-Größe, Minikartenposition und Farben einstellbar.
4. Pausenmenü mit Bereichen für Taktik, Wechsel, Kamera, Ton und Statistik, komplett mit Gamepad bedienbar.
5. Halbzeit und Spielbericht als TV-Grafik mit Schlüsselszenen.
6. Touch: weniger Knöpfe durch Wischgesten, größere Hauptaktionen, Vibration.
7. Farbenblind-Modus, Kontrastmodus, skalierbare Schrift, reduzierte Bewegung überall.

---

## Etappe 8: Abschluss

### Z. Abnahme und Release
1. 500 Balance-Spiele, Zehn-Saisons-Lauf, alle Unit- und E2E-Tests, Chrome, Firefox und WebKit.
2. Bildzeit am PC: Median um 16,7 ms, P95 höchstens 20 ms. Handy: stabiles 30-FPS-Profil auf einem echten Gerät, dafür brauche ich deine Hilfe.
3. Alte Spielstände laden und Aussehen vergleichen.
4. README, Handbuch, Screenshots und Drittlizenzen aktualisieren.
5. Release erst nach deiner Freigabe.

---

## Wichtige Dateien

- **Gameplay:** `core/football/actions/{tackle,duel,reception,skill,pass,shot,aerial}.ts`, `ai/keeper.ts`, `collisions.ts`, `action-timing.ts`, `tuning.ts`, `core/services/arcade-match.ts`
- **Modelle:** `features/match/{three-player.factory,player-body,player-head,player-garments,player-material,player-traces}.ts`, neu `features/match/footballer/`, neu `tools/blender/`
- **Animation:** `features/match/animation/*`, `tools/bake-animations.mjs`, `public/assets/anim/`
- **Grafik:** `three-pitch.renderer.ts`, `stadium/*`, `pitch-surface.ts`
- **UI:** `src/styles/*`, `app.html`, `app.ts`, `features/*/*.page.*`, `live-match.scss`, `touch-controls.component.*`

## Prüfung nach jedem Schritt

- `npm test`, `npm run typecheck`, `styles:check`, `i18n:check`, `format:check`, `npm run build`; unabhängige Prüfungen laufen gleichzeitig.
- Gameplay zusätzlich: `balance:check`, `movement:check`, `ball:check`, Hash- und Checkpoint-Tests.
- Modelle und Animation: Gelenkprüfung (`rig-check.ts`), Werkstattbilder, `e2e/player-studio`, `player-kit-seams`, `three-playground` (unter 250 Draw-Calls), `gameplay-performance`.
- Im Browser immer mit stummgeschaltetem Ton, Vergleichsbilder aus Schritt B daneben.

## Risiken

- **Modellqualität:** Der größte unsichere Punkt. Deshalb kommt der Pilot in Schritt I vor allem Weiteren.
- **Balance:** Weniger Zufall bei Zweikampf und Annahme verschiebt Tore und Ballbesitz. C bis H werden einzeln abgestimmt.
- **Umfang:** Jeder Schritt ist einzeln auslieferbar. Kürzen lässt sich am leichtesten bei U5, W3 und S4.
- **Downloads:** Blender, Basiskörper, Clips und Klänge lade ich nur nach deiner Zustimmung.

## Was deine Freigabe startet

A (einschließlich Commit der offenen Änderungen auf `develop`), B, C und Pilot I. Vor dem Blender-Download frage ich noch einmal, und nach dem Pilot halte ich für deine Entscheidung an.
