# Pitch Legends 4.0: Umsetzungslog

Plan: [PITCH_LEGENDS_4_0_PLAN.md](PITCH_LEGENDS_4_0_PLAN.md)

## A. Ausgangsstand

- Abhängigkeiten aus dem Lockfile installiert, offene Änderungen geprüft und als eigener Commit gesichert.
- `balance:check` verteilt dieselben 500 Startwerte auf mehrere Kerne. Die Ergebnisse sind identisch zur Einzelkern-Version;
  die Zeit pro Spiel wird vorher allein gemessen. Neu im Bericht: Fouls und gewonnene Tacklings pro Spiel.

| Ausgangswert (500 Spiele) | Wert |
|---|---|
| Tore | 2,41 |
| Schüsse je Team | 10,56 |
| Passquote | 68,3 % |
| Unentschieden / Heimsiege | 29,4 % / 43,2 % |
| Fouls | 0,68 |
| Gewonnene Tacklings | 1,61 |

## B. Vergleichsszenen

- `node tools/scene-capture.mjs <name> [szene ...]` stellt acht feste Szenen, rechnet sie Tick für Tick und fotografiert Spielkamera
  und Nahaufnahme nach `tmp/scenes/<name>/` (Dev-Server auf Port 4200 nötig, immer stumm).
- Ausgangslage bei 1600×900: 6–7 ms pro Bild, 49–78 Draw-Calls, 44.000–79.000 Dreiecke.

## C. Zweikampf

- Der Knopfdruck startet das Tackling, entschieden wird beim Fußkontakt: Stellungstackling nach 4, Grätsche nach 7 Ticks.
- Ausschlaggebend sind Lage von Ball, Bein und Gegner sowie die Werte beider Spieler. Kein Zufall mehr, auch nicht im Schulterduell.
  Ausnahme bleibt der Schutz des Torwarts mit Ball in der Hand (80 % Foul).
- Ergebnisse: gewonnen, weggespitzelt, Pressball, verfehlt, Foul. Ein Foul ist es, wenn der Mann vor dem Ball getroffen wird.
- Ein Trick oder eine Schussfinte während des Ausholens lässt das Tackling ins Leere laufen, auch direkt am Mann.
- Der Kontaktfuß folgt der Ballseite. Eine Grätsche ist nicht mehr lenkbar. Zu frühes Tackling (bis 2,1 m) ist sichtbar und kostet Zeit;
  vorher passierte beim Drücken nichts.
- Checkpoint bleibt Version 2: Die neuen Felder sind optional, alte Zwischenstände laden weiter.

| 500 Spiele | vorher | nachher |
|---|---|---|
| Tore | 2,41 | 2,60 |
| Gewonnene Tacklings | 1,61 | 1,66 |
| Fouls | 0,68 | 0,57 |
| Unentschieden / Heimsiege | 29,4 / 43,2 % | 28,2 / 44,8 % |
| Passquote | 68,3 % | 68,3 % |

Das Zeitlimit von 600 ms pro Spiel verfehlt dieser Laptop auch mit dem alten Stand (654 ms alt, 660 ms neu, direkt verglichen).

## I. Pilotfigur (Entscheidung am 22.12.2026: weiter damit)

- `tools/blender/build_footballer.py` baut die Figur vollständig per Skript in Blender 4.5 LTS; kein fremder Körper, keine Lizenz nötig.
- `node tools/pilot-viewer.mjs [--shots]` erzeugt die Vergleichsseite `tmp/pilot/index.html` und Bilder neben der heutigen Figur.
- Nahmodell 24.957 Dreiecke (809 KB), Spielmodell 9.024 Dreiecke (298 KB; Ziel 9.000). Beide nutzen das heutige Skelett mit 16 Knochen,
  den heutigen Stoff-Shader und den heutigen Trikotdruck; alle Posen des Spiels laufen unverändert.
- Noch nicht im Spiel eingebaut: Vielfalt von Körper, Gesicht und Frisur, Mimik, Finger- und Zehenbewegung, 22 Figuren gleichzeitig.

## J. Skelett

- 33 statt 16 Knochen (geplant waren 31; die Finger haben ein zweites Gelenk bekommen, weil eine Faust sonst wie eine Klappe aussieht).
- Die 16 bisherigen Knochen sind unverändert. Die 17 neuen hängen als Helfer daran und werden aus der fertigen Pose abgeleitet
  (`features/match/footballer/helper-bones.ts`): obere Wirbelsäule, Hals, Kiefer, Augen, Schlüsselbeine, Unterarmdrehung, Finger, Daumen, Zehen.
  Fuß, Hand und Kopf bleiben dadurch genau dort, wo Posen und IK sie hinstellen.
- Das Trikot wird mit angehobenen Armen modelliert und in die Ruhehaltung zurückgerechnet; vorher waren Ärmel und Rumpf verwachsen.
- Größte Kantendehnung über zwölf Posen: 13,3 vor der Korrektur, danach 4,5 (Grenze der Projekttests: 4,6; heutige Figur in denselben Posen: 3,8).
- Offen: Korrekturformen für Schulter, Hüfte und Knie; `tools/bake-animations.mjs` bleibt unverändert, solange Clips die Helfer nicht selbst bewegen.

## P. Einbau ins Match (vor K bis O gezogen)

- `features/match/footballer/figure-assets.ts` lädt drei Stufen aus `public/assets/figures/` (zusammen 1,2 MB; der Service Worker lädt sie erst bei Bedarf),
  `modelled-footballer.ts` baut daraus Spieler hinter der bestehenden Schnittstelle `ProceduralFootballer`.
- Form und Trikotkoordinaten liegen einmal im Grafikspeicher; je Spieler kommen nur Farben und Druck dazu. Größe, Körperbau und Kopfform stecken
  in den inversen Bindematrizen und kosten beim Zeichnen nichts.
- Schalter unter Einstellungen > Spielerfiguren (Neu / Klassisch), wirksam ab dem nächsten Match. Die klassische Figur bleibt bei Ladefehlern,
  Software-Grafik und auf Touch-Geräten sowie in Werkstatt und Porträts.
- Stufen: nah ab 175 px Figurhöhe (24.960 Dreiecke), Spiel (9.024), fern unter 38 px (2.919).

| 1600x900, dieser Laptop, Median | klassisch | neu |
|---|---|---|
| Spielkamera, 12 Spieler im Bild | 7,9 ms | 8,3 ms |
| Totale, alle 22 im Nahmodell | 8,1 ms | 9,8 ms |

Dabei behoben (beide Figuren): Beim Stellungstackling kippte der Schuh des Standbeins in den Rasen, und nach jedem
Ballkontakt am Boden blieb die Hüfte neun Ticks unten und sprang dann hoch; sie kommt jetzt mit dem Bein zurück.

## K und L. Vielfalt: Frisuren, Bärte, Gesichter, Statur

- `build_footballer.py <datei> <stufe> heads` baut 40 austauschbare Teile: 28 Frisuren (Glatze braucht keine), vier Bärte, Stirnband, Kopfschutz,
  Sportbrille, Nasenpflaster, Augenschwarz, Haargummis. `only=<teil>,<teil>` baut zum Ansehen nur einzelne.
- `footballer/figure-shape.ts` verbindet Körper und Teile beim Laden zu einem Netz je Spieler (weiter eine Zeichnung) und verformt es:
  acht Gesichtsformen, vier Nasen, vier Augenformen, Brauen, Lippen und Ohren aus dem Seed, vier Staturen. Die Verformung biegt den Raum,
  deshalb passen Haare, Bart und Trikot mit. Die Form liegt dafür nicht mehr gemeinsam im Grafikspeicher.
- Handgelenk-Tape ist Farbe auf der Haut. Stoppeln bleiben Farbe.
- Modelldaten zusammen 4,4 MB (Budget 6 MB). Ein Nahmodell zusammenzusetzen dauert rund 17 ms und passiert im Ladebildschirm.
- Bildzeit (1600x900, Median): Spielkamera 8,4 ms, alle 22 im Nahmodell 10,1 ms.
- Ansehen: `node tools/pilot-viewer.mjs --gallery` schreibt `tmp/pilot/gallery-*.jpg`.

## P, Teil 2. Werkstatt und Porträts

- `wantsModelledFigures(prefs)` in `graphics-capabilities.ts` entscheidet für Match, Werkstatt und Porträts gemeinsam. Handy und
  Software-Rendering bleiben bei der klassischen Figur, ein Ladefehler ebenso.
- Werkstatt: Auswahl „Spielerfiguren" (Neu/Klassisch), dieselbe Einstellung wie auf der Einstellungsseite. „Alle 128 Gelenke prüfen"
  prüft die gezeigte Figur (neu: größte Dehnung 3,49).
- Porträts: Kopf im Nahmodell, ganze Figur in der Spielstufe. Rund 120 ms je Kopf (klassisch 270 ms) auf dem Entwicklungsrechner.
- Unterziehshirt und lange Torwartärmel fehlten der neuen Figur und sind jetzt auch im Match zu sehen.
- Die kleinen Galeriebilder bleiben gezeichnete Vorschauen (`thumbnail`), sie brauchen keine Grafikkarte.

## M und N. Ausrüstung

- `build_footballer.py <datei> <stufe> gear` baut 17 Teile, die sich je Spieler unterscheiden: Trikot lose oder eingesteckt (mit Hose und Bund),
  Stutzen hoch, tief oder übers Knie (jeweils mit passendem Beinstück), Unterziehshorts, vier Schuhteile und Schnürung, drei Torwarthandschuhe,
  Halswärmer, Ohrringe, Knöcheltape. Der Körper (`footballer-*.glb`) enthält nur noch, was alle gemeinsam haben.
- `gearPartsOf` in `figure-shape.ts` wählt die Teile aus `PlayerStyle`. Neon-Sohle, Schweißband und Feldspielerhandschuhe sind Farbe.
- Die Beine enden knapp innerhalb der Hose. Vorher blitzte beim Sprint Haut durch die Falte am Oberschenkel.
- Modelldaten zusammen 5,6 MB (Budget 6 MB). Angezogene Zufallsspieler: höchstens 29.000 / 10.500 / 3.800 Dreiecke je Stufe.
- Bildzeit (1600x900, Median): Spielkamera 8,4 ms, alle 22 im Nahmodell 9,8 ms.
- Ansehen: `node tools/pilot-viewer.mjs --gallery only=kit,boots`.

Noch nicht dargestellt: Oberschenkeltape, weibliche Körperbasis, Narben und Tattoos.

## D. Körper mit Gewicht

- **Körperform** (`collisions.ts`): Ellipse entlang der Schultern statt Kreis, 1,14 m Abstand Schulter an Schulter, 0,88 m Brust an Brust (vorher immer 1,05 m).
- **Balance** (`duel.ts`): Jeder Rempler lädt `football.sway` auf und klingt in unter einer Sekunde ab. Je nach Summe läuft der Spieler weiter,
  strauchelt oder stürzt (neue Aktion `fall`, 66 Ticks am Boden und beim Aufstehen, ohne Ball, Kopfball und Tackling). Statt eines Wurfs entscheiden
  Tempo, Physis, Müdigkeit, Haltung und ob der Spieler gerade auf einem Bein steht (Schuss, Tackling).
- **Schulterduell**: läuft über bis zu 42 Ticks (im Schnitt 16) statt in einem. Gewicht, Balance und Lenken in den Gegner schieben `push` nach +1 oder -1.
  Die KI geht jetzt von selbst hinein und braucht dabei einen Moment länger für ihren Pass. Von hinten bleibt es ein Foul.
- **Abschirmen**: Der Ball liegt auf der abgewandten Seite, im Stand dreht der Spieler dem Gegner den Rücken zu. Trifft der Fuß auf den Körper, kommt er
  nicht an den Ball. Der bisherige Abzug auf die Tacklingstärke ist entfallen; die Werte dafür verbreitern jetzt den Körper.
- **Luftduell**: Stellung zählt am meisten, dann der Absprung (Mensch: Schuss 2 bis 8 Ticks vor dem Ball), dann erst die Werte. Wer hinter dem Gegner steht,
  verliert Punkte. Der Unterlegene springt mit und landet unsicher; ein enges Duell macht den Kopfball ungenauer.
- **Bild**: Sturz nach vorn, hinten und zur Seite mit Aufstehen, Schräglage im Schulterduell. Szenen: `shoulder`, `shield`, `aerial`, `fall-*` in `scene-capture.mjs`.
- `tools/contact-check.ts` zählt Straucheln, Stürze, Schulterduelle und Kopfbälle und nimmt Werte aus `MATCH_TUNING` zum Ausprobieren an.
- Checkpoint bleibt Version 2, die neuen Felder sind optional.

| 500 Spiele | vorher | nachher |
|---|---|---|
| Tore | 2,60 | 2,60 |
| Gewonnene Tacklings | 1,66 | 1,41 |
| Fouls | 0,57 | 0,63 |
| Unentschieden / Heimsiege | 28,2 / 44,8 % | 30,0 / 46,8 % |
| Passquote | 68,3 % | 69,3 % |

Kontakte je KI-Spiel (40 Spiele): 9,4 Straucheln, 2,0 Stürze, 2,2 Schulterduelle. Rechenzeit wie vorher (im direkten Wechsel 670 bis 710 ms gegen 640 bis 700 ms).

Offen: ein sichtbarer Sturz nach einem Grätschenfoul (Schritt S).

## E. Ballführung und erster Kontakt

- **Annahme** (`reception.ts`): eine stufenlose Qualität aus Tempo, Höhe, Winkel, Druck und Technik. Über 0,9 bleibt der Ball am Fuß, darunter läuft er
  immer weiter weg (bis etwa 0,9 m), unter 0,64 geht er verloren. Je schlechter der Kontakt, desto mehr Tempo und Seitendrall behält der Ball.
- Rollende Bälle (unter 7 m/s) sind für jeden leicht. Harte Schüsse, die einen Verteidiger treffen, blockt jetzt der Körper; vorher lief der Ball nach
  einem missglückten Annahmeversuch durch ihn hindurch.
- **Führungsarten**: eng (Stellen-Taste) 0,35 m Abstand und 70 % Tempo, normal 0,6 m und 87 % des Lauftempos ohne Ball, Sprint über 1 m mit weiten Vorlagen.
  Aus langsamem Lauf heraus beschleunigt ein Sprint mit Ball 12 % stärker, damit sich der Tempowechsel lohnt.
- **Tricks** (`skill.ts`): mit Mod + Skill kommen Übersteiger, Roulette, Tunnel und Lupfer dazu; Schussfinte plus Stick zur Seite ist ein Haken.
  Ob ein Trick gelingt, wird nicht gewürfelt: Dribbling gegen Verteidigung, die Haltung des Verteidigers (Tabelle `FIT`), Abstand und wie oft er den Trick
  schon gesehen hat. Abwarten schlägt fast jede Finte, ist aber offen für den Tunnel; gegen eine Grätsche hilft der Lupfer.
- Die KI wählt ab 72 Dribbling den Trick, der zur Haltung passt. Sie nutzt vor allem Ballrolle, Vorlegen und Übersteiger; Roulette und Tunnel sind selten,
  den Lupfer spielt sie nicht.
- Werte zum Ausprobieren: `tools/contact-check.ts`. Szenen: `step-over`, `roulette`, `nutmeg`, `flick` in `scene-capture.mjs`.

| 500 Spiele | vorher | nachher |
|---|---|---|
| Tore | 2,60 | 2,97 |
| Gewonnene Tacklings | 1,41 | 2,61 |
| Fouls | 0,63 | 0,67 |
| Unentschieden / Heimsiege | 30,0 / 46,8 % | 26,6 / 47,0 % |
| Passquote | 69,3 % | 68,1 % |

Rechenzeit unverändert (im direkten Wechsel, schnellster Lauf: 605 bis 674 ms gegen 637 bis 739 ms). Der Grenzwert von 600 ms wird auf diesem Laptop weiter knapp verfehlt.

## F. Pässe und Abschluss

- **Passempfänger** (`choosePass` in `pass.ts`): Vorschau, gehaltene Wahl und der echte Pass fragen dieselbe reine Funktion. Wer beim Loslassen gezeigt wird, bekommt
  den Ball. Der gezeigte Mann bleibt mindestens 0,3 s, solange der Stick nicht klar gedreht wird, und behält etwas mehr Winkel und Weite. Ring mit vier Strichen und dunklem
  Rand, dazu Markierung auf der Minikarte und am Pfeil am Bildrand. Bei hohem Kontrast kräftiger, bei manueller Hilfe nichts.
- **Kraftkurven** (`pass.power`): Flachpass, scharfer Pass, Steilpass, Lupfer und hoher Steilpass haben je eigene Reichweite und Schärfe. Die Hilfe gleicht nur
  begrenzt aus (stark 18 m mehr oder 9 m weniger, ausgewogen 12 und 6, manuell nichts). Was darüber liegt, läuft weiter; ein orangefarbener Strich zeigt wie weit.
- **Haltung beim Schuss** (`strike.ts`): Tempo, Drehung zum Tor, starker Fuß, Lage und Springen des Balls ergeben einen Faktor von etwa 0,8 (gestellt) bis 2,4
  (Ball unter dem Körper). `shotPlan` nutzt ihn für den Schuss, die Entscheidung der KI und den Kegel. Ab 60 % Kraft streut es mehr, im Sprint deutlich mehr.
- **Sich stellen**: Wer aus dem Sprint bremst, holt den Ball mit der nächsten Berührung heran (`gatherVelocity`). Vorher lief er weg: 0 von 24 Schüssen, jetzt 24 von 24.
  Vor dem Tor und nach einem Trick legt er ihn neben den starken Fuß, Faktor dann 0,88 statt etwa 1,1.
- **Streukegel**: Vier von fünf Schüssen landen darin (gemessen 69 bis 88 %). Starke Hilfe zeigt ihn bis zum Tor, ausgewogene bis zur Hälfte, manuelle nicht. Die Kamera
  rückt beim Aufladen so weit, dass beide Pfosten im Bild sind. Ab 33 m vor dem Tor verblasst er.
- **Direktabnahme**: Schuss und alle Passarten gehen mit einer Berührung. Ein früher Pass wartet bis 0,9 s auf den Ball; ein Gegnerkontakt oder ein neuer Knopf löscht ihn.
  Am besten sind bis zu 8 Ticks vor dem Kontakt (Schuss aus 12 m: 49 % Tore, bei 27 Ticks 29 %).
- **Abgefälschte Schüsse** (`blockShot`): Körper und ausgestrecktes Bein lenken nach der Geometrie ab, ohne Zufall, auch Mitspieler (im Abseits: Freistoß). Ein Schuss aufs
  Tor zählt für den Schützen; Einblendung, Torruf und Schlüsselszenen nennen den Ablenkenden und die Vorlage. Ein Schuss vorbei wird zum Eigentor.
- **Abpraller**: Nach Parade, Pfosten und Block gehen je zwei Spieler sofort auf den Ball und dürfen direkt schießen. Wer beim Schuss im Abseits stand, bleibt weg.
  Hält der Torwart den Ball, machen die Angreifer Platz.
- **Alleingang**: Einem sprintenden Dribbler laufen die Männer entgegen, die vor ihm stehen, statt ihn zu jagen. Liegt der Ball frei vor ihm, greift die KI eher an (je Stufe,
  `tackle.exposed`; leicht unverändert). `npm run solo:check` spielt drei einfache Spielweisen und schlägt an, wenn eine Sprintart über 5 Tore je Spiel bringt.
- **Wucht** (`impact.ts`): drei Stufen für Ton, Kamera, Tornetz und Vibration, auch am Gamepad. Weniger Bewegung lässt einen kurzen, schwachen Impuls. Ohne Einfluss auf die Simulation.
- **Einstellungen**: „Passempfänger anzeigen“ und „Schussstreuung anzeigen“ in Optionen und Pausenmenü.
- **Abfangen**: Innenverteidiger fangen im Schnitt 0,58 statt 0,72 Bälle je Spiel ab (80 Spiele), das Team insgesamt etwas mehr. Ihr Entwicklungsziel dauert dadurch etwas länger.
- Tests: `passing-finishing.spec.ts`. Szenen: `pass-target`, `lob-target`, `cone-set`, `cone-hurried`, `cone-balanced`, `first-time`, `blocked`. Spielstand-Version bleibt 2,
  neue Felder sind optional; 60 Stände der alten Simulation laden.

| 500 Spiele | vor F | nach F |
|---|---|---|
| Tore | 2,97 | 2,65 |
| Schüsse je Team | 11,56 | 10,95 |
| Aufs Tor / Paraden | 11,24 / 8,27 | 9,55 / 6,90 |
| Schussentfernung | 20,0 m | 18,7 m |
| Fouls | 0,67 | 0,67 |
| Gewonnene Tacklings | 2,61 | 2,63 |
| Abseits | 2,76 | 3,04 |
| Unentschieden / Heimsiege | 26,6 / 47,0 % | 28,0 / 46,0 % |
| Passquote | 68,1 % | 68,0 % |

| Je Spielart (300 bis 400 Spiele) | Tore vorher / nachher | Fouls vorher / nachher |
|---|---|---|
| normal | 3,02 / 2,75 | 0,72 / 0,76 |
| schwer | 2,93 / 2,70 | 0,61 / 0,51 |
| leicht | 3,95 / 3,75 | 1,08 / 1,22 |
| starke Teams | 3,34 / 3,18 | 0,90 / 0,90 |
| Regen | 2,75 / 2,59 | 0,89 / 0,69 |
| Kleinfeld | 2,19 / 1,78 | 1,50 / 1,63 |

| `solo:check`, eigene Tore je Spiel (12 Spiele) | vorher | nachher |
|---|---|---|
| Sprint, Schuss aus 17 m, normal / schwer | 8,6 / 7,7 | 3,3 / 2,3 |
| Sprint, Schuss aus 26 m, normal / schwer | 8,9 / 7,2 | 2,5 / 1,9 |
| ruhiges Passspiel, normal / schwer | 1,4 / 2,0 | 2,3 / 2,3 |

Rechenzeit: viermal im Wechsel je 60 Spiele, 679 bis 1182 ms vorher und 830 bis 902 ms nachher; ein Unterschied ist darin nicht zu erkennen. Im Lauf über 500 Spiele
686 ms, der Grenzwert von 600 ms wird auf diesem Laptop weiter verfehlt.

- **Offen**: Der sprintende Alleingang wird jetzt etwa neunmal je Spiel gefoult (vorher dreimal). Leichte Spiele bleiben mit 3,75 Toren über dem Korridor, wie schon vorher;
  im Kleinfeld fallen weniger Tore. Tore nach Abfälschung bleiben selten (etwa eines in 100 KI-Spielen). Keine Vorschau bei Standards. Im Kleinfeld nimmt die KI keine
  Schüsse direkt. Auf dem Handy liegt das Kegelende knapp neben den Tasten. Nicht getestet: echtes Handy, echtes Gamepad, Firefox, Klang der Stufen.

## G. Verteidigen und Wechseln

- **Wechseln nach Zeit** (`football/switching.ts`): Taste und Automatik nehmen den Mann, der als Erster am Ball oder am Ballführer sein kann. Gerechnet wird mit
  Flugbahn, Laufweg, eigenem Tempo, Drehung, Gleichgewicht und Wartezeit nach Sturz oder Grätsche. Wer am Boden liegt, wird nie angeboten, der Torwart nur
  bei einem Ball im eigenen Strafraum, den er klar als Erster erreicht. Er handelt weiter von selbst, bis der Spieler ihn lenkt, und bei Schüssen immer. Mit dem Ball in
  den Händen bleibt er im Strafraum und spielt ihn nach 6 s ab.
- **Automatik**: Nach eigener Wahl hält sie beim Verteidigen 3 s still, beim Stellen und Tackeln immer. War sie einen Augenblick schneller als der Tastendruck
  (14 Ticks), bestätigt er den eben markierten Mann oder den, der gerade den Ball gewonnen hat; solange ist niemand markiert. Hat sie einen anderen genommen, bekommt der
  Druck den markierten. „Ruhig“ wechselt ab 1 s Vorsprung, „Automatisch“ ab 0,6 s und auch bei freien Bällen. Spielersperre und „Von Hand“ gelten wie bisher.
- **Wechselziele**: vier Bögen für den nächsten Mann, zwei Klammern für den übernächsten, auch an den Randmarken und auf der Minikarte. Der Druck nimmt genau den
  gezeigten Mann. Eine Marke springt erst um, wenn ein anderer 0,2 s lang der bessere ist. Abschaltbar („Wechselziele anzeigen“), kräftiger bei hohem Kontrast.
- **Stellen** (`actions/jockey.ts`): torseitig, Brust zum Ball, außen etwas weiter innen. Langsamer als Laufen, aber schneller im Richtungswechsel; der Stick bietet
  eine Seite an. Das Tackling daraus trifft einen Tick früher, zielt am Mann vorbei auf die Ballseite und kostet beim Fehlgriff weniger Zeit.
- **Zweiter Mann**: Trick-Taste halten schickt einen Mitspieler auf den Ballführer, von der Seite, die der erste offen lässt; mit Mod (Touch: nach oben wischen)
  schließt er den Raum 6 m dahinter. Geht der Ball auf die andere Seite, übernimmt, wer klar früher dort ist. Nach 4 s geht ihm die Luft aus; er trabt nur noch,
  bis die Taste gut 4 s frei war. Sein Platz ist solange offen.
- **Direkt wählen**: Am Touchscreen in Richtung des Mannes auf Wechsel wischen, mit derselben Funktion wie rechter Stick und T/G/V/B. Die Taste wartet dafür bis
  zu 120 ms, bei bewegtem Finger 260 ms. Mit Ball wählt Wischen niemanden. Hinweise, Steuerungsseite und Handbuch nennen es.
- **Tackling zu Grätsche**: Bis 14 Ticks nach dem Beginn wird aus dem Tackling noch eine Grätsche. Ein zweites Tackling braucht weiter 0,45 s.
- **KI**: Der erste Mann stellt einen Ballführer, der in vollem Lauf aufs Tor zukommt, statt das Bein hinzuhalten; wer im Kreis oder zurück
  läuft, wird angegriffen. Der zweite sichert in der eigenen Hälfte dahinter ab. An den Fersen eines Sprinters geht sie seltener in den Zweikampf. „Leicht“ stellt nicht. Keine besseren Werte.

| Messung | vorher | nachher |
|---|---|---|
| Tore, 500 KI-Spiele | 2,65 | 2,63 |
| Passquote | 68,0 % | 68,3 % |
| Fouls | 0,67 | 0,66 |
| Gewonnene Zweikämpfe | 2,63 | 2,56 |
| Schüsse je Team | 10,95 | 10,94 |
| Aufs Tor / Paraden | 9,55 / 6,90 | 9,66 / 7,03 |
| Unentschieden / Heimsiege | 28,0 / 46,0 % | 26,4 / 46,0 % |
| Abgefangene Bälle je Innenverteidiger (640 Spiele, gleiche Seeds) | 0,61 | 0,60 |
| Fouls am sprintenden Solisten, normal / schwer | 9,5 / 10,3 | 4,4 / 3,0 |
| Tore des Solisten, normal / schwer (Grenze 5) | 3,3 / 2,3 | 2,7 / 2,0 |

**Nachbesserung nach der Prüfung:**

- Der Torwart ließ sich mit dem Ball in den Händen über den ganzen Platz steuern oder hielt ihn endlos fest. Beides geht nicht mehr. Ein Druck auf ihn ohne Lenken kostete
  im selben Steilpass 99 Tore in 400 Versuchen, jetzt 72 (Computer allein 89).
- Wer nur im Kreis sprintete, behielt den Ball nach dem ersten Stand zu lange. `solo:check` misst das jetzt mit (`circle`, `zigzag`, Grenze 8 s im Mittel; der erste Stand reißt sie):

| Mittlere Zeit am Ball, normal / schwer (16 Spiele) | vor Schritt G | erster Stand | jetzt (12 Spiele) |
|---|---|---|---|
| Kreis | 5,2 / 5,6 s | 9,2 / 11,0 s | 5,8 / 5,0 s |
| Zickzack | 6,0 / 6,9 s | 6,7 / 7,9 s | 5,7 / 6,5 s |

- Dauernd gehaltener zweiter Mann: vorher in allen acht Vergleichen besser, im Mittel 0,4 Tore. Jetzt in sechs Vergleichen zu je 60 Spielen im Mittel kein Vorteil
  (Tordifferenz -0,6 bis +0,5, Streuung je Vergleich etwa 0,3).
- Die Hinweisleiste passt beim Verteidigen wieder in eine Zeile und deckt die Randmarken nicht mehr zu; die Wahl per Richtung steht auch im eigenen Drittel dort.

Die Grenze von 600 ms je Spiel war wieder nicht prüfbar: Auf dem belasteten Rechner braucht auch der alte Stand 1400 bis 3800 ms.

- Tests: `defending-switching.spec.ts`. Szenen: `switch-marks`, `switch-contrast`, `jockey`, `jockey-tackle`, `second-press`, `second-cover`, `keeper-own`. Spielstand-Version bleibt 2,
  neue Felder sind optional. `e2e/centre-back-development.spec.ts` braucht jetzt den Welt-Seed 101021.
- **Offen**: Am Rand der Passreichweite verschwindet der markierte Passempfänger gelegentlich kurz und kommt zurück (1,6-mal je 2,5 Minuten Spiel, vor diesem Schritt
  1,2-mal). Ein sehr langsamer Wisch auf Wechsel (Finger ruht erst über 120 ms) zählt weiter als Tippen. Bei vergrößerter Anzeige kann die Hinweisleiste zweizeilig werden.
  Nicht getestet: echtes Handy, echtes Gamepad.

- **Gleiche Simulation auf jedem System**: `Math.pow` und `**` rundeten unter Linux in der letzten Stelle anders als unter Windows; derselbe Startwert ergab dort ein anderes Spiel.
  Die Simulation nutzt jetzt `power` und `square` aus `util.ts`; `engine-golden.spec.ts` verbietet die Systemfunktionen.

## H. Torwart

- **Fünf Phasen** (`ai/keeper-body.ts`, Zustand `actor.keeper`): Stellung, gespannt, Absprung, Kontakt, Aufstehen. Er spannt an, sobald der Schütze ausholt. Wann er abspringt,
  folgt aus Reaktion, Stand und Laufrichtung; auf dem falschen Fuß dauert es am längsten. In der Luft ändert er nichts mehr, und bevor er wieder hält, muss er aufstehen:
  Der Abpraller ist eine Chance. Pfeift der Schiedsrichter, landet er erst.
- **Fangen, abwehren, lenken** (`ai/keeper.ts`): Erreichbarkeit im Kontakttick, Tempo, Höhe, Hand oder Fingerspitzen, Stand, Nässe und Werte entscheiden, kein einzelner Wurf mehr. Je Schuss
  fallen zwei Zufallswerte (Lesen, Hände). Mittige Schüsse hält er fest, harte wehrt er ab, hohe in den Winkel lenkt er vorbei, platzierte aus der Nähe sind drin.
- **Abpraller** gehen dahin, wo die Hand den Ball trifft: vom Tor weg, bei guten Torhütern weiter zur Seite. Bei Regen rutscht der Ball selten durch die Hände oder unter ihm durch; ein Kommentar sagt es an.
- **Selbst halten** (Optionen und Pausenmenü, „Torwart im Duell und beim Elfmeter“, Standard Automatisch): Steht ein Gegner allein vor dem Tor, übernimmt der Spieler. Steilpass-Taste
  rauslaufen, Stellen gespannt stehen, Schuss mit Richtung springen; von selbst springt er dann nicht. Beim Elfmeter gibt es einen sichtbaren Anlauf ungleicher Länge: Wer zu früh springt,
  verrät die Ecke. Im Elfmeterschießen Ecke wählen und im richtigen Moment drücken. Hinweise, Touch-Tasten und Handbuch nennen es.
- **Aufbau** (`actions/release.ts`): rollen (bis 17 m), werfen (36 m), abschlagen (62 m), je mit eigener Vorbereitung und Genauigkeit. Vorschau und Ausführung rechnen dasselbe. Ein Gegner direkt
  davor blockt den Abwurf nicht. Eine Taste, die schon bei der Parade gedrückt war, zählt nicht. Die KI sucht den freien Mann, lange Abstöße spielen nur Teams mit langen Bällen.
- **Kamera beim Elfmeter**: Tor, Torwart und Schütze sind im Bild; vorher war das Tor am Rand abgeschnitten.
- Behoben: Lief ein Ballführer diagonal, stand der Torwart 4 bis 5 m neben der Mitte.

| Messung, 500 KI-Spiele | vorher | nachher |
|---|---|---|
| Tore | 2,63 | 2,62 |
| Aufs Tor / Paraden | 9,68 / 7,05 | 8,63 / 6,01 |
| Schüsse je Team / xG | 10,97 / 3,31 | 10,18 / 3,15 |
| Passquote | 68,2 % | 68,3 % |
| Fouls / gewonnene Zweikämpfe | 0,66 / 2,56 | 0,70 / 2,46 |
| Unentschieden / Heimsiege | 26,4 / 46,4 % | 28,6 / 42,0 % |
| Tore des Solisten, normal / schwer, bester Weg (Grenze 5) | 2,9 / 2,0 | 3,3 / 2,8 |
| Kreis, Zickzack am Ball, normal (Grenze 8 s) | 5,8 / 5,7 s | 5,4 / 5,9 s |

Verwandlung genau platzierter Schüsse in Prozent, Torwart 75, Abstand von der Tormitte 0 / 1 / 2 / 2,7 / 3,3 m:

| Schuss | vorher | nachher |
|---|---|---|
| flach, 24 m/s, 6 m | 0 / 22 / 33 / 100 / 100 | 0 / 0 / 100 / 100 / 100 |
| flach, 11 m | 0 / 0 / 23 / 97 / 100 | 0 / 0 / 0 / 45 / 93 |
| flach, 16 m | 0 / 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 / 35 |
| halbhoch, 29 m/s, 11 m | 0 / 0 / 52 / 100 / 100 | 0 / 0 / 23 / 100 / 100 |
| halbhoch, 29 m/s, 16 m | 0 / 0 / 0 / 62 / 100 | 0 / 0 / 0 / 0 / 33 |
| hoch, 24 m/s, 11 m | 0 / 0 / 23 / 97 / 100 | 0 / 0 / 0 / 80 / 100 |
| mittig flach festgehalten, 11 bis 30 m | 25 bis 45 | 88 bis 100 |

Elfmeter der KI (300): 59 % Tore statt 47 %. Von Hand: Sprung beim Schuss auf gut Glück 61 %, gut 0,2 s zu früh 85 %, gar nicht 72 %.

- Tests: `goalkeeper.spec.ts` (alle Regeln), `shootout-panel.component.spec.ts`. Sechs alte Prüfungen galten dem alten Verhalten und wurden angepasst, die Referenz-Hashes erneuert.
  Szenen: `keeper-dive`, `keeper-roll`, `keeper-throw`, `keeper-punt`, `keeper-duel`, `keeper-penalty`. Spielstand-Version bleibt 2, neue Felder sind optional.
- **Offen**: Rund eine Parade und ein Schuss aufs Tor je Spiel weniger als vorher, weil mehr Bälle festgehalten werden und es weniger Nachschüsse gibt. Der Durchrutscher kam in 30 Regenspielen
  nicht vor (nur im Test). Beim Abstoß gibt es keine Vorschau. Die Grenze von 600 ms je Spiel riss auf diesem Rechner schon der alte Stand (1906 ms unter Last).
  Der geduldige Solist kassiert mehr Gegentore (normal 3,0 statt 1,75, schwer 3,7 statt 2,3; nur je 12 Spiele). Nicht getestet: echtes Handy, echtes Gamepad,
  ein ganzes Elfmeterschießen von Hand im Browser.

**Nachbesserung nach der Prüfung** (die Tabellen oben zeigen den ersten Stand, diese den jetzigen):

- **Elfmeter von Hand**: Wer früh ohne Richtung sprang, zog den Schützen in die Mitte und hielt fast alles. Jetzt bleibt er bis zum Schuss auf der Linie. Automatisch ist eine gewählte Ecke
  nicht mehr schlechter als keine Eingabe.
- **Sprung von Hand** ging immer 3,2 m weit und ließ nahe Bälle durch. Stimmt die Seite, geht er nach dem Schuss zum Ball; davor bleibt er ein Sprung auf gut Glück.
- **Übernahme im Duell** kommt früher, auch bei „Wechsel von Hand“. Marke und Hinweis kündigen sie an. Danach bekommt der Spieler wieder einen Verteidiger.
- **Platzierung**: Der Torwart liest Schüsse ungenauer, vor allem harte, angeschnittene und als schwächerer Mann. Fernschüsse neben den Pfosten gehen wieder rein, aus der Nähe hält er mehr.
- **Abwurf** erst, wenn er wieder steht. Einen selbst abgespielten Ball nimmt er nicht noch einmal auf, solange ihn kein anderer berührt hat. Im Liegen drückt er ihn an den Körper.
  Nach einem Pfiff fliegt er zu Ende und steht auf.
- **Elfmeterschießen**: Auf flachen Bildschirmen (667x375, 740x360) ist der Knopf ohne Scrollen zu sehen. Es zählt das Drücken, nicht das Loslassen; gehaltenes Enter springt nicht mehr
  sofort. Die Leertaste tat dort nichts, jetzt geht sie.
- **Handbuch**: eigener Eintrag „Selbst halten“, am Touchscreen mit den Namen der Tasten im Tor.
- **Tempo**: Schritt H hatte die Simulation um rund ein Viertel verlangsamt (57 auf 71 µs je Tick), weil `keeper` erst später an zwei der 22 Spieler kam. Das Feld ist jetzt von Anfang an da: 57 µs.
- **Herausforderung Elfmeter**: Mit dem festen Seed 70105 sprang der Torwart fünfmal falsch, bloßes Tippen gab Gold. Neuer Seed 70115. `e2e/platform.spec.ts` liest dort jetzt den
  Versuchszähler, weil der Zustand am Canvas nur jede Sekunde geschrieben wird.

| Messung, 500 KI-Spiele | vor Schritt H | erster Stand | jetzt |
|---|---|---|---|
| Tore | 2,63 | 2,62 | 2,94 |
| Aufs Tor / Paraden | 9,68 / 7,05 | 8,63 / 6,01 | 8,68 / 5,74 |
| Schüsse je Team / xG | 10,97 / 3,31 | 10,18 / 3,15 | 10,34 / 3,27 |
| Passquote | 68,2 % | 68,3 % | 68,5 % |
| Fouls / gewonnene Zweikämpfe | 0,66 / 2,56 | 0,70 / 2,46 | 0,70 / 2,63 |
| Unentschieden / Heimsiege | 26,4 / 46,4 % | 28,6 / 42,0 % | 26,8 / 46,0 % |
| Tore starker / schwacher Teams (240 / 120 Spiele, ±0,12) | 3,33 / 2,18 | 3,82 / 1,99 | 3,26 / 2,31 |
| Elfmeter gegen den Spieler, automatisch: keine Eingabe / Ecke (±2) | – | 63 / 68 % | 66 / 65 % |
| Von Hand: Ecke beim Schuss / gar nicht (±2) | – | 61 / 72 % | 53 / 72 % |
| Tore im Duell, automatisch / von Hand mit Reaktion (±3) | – | von Hand doppelt so viele | 27 / 29 %, schwer 21 / 25 % |
| Übernahmen je Spiel | – | 0,50 | 1,13 |
| Tore des Solisten, normal / schwer, bester Weg (Grenze 5) | 2,9 / 2,0 | 3,3 / 2,8 | 2,7 / 2,5 |
| Kreis, Zickzack am Ball, normal (Grenze 8 s) | 5,8 / 5,7 s | 5,4 / 5,9 s | 5,5 / 5,8 s |

Genau platzierte Schüsse, Prozent Tore wie oben (0,3 / 1 / 2 / 2,7 / 3,3 m): flach 11 m 0 / 0 / 18 / 29 / 58, flach 16 m 0 / 0 / 0 / 27 / 37, halbhoch 11 m 0 / 0 / 26 / 76 / 94,
halbhoch 16 m 0 / 0 / 13 / 35 / 32, hoch 11 m 0 / 0 / 26 / 37 / 88. Schüsse des Spielers aus 18 bis 20 m mit einem Verteidiger davor: 6 bis 10 %, dicht am Pfosten rund ein Viertel.

- **Offen**: Aufs Tor und Paraden bleiben unter dem Stand vor Schritt H (mehr gehaltene Bälle und Ecken, weniger Nachschüsse). Bei großem Klassenunterschied fallen 3,6 Tore statt 3,2 (120 Spiele).
  Steht der Schütze ganz allein, kommt der Torwart beim langen Ausholen fast 6 m heraus; Gewaltschüsse aus 18 bis 20 m treffen dann nur zu 1 bis 4 %. Ein Elfmeter ohne Zielen durch die Mitte
  trifft öfter (72 %) als in die Ecke (60 %), das war schon vorher so. Die Übernahme bleibt kurz, weil die KI schnell schießt. Beim Elfmeter von Hand bringt Reagieren weniger als Raten.
  Die 600 ms je Spiel sind auf diesem Rechner weiter nicht erreichbar (1178 ms). Nicht getestet: echtes Handy, echtes Gamepad.

## X (erster Teil). Hauptmenü

- **Aufbau** (`features/start`): eine Liste statt Kacheln, bedienbar mit Maus, Pfeiltasten und Gamepad. Rechts steht ein 3D-Fußballer im Flutlichtstadion
  und spielt zu jedem Menüpunkt eine Bewegung. Ohne Karriere ist es der beste Offensivspieler von Harbour Athletic, sonst der stärkste Feldspieler des Vereins.
- **Karriere anlegen** ist eine eigene Ansicht. Der Spieler trägt live das Trikot, das gerade entworfen wird (Heim, Auswärts, Tor). Escape führt zurück.
- **Route `/menu`** und ein Link in der Seitenleiste: Das Hauptmenü ist auch mit laufender Karriere erreichbar, „Karriere fortsetzen“ steht dann oben.
  Beim Start öffnet sich eine vorhandene Karriere weiterhin direkt. Eine neue ersetzt sie erst nach einem zweiten Klick.
- `menu-stage.ts` wird samt three.js nachgeladen, das Startpaket bleibt klein. Auf integrierter Grafik 30 Bilder pro Sekunde, bei reduzierter Bewegung ein Standbild,
  in verdeckten Tabs Pause.
- Die Kulisse ist eine unscharfe Aufnahme des eigenen Stadions (25 KB): `node tools/menu-backdrop.mjs` bei laufendem Entwicklungsserver.
- Schrift: Bahnschrift (in Windows enthalten), sonst Roboto Condensed oder Arial Narrow. Andere Systeme zeigen eine etwas andere Schmalschrift.
- Tests: `e2e/main-menu.spec.ts`. `assets/pixel/stadium-night.jpg` wird nicht mehr benutzt.

## X (zweiter Teil). Karriere-Seiten

- **Navigation** (`app-navigation.ts`): sieben Bereiche statt 15 Menüpunkten: Zentrale, Spieltag, Mannschaft, Transfers, Verein, Modi, Optionen.
  Unterseiten stehen als Reiter in der Kopfzeile, bis 1020 px Breite im ausklappbaren Menü. Alle bisherigen Adressen gelten weiter.
- **Grundlage** (`src/styles`): dieselben Farben und Schriften wie im Hauptmenü. Limette heißt nächster Schritt, Kreideweiß heißt ausgewählt, Gold heißt Geld.
  Pixelschrift, harte Schatten und durchgehende Großschreibung sind weg. `styles:check` verlangt jetzt mindestens 13 px, nur Match-HUD und Diagramme dürfen kleiner sein.
- **Zentrale**: das nächste Spiel als Bühne, daneben die offenen Aufgaben, darunter Mannschaft, Tabelle, Woche und Missionen.
- **Alle übrigen Seiten** samt Spielerakte und Handbuch umgestellt. Zahlen im Kader haben Beschriftungen, Attribute und Reisewege erscheinen auf Deutsch.
- **Dabei behobene alte Fehler**: Auswahllisten in Taktik und Match zeigten nicht den aktiven Wert, der Stern auf Legends-Karten verdeckte die Wertung,
  das Handbuch zeigte für die Taste W ein „E“, die Aktionsleiste der Taktik stand am Handy nicht fest.
- Nicht umgestellt: Match-HUD (Schritt Y), die Pixel-Porträts der Manager und die Pixel-Symbole in den Vereinswappen.
- Werkzeugprüfung: 18 Seiten bei 1440 und 390 px, fünf Seiten zusätzlich bei 1280, 1110, 1024, 844 und 768 px, ohne seitlichen Überlauf.

## Y. Match-Oberfläche, Touch, Barrierefreiheit

- **Im Spiel** bleiben Spielstand, Spielerkarte und Minikarte. Untere Leiste, Kopfzeile und Auto-Chip sind weg. `hud-layout.ts` verteilt die Plätze
  und hält Spielstand, Hinweise, Menüknopf und Touch-Tasten frei; Einlauf und Match füllen den ganzen Bildschirm.
- **Kontexthinweise** (`live/match-hints.ts`): die Tasten nennen, was sie in der jetzigen Lage tun, auch bei Standards. Abschaltbar.
- **Pausenmenü** (`live/match-pause-menu`): Taktik, Wechsel, Kamera, Anzeige, Ton, Statistik, dazu Steuerung, KI, Simulieren, Aufgeben.
  Mit Tastatur und Gamepad bedienbar; MENU (Knopf 9) pausiert immer, eine eigene Belegung dieses Knopfs greift im Match deshalb nicht.
- **Halbzeit und Bericht** (`broadcast/`): eine TV-Grafik mit Vergleich und Schlüsselszenen. Mehrere Schüsse aus einem Gewühl zählen als eine Szene.
- **Touch**: sechs Tasten, Weiteres über Wischen; Vibration (`haptics.service.ts`). Das volle Tastenfeld bleibt wählbar. Lupfer und Vollspannschuss gibt es
  nur dort.
- **Einstellungen** (`hud-prefs.ts`, Schlüssel `pitch-legends:hud:v1`): Größe der Anzeige, Platz der Minikarte, Teamfarben Blau/Orange, Kontrast,
  Schriftgröße bis 130 % (`text-scale.service.ts`), weniger Bewegung, Vibration. Gelten je Gerät, nicht je Karriere.
- **Dabei behobene Fehler**: Wer in der Halbzeit den Tab wechselte, konnte die zweite Hälfte nicht mehr spielen. Q im Torreplay öffnete danach von
  selbst die Taktik. Das Elfmeterbrett nannte einen Sieger, bevor geschossen war.
- **Offen**: Die Anzeige im Canvas kennt keine
  Kamera-Aussparung und keine verschobenen Touch-Tasten. Nicht getestet: echtes Handy, echtes Gamepad, Firefox, WebKit, ein ganzes Elfmeterschießen.

## Q, R, S. Animation

Abweichung vom Plan: Fußballbewegungen sind Schlüsselposen im Code (`animation/keyed-clip.ts`) statt in Blender geschlüsselte Clips. Die Kontaktmarke liegt
dadurch genau auf dem Kontakt-Tick, links und rechts wird gespiegelt, und es ist kein Download nötig. Die Simulation ist unverändert.

- **Aufbau**: `poseFootballer` ist in `src/app/features/match/animation/` nach Bereichen getrennt (Laufen, Ball, Körperkontakt, Torwart, Emotion).
- **Q Laufen** (`foot-planner.ts`): Der Standfuß bleibt an seinem Platz und rollt von der Ferse zum Zeh ab. Antritt, Abbremsen, Haken, seitwärts, rückwärts,
  Lauf mit Ball, müder Lauf, Stehen mit Gewichtswechsel.
- **R Ballaktionen** (`clips-ball.ts`): Pässe, Schüsse, Volleys, Kopfbälle, Annahme und Tricks mit Kontaktmarke; Varianten bei häufigen Aktionen.
- **S Körper und Torwart**: Grätsche am Ball, Sturz nach Richtung, Aufstehen über Hände und Knie, Hechten nach Höhe, Fangen, Fausten, Abwurf.
- **S Emotionen**: zwölf Jubel, Mannschaftsjubel, Enttäuschung, Reklamieren (`match-moods.ts`; wird nur gezeichnet, nie zurückgemeldet).
- **Gespiegelte Hälfte**: Neigung und ballnaher Fuß werden jetzt mitgespiegelt. Schüsse und Tricks behalten den starken Fuß.
- **Werkzeuge**: `node tools/pose-film.mjs` rendert Bildstreifen, `npm run motion:check` misst zwei KI-Spiele.

| Messung (zwei KI-Spiele) | vorher | nachher |
|---|---|---|
| Fußrutschen geradeaus, Median / P95 je Schritt | 16,7 / 38,5 cm | 0,4 / 2,7 cm |
| Fußrutschen beim Drehen im Lauf | 25,7 / 65,1 cm | 2,8 / 10,7 cm |
| Fußrutschen seitwärts | 37,7 / 78,3 cm | 4,6 / 10,8 cm |
| Gelenkdrehungen über 25° je Tick, je 1000 Posen | 47,9 | 18,0 |
| Rechenzeit je Pose (gleicher Lauf) | 16,7 µs | 31,4 µs |

- **Offen**: Seitwärts und beim Drehen auf der Stelle (5,8 / 23,5 cm) ist das Ziel von 3 cm verfehlt. Bei einzelnen Kontakten bleibt eine Lücke zum Ball, weil
  die Simulation ihn außer Reichweite trifft oder der Kontakt auf Tick 0 liegt (Kopfball, Abwurf). Schnelle Schienbeindrehungen bis 67° in einem Tick.

## S4. Leben am Spielfeldrand

- **Bank** (`animation/touchline.ts`): Die echten Ersatzspieler sitzen dort statt flacher Bilder, bis zu sieben je Team. Sie folgen dem Ball und reagieren auf
  Tore und Chancen. Der Trainer im Trainingsanzug geht, zeigt und verschränkt die Arme.
- **Aufwärmen** von Minute 11 bis 41 jeder Hälfte, ein bis drei je Team, mit Leibchen in einer Farbe, die keinem Trikot ähnelt.
- **Einwechslung**: Bei unterbrochenem Spiel zeigt die Kamera etwa 4,4 s lang das Abklatschen an der Linie, höchstens einmal je Unterbrechung und überspringbar.
  Bei laufendem Spiel wartet niemand; der Ausgewechselte geht zur Bank. Mit reduzierter Bewegung gibt es weder Kamerablick noch Aufwärmen.
- Nur Darstellung. Aus bei niedriger Qualität und Software-Rendering. Kosten: rund 0,6 bis 1,1 ms je Bild, 132 Draw-Calls in der Totale (Grenze 250).
- **Offen**: In einem Lauf fehlten einmal Name und Nummer auf einem Trikot; nicht wieder aufgetreten, Ursache unbekannt. Nicht geprüft: Verlängerung,
  echtes Handy, Überspringen mit dem Gamepad.

## O. Materialien und Detailstufen

Nur Darstellung. Keine neuen Modelldateien; Simulation und Golden-Hashes sind unverändert.

- **Oberflächen** (`footballer/surface-texture.ts`): eine im Code erzeugte Kachel (256 x 256) mit Poren, Strick und Ledernarbung, von drei Seiten nach der
  Ruhelage aufgelegt. Jedes Muster blendet nach seiner eigenen Feinheit aus: ganz weg, sobald ein Bildpunkt ein Drittel einer Masche (Pore, Narbe) deckt,
  das Relief früher als die Farbe. Sonst entstehen Ringe auf dem Stoff. Eine Masche ist 5,2 mm hoch, größer als echt. Schuhe und Torwarthandschuhe sind
  jetzt Leder, Ohrstecker nicht. Klassische Figuren (Handy, Software-Rendering) bekommen die Kachel nicht; das steht beim Anlegen des Materials fest, im
  Spiel wird nichts neu übersetzt. Die Kachel entsteht beim Laden der Figuren (rund 40 ms in Node auf diesem Rechner), nicht im ersten Bild.
- **Haut**: weiches, warmes Kantenlicht aus dem Licht, das auf die Haut fällt; das kalte Randlicht ist dort um 65 % schwächer. Dunkle Haut leuchtet nachts nicht.
- **Zeichen auf der Haut** (`footballer/skin-marks.ts`): Tape am Oberschenkel aus dem vorhandenen Merkmal, fünf eigene Tattoo-Motive (etwa jeder Sechste),
  Narben an Braue, Wange oder Knie (etwa jeder Zwölfte, nur in der nahen Stufe). Langarm, Unterzieher, hohe Stutzen und Hosen verdecken sie. Sie kommen aus
  eigenen Würfen: Kein bisheriges Merkmal ändert sich, gespeichert wird nichts. Bestehende Spieler können dadurch ein Tattoo oder eine Narbe zeigen.
- **Detailstufen** (`player-traces.ts`): eine Rechnung für Platz und Seitenlinie, mit echter Höhe in Gerätepixeln. Nah ab 240 (zurück unter 205), mittel ab 32
  (zurück unter 27); klassische Figuren 96/80 und 32/26. Mindestens 0,3 s je Stufe, außer bei einem Kameraschnitt. Im laufenden Spiel ist bei 1600 x 900
  niemand in der fernen Stufe. Integrierte Grafik zeichnet mit 0,75 der Auflösung: dort sind es bei 1366 x 768 5 % (alte Regel 3 %).
- **Rückendruck, Absicherung**: einmalige Warnung mit Zahlen, wenn kein Feld frei ist; doppeltes Freigeben schadet nicht; `printCells` in der Diagnose; jeder
  Punkt des Trikots kennt sein Feld.
- **Gelenke**: Erhobene Arme, Grätsche, Hechten und tiefe Kniebeuge aus der Nähe angesehen, kein sichtbarer Fehler, nichts geändert.
- **Werkzeuge**: `DEVICE_SCALE` in `tools/scene-capture.mjs`; Galerien `arms`, `marks`, `bends` im Pilot-Betrachter.

| Messung (1600 x 900) | vorher | nachher |
|---|---|---|
| Ganzes Spiel: Draw-Calls / Dreiecke | 86 / 311.596 | 86 / 311.596 |
| Alle nah: Draw-Calls / Dreiecke | 124 / 1.554.826 | 124 / 1.554.826 |
| Bildzeit im Wechsel gemessen, gleiche Stufen (Match / Nahaufnahme / alle nah) | 100 % | 101,4 / 100,9 / 101,7 % |
| Bildzeit beim Anstoß mit den neuen Schwellen (20 statt 1 Figur mittel) | 100 % | 101,3 % |
| Modelldaten | 5,56 MB | 5,56 MB (Grenze 6 MB, mit Test) |

- **Zur Bildzeit**: Auf dem Rechner liefen fremde Programme. Der letzte Einzellauf kam auf 13,7 ms (ganzes Spiel) und 22,2 ms (alle nah), ein
  Vergleich mit 6,0 und 8,1 ms ist damit nicht belastbar. Die Prozente sind Mediane aus 40 abwechselnden Paaren; die mittlere Hälfte streut um 5 bis 11 %,
  alt gegen alt wich um 2 % ab. Integrierte Grafik wurde nur über die Auflösung nachgestellt, ihre Bildzeit nicht gemessen.
- **Offen**: Die Ursache des einmal fehlenden Namens ist nicht bewiesen. Bildzeit auf ruhigem Rechner und die nahe Stufe bei hoher Pixeldichte in V nachmessen.
  Vierte Stufe: Entscheidung in V. Klassische Figuren zeigen keine Tattoos und Narben. Die Ränder von Handgelenk-Tape und Schweißband sind aus der Nähe
  weiterhin unscharf. Nicht getestet: echtes Handy, echter hochauflösender Bildschirm, andere Grafikkarten.

## T (erster Teil). Messwerkzeuge, stehender Ballführer, Passempfänger

- **`solo-check`**: Das Kleinfeld wird jetzt wirklich auf dem kleinen Platz gemessen; frühere Kleinfeldwerte des Solisten galten dem großen. Neu sind die Spielweisen
  `stand` (steht nur), `shield` (schirmt nur ab), dasselbe an der Seitenlinie (`line`, `lineShield`) und abschirmend in den Ecken (`corner`, `ownCorner`), ein weiter Kreis
  (`wide`), der längste Ballbesitz und der Anteil über 12 s. An Linie und Ecke zählt die Zeit erst ab der Ankunft. Eine Zelle kann das Pressing der Gegner nennen (`normal:low`).
  Grenzen auf normal, schwer und dem Kleinfeld: im Mittel 8 s; wer steht oder abschirmt, höchstens 1 % über 12 s und auf dem großen Platz nie über 30 s.
- **`balance-check`** mit `--difficulty`, `--small`, `--gap` und `--styles` (kombinierbar, `tools/balance-styles.ts`): misst beide Seiten getrennt und dauert auf 16 Kernen
  21 bis 41 s. Der normale Lauf über 500 Spiele behält Seeds und Ausgabe. Unbekannte Stufen, Stile und Werte brechen mit einer Meldung ab.

**Ausgangswerte vor der Änderung** (Vergleichsbasis für den zweiten Teil; je Zelle gemessene Seite / Gegner):

| Messung | leicht | normal | schwer | Klassenunterschied 20 | Kleinfeld |
|---|---|---|---|---|---|
| Spiele | 300 | 300 | 300 | 300 | 600 |
| Tore je Spiel | 3,36 | 2,93 | 2,80 | 3,95 | 2,34 |
| Tore je Seite | 0,87 / 2,49 | 1,58 / 1,35 | 1,52 / 1,28 | 3,35 / 0,60 | 1,17 / 1,17 |
| Punkte | 0,37 / 2,47 | 1,49 / 1,23 | 1,50 / 1,23 | 2,72 / 0,17 | 1,33 / 1,34 |
| Schüsse | 5,1 / 14,1 | 10,6 / 9,8 | 12,2 / 9,9 | 16,9 / 5,2 | 19,5 / 19,3 |
| Passquote (%) | 63,8 / 68,7 | 68,5 / 68,9 | 70,5 / 67,7 | 69,9 / 68,1 | 69,0 / 68,9 |
| Ballbesitz (%) | 50,9 / 49,1 | 49,0 / 51,0 | 49,7 / 50,3 | 58,7 / 41,3 | 50,4 / 49,6 |
| Passlänge (m) | 18,6 / 18,0 | 17,7 / 17,6 | 17,5 / 17,8 | 17,3 / 18,1 | 11,5 / 11,5 |
| Pässe je Ballbesitz | 3,3 / 2,9 | 3,5 / 3,6 | 3,6 / 3,6 | 3,7 / 3,2 | 4,3 / 4,2 |
| Ball vorn links, Mitte, rechts (%) | 21, 56, 22 / 24, 50, 26 | 21, 57, 21 / 22, 58, 20 | 21, 58, 21 / 21, 58, 20 | 22, 56, 22 / 20, 59, 21 | 18, 65, 17 / 17, 65, 18 |
| Angriffe über außen (%) | 17,0 / 21,2 | 17,1 / 17,7 | 16,1 / 17,2 | 16,6 / 13,4 | 42,0 / 41,8 |
| Flanken | 2,1 / 1,6 | 1,5 / 1,8 | 1,6 / 1,9 | 3,1 / 0,3 | 2,3 / 2,1 |
| Ballgewinne: Höhe (m) | 35,6 / 48,2 | 43,4 / 43,2 | 44,2 / 41,5 | 47,2 / 39,9 | 21,1 / 21,0 |
| … in der gegnerischen Hälfte (%) | 25,2 / 47,0 | 38,4 / 38,0 | 39,6 / 35,9 | 45,4 / 31,0 | 44,9 / 44,1 |
| Fouls | 0,43 / 0,69 | 0,38 / 0,35 | 0,33 / 0,29 | 0,47 / 0,42 | 0,91 / 0,88 |

| Stil gegen „ausgewogen“, je 240 Spiele | ausgewogen | Ballbesitz | Gegenpressing | Konter | tiefer Block |
|---|---|---|---|---|---|
| Tore | 1,59 / 1,36 | 1,12 / 1,55 | 1,98 / 0,48 | 1,03 / 1,98 | 1,02 / 2,10 |
| Punkte | 1,49 / 1,21 | 1,00 / 1,75 | 2,41 / 0,38 | 0,78 / 2,01 | 0,63 / 2,16 |
| Ballbesitz (%) | 48,9 | 66,1 | 39,8 | 41,6 | 55,3 |
| Passlänge (m) / Pässe je Ballbesitz | 17,7 / 3,5 | 15,6 / 4,3 | 16,1 / 3,5 | 19,8 / 3,3 | 18,0 / 4,1 |
| Ball vorn links / Mitte / rechts (%) | 21 / 58 / 21 | 28 / 43 / 28 | 20 / 59 / 20 | 21 / 57 / 22 | 16 / 69 / 16 |
| Angriffe über außen (%) / Flanken | 17,0 / 1,6 | 19,7 / 1,8 | 18,4 / 1,7 | 20,8 / 0,8 | 10,2 / 0,6 |
| Ballgewinne: Höhe (m) / in der gegnerischen Hälfte (%) | 43,5 / 38 | 41,5 / 35 | 49,5 / 45 | 41,4 / 34 | 36,5 / 26 |

Solist, je Zelle 12 Spiele: Tore · Ballbesitz im Mittel / längster (s) / Anteil über 12 s (%).

| Spielweise | normal | schwer | leicht | Kleinfeld |
|---|---|---|---|---|
| `run` | 1,9 · 2,9 / 15 / 0,5 | 0,7 · 3,2 / 17 / 0,9 | 9,1 · 5,2 / 16 / 11,4 | 5,3 · 0,8 / 6 / 0,0 |
| `far` | 1,5 · 2,7 / 16 / 0,7 | 1,4 · 2,8 / 16 / 1,2 | 5,2 · 4,6 / 24 / 7,6 | 4,4 · 0,9 / 130 / 0,2 |
| `patient` | 2,7 · 0,3 / 1 / 0,0 | 2,5 · 0,3 / 1 / 0,0 | 4,4 · 0,3 / 1 / 0,0 | 2,1 · 0,3 / 2 / 0,0 |
| `circle` | 0,1 · 5,5 / 140 / 7,8 | 0,0 · 4,8 / 96 / 7,5 | 0,1 · 44,1 / 186 / 54,3 | 0,8 · 2,0 / 171 / 0,6 |
| `wide` | 0,0 · 4,4 / 160 / 4,3 | 0,0 · 4,2 / 95 / 3,9 | 0,0 · 63,2 / 186 / 68,2 | 0,3 · 2,1 / 115 / 1,0 |
| `zigzag` | 0,4 · 5,8 / 39 / 16,4 | 0,5 · 6,3 / 47 / 17,8 | 0,9 · 5,7 / 50 / 13,0 | 0,7 · 1,2 / 14 / 0,1 |
| `stand` | 0,0 · 12,1 / 180 / 21,6 | 0,1 · 15,5 / 182 / 23,5 | 0,0 · 9,3 / 175 / 13,3 | 0,1 · 4,4 / 168 / 7,1 |
| `shield` | 2,4 · 2,6 / 14 / 0,4 | 1,9 · 2,7 / 14 / 0,3 | 5,1 · 2,7 / 19 / 0,4 | 4,2 · 1,9 / 70 / 0,6 |
| `line` | 0,1 · 18,3 / 178 / 23,3 | 0,0 · 14,7 / 178 / 25,2 | 0,1 · 13,4 / 138 / 22,6 | 0,0 · 4,6 / 134 / 8,3 |
| `lineShield` | 0,0 · 3,9 / 62 / 3,8 | 0,0 · 4,7 / 72 / 6,2 | 0,0 · 3,8 / 59 / 3,3 | 0,5 · 2,0 / 31 / 1,6 |
| `corner` | 0,0 · 3,9 / 148 / 3,1 | 0,2 · 4,9 / 147 / 5,1 | 0,3 · 3,2 / 83 / 3,7 | 0,4 · 4,3 / 146 / 5,7 |
| `ownCorner` | 0,0 · 4,9 / 167 / 6,1 | 0,0 · 3,9 / 82 / 3,2 | 0,0 · 4,4 / 131 / 4,4 | 0,1 · 2,9 / 134 / 2,3 |

**Warum niemand den stehenden Mann angriff** (12 Spiele je Zelle, normal; schwer ist gleich): Bei tiefem Pressing ist in 96 % der Zeit kein Gegner näher als 3 m, weil in der
Hälfte des Ballführers niemand herausrückt. Bei mittlerem und hohem Pressing steht fast immer jemand am Ball (93 bis 96 %) und versucht es 23- bis 27-mal je Minute, aber es ist
ein Stürmer: 57 bis 60 % geblockt, 2 % gewonnen, und ein weggespitzelter Ball liegt danach oft noch vor denselben Füßen. Wer abschirmt, wird von hinten getreten: 93 bis 95 %
dieser Zweikämpfe waren Fouls, rund 65 je Spiel.

- **Neue Regel** (`ai/settled.ts`, Feld `football.settled`, wahlfrei): Kommt jemand mit dem Ball 1,8 s (schwer), 2,5 s (normal) oder 7 s (leicht) nicht weiter als 12 m von seinem
  Platz weg, schickt der Gegner zwei Mann: einen guten Zweikämpfer, der um ihn herum vor den Ball geht, und den nächsten Mitspieler. Alle 1,5 s wird neu gewählt, ein guter
  Verteidiger darf dann von immer weiter her kommen. Die übrigen halten die Ordnung, solange er steht. In den Rücken eines stehenden Mannes tritt die KI kaum noch.
  Zweikampf, Reichweite und Tempo sind unverändert. Ausgenommen sind der Torwart mit dem Ball in der Hand und Standards; der vom Spieler gelenkte Mann wird nie geschickt.
- **An der Linie und in der Ecke** passt niemand zwischen Mann und Linie. Dort kommen die zwei von beiden Seiten an der Linie entlang, in der Ecke geht einer hin und der zweite
  hält Abstand. Hilft das nach 4,5 s nicht, grätscht einer; im eigenen Strafraum immer der, der näher am Ball ist. Alle Ziele liegen auf dem Teil des Platzes, den Spieler
  erreichen: Auf der Stelle läuft dort niemand mehr (gestellt an acht Stellen: 0 bis 4 % der Zeit in Reichweite).
- **Passempfänger** (`updatePassTarget`): Rutscht der gezeigte Mann knapp aus Winkel oder Reichweite und ist sonst niemand da, bleibt er 14 Ticks markiert und bekommt den Ball
  auch. Wer weiter weg, am Boden oder nicht mehr auf dem Platz ist, verschwindet sofort; beim Abwurf des Torwarts gilt das nicht. Zwei Fehler behoben: Die Marke setzte einen
  Tick aus, wenn der Ball angespitzelt wurde und am Fuß blieb, und ein neu gewählter Mann blieb bis zu 0,6 s stehen, egal wie weit er weg war.

Solist nach der Änderung, gleiche Zellen und Seeds:

| Spielweise | normal | schwer | leicht | Kleinfeld |
|---|---|---|---|---|
| `run` | 1,9 · 2,8 / 17 / 0,8 | 1,4 · 2,6 / 14 / 0,2 | 9,1 · 5,1 / 16 / 11,8 | 5,3 · 0,8 / 10 / 0,0 |
| `far` | 1,4 · 2,9 / 17 / 0,7 | 1,0 · 2,6 / 12 / 0,0 | 4,7 · 4,7 / 16 / 7,1 | 4,2 · 0,8 / 7 / 0,0 |
| `patient` | 2,7 · 0,3 / 2 / 0,0 | 2,9 · 0,3 / 1 / 0,0 | 3,8 · 0,3 / 1 / 0,0 | 3,1 · 0,3 / 3 / 0,0 |
| `circle` | 0,0 · 3,2 / 15 / 1,2 | 0,1 · 3,0 / 26 / 2,2 | 0,1 · 9,4 / 111 / 20,3 | 0,8 · 1,7 / 58 / 0,2 |
| `wide` | 0,0 · 4,5 / 59 / 5,2 | 0,0 · 3,6 / 49 / 2,7 | 0,0 · 59,5 / 186 / 65,7 | 0,5 · 2,0 / 115 / 1,2 |
| `zigzag` | 0,5 · 2,9 / 16 / 0,4 | 0,1 · 2,7 / 17 / 0,3 | 0,6 · 5,7 / 52 / 14,1 | 0,3 · 1,1 / 14 / 0,2 |
| `stand` | 0,0 · 2,3 / 12 / 0,0 | 0,0 · 2,3 / 11 / 0,0 | 0,0 · 3,3 / 17 / 3,5 | 0,0 · 1,7 / 10 / 0,0 |
| `shield` | 0,3 · 3,7 / 12 / 0,2 | 0,2 · 3,2 / 12 / 0,0 | 1,0 · 6,2 / 19 / 4,9 | 0,4 · 3,2 / 14 / 0,1 |
| `line` | 0,0 · 2,6 / 23 / 0,8 | 0,0 · 2,2 / 24 / 0,4 | 0,0 · 4,7 / 20 / 5,9 | 0,1 · 1,9 / 13 / 0,1 |
| `lineShield` | 0,0 · 3,3 / 17 / 0,2 | 0,0 · 2,8 / 12 / 0,1 | 0,0 · 5,7 / 23 / 6,2 | 0,1 · 2,8 / 11 / 0,0 |
| `corner` | 0,0 · 3,1 / 8 / 0,0 | 0,2 · 2,4 / 7 / 0,0 | 0,3 · 4,5 / 15 / 0,5 | 0,7 · 2,8 / 12 / 0,0 |
| `ownCorner` | 0,0 · 3,9 / 15 / 0,2 | 0,0 · 3,4 / 13 / 0,2 | 0,0 · 6,4 / 24 / 10,2 | 0,0 · 3,5 / 16 / 0,3 |

| Pressing der Gegner | `stand` vorher | `stand` nachher | `shield` vorher | `shield` nachher |
|---|---|---|---|---|
| normal, tief | 0,0 · 62,7 / 185 / 38,8 | 0,0 · 4,1 / 13 / 0,3 | 0,3 · 31,1 / 183 / 18,0 | 0,3 · 4,7 / 11 / 0,0 |
| normal, hoch | 0,0 · 10,7 / 190 / 16,6 | 0,0 · 2,3 / 16 / 0,1 | 2,7 · 2,4 / 13 / 0,1 | 0,1 · 3,5 / 13 / 0,3 |
| normal, Gegenpressing | 0,0 · 11,9 / 158 / 18,1 | 0,1 · 2,2 / 9 / 0,0 | 3,8 · 2,1 / 8 / 0,0 | 0,3 · 3,1 / 14 / 0,4 |
| schwer, tief | 0,0 · 78,7 / 184 / 50,0 | 0,0 · 3,6 / 11 / 0,0 | 0,7 · 28,0 / 185 / 15,5 | 0,0 · 4,0 / 14 / 0,3 |
| schwer, hoch | 0,0 · 15,8 / 178 / 23,3 | 0,0 · 2,1 / 13 / 0,2 | 2,8 · 2,4 / 12 / 0,0 | 0,1 · 3,2 / 10 / 0,0 |
| leicht, tief | 0,2 · 44,5 / 187 / 35,1 | 0,0 · 6,5 / 18 / 11,6 | 0,8 · 34,0 / 187 / 19,7 | 0,5 · 8,1 / 19 / 15,0 |

| Messung | vorher | nachher |
|---|---|---|
| Fouls am abschirmenden Solisten je Spiel, normal / schwer / Kleinfeld | 64,8 / 56,6 / 63,3 | 10,3 / 9,8 / 15,2 |
| 500 KI-Spiele: Tore / Passquote / Fouls | 2,94 / 68,5 % / 0,70 | 2,90 / 68,5 % / 0,65 |
| Aufs Tor / Paraden / gewonnene Zweikämpfe | 8,68 / 5,74 / 2,63 | 8,61 / 5,70 / 2,57 |
| Unentschieden / Heimsiege | 26,8 / 46,0 % | 27,0 / 44,6 % |
| Tore: leicht / schwer / Klassenunterschied / Kleinfeld | 3,36 / 2,80 / 3,95 / 2,34 | 3,44 / 2,90 / 3,94 / 2,33 |
| Tore je Stil (Reihenfolge wie oben) | 2,95 / 2,66 / 2,45 / 3,01 / 3,12 | 2,89 / 2,76 / 2,53 / 2,90 / 3,14 |
| Marke verschwindet und kommt binnen 0,5 s zurück (24 Seeds, drei Arten zu zielen) | 34 | 2 |

- **Referenz-Hashes**: alle 15 erneuert. Zwölf Spiele verlaufen ab einem Zeitpunkt anders. `auto-606`, `auto-rain` und `auto-small` zeigen denselben Spielverlauf, dort ändert
  nur das neue Feld den Hash. 36 Spielstände der alten Engine laden und spielen zweimal gleich zu Ende.
- **Rechenzeit**: kein Unterschied erkennbar. Fünfmal alte und neue Engine gleichzeitig, Prozessorzeit je Tick: 29,7 bis 37,9 µs gegen 31,0 bis 36,9 µs. Die Grenze von 600 ms je
  Spiel im `balance-check` wurde verfehlt (1688 ms) auf einem Rechner, der mit anderen Programmen belastet war; auch die alte Engine verfehlte sie hier.
- **Offen**:
  - „Keiner länger als 12 s“ ist knapp verfehlt. In einer zweiten Stichprobe (24 Spiele je Zelle, andere Seeds) dauern auf normal und schwer höchstens 0,4 % länger, einzelne aber bis
    15 s (auf der Stelle), 27 s (Seitenlinie), 10 s (vordere Ecke) und 17 s (eigene Ecke). Auf dem Kleinfeld waren es bis 16 s.
  - Ein **weiter Kreis** ist nicht gelöst: Wer mehr als 12 m weit herumkommt, setzt die Uhr zurück, und niemand wird geschickt. Im Sprint (`tick / 70`, 24 Spiele) dauern auf normal
    5,0 % über 12 s, der längste 171 s; im Trab (`tick / 90`) 13,8 %, der längste 152 s. Auf leicht hält `wide` im Mittel 59 s. Auf dem Kleinfeld gelten 5 m statt 12 m, dort
    rutscht auch der enge Kreis durch (längster 58 s). Teil 2.
  - Leicht: Der enge Kreis hält im Mittel 9 s, bei tiefem Pressing dauern Stehen und Abschirmen zu 12 bis 15 % über 12 s, und der Solist bleibt mit 9 Toren zu stark (Teil 2).
  - Wer sich ganz in die Ecke stellt und abschirmt, bekommt nach rund 7 s meist einen Freistoß. In der eigenen Ecke sind es auf normal 19 Fouls und 0,28 Platzverweise je Spiel (vorher 35 und 0,73; je 40 Spiele).
    Fliegen auf dem Kleinfeld alle Feldspieler einer Seite vom Platz, kann ihr niemand mehr den Ball nehmen; deshalb gilt dort keine Grenze für den längsten Ballbesitz.
  - Abschirmen bringt mehr Zeit als Stehen (3,7 gegen 2,3 s), aber keine Freistöße am laufenden Band mehr; dadurch erzielt so ein Solist 0,3 statt 2,4 Tore.
  - Nicht geprüft: wie es sich von Hand anfühlt, echtes Handy, echtes Gamepad.

## T (zweiter Teil). Schwierigkeit nur über Entscheidungen, faires „leicht“, Kreisläufer

- **Eine Streuung für alle**: Pässe der KI streuen auf jeder Stufe gleich (Faktor 0,30; vorher 0,54 / 0,30 / 0,24), ebenso der gezielte Punkt beim Schuss (0,20; vorher 0,34 / 0,20 /
  0,12). Gleicher Pass, gleicher Seed, gleiche Stelle: Das prüft jetzt `difficulty-decisions.spec.ts`.
- **„Leicht“ sieht weniger** (`T.ai.sight`): Der Ballführer sieht Mitspieler hinter sich erst nach bis zu 0,5 s, spielt auch durch einen zugestellten Passweg und nimmt den nur zu 80 %
  ernst, und er überschätzt Bälle nach vorn um ein Fünftel. Sieht er unter Druck niemanden, spielt er auf gut Glück nach vorn. In 35 % der Schüsse wählt er die falsche Ecke.
- **„Leicht“ verteidigt mit Ordnung**: Der Block (zusammenrücken, Länge, Abstand der Mittelfeldreihe) gilt auf jeder Stufe. Herausrücken, Passwege zustellen, Gegenpressing und
  Stellen fehlen weiter. Wer presst, läuft einem davonziehenden Mann jetzt nach wie auf den anderen Stufen, zielt aber nur alle 6 Ticks neu; der Torwart findet seinen Platz alle
  12 Ticks. Dafür schießt „leicht“ etwas früher (Schwelle 0,13 statt 0,16).
- **Wer nirgends hinkommt** (`ai/settled.ts`): Zusätzlich zur 12-m-Regel zählt, wie lange der Ballführer dem Tor nicht mehr um 3 m näher gekommen ist als je zuvor in diesem
  Ballbesitz: nach 3,3 s (schwer), 4 s (normal) oder 7 s (leicht) kommen die zwei Mann, egal wie groß der Kreis ist. Ein Pass setzt beide Uhren zurück, ebenso wer mit mindestens
  3,75 m/s aufs Tor zuläuft; dafür reicht gerader Trab. Im Lauf hingen die zwei nur an den Fersen; jetzt überholt ihn der erste und steht vor dem Ball, und beide gehen dort bei der
  ersten Gelegenheit hinein. Hat er den Ball nach neun weiteren Sekunden immer noch, grätscht auch im freien Feld einer, ob er steht oder läuft.
- **Ein weggespitzelter Ball ist weg** (`actions/tackle.ts`): Bisher hatte der Ballführer einen weggespitzelten oder geblockten Ball fast immer noch im selben Tick wieder am Fuß,
  und der Zweikampf zählte trotzdem als gewonnen (8 Spiele im Trab-Kreis auf normal: 451 weggespitzelte Bälle blieben bei ihm, 6 nicht). Jetzt kommt er 8 Ticks lang nicht an ihn heran, und
  wenn seine Beine im Weg sind, springt der Ball seitlich weg statt durch ihn hindurch. Gewonnen zählt ein Zweikampf erst, wenn ein anderer den Ball hat. Das gilt für alle, KI wie
  Spieler, auf jeder Stufe; Reichweite, Zeitpunkt und Qualität des Zweikampfs sind unverändert.
- **Text** in der Spielvorbereitung (deutsch und englisch) sagt jetzt, was die Stufe ändert: was der Gegner sieht und wie schnell und klug er entscheidet, nicht Attribute, Passgenauigkeit
  oder Ballphysik. Das Handbuch und die übrigen Menüs nennen nur die Namen der Stufen.

**Ursache der vielen Tore auf „leicht“** (300 Spiele, Stand nach dem ersten Teil): 2,56 der 3,44 Tore schießt die Seite auf „normal“, 0,88 die leichte. Der Block allein half nicht.
An einem Zwischenstand einzeln auf „normal“ gestellt (je 160 Spiele, Ausgangspunkt 2,65 Gegentore) wirkten am stärksten der Entscheidungstakt (2,12), das Bild beim Passen (2,26), der gesetzte Torwart (2,29)
und das Nachzielen beim Pressen (2,34). Beim Solisten `run` war es das Nachlaufen: 8,9 gegen 5,3 Tore.

| Gemessene Seite / Gegner auf „normal“, je 300 Spiele | leicht vorher | leicht nachher | schwer vorher | schwer nachher |
|---|---|---|---|---|
| Tore je Spiel | 3,44 | 2,97 | 2,90 | 2,85 |
| Tore je Seite | 0,88 / 2,56 | 0,74 / 2,23 | 1,57 / 1,33 | 1,63 / 1,22 |
| Punkte | 0,42 / 2,40 | 0,52 / 2,31 | 1,53 / 1,18 | 1,69 / 1,08 |
| Schüsse | 5,1 / 14,2 | 5,5 / 14,1 | 12,0 / 9,7 | 11,6 / 9,9 |
| Passquote (%) | 63,8 / 68,5 | 66,8 / 69,0 | 70,0 / 67,9 | 70,9 / 68,5 |

| Normal | vorher | nachher |
|---|---|---|
| 500 KI-Spiele: Tore / Passquote / Fouls | 2,90 / 68,5 % / 0,65 | 2,85 / 68,6 % / 0,59 |
| Aufs Tor / Paraden / gewonnene Zweikämpfe | 8,61 / 5,70 / 2,57 | 8,56 / 5,70 / 1,70 |
| Unentschieden / Heimsiege | 27,0 / 44,6 % | 28,2 / 46,0 % |
| Kleinfeld, 600 Spiele: Tore | 2,33 | 2,47 |

Die gewonnenen Zweikämpfe sinken, weil ein Ball, den der Ballführer gleich wiederhat, nicht mehr zählt.

Solist nach der Änderung, je Zelle 12 Spiele, gleiche Seeds wie oben: Tore · Ballbesitz im Mittel / längster (s) / Anteil über 12 s (%). `jog` und `jogTight` sind neu: weite und engere Kreise im Trab, ohne Sprint.

| Spielweise | normal | schwer | leicht | Kleinfeld |
|---|---|---|---|---|
| `run` | 2,1 · 2,6 / 14 / 0,5 | 0,8 · 2,7 / 16 / 1,3 | 5,3 · 2,9 / 16 / 1,0 | 4,1 · 0,8 / 6 / 0,0 |
| `far` | 1,8 · 2,6 / 16 / 0,5 | 1,1 · 2,6 / 13 / 0,5 | 4,5 · 2,7 / 16 / 0,5 | 4,3 · 0,8 / 6 / 0,0 |
| `patient` | 2,6 · 0,3 / 2 / 0,0 | 2,1 · 0,3 / 2 / 0,0 | 5,3 · 0,3 / 3 / 0,0 | 3,3 · 0,3 / 2 / 0,0 |
| `circle` | 0,0 · 2,6 / 15 / 0,3 | 0,0 · 2,6 / 11 / 0,0 | 0,3 · 3,6 / 24 / 1,3 | 0,5 · 1,6 / 14 / 0,4 |
| `wide` | 0,0 · 3,0 / 12 / 0,0 | 0,0 · 2,6 / 13 / 0,2 | 0,0 · 4,3 / 18 / 5,9 | 0,2 · 1,3 / 15 / 0,1 |
| `jog` | 0,2 · 3,1 / 14 / 1,3 | 0,0 · 3,0 / 11 / 0,0 | 0,3 · 5,6 / 23 / 15,2 | 0,3 · 1,6 / 15 / 0,1 |
| `jogTight` | 0,0 · 3,0 / 13 / 0,3 | 0,1 · 2,8 / 10 / 0,0 | 0,6 · 5,3 / 19 / 8,0 | 0,9 · 1,8 / 11 / 0,0 |
| `zigzag` | 0,3 · 2,2 / 11 / 0,0 | 0,2 · 2,0 / 11 / 0,0 | 1,3 · 4,0 / 42 / 5,9 | 0,9 · 1,0 / 10 / 0,0 |
| `stand` | 0,0 · 2,0 / 10 / 0,0 | 0,0 · 1,9 / 8 / 0,0 | 0,0 · 2,4 / 13 / 0,2 | 0,0 · 1,6 / 9 / 0,0 |
| `shield` | 0,1 · 3,5 / 11 / 0,0 | 0,2 · 3,0 / 12 / 0,1 | 1,3 · 5,5 / 15 / 2,7 | 0,8 · 2,9 / 11 / 0,0 |
| `line` | 0,0 · 1,9 / 7 / 0,0 | 0,0 · 1,8 / 8 / 0,0 | 0,0 · 3,1 / 12 / 0,0 | 0,3 · 1,5 / 9 / 0,0 |
| `lineShield` | 0,0 · 2,8 / 13 / 0,2 | 0,0 · 2,5 / 10 / 0,0 | 0,1 · 4,3 / 12 / 0,0 | 0,3 · 2,5 / 8 / 0,0 |
| `corner` | 0,0 · 2,7 / 7 / 0,0 | 0,0 · 2,5 / 7 / 0,0 | 0,1 · 3,9 / 12 / 0,0 | 0,0 · 2,4 / 8 / 0,0 |
| `ownCorner` | 0,0 · 2,9 / 7 / 0,0 | 0,0 · 2,8 / 9 / 0,0 | 0,0 · 4,6 / 13 / 0,5 | 0,0 · 2,9 / 9 / 0,0 |

Die Kreise in der größeren Stichprobe (40 Spiele je Zelle), Mittel / längster (s) / Anteil über 12 s (%); `run` erzielt dort auf leicht 4,8 Tore:

| | normal | schwer | leicht | Kleinfeld |
|---|---|---|---|---|
| `circle` | 2,7 / 15 / 0,1 | 2,6 / 11 / 0,0 | 3,6 / 24 / 1,1 | 1,5 / 20 / 0,2 |
| `wide` | 3,0 / 15 / 0,2 | 2,7 / 14 / 0,1 | 4,1 / 20 / 3,7 | 1,3 / 15 / 0,0 |
| `jog` | 3,2 / 17 / 1,1 | 2,9 / 14 / 0,1 | 5,9 / 27 / 15,5 | 1,6 / 15 / 0,2 |
| `jogTight` | 3,0 / 14 / 0,1 | 2,7 / 13 / 0,0 | 5,1 / 19 / 6,4 | 1,8 / 14 / 0,1 |

Zweite Stichprobe mit anderen Seeds (40 Spiele je Zelle, normal / schwer), Anteil über 12 s: `wide` 0,3 / 0,2 %, `jog` 0,9 / 0,3 %, ein sehr weiter Kreis im Sprint (`tick / 100`) 0,7 / 0,8 %,
im Trab (`tick / 120`) 2,6 / 0,7 %. Zählt man die Zeit weiter, bis wirklich ein anderer den Ball hat, sind es bei `wide` 0,6 / 0,5 %, bei `jog` 1,4 / 0,5 % und bei `tick / 120` 3,8 / 1,1 %.

- **`solo-check`** prüft jetzt auch die Kreise, im Sprint und im Trab (höchstens 2 % über 12 s bei 12 Spielen, Ziel ist 1 %), und „leicht“ (im Mittel 8 s, höchstens 6 Tore), beides
  ohne weitere Angaben. Alle Zellen bestehen.
- **Referenz-Hashes**: alle 15 erneuert, und alle 15 Spiele verlaufen anders als vorher: `auto-easy` und `auto-hard` fast von Anfang an, wegen der Streuung und der Entscheidungen, die
  übrigen ab dem ersten weggespitzelten oder geblockten Ball oder der ersten Stelle, an der die neue Regel greift (Tick 1917 bis 18026). 29 Spielstände von vorher, alle mitten in
  einem Kreis gespeichert (13 von `develop`, 16 vom Zwischenstand dieses Teils), laden und spielen zweimal gleich zu Ende.
- **Rechenzeit** (am Zwischenstand vor der Änderung am Zweikampf gemessen): in fünf Vergleichen, alte und neue Engine gleichzeitig, brauchte die neue 2 bis 7 % mehr
  Prozessorzeit je Tick (25,7 gegen 26,4 bis 40,6 gegen 41,6 µs). Der Rechner war belastet; die Grenze von 600 ms je Spiel im `balance-check` wurde damals verfehlt (1633 ms), im
  letzten Lauf mit 438 ms eingehalten.
- **Offen**:
  - Der weite Kreis im Trab verfehlt auf normal das Ziel von 1 % knapp (`jog` 0,9 bis 1,1 %), ein noch weiterer deutlicher (2,6 %). Einzelne Kreise dauern auf normal und schwer bis 31 s.
  - Auf leicht hält ein Kreis im Trab in 15 % der Fälle länger als 12 s, im Mittel aber unter 6 s.
  - Wer erst zurückgeht und dann angreift, bekommt auf normal und schwer Besuch von zwei Mann, bis er dem Tor näher ist als je zuvor in diesem Ballbesitz (gestellt: 0,7 bis 2,9 s lang, auch im
    Sprint nach vorn). Von einem halben Kreis ist das nicht zu unterscheiden. Dasselbe gilt für langsames Dribbeln unter 3,75 m/s.
  - Auf leicht hält `zigzag` noch in 6 bis 7 % der Fälle länger als 12 s; er kommt dabei dem Tor näher.
  - „Schwer“ und „normal“ wählen beide immer die offenere Ecke. Der Unterschied liegt im Takt, in der Schussschwelle, den Finten und der Bereitschaft zum Zweikampf.
  - Die Spielernoten und Statistiken in der Karriere sehen jetzt weniger gewonnene Zweikämpfe je Spiel (1,7 statt 2,6 für beide Seiten zusammen); Ziele oder Belohnungen wurden daran nicht angepasst.
  - Nicht geprüft: wie sich „leicht“ von Hand für Anfänger anfühlt, und der längere Hinweistext in der Spielvorbereitung wurde nicht im Browser angesehen.

## T (dritter Teil). Spielweisen, Stärken der Spieler und eine Abwehr, die sich die Seite merkt

- **Spielweisen** (`ai/style.ts`): Aus den vorhandenen Taktikreglern entsteht je Team ein kleines Profil, einmal berechnet und erst nach einer Änderung neu. Bei ausgewogener Taktik
  ist es genau neutral, auf dem Kleinfeld immer; auch die neuen Regeln für hohe und tiefe Linien gelten dort nicht. Es verschiebt nur, was die Spieler suchen, nie ihr Können.
  - Ballbesitz: kurze Pässe, Rück- und Querpässe auf freie Leute, Innenverteidiger bieten sich länger an. In Tornähe spielt es wie alle.
  - Konter: Nur in den 4 s nach dem Ballgewinn, und nur solange höchstens sieben Gegner hinter dem Ball sind, sprinten die Stürmer in die Tiefe und Bälle nach vorn zählen mehr. Vorher
    standen sie dauernd 8 m weiter vorn.
  - Gegenpressing: drei Mann am Ball in der gegnerischen Hälfte und kurz nach dem Ballverlust, in der eigenen nur noch zwei. Eine hohe Linie weicht zurück, wenn der Ball näher kommt.
  - Tiefer Block: 8 m kürzer, die Kette wartet 16 m vor dem Tor statt auf der Linie, ein Mann bleibt für den langen Ball vorn.
  - Flügelspiel: erkannt an „Breite: breit“ ohne kurzes Passspiel, stärker mit den Rollen Flügelspieler und Schienenspieler. Breite Außen, Überlaufen, frühere Flanken (nur wenn
    im Strafraum jemand frei ist, sonst läuft er weiter), vier Mann im Strafraum. Kein neues Feld im Spielstand.
  - `tactics.passing` zählt jetzt auch bei der Passwahl der KI; das unbenutzte `patience` in `carrier.ts` ist weg.
- **Stärken** (`ai/strengths.ts`): Was ein Spieler deutlich besser kann als seine übrigen Werte und als sein Team, bestimmt seine Entscheidungen mit. Dribbler laufen auf einen allein
  stehenden Verteidiger zu, Schnelle starten weiter vorn, Spielmacher sehen 10 m weiter, Torjäger schießen früher, Kopfballspieler ziehen Flanken an. Wer aus dem Team herausragt, wird
  etwas öfter gesucht (höchstens 0,0012 Torgefahr je Pass). Die Abstände beim Eins gegen eins schrumpfen mit dem Feld.
- **Gedächtnis für die Seite** (`ai/flank.ts`, `football.flankHeat`): Jeder Angriff ins letzte Drittel zählt einmal und zieht einen Wert zu seiner Seite, einer durch die Mitte halb so
  stark zur Null. Es entscheidet also der Anteil und nicht das Tempo der Angriffe. Die Zeit löscht nur langsam (nach 60 Spielminuten die Hälfte statt der geplanten rund zehn Minuten):
  Eine Seite kommt nur auf etwa zehn solche Angriffe je Spiel, sonst wäre jeder vor dem nächsten vergessen. „Schwer“ merkt es nach drei Angriffen in Folge, „normal“ nach vier, „leicht“
  nie. Ein Angriff über die andere Seite nimmt fast die Hälfte wieder weg.
  - Dann schieben alle, die weder pressen noch einen Mann decken, 2 bis 4 m zur Seite, der ferne Außenverteidiger halb so weit, und ein Mittelfeldspieler hilft dort. Das gilt nach dem
    Zustellen der Passwege, das vorher den größten Teil davon aufgehoben hat. Liegt der Ball auf der anderen Seite, gilt es nicht.
  - Der Spieler sieht es im laufenden Spiel als Einblendung („Gegner stellt um: Rechts wird es eng“), einmal je Seite und Halbzeit, dazu im Verlauf. Am PC deutsch und im Handyformat
    englisch im Browser angesehen.
  - Das Feld entsteht erst bei Bedarf, gilt in Angriffsrichtung (also auch nach der Pause) und wird mit jeder neuen Spielsituation geleert.
- **Gegnerbericht**: „Spielweise“ nennt jetzt den Stil und einen Satz, wie man dagegen spielt, statt „Mittel · Direct“ (deutsch und englisch). Die Ratschläge zu Breite und Tempo sind
  nachgerechnet (Tabelle unten); die erste Fassung riet gegen den Tiefen Block zur Breite und gegen Gegenpressing zu langen Bällen, beides kostete Punkte.
- **Eine Quelle für die Spielweisen** (`data/philosophies.ts`): Vereine, eigener Verein und die Vorlagen auf der Taktikseite haben dieselben Werte. Die alten Vorlagen lagen
  weit auseinander (Gegenpressing 2,27, Konter 0,65, Tiefer Block 0,62 Punkte gegen Ausgewogen). Taktiken in laufenden Karrieren bleiben unverändert; wer dort eine alte Vorlage außer
  „Ausgewogen“ nutzt, sieht jetzt „Individuell“.
- **Philosophie beim Karrierestart** gilt jetzt auch für den eigenen Verein, nur in neuen Karrieren. Seeds, Gegner, Kader und Spielplan bleiben gleich.

Je Stil gegen dasselbe Team mit ausgewogener Taktik. Vorher 240 Spiele (Stand nach Teil 2), nachher 480. Flügelspiel gab es vorher nicht als Messung.

| Stil | Punkte vorher → nachher | Tore je Spiel | Ballbesitz (%) | Passlänge (m) | Flanken | Angriffe außen (%) | Ballgewinne: m vom eigenen Tor |
|---|---|---|---|---|---|---|---|
| Ausgewogen | 1,45 → 1,45 | 2,86 → 2,85 | 49,9 → 50,2 | 17,6 → 18,1 | 1,4 → 1,0 | 18,6 → 16,4 | 43,4 → 42,8 |
| Ballbesitz | 1,05 → 1,07 | 2,78 → 2,56 | 66,4 → 72,0 | 15,6 → 15,1 | 1,9 → 1,4 | 21,2 → 18,6 | 41,3 → 39,9 |
| Gegenpressing | 2,31 → 1,72 | 2,41 → 3,06 | 39,4 → 41,9 | 16,1 → 17,2 | 1,6 → 1,9 | 17,7 → 17,3 | 49,6 → 45,9 |
| Konter | 0,78 → 1,05 | 2,93 → 2,36 | 40,8 → 37,5 | 19,8 → 21,5 | 0,8 → 0,8 | 20,5 → 22,1 | 41,4 → 41,9 |
| Tiefer Block | 0,63 → 1,06 | 3,03 → 2,62 | 55,6 → 54,2 | 18,0 → 19,0 | 0,3 → 0,3 | 10,1 → 10,3 | 36,4 → 37,3 |
| Flügelspiel | – → 1,02 | – → 2,19 | – → 54,5 | – → 19,4 | – → 2,5 | – → 38,5 | – → 42,0 |

| Messung | vorher | nachher |
|---|---|---|
| 500 KI-Spiele: Tore / Passquote / Fouls | 2,85 / 68,6 % / 0,59 | 2,85 / 67,5 % / 0,63 |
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

Wann sie es merkt, 32 Spiele je Fall mit einem geskripteten Spieler: Wer immer über rechts will (am Ende rund 53 % rechts, 10 % links), hört es auf „normal“ 8-mal und auf „schwer“ 16-mal; wer alle
25 s die Seite wechselt, 1-mal und 7-mal. Vorher gab es auf „normal“ zwischen beiden keinen Unterschied.

Gestellter Angreifer, der fast nur über rechts kommt (Kader 10 Punkte besser, je 600 Spiele): Anteil seiner Tore über die ferne Seite.

| Abwehr | normal | schwer |
|---|---|---|
| ohne Gedächtnis | 8,2 % (0,92 Tore) | 8,3 % (0,93 Tore) |
| mit Gedächtnis | 8,3 % (0,90) | 7,3 % (0,91) |
| dauernd voll verschoben | 10,4 % (0,99) | 10,0 % (0,97) |

- **`balance-check --styles`** misst auch das Flügelspiel und hat jetzt Grenzen für die Unterschiede, die Punkte (0,8 bis 2,0) und die Tore (2,1 bis 3,5). Die sind etwas weiter als
  das Ziel (0,9 bis 1,9 und 2,2 bis 3,4), weil 240 Spiele nur auf rund 0,1 genau sind. Alle Grenzen eingehalten.
- **Referenz-Hashes**: alle 15 erneuert, das Verhalten ändert sich mit Absicht (Stärken in jedem Spiel, Spielweisen bei Vereinen mit Philosophie, neues Feld). 24 Spielstände der alten
  Engine laden und spielen zweimal gleich zu Ende.
- **Rechenzeit**: plus 2,4 % Prozessorzeit je Tick im Mittel aus 12 Vergleichen, alte und neue Engine gleichzeitig. Einzelne Paare streuen von minus 1 bis plus 9 %.
- **Offen**:
  - **`solo-check` schlägt mit den üblichen 12 Spielen in einer Zeile an**: Kleinfeld, allein laufen und aus der Ferne schießen, 6,0 Tore bei einer Grenze von 5. Mit 500 Spielen sind es 5,20 und in
    der Engine vor diesem Schritt 5,17: Die Zeile liegt schon länger knapp über der Grenze, ob sie anschlägt, ist Zufall. Die Prüfung ist nicht geändert.
  - Die **Abseitsfalle** schlägt jede Spielweise und war schon vorher so: allein 2,32 Punkte gegen Ausgewogen, zusammen mit Gegenpressing 2,58 (je 240 Spiele). Die Vorlage setzt sie nicht mehr,
    ein Häkchen bringt sie zurück, und die Grenzen von `--styles` sehen das nicht. Sie braucht später ein echtes Risiko.
  - **„Eng“ ist gegen jede Spielweise besser** als die normale Breite (0,1 bis 0,2 Punkte), nicht nur dort, wo der Bericht es rät. Gegen Gegenpressing ist das nur mit 160 Spielen gemessen.
  - Die verschobene Abwehr macht die ferne Seite nicht zum offenen Tor. Selbst dauernd voll verschoben kommen von dort 10 statt 8 % der Tore, das liegt an der Grenze des Zufalls. Sie verhindert
    gegen den gestellten Angreifer aber auch keine messbare Zahl von Toren. KI-Angreifer sind selten so einseitig, dass sie anspringt (2 bis 5 % der Zeit beim gestellten). Gedacht ist sie für
    Menschen; das hat niemand gespielt.
  - Das Flügelspiel verfehlt mit 2,19 Toren das Ziel von 2,2 knapp. Das liegt an der Rolle „Flügelspieler“: Sie allein, ohne Breite, kam in einer früheren Messung auf 0,90 Punkte und 2,16 Tore.
  - Der Tiefe Block schwankt je Stichprobe zwischen 0,9 und 1,1 Punkten. Auf dem Kleinfeld ist er chancenlos (0,12 Punkte), das war schon vorher so.
  - Kein erzeugter Verein spielt breit; Flügelspiel gibt es vorerst nur, wenn der Spieler es einstellt.
  - Ergebnisse der anderen Liga und Pokalspiele ohne den eigenen Verein kennen weiter nur die Stärke, nicht die Spielweise.
  - Die KI sucht nicht gezielt die schwächere Seite des Gegners.
  - Ein Kommentar zu Breite und Konterschalter im Spiel hat keine Übersetzung (`match.width`, `match.counter`); das war schon vorher so.
  - Nicht geprüft: ob man die Spielweisen beim Spielen erkennt, und ob die Ratschläge auch mit dem Controller in der Hand helfen.

## T (vierter Teil). Balance: Torwarttiefe, Elfmeter, Kleinfeld, Abseitsfalle und Breite

- **Torwart gegen einen freien Mann** (`oneOnOneDepth` in `keeper-ai.ts`): Wer anläuft oder näher als 14 m ist, dem kommt er entgegen wie bisher. Gegen einen, der weiter weg steht oder
  trabt, bleibt er 2,5 m vor dem Tor statt 6 m, mit weichem Übergang (14 bis 17 m, 3 bis 5,5 m/s). Er sieht nur Abstand und Tempo, nie den Ladebalken.
- **Elfmeter** (`keeper.penaltyStay`): In 33 statt 20 % der Fälle bleibt er in der Mitte, im Spiel und im Elfmeterschießen gleich.
- **Kleinfeld** (`tuning.cage`): Ein kleines Tor zählt bei der Torgefahr jetzt wie ein großes aus größerer Entfernung (`xg.ts`). Bisher hielt die KI fast jede Stelle für eine gute Chance.
  Doppelpass, Steilpass, Schussart und Sprint rechnen mit dem Maß des Feldes, ein Pass kommt auch knapp an einem Gegner vorbei, und die KI nimmt Zuspiele direkt. Auf dem großen
  Feld ist jeder Faktor genau 1.
- **Abseitsfalle** (`tuning.trap`): Bisher stand die Abwehr immer 8 m hinter dem Ball, das machte das Spiel nur eng. Jetzt rückt sie 25 % des Weges dorthin auf und nur, solange der
  Ballführende gestört wird. Geht der Pass zu einem Mann an der Linie, steht sie 0,6 s still und reklamiert. Direkt nach Abstoß, Einwurf und Ecke nicht, da gibt es kein Abseits.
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

Eine einzige Einstellung gegen ihr ausgewogenes Doppel. Zwei gleiche Teams holen im Mittel 1,36 Punkte (das folgt aus 27 % Unentschieden); einzelne Stichproben der ausgewogenen
Seite liegen zwischen 1,33 und 1,43.

| Einstellung | Spiele | Punkte | Abseits der Gegner |
|---|---|---|---|
| Ausgewogen | 3.840 | 1,34 | 1,35 |
| Abseitsfalle (vorher 2,20, 240 Spiele) | 3.840 | 1,45 | 1,85 |
| Enge Breite (vorher 1,67, 240 Spiele) | 960 | 1,43 | 1,44 |
| Hohe Linie | 960 | 1,46 | 1,73 |
| Gegenpressing | 960 | 1,39 | 1,56 |
| Falle und eng / Falle und hohe Linie / Falle und Gegenpressing | je 960 | 1,56 / 1,55 / 1,61 | 2,05 / 2,29 / 2,14 |

Die Falle bringt damit rund 0,1 Punkte, das Ziel (höchstens 0,15) ist erreicht. Mit 30 % des Weges waren es 1,51 (1.920 Spiele), gegen 1,33 derselben Startwerte, also knapp darüber. Mit niedrigem Pressing bringt
sie nichts Messbares (1,04 mit und ohne, je 1.920 Spiele; eine kleinere Stichprobe mit 960 Spielen hatte 1,12 zu 0,99).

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
- **Referenz-Hashes**: 12 von 15 erneuert, das Verhalten ändert sich mit Absicht. Keiner davon spielt die Abseitsfalle. 24 Spielstände der alten Engine laden und spielen zweimal gleich zu Ende.
- **Rechenzeit**: plus 3 % Prozessorzeit je Tick im Mittel aus 12 Vergleichen, alte und neue Engine gleichzeitig (minus 0,3 bis plus 6 %).
- Tests: `balance-v5.spec.ts` (20), auch für die Torwarttiefe im laufenden Spiel und die Regeln des Kleinfelds; nimmt man eine dieser Regeln einzeln heraus, schlägt je ein Test an. Der
  Kleinfeld-Test in `balance-qa.spec.ts` spielt jetzt 12 statt 3 Spiele (Grenzen: 30 Schüsse, 63 % Passquote), mit dreien entschied der Zufall. Alle Unit-Tests, `solo-check` auf allen Feldern, die Grenzen von `--styles` und vier e2e-Dateien bestehen.
- **Offen**:
  - Der Preis der Falle ist vor allem, dass sie weniger bringt. Das Stillstehen selbst kostet gegen die KI messbar nichts, weil die ihre freien Läufe schlecht nutzt; gedacht ist es für Menschen.
  - Tiefer Block und Ballbesitz liegen mit 0,90 und 0,91 Punkten am unteren Rand des Ziels (0,9). Der Tiefe Block spielt eng und verliert dort etwas.
  - Die Aufgaben „Abschluss“ und „Freistöße“: Mit einfachen, immer gleichen Eingaben gibt es fast nie eine Medaille (höchstens 1 Tor von 8 und 1 von 5), vorher wie nachher. Die Torhüter
    dieser Startwerte haben 94 und 90. Der Startwert der Elfmeter bleibt, blindes Tippen ohne Zielen bringt 1 bis 2 von 5 Toren und kein Gold. Dribbel-Parcours und Passkombination sind
    nicht nachgespielt.
  - Bei echten Kadern (Schütze 67 bis 73, Torwart 78) treffen Gewaltschüsse weiter seltener: 7,2 % aus 18 m, 5,4 % aus 20 m.
  - Die Passquote auf dem Kleinfeld liegt mit 66 % nah an der unteren Grenze von 65 %. Einzelne Spiele liegen oft darunter.
  - Das Ziel gilt für eine einzelne Einstellung. Mehrere zusammen bringen mehr: Falle und Gegenpressing rund 0,25 Punkte über ausgewogen.
  - Nicht geprüft: wie sich all das mit Controller, Tastatur oder Touch anfühlt; das Aussehen der neuen Hinweise auf der Taktikseite; echte Bildzeiten.

## U1. Übungen: gemeinsame Grundlage, Tutorial und freies Training

### Grundlage

- **Szenarien** (`core/football/scenario.ts`): `setupScenario` räumt alles weg, was Spieler, Schuss oder Zweikampf hinterlassen haben (gehaltene Tasten, Erholung, ausgespielte Gegner,
  Abklingzeiten, Kontakt, Karten, Ausdauer, laufende Schüsse, Wiederholung). Derselbe Aufbau beginnt dadurch immer gleich. Spielstand, Statistik, Uhr und Zufall laufen weiter.
  Ecke, Einwurf und Abstoß sind als Beginn möglich; den genauen Punkt bestimmt die Regel, nicht der Aufbau.
- **Ohne Spielablauf**: Ein Szenario erreicht weder Halbzeit noch Abpfiff, zeigt keine Nachspielzeit und wechselt nicht aus. Der Spielstand zählt nicht als Führung oder Rückstand
  (`lead()`), also spielt nach vielen Toren niemand anders.
- **`DrillController`** (`core/football/drill.ts`): das gemeinsame Gerüst für Herausforderungen, Tutorial und Training. Medaillen und Bestwerte gibt es nur für echte Herausforderungen.
- **Controller**: Das Spiel nimmt den angeschlossenen Controller, egal an welcher Stelle der Browser ihn führt (bisher nur die erste). Menü und Steuerungsseite benutzen dieselbe Regel.
- **Laden der Grafik**: Wird ein Spiel beim Laden durch ein anderes ersetzt, bekommt das neue danach seine Grafik. Bisher blieb es ohne Bild.
- **„Abschluss“ und „Freistöße“**: Schütze und Torwart haben feste Stärken (82 und 56, 92 und 50), denn unter 300 Startwerten hatte kein Torwart weniger als 80. Bei den Freistößen
  lag es nicht nur am Torwart: 60 bis 70 % der Schüsse trafen die Mauer aus vier Mann, und darüber geht aus dieser Entfernung kein Ball. Sie hat jetzt zwei. Die Texte sagen, worauf es ankommt.
- Alle Herausforderungen laufen auf „normal“, unabhängig von der Karriere. Schwellen und Startwerte sind unverändert, gespeicherte Bestwerte gelten weiter.

Je 200 gespielte Durchgänge (`npm run challenge:check -- 200`): „blind“ drückt ohne Zielen, „überlegt“ zielt mit einfachen Mitteln, „gut“ nutzt Technik und Genauigkeit. Mittelwert und
Anteil mit mindestens Bronze / Silber / Gold in Prozent.

| Aufgabe | Können | vorher | nachher |
|---|---|---|---|
| Dribbel-Parcours (s) | blind | 10,0; 100 / 100 / 100 | 10,0; 100 / 100 / 100 |
| | überlegt | 15,1; 100 / 100 / 0 | 15,1; 100 / 100 / 0 |
| | gut | 9,4; 100 / 100 / 100 | 9,4; 100 / 100 / 100 |
| Passkombination | blind | 7,1; 81 / 11 / 0 | 7,1; 86 / 8 / 0 |
| | überlegt | 17,8; 100 / 100 / 88 | 17,6; 100 / 100 / 85 |
| | gut | 22,0; 100 / 100 / 99 | 22,3; 100 / 100 / 99 |
| Abschluss | blind | 0,00; 0 / 0 / 0 | 0,37; 1 / 0 / 0 |
| | überlegt | 0,08; 0 / 0 / 0 | 2,90; 61 / 12 / 1 |
| | gut | 0,23; 0 / 0 / 0 | 4,83; 98 / 56 / 12 |
| Freistöße | blind | 0,00; 0 / 0 / 0 | 0,17; 14 / 3 / 0 |
| | überlegt | 0,01; 2 / 0 / 0 | 1,01; 68 / 28 / 6 |
| | gut | 0,20; 20 / 0 / 0 | 1,28; 73 / 43 / 13 |
| Elfmeter | blind | 2,73; 66 / 13 / 0 | 2,75; 66 / 14 / 0 |
| | überlegt | 3,31; 77 / 44 / 13 | 3,31; 77 / 44 / 13 |
| | gut | 3,41; 85 / 44 / 14 | 3,42; 86 / 44 / 14 |

- **Referenz-Hashes** unverändert. Ausgewachsene Spiele benutzen keinen der neuen Zweige.
- Tests: `scenario.spec.ts` (17: zehn Minuten ohne Halbzeit, alle Standards für beide Seiten, 100 Wiederholungen ohne Rest, gleiche Eingaben gleicher Hash), `connected-gamepad.spec.ts`,
  dazu Ergänzungen in `game-modes.spec.ts` und `match.page.spec.ts`. Der e2e-Test für den Controller führt ihn jetzt an zweiter Stelle.
- **Offen**:
  - Der Dribbel-Parcours gibt Gold fürs Geradeauslaufen durch die Mitte, sie zählt bei jedem Hütchen als richtige Seite. Passkombination gibt überlegtem Spiel meist Gold. Beides war
    vorher so und blieb, damit die Bestwerte vergleichbar sind.
  - Bei der Passkombination steht ein Mitspieler von Anfang an im Abseits. Ein Pass zu ihm beendet den Versuch.
  - Die fünf Freistöße sind verschieden schwer: Vom zweiten und dritten Punkt trifft überlegtes Spiel in 5 bis 9 % der Fälle, von den Seiten in 35 %.
  - Nicht geprüft: echter Controller, echte Menschen auf den drei Stufen, echte Bildzeiten.

### Tutorial

- **Sechs Lektionen** (`core/football/tutorial.ts`, Seite `/tutorial`, Reiter unter „Modi“): Laufen und anhalten, Pass und Steilpass, Schuss, Dribbling und Trick, Verteidigen, Standard und
  Kopfball. Je zwei oder drei Schritte. Ein misslungener Versuch wird sofort neu aufgebaut, verlieren kann man nicht. Gegner immer auf „leicht“. Der Fortschritt liegt unter
  `pitch-legends:tutorial:v1`, getrennt von der Karriere.
- **Ein Satz je Schritt mit den eigenen Tasten** (`core/controls/action-names.ts`): `{Press:pass}` wird zu „Drücke J“, zum Knopf des Controllers oder zu „Tippe auf Pass“, bei Gesten zu
  „Wische auf Pass nach oben“. Umbelegte Tasten, Linkshänder und alle Knöpfe einzeln sind berücksichtigt. Wechselt das Eingabegerät, wechselt der Satz mit.
- **Im Spiel**: Das Feld unten in der Mitte (`live/lesson-panel.component.ts`) zeigt Schritt, Satz und Fortschritt. Von vorn geht es mit der Rücktaste, Steuerkreuz hoch oder dem Knopf im Feld.
  Das Pausenmenü bietet in Übungen weder Taktik und Wechsel noch „Rest simulieren“ und „Aufgeben“ an.
- **Markierungen** (`drill-markers.ts`): Hütchen, Kreis, Mann und Torecke statt nur Hütchen. Von mehreren Kreisen leuchtet der nächste.
- **Symbole** (`shared/icons.ts`, `app-icon`): eine Datei mit eigenen Pfaden. Navigation, Startseite und die Knöpfe im Spiel laufen schon darüber.
- Ein Szenario kann mit einem Ball in der Luft beginnen (`ball.flight`). Ein KI-Spieler ohne einen einzigen Mitspieler schießt den Ball nicht mehr ins Leere, sondern behält ihn. Beides kommt im
  normalen Spiel nicht vor.
- Die Anzeige der Herausforderungen steht jetzt unter dem Schild „Freistoß“ oder „Elfmeter“ und verdeckt es nicht mehr.

Je 60 geskriptete Anfänger, die ungenau tun, was der Satz sagt (`npm run lesson:check -- 60`). Reine Spielzeit in Sekunden, Median und längste. Alle 60 schaffen jede Lektion in jeder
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
- Tests: `tutorial.spec.ts` (jede Lektion in vier Einstellungen lösbar, Nichtstun reicht nie, gleiche Eingaben gleicher Hash, Fortschritt auch bei kaputtem Eintrag), `action-names.spec.ts`,
  `icon.component.spec.ts`, Ergänzungen in `match.page.spec.ts`. `e2e/tutorial.spec.ts` spielt die erste Lektion mit Tastatur und mit einem Controller an zweiter Stelle durch.
- **Offen**:
  - Ein bis zwei Minuten je Lektion sind für Menschen eine Schätzung: Die geskripteten Anfänger lesen nicht und brauchen 11 bis 27 Sekunden. Noch hat kein Mensch die Lektionen gespielt.
  - Ohne Zielhilfe trifft man die Torecke mit der Tastatur nur, wenn man sich vor die Ecke stellt, denn schräg heißt dort immer 45 Grad.
  - Auf kleinen Bildschirmen scheint die Rückennummer eines Mitspielers außerhalb des Bildes schwach durch das Feld mit dem Satz.
  - Im Hochformat steht wie überall „Gerät drehen“ vor dem Spiel.
  - Nicht geprüft: echter Controller, echtes Telefon, echte Bildzeiten.

### Freies Training und Einstiege

- **Freies Training** (`core/football/training.ts`, Seite `/free-training`, Reiter unter „Modi“): sieben Situationen (offenes Spiel, eins gegen eins, Abschluss, Flanke, Ecke, Freistoß,
  Elfmeter), 1 bis 10 eigene Feldspieler, 0 bis 10 Gegner, deren Stärke, mit oder ohne Torwart. Flanke und Ecke brauchen zwei eigene. Jede Situation merkt sich ihre Zahlen, alles liegt unter
  `pitch-legends:free-training:v1`. Die Zeichnung auf der Seite kommt aus demselben Aufbau wie das Spiel.
- **Nächster Versuch**: von selbst nach Tor, Parade, Ballverlust oder Aus, oder erst auf Knopfdruck. Im offenen Spiel beendet ein Ballverlust den Versuch nicht. Nach einem Tor geht es immer
  sofort weiter, ohne Jubel. Von Versuch zu Versuch wechselt die Seite oder die Stelle; ein abgebrochener Versuch beginnt genau wie zuvor.
- **Von vorn** mit Rücktaste, Steuerkreuz hoch (wenn nicht anders belegt), Knopf im Feld oder Pausenmenü. Spiel und Grafik bleiben dabei dieselben. Das Pausenmenü kann es jetzt auch im Tutorial.
- **Einstiege**: Kacheln auf der Modi-Seite, „Tutorial“ oben auf der Startseite neben „Steuerung“ (die Einträge des Hauptmenüs sind unverändert), ein Link in den ersten Schritten des Handbuchs
  (nicht während eines Spiels). Vor dem ersten Karrierespiel bietet eine Karte das Tutorial einmal an und führt danach zum Spiel zurück (`pitch-legends:tutorial-offer:v1`).
- Übungen rechnen immer mit den Maßen des großen Feldes. Sonst galten nach einem Spiel auf dem Kleinfeld dessen Maße: Die Zeichnung der Trainingsseite wäre falsch gewesen, und die Tests des
  Tutorials scheiterten je nach Reihenfolge.
- Nebenbei: Eine neue Seite beginnt oben statt so weit unten, wie die vorige gescrollt war. „Sofort spielen“ bringt nach einer Übung wieder ein Spiel statt der letzten Übung.

Tore je Versuch in Prozent, rund 240 bis 400 Versuche je Feld mit den geskripteten Spielern der Herausforderungen („überlegt“ / „gut“). Vorher gab es kein freies Training.

| Situation | leicht | normal | schwer |
|---|---|---|---|
| Abschluss, 1 gegen Torwart | 64 / 86 | 30 / 65 | 12 / 26 |
| Freistoß, Mauer aus zwei | 20 / 24 | 14 / 16 | 10 / 15 |
| Elfmeter | 81 / 84 | 77 / 81 | 75 / 81 |

- **Referenz-Hashes** unverändert, das Training greift nicht in die Engine ein.
- Tests: `training.spec.ts` (32: genaue Spielerzahl, Abstände, kein Abseits am Anfang, 100 Wiederholungen ohne Rest, zehn Minuten ohne Halbzeit, gleiche Eingaben gleicher Hash, nie eine
  Unterbrechung ab zehn Sekunden), Ergänzungen in `match.page.spec.ts`, `e2e/free-training.spec.ts` (5, einer mit Controller an zweiter Stelle).
- **Offen**:
  - Beim Elfmeter macht die Stärke kaum einen Unterschied, beim Freistoß wenig.
  - Bei Ecke, Freistoß und Elfmeter steht der Name kurz doppelt da: auf dem Schild der Regel und im Feld darunter.
  - Offenes Spiel, eins gegen eins, Flanke und Ecke sind nur auf Hänger geprüft, nicht auf ihre Schwierigkeit.
  - Nicht geprüft: echte Menschen, echter Controller, echtes Telefon, echte Bildzeiten.

## C1. Sauberer Grund: Absturz, freier Ball, Lektionen, Eingaben

### Was es jetzt gibt

- **Kein Absturz nach Rot.** Ist der letzte eigene Mann vom Platz, endet der Versuch mit „Rote Karte, Platzverweis“.
- **Freier Ball**: Wer einen Pass nicht abfängt, ist für diesen Ball nur gesperrt, solange der Pass fliegt (`T.reception`). Vorher galt das, bis jemand den Ball annahm, also standen Gegner
  daneben. Wer allein ist, geht aufs Tor statt in die leerste Ecke.
- **Eine Regel für alle 22**: Annahme und Streuung der Pässe haben dieselbe Grundlage für KI und Mensch, auch ein Gegner in der Nähe und ein vom Ball abgewandter Körper kosten alle gleich viel. Die
  Hilfe legt nur beim gesteuerten Mann etwas drauf.
- **Nur Männer**: Alle Personen kommen aus männlichen Namenslisten, eindeutig weibliche Namen alter Spielstände werden beim Laden ersetzt. Sechs Frisuren vergibt der Zufall nicht mehr.
- **Lektionen für echte Hände**: Markierte Männer stehen in Richtungen, die eine Tastatur kennt, und warten. Zwei Tasten zielen wie ein schräger Stick, die Richtung gilt nach dem Loslassen noch
  120 ms (in jedem Spiel). Jeder Fehlversuch nennt einen Grund, kein Schritt wartet ewig. Lektionen laufen nie ohne Zielhilfe.
- **Herausforderung „Abschluss“**: Nur Schüsse vor den Hütchen, 8 m vor dem Tor, und Abpraller danach zählen.
- **Eingaben**: Wer eine Taste hält, läuft nach Wiederholung und Pause weiter, ein gehaltener Schuss löst nichts aus. Das zuletzt benutzte Gerät bestimmt die Namen der Knöpfe. Nach Neuladen,
  Zurück und Vor ist die Übung wieder da (`drill-link.ts`). Ergebnis und neue Seite haben den Fokus, Rückmeldungen stehen in festen Bereichen für Vorleseprogramme.
- **Messwerkzeuge**: `goal-kinds.ts` (Tore nach Art), `duel-check.ts`, `red-card-check.ts`, in `solo-check` drei Spieler, die um den Torwart laufen, in `lesson-check` ungenaue Hände je Gerät.

### Bei der Abnahme gefunden und behoben

- **„Gerät drehen“**: Dahinter lief das Spiel weiter, in Herausforderungen auch die Uhr. Jetzt steht alles, bis das Telefon quer liegt.
- **Dribbel-Parcours ohne Tor**: Nach 60 s stand da „99 s, Neue Bestleistung!“. Jetzt „Die Zeit ist um“, und es wird nichts gespeichert. Null Tore sind auch beim ersten Mal keine Bestleistung mehr.
  Ergebnisse heißen „1 Tor“ statt „1 Tore“ und im Deutschen „15,2 s“ statt „15.2 s“.
- **Telefon quer**: Das Ergebnis einer Herausforderung war 402 px hoch bei 390 px Platz, jetzt 340. Meldungen über Erfolge lagen auf „Nochmal“ und im Spiel auf den Knöpfen und fingen Tipper ab; im
  Spiel stehen sie jetzt links oben und lassen Tipper durch, das Ergebnis rückt zur Seite.
- **Sprache**: Ohne Karriere war nach dem Neuladen alles wieder deutsch. Die letzte Wahl bleibt jetzt auf dem Gerät (`pitch-legends:locale:v1`).

### Bei der Prüfung gefunden und behoben

- **Erster Kontakt**: Gegnerdruck und Körperstellung zählten nur beim gesteuerten Mann. Jetzt zählen sie bei allen 22 (`T.reception.pressed`, `facing`, `turned`), die Grundlage blieb dabei gleich.
- **Zweikämpfe**: Die KI geht früher zum Ball (`T.tackle.readiness` 1,6), aber seltener durch den Mann (`behindCaution` 0,8 statt 1,1). `balance:check` hat jetzt Grenzen: 0,55 bis 0,9 Fouls, 1,2 bis 2,2
  gewonnene Tacklings. Der Stand vor der Prüfung (0,49; 0,86) fiele durch.
- **Alle vom Platz**: Fliegt der letzte Mann einer Seite, endet ein Spiel beim nächsten Stillstand mit dem Stand, den es hat („Spielabbruch“), statt ewig auf den Anstoß zu warten. Im Pokal entscheidet
  bei Gleichstand das Elfmeterschießen, das nur noch die anderen schießen können.
- **Pass-Lektion**: Zuerst zählt die Richtung, dann die Höhe, dann die Stärke. „Zu kurz“ heißt es nur, wenn der Ball wirklich im Feld liegen bleibt. Kommt er zum Passgeber zurück, endet der Versuch sofort.
- **Frauennamen in einem unterbrochenen Spiel**: Ereignisse und Signaturen eines alten Zwischenstands bekommen beim Fortsetzen die neuen Namen.
- **Test zum flackernden Passziel**: Er zählt je Minute statt je sechs Spiele und lässt nicht mehr zu als die alte Engine auf denselben Startwerten (12,8 je Minute, Grenze 12, jetzt 4,9; über 40 Spiele 8,7 und jetzt 5,2).

### Gemessen

| | vorher | nachher |
|---|---|---|
| Absturz, 1 gegen 1, ständig grätschen, je 40 Läufe (ohne Torwart an / aus, mit Torwart an / aus; an und aus: nächster Versuch von selbst) | 39 / 38 / 10 / 39 | 0 / 0 / 0 / 0 |
| Männer länger als 1 s neben einem freien flachen Ball, je Spiel | 4,07 | 0,03 |
| Pass-Lektion in 240 s geschafft, Tastatur / Controller / Touch | 0 / 0 / 0 % | 100 / 100 / 100 % |
| Schuss, Schritt 2, Anteil gelungener Versuche | 54 / 85 / 58 % | 100 / 94 / 93 % |
| Kopfball, Anteil gelungener Versuche | 22 / 15 / 20 % | 88 / 88 / 81 % |
| Kopfball, meiste Fehlversuche | 14 / 34 / 53 | 2 / 2 / 4 |
| „Abschluss“: hineinsprinten und aus 3 m antippen, Gold | 100 % | 0 % |
| 500 Spiele: Tore; Passquote; Fouls; gewonnene Tacklings | 2,83; 67,5 %; 0,63; 1,69 | 2,64; 68,6 %; 0,74; 1,56 |
| Unentschieden; Heimsiege | 25; 47,2 % | 25,4; 49,6 % |
| Fünf gegen fünf, ständig grätschen, Torwart selbst gesteuert, 60 Spiele zu 2 x 6 min: alle vom Platz; davon nie zu Ende | vor der Prüfung 30; 29 | 38; 0 |

- **Im Browser gespielt** (Chrome ohne Fenster, echte Tasten und Berührungen, nachgebildeter Controller, gespielt von ungenauen Skripten): alle sechs Lektionen nacheinander mit Tastatur, Controller, Touch
  844 x 390 und Touch im Hochformat (390 x 844, dann gedreht), je Deutsch und Englisch: 48 von 48 geschafft, 10 bis 33 s je Lektion, keine Fehlermeldung; am Ende zwei weitere Durchgänge, der zäheste mit 48 s im Dribbling. Dazu die fünf Herausforderungen und die sieben
  Situationen des freien Trainings, nicht jede in jeder Verbindung von Gerät und Sprache. Pause, Wiederholen, Neuladen, Zurück und Vor mit Tastatur, Controller und Touch, umbelegte Tasten und Knöpfe.
  Gezeichnet wurde auf dem Prozessor mit gedehnter Zeit: ein Bild je Simulationsschritt.
- **Tests**: 1.587 Unit-Tests in 136 Dateien, Typen, Stile, Texte, Format. `lesson:check` 60 von 60 in jeder Lektion, genau und mit ungenauen Händen; `challenge:check`; `solo:check`. 20 e2e-Tests
  in fünf Dateien nach den letzten Änderungen, davor 48 in 15 Dateien.
- **Referenz-Hashes** mit Absicht erneuert: freier Ball und gemeinsame Grundlage (`007dc80`), Namen in den Ereignissen (`5803e10`, Spielverlauf in 40 Spielen gleich). Ein drittes Mal nach der Prüfung, für
  gleichen Druck auf alle und mehr Zweikämpfe.

### Offen

- **Kamera und Zeichen im Bild** (Befunde 3, 6, 11, 12, 14) kommen mit C2.
- **Flügelspiel und Konter** bringen wenig Tore: 2,09 je Spiel in je 1.000 Spielen, die Grenze in `--styles` ist 2,1. Vor der Prüfung waren es 1,98 und 2,11. Der Lauf mit 240 Spielen ist deshalb mal grün,
  mal rot, zuletzt rot (Flügelspiel 2,05). Für C4.
- **Führen und sich dann vom Platz stellen lassen** ist bei einem Abbruch ein Sieg. Im Schnellspiel ohne Folgen, für ein Kleinfeld mit Belohnung müsste es gewertet werden.
- **Torwart**: Wer vorspielt und ihn umläuft, schießt auf „leicht“ rund 10 Tore je Spiel. Für C3.
- **Dribbling, Schritt 3** gelingt nur in 46 bis 57 % der Versuche, im schlechtesten Fall nach 13 Fehlversuchen.
- Ein KI-Mann ohne Mitspieler, den man nur schiebt und nie angreift, hält den Ball noch bis zu 50 s.
- `balance:check` endet rot, aber nur an der Rechenzeit: 718 bis 983 ms je Spiel statt höchstens 600, während Blender lief. Ohne diese Last waren es 394 bis 525 ms. Auf ruhigem Rechner wiederholen.
- Der Dribbel-Parcours gibt weiter Gold fürs Geradeauslaufen durch die Mitte.
- Schnelles Spiel, Legenden und Studio werden nach dem Neuladen weiter zum Übungsspiel.
- Nicht geprüft: echte Menschen, Controller, Telefone und Vorleseprogramme, Firefox und WebKit, der volle e2e-Lauf, echte Bildzeiten, ein echter alter Spielstand.

## R6. Geschichte: Schulmannschaften

Plan mit Begründung: `docs/PITCH_LEGENDS_4_0_GESCHICHTE_PLAN.md`. Eigener Modus unter `/modes/story`, Kachel „Endstation“ bei den Spielmodi. Die Karriere und alte Spielstände bleiben, wie sie sind.

### Was es jetzt gibt

- **Rahmen**: Ein Schuljahr hat vier Turniere (Herbst, Winter in der Halle, Frühling, Sommer). Dazwischen wählt man Wege mit Stationen. Wer verliert, ist aus dem Turnier, nie aus der Geschichte. Nach fünf
  Jahren kommt eines von sieben Enden, danach geht es endlos weiter, jedes Jahr mit zwei neuen Hausregeln. Aufstieg: Bezirk, Stadt, Region, Land.
- **Leute**: alle volljährig (Abendklassen, Berufskolleg). Feste Stammbesetzung, ein früherer Torwart der eigenen Schule als Gegenüber, 261 geschriebene Szenen auf Deutsch und Englisch, Versprechen mit Frist, Freundschaften, die als Duos im Spiel wirken.
- **Baukästen**: `core/schoolworld` erzeugt aus einem Wort (zum Beispiel `KRAN-KREIDE-07`) Schulen, Bezirke, Turniere, Neuzugänge und Gegner. Gleiches Wort, gleiche Welt.
- **Karten als reine Daten**: Bezirk, Stadt, Region und Land. Gleiches Wort, gleiche Karte in jedem Browser (`core/schoolworld/exact.ts` rechnet Winkel selbst).
- **Angepfiffen ist angepfiffen**: Wer ein Spiel verlässt, findet eine Frage mit zwei ehrlichen Antworten: weiterspielen, wo es stand, oder 0:3.
- **Regeln statt Prozente**: 16 von 27 Fundsachen und die Bauten ändern Regeln (Wetter wählen, ein verlorenes Turnierspiel wiederholen, Sonderregel bestimmen, Ziegel gegen Fundsachen tauschen). Freistunden machen die anderen stärker. Im
  Sommer geht jemand, mit Abschied und Geschenk.
- **Spiele** laufen auf der vorhandenen Engine. Tore, späte Siege, verschossene Elfmeter, Karten und Paraden des Rivalen kommen in die Geschichte zurück. Zufall kommt aus eigenen Strömen.
- **Für die Karriere** gibt es einen Gegner für jeden Verein, persönliche Rivalen und drei kurze Geschichten, siehe „R6. Menschen und Rivalen in der Karriere“.

### Gemessen

- **1.000 Welten**: keine doppelten Namen, Widersprüche, kaputten Sätze oder Frauennamen; 1.009 verschiedene erzeugte Schulnamen. 1.000 Welten mal drei Karten (Stadt, Region, Land) ohne Fehler.
- **240 Geschichten mit fünf Jahren** (geschätzte Ergebnisse, von sehr schwach bis gut): kein Hänger, alle sieben Enden kommen vor. „Immer da gewesen“ kam nur, wenn wirklich kein Turnierspiel gewonnen war.
- **35 Geschichten mit sieben Jahren auf der echten Engine** (3.559 Spiele, davon 2.726 in Turnieren, Rechner gegen Rechner, Engine vom Stand `032becf`): Siegquote im Turnier 39, 56, 56, 55 und 54 % in Jahr 1 bis 5, danach 44 und
  42 %. Herbst gegen Schulen, die man hinter sich hat: 59, 78, 79, 83, 77, 71 und 66 %. Sommer: 18 % im ersten Jahr, später 38 bis 51 %.
- **Fünf gegen fünf**: Vorher entschied die Spielweise des Gegners zwischen 14 und 94 % Siegen, jetzt liegen alle zwischen 41 und 67 %.
- **Paare von Fundsachen**: Regenjacken bei Regen +0,48 ± 0,31 Tore (180 Spielpaare), Projektorlampe bei Flutlicht +0,64 ± 0,20 (400 Spielpaare). Wetterhahn und Sicherung sorgen für Regen und Flutlicht. Ein Zuschlag obendrauf war nicht nachweisbar und ist entfernt.
- **Wiederholungen**: im fünften Jahr 11,7 von 29 Szenen schon einmal gehört, keine öfter als fünfmal (vorher 15 von 28 und bis zu 19-mal).
- **Gegenprobe der Tests**: 57 absichtlich kaputte Regeln, jede macht einen Test rot.
- **Im Browser**: das ganze erste Jahr und das halbe zweite mit Tastatur auf Deutsch (1366 x 768) und mit Berührung auf Englisch (390 x 844), ohne Fehler. Dort wurden die Ergebnisse berechnet. Ein Spiel wurde
  über beide Halbzeiten mit der Tastatur gespielt. `e2e/story.spec.ts` prüft beide Sprachen in sechs Fenstergrößen.

### Offen

- Hauptbildschirm und Karten: das Klassenzimmer ist gewählt und entsteht.
- Karriere-Teile und Titel-Eintrag müssen noch angeschlossen werden.
- Zwischenstand eines verlassenen Spiels: braucht einen kleinen Patch an der Spielseite. Ohne ihn darf man einmal von vorn anpfeifen.
- Die Zahlen oben müssen neu gemessen werden, sobald die Torwartduelle in der Engine fertig sind.
- Nicht geprüft: echte Menschen, Controller, echte Telefone, Vorleseprogramme, Firefox und WebKit.

## B2/M2. Titel, Vereinsgründung, Rahmen und Zentrale

### Was es jetzt gibt

- **Titel**: der gemalte Spielertunnel mit eigenem Hoch- und Querformat (`features/start`). Die Männer tragen das Trikot des eigenen Vereins mit Muster, Hose und Stutzen, ohne Karriere das Trikot des Hauses. Der Joker hält den
  Ball wirklich in der Luft und schießt ihn höher, wenn man etwas auswählt. Im ruhigen Modus liegt der Ball auf dem Schuh. Eine Zeile unter der Liste erklärt den gewählten Eintrag.
- **Gründung**: ein Klemmbrett neben dem Tunnel. Farben, Wappen und Trikots sieht man sofort an der Mannschaft. Der große Knopf steht fest unter dem Formular und verdeckt nichts. Nach dem Start geht man durch das Tor in die
  Zentrale, auch bei der allerersten Karriere.
- **Rahmen**: Spinde als Menü, auf dem Handy als Schrank hinter dem Burger. Seiten, die noch nicht umgebaut sind, hängen als Tafel an der Wand und haben dort die neue Leseschrift. Sie zeigen keine zweite Überschrift, und hat eine
  Seite einen eigenen Hauptknopf, hängt „Spielen“ nur als Klebeband daneben.
- **Wappen, Trikots und Trainerfoto** sind überall glatt gezeichnet statt in Pixeln (`club-crest`, `mini-kit`, `manager-portrait`).
- **Werkzeuge**: `pack-title.mjs`, `pack-jersey.mjs` und `clear-lockers.mjs` in `tools/menu-kit`. `kit:check` zählt jetzt auch Links ohne Ziel, Elemente mit `role="button"` und eigene Farben über Teilen des Baukastens.

### Bei der Prüfung gefunden und behoben

- Kam eine Seite nicht an, blieb der Titel leer. Jetzt kommen alle zurück, eine Meldung sagt es, und der Fokus steht wieder auf dem Eintrag.
- Der Fokus ging bei der Gründung, bei „Zeitung lesen“ und beim beschädigten Spielstand verloren. Das Steuerkreuz sprang im Formular auf „Karriere starten“, und die Taste B verließ den Titel.
- Bei 130 % Text wuchs die Schrift im Titel nicht mit. Auf schmalen Handys und bei 568 x 320 bleibt sie weiterhin gleich groß, weil kein Platz da ist.
- Die Vereinsfarbe färbte Pokal, Ball und Koffer in den Spinden mit ein.
- Der neue Rand alter Seiten auf schmalen Fenstern hatte das laufende Spiel auf dem Handy verschoben. Das fand `mobile-match-layout.spec.ts`.

### Nach der letzten Prüfung behoben

- **Armbinde im ruhigen Modus**: Sie lag auf quer gehaltenen Handys, nach dem Drehen und nach einer neuen Fenstergröße über anderen Einträgen. Ursache: Der ruhige Modus gab jedem Element einen Übergang von einer Millisekunde, und wer
  direkt nach einer Änderung misst, bekam noch den alten Platz. Jetzt dauert ein Übergang dort wirklich null (`styles.scss`, gilt für alle Seiten), und die Binde misst nach, bis die Wörter drei Bilder lang stillstehen, auch bei spät
  geladener Schrift, großem Text und anderer Sprache.
- **Meldung bei fehlender Seite**: Sie kommt jetzt auch nach einer Gründung und bei „Steuerung“, „Tutorial“, dem Zettel „Neu hier?“ und dem Spielzettel. Eine Maus, die still liegt, wählt nichts mehr aus, wenn sich die Wand unter ihr ändert.
- **Trainer**: Der Mann auf dem Foto ist der Mann im Büro, denn beide entstehen aus derselben Funktion mit denselben Zahlen. „Manager würfeln“ ändert auch das Gesicht, aber nicht mehr Wappen und Trikots. Ein selbst gewähltes Wappen
  bleibt beim Tippen des Namens erhalten; vorher ging es verloren.
- **Bart und Haare auf dem Foto**: Der Bart wächst am Kiefer entlang, ohne schwarze Kante, und lässt den Mund frei. Helles Haar gibt es nur auf heller Haut, bei älteren Männern wird es sonst grau. Die Augen haben Weiß. Das gilt auch für alte Spielstände.
- **Ball**: Er kennt die Kästen des Layouts und bleibt im Streifen zwischen Liste und Ohr des Jokers.
- **Lange Vereinsnamen**: In der Zeile unter der Liste wird der Name gekürzt, Saison und Woche bleiben ganz, und die Farbe wächst mit.

### Gemessen

- **Kontrast** auf echten Bildpunkten: Titel, Gründung, Zentrale und Schrank mit fünf Vereinsfarben auf 1366 x 768 und 390 x 844, Mitte der Buchstaben nirgends unter 4,5 (niedrigster Wert 4,53 im Schrank bei Rot).
  Auf der alten Kaderseite liegt ein Blitz-Zeichen bei 4,25.
- **Titelschrift** bei 100 und 130 %, kleine und große Zeile in Bildpunkten: 1366 x 768 22,8/32,0 und 25,1/34,0; 844 x 390 16,5/22,8 und 18,2/22,8; 390 x 844 unverändert 20,7/27,7.
- **Vorab geladen für offline**: 6,9 MB (4.937.075 Byte Programm in 94 Dateien, 1.969.760 Byte Bilder in 86). Muster der Trikots und Posen der Männer, zusammen 787.083 Byte, kommen erst, wenn sie gebraucht werden.
- **Baukasten**: Grundlinie 465 einfache Bedienelemente, 414 eigene Farbregeln, 91 Regeln über Teilen des Baukastens (neu gezählt).

### Offen

- Kader, Büro, Transfers und die übrigen alten Seiten sind nur eingehängt, nicht umgebaut. Dieser Stand soll erst veröffentlicht werden, wenn die nächsten Seiten folgen.
- `format:check` meldet die Datei `shootout.ts`. Sie gehört zu einer anderen Arbeit.
- `free-training.spec.ts` verpasst unter Last den kurzen Moment nach „Nochmal“: zweimal rot neben anderen Läufen, allein grün.
- Nicht geprüft: echte Telefone, echte Grafikkarte, echter Controller, Vorleseprogramme, Firefox und Safari. Der Windows-Kontrastmodus wurde nur im Browser nachgestellt.

## C2. Kamera: näher dran

### Was es jetzt gibt

- **Näher**: Figuren sind im offenen Spiel etwa ein Zehntel so hoch wie das Bild (vorher 7,5 %). Die Kamera wird über die Bildhöhe am Blickpunkt beschrieben statt über die Breite, deshalb sind sie am PC und am Telefon gleich groß.
- **Bildausschnitt wird ausgerechnet**: Mann und Ball müssen immer hinein. Dazu kommen Tor und Torwart beim Schuss, allein vor dem Tor und bei einer Flanke, der Passempfänger und die Ziele einer Übung. Reicht der Platz nicht, geht das Bild auf.
- **Ecke, Freistoß, Elfmeter** sind ein Bild vom Ball bis zum Netz. An Ecken steht der Schütze frei neben Karte und Daumentasten.
- **Drei Stufen**: Hautnah, Nah (Standard) und Weit, so groß wie die alte Kamera. In den Einstellungen, im Pausenmenü, mit C und mit dem Steuerkreuz nach unten. Stufe und Kamera-Ansicht gelten für das Gerät und bleiben gespeichert.
- **Verlorener Überblick**: Ein Pfeil mit Meterzahl zeigt auf ein Übungsziel außerhalb des Bildes. Die Karte wird durchsichtig, wo sie das Tor oder den gesteuerten Mann verdeckt.
- **Nach einer Wiederholung** schneidet die Kamera sofort um. Der Ring um einen Mann folgt der gezeichneten Figur. Das Trainingsfeld steht links oben neben dem Spielstand.
- **Füße** rutschen beim Aufsetzen weniger. Wer humpelt, zieht das Bein weiter nach.
- Die Rechnung steht in `broadcast-camera.ts`, rein und mit Tests; `camera-scene.ts` übersetzt das Spiel für sie.

### Gemessen

24 Spiele gegen den Stand davor, gleiche Züge (543.294 Schritte). „Draußen“ heißt: Anteil der Zeit außerhalb des Bildes.

| | PC vorher | PC jetzt | Telefon quer vorher | jetzt | Telefon hoch vorher | jetzt |
|---|---|---|---|---|---|---|
| Größe der Figur | 7,5 % | 9,9 % | 9,2 % | 10,0 % | 4,6 % | 4,0 % |
| Größe im Strafraum | 7,6 % | 10,8 % | 9,3 % | 11,1 % | 4,6 % | 3,9 % |
| Mann draußen | 1,7 % | 0,7 % | 2,0 % | 0,5 % | 12,0 % | 1,1 % |
| Ball draußen | 2,8 % | 0,2 % | 5,3 % | 0,1 % | 34,2 % | 3,7 % |
| Tor draußen, Schuss wird geladen | 12,5 % | 2,3 % | 19,6 % | 1,4 % | 100 % | 5,0 % |
| Tor draußen, allein davor | 24,8 % | 8,5 % | 29,6 % | 7,2 % | 100 % | 8,7 % |
| Schütze bei der Ecke draußen | 46,5 % | 0,2 % | 46,5 % | 0,0 % | 95,0 % | 0,0 % |

- **Käfig**, 12 Spiele, PC: Mann draußen 13,1 auf 0,4 %, Ball 22,0 auf 0,4 %, Größe 12,8 auf 11,8 %.
- **Lektionen und Training**: gesteuerter Mann am PC und am Telefon quer höchstens 0,1 % draußen (vorher bis 31 %).
- **Stufen** am PC: Hautnah 11,7 %, Nah 9,9 %, Weit 7,6 %.
- **Ruhe**: Die Kamera fährt am PC schneller (im Mittel 6,7 auf 8,0 m/s) und ändert ihr Tempo öfter (18,4 auf 23,4 m/s²). Mit „Weit“ sind es 18,7 m/s².
- **Füße**, Weg eines stehenden Schuhs je Schritt, Mitte: Antritt 2,2 auf 0,8 cm, seitwärts 4,7 auf 3,3, Drehen auf der Stelle 5,4 auf 3,7. Große Gelenksprünge 16,1 auf 16,8 je 1000 Posen.
- **Zeichnen**: höchstens 94 Aufrufe, wie vorher. Alle 15 Referenzspiele unverändert.

### Offen

- Im Strafraum sind es im Mittel 11 statt 12 %, weil Tor und Torwart mit ins Bild müssen.
- Hochkant liegen Übungsziele oft außerhalb des Bildes (Pass, Schritt 2: 88 % der Zeit), dort hilft nur der Pfeil. Die Figuren sind etwas kleiner als vorher, und das Bild geht dort deutlich öfter auf und zu (Höhe 0,4 auf 2,1 m/s).
- Ecken zeigen den Schützen kleiner als früher (PC 5 bis 9,5 statt 8,5 bis 15,5 %), dafür mit dem Strafraum.
- Vor einer Flanke in der Kopfball-Übung ist am PC der nahe Pfosten noch angeschnitten (28,9 % der Zeit).
- Seitwärts und beim Drehen rutschen die Füße immer noch mehr als 3 cm.
- Ob die Kamera beim Spielen ruhig wirkt, hat noch niemand mit eigenen Augen an einer echten Grafikkarte beurteilt. Echte Telefone und Controller sind nicht geprüft.

## C2. Wucht und Ton

### Was es jetzt gibt

- **Treffer werden gewertet**: harter Zweikampf, Grätsche, Block, Schulter und Sturz, in drei Stufen nach dem Tempo des Aufpralls. Gelesen wird nur aus dem Spiel, vor und nach jedem Schritt. Zurück ins Spiel fließt nichts.
- **Kurzer Halt**: 0,03 bis 0,06 s bei harten Treffern, höchstens einer in 1,5 s und nur im Umkreis von 12 m um den Ball. Tasten, die in dieser Zeit gedrückt werden, zählen. Kein Halt bei schnellem Vorlauf, in der Taktik-Zeitlupe und bei wenig Bewegung.
- **Rasen und Staub** fliegen bei Treffern, Grätschen und harten Schüssen. Bei Regen ist es Schlamm und Gischt, bei Schnee Schnee. Feste Vorräte, höchstens zwei Zeichenaufrufe, in der niedrigen Grafikstufe aus.
- **Kamera** bekommt einen Stoß von 3 bis 16 cm in Richtung des Treffers, nur mit eingeschaltetem Wackeln.
- **Eigener Schlag** je Art, im Spiel erzeugt, dazu leichtes oder starkes Vibrieren für den gesteuerten Mann.
- **Publikum**: Ein Raunen gibt es nur, wenn ein Schuss höchstens 1,1 m am Tor vorbeigeht, gemessen dort, wo der Ball die Linie kreuzt. Der Lärm steigt nach Chancen, hält und fällt langsam.

### Gemessen

Je 40 Spiele von rund 6,5 Minuten. Vorher gab es für diese Treffer keinen Halt.

| | Halte je Spiel | meiste | angehalten je Spiel | meiste |
|---|---|---|---|---|
| Computer gegen Computer | 2,5 | 5 | 0,10 s | 0,21 s |
| geduldig gepasst | 6,4 | 12 | 0,25 s | 0,47 s |
| geduldig, mit Grätschen | 8,7 | 13 | 0,37 s | 0,54 s |
| immer allein gelaufen | 13,9 | 26 | 0,48 s | 0,85 s |
| Käfig, geduldig | 9,8 | 15 | 0,35 s | 0,54 s |

- Kürzester Abstand zwischen zwei Halten 1,55 s.
- Raunen 1,2- bis 2,1-mal je Spiel bei 17 bis 30 Schüssen.
- Lautstärke in den ersten 0,3 s: stärkste Schläge 18 bis 32, ein Schuss 22 (gleiche Einheit). Raunen 0,6 bis 1,2 s lang.
- Das Publikum steigt beim Anschwellen auf etwa das Vierfache, hält gut 2 s und ist nach 5 s wieder ruhig.
- Zeichnen in den gefilmten Szenen: höchstens 98 Aufrufe. Alle 15 Referenzspiele unverändert.

### Offen

- Gehört hat den Ton noch niemand, er ist nur gemessen. Vibration an echten Telefonen und Controllern ist nicht geprüft.
- Nach einem Foul fällt der Gefoulte nicht. Deshalb endet eine Grätsche selten mit einem Sturz.
- Der Computer grätscht im Spiel gegen sich selbst fast nie.
- Das Publikum gehört zum Heimteam: Schießt der Gast knapp vorbei, ist das Raunen kürzer und leiser.

## C2. Käfig und Abnahme

### Was es jetzt gibt

- **Käfig dichter**: In der eigenen Hälfte steht der zweite Mann zwischen Ball und Tor, statt auch auf den Ball zu gehen. Einen Pass, der schon vorbei ist, fängt niemand mehr ab. Beides gilt für beide Seiten, das erste nicht auf „Leicht“.
- **Wiederholung im Käfig**: Die Kamera hinter dem Tor stand hinter dem Zaun, das Bild war schwarz. Sie steht jetzt davor.
- **Wiederholung überspringen**: auch mit Eingabe, Leertaste, der Pass-Taste oder A am Controller, frühestens nach 1 s und nur mit einem neuen Druck. Derselbe Druck führt den Anstoß nicht aus. Auf dem Knopf steht, welche Taste es ist. Vorher ging am Controller nichts.
- **Halbzeit**: Spielstand und Pausenmenü sagen auch in Pause, Unterbrechung und Wiederholung „2. Hz.“. Vorher stand dort „1. Hz.“.
- **Übungen** beginnen am Mann. Vorher flog die Kamera 2,6 s über das Feld, während er schon lief und die Uhr zählte.
- **Test für verlassene Spiele** (`left-match`) liest, was die Seite selbst zeigt. Vorher konnte er mit dem fertigen Spiel nie bestehen, auch nicht in der CI.

### Abgenommen

Ohne Bildschirm im Browser gespielt, mit echten Tasten, Berührungen und einem nachgebildeten Controller, auf Deutsch und Englisch, am PC (1280 × 720), am Telefon quer (844 × 390) und hochkant begonnen (390 × 844).

| | Läufe | Ergebnis |
|---|---|---|
| Ganze Spiele (Schnellspiel, Käfig, Karriere, Pokal) in der letzten Runde | 7 | 0 Fehler |
| Ganze Spiele in den Runden davor, mit Reparaturen dazwischen | 46 | alle gefundenen Fehler am Spiel behoben |
| Alle sechs Lektionen | 7 | 42 von 42 geschafft, je 10 bis 37 s |
| Herausforderungen (alle fünf) und freies Training (alle sieben) | 10 | 0 Fehler |
| Pause, nochmal von vorn, Neuladen, Zurück und Vor | 6 | 0 Fehler |

- Jedes Spiel: drei Kamerastufen, Pause, Halbzeit und Bericht, dazu eine Wiederholung, wenn ein Tor fiel, und Neuladen in der Karriere und im Pokal. Zwölf Spiele mit wenig Bewegung.
- Hochkant steht „Gerät drehen“, und die Uhr steht still.
- **Größe der Figur** im Spiel elf gegen elf, letzte Runde: Nah 9,3 bis 10,5 %, Weit 6,9 bis 8,0 %, Hautnah 7,3 bis 11,4 %. Der gesteuerte Mann war in „Nah“ höchstens 1,8 % der Zeit draußen, in „Hautnah“ einmal 6,5 %.

### Gemessen

Käfig, Tore eigene : fremde. Allein laufen 100 Spiele wie in `solo:check`, sonst 300 und mehr.

| | vorher | jetzt |
|---|---|---|
| immer allein laufen | 4,85 | 3,90 ± 0,23 |
| allein laufen und von weit schießen | 5,31 | 4,38 ± 0,23 |
| geduldig passen | 2,93 : 1,65 | 2,73 : 1,49 |
| Computer gegen Computer, Tore je Seite | 2,56 | 2,34 |
| Computer gegen Computer, angekommene Pässe | 65 % | 69,5 % |

Nur das Referenzspiel `auto-small` wurde dafür erneuert. Mit den Torwart-Duellen aus C3 sind es im Käfig inzwischen 2,44 und 3,24 Tore für den, der allein läuft.

Prüfungen auf festen Commits (`5070dfe`, danach `a9d13ac`), ohne offene Dateien anderer:

| Prüfung | Ergebnis |
|---|---|
| Unit-Tests | grün, 1.932 |
| Version, Texte, Stile, Format, Typen, Produktionsbau | grün |
| Browser-Tests, 33 Dateien | 32 grün, `player-builder` rot |
| solo, movement, ball, motion, lesson, challenge, red-card | grün |
| balance | rot, nur `averageMatchMs` (763 statt höchstens 600 ms, der Rechner war ausgelastet) |
| kit | grün auf `5837e8a`, vorher rot wegen der Taktikseite |

`player-builder` sucht noch die Gesichtsform und ein PNG, die neuen Gesichter liefern WebP. Die Bildtakt-Prüfung lief, misst ohne Grafikkarte aber nichts.

### Offen

- `averageMatchMs` muss auf einem ruhigen Rechner wiederholt werden.
- Das Elfmeterschießen wurde von Hand herbeigeführt: kurz vor den Abpfiffen auf 1:1 gestellt. Gespielt wurde es mit beiden Rollen.
- Eigene Ecken im laufenden Spiel kamen selten vor. In Übung und Spiel stand der Schütze auf den Bildern frei.
- In „Hautnah“ ist der Ball in einzelnen Szenen länger draußen (bis 13 % von 5 s), dafür gibt es die Pfeile.
- Niemand hat bisher mit eigenen Augen an einer echten Grafikkarte gespielt, den Ton gehört oder echte Telefone, Controller, Firefox, Safari und Vorleseprogramme geprüft.

## C2. Nacharbeit nach drei Prüfungen

Drei Prüfer haben das Spiel, die Technik und den ersten Eindruck angesehen. Ihre Befunde stehen mit Stand in `uebergabe-4.0/U1_BEFUNDE.md`.

### Was es jetzt gibt

- **Passempfänger im Bild**: Das Bild schaut weiter voraus, läuft mit einem eigenen Pass mit und geht für den Mann, den ein Antippen erreichen würde, um höchstens 12 % auf. Ist der Pass geladen, dürfen es 45 % sein.
- **Nichts unter den Daumen**: Mann und Ball werden unter Stick, Tasten, Karte und Spielerkarte hervorgeholt, auch links- und bei vergrößerter Anzeige. Die nächste Marke einer Übung ebenso.
- **Schütze mit Namen** unter dem Spielstand, auch an der hinteren Ecke. Das gelbe Dreieck steht über dem Namen statt dahinter.
- **Torwiederholung** bleibt an einem Tor (`replay-camera.ts`). Vorher stand die Kamera hinter dem falschen, solange der Ball in der anderen Hälfte war. Im Käfig schaut sie über die Bande, und die Wahl der Kamera rechnet mit dem Käfig statt mit dem großen Platz. Ring und Dreieck fehlen in der Wiederholung.
- **Controller**: In den 0,4 s nach dem Abpfiff löst kein Knopf etwas aus, und B verlässt weder die Halbzeit noch einen Karrierebericht, der noch nicht verbucht ist. Das Steuerkreuz bleibt an keinem zugeklappten Abschnitt mehr hängen. In der Halbzeit und auf dem Bericht liegt der Fokus auf „Weiter“.
- **Hinweise** warten, bis das Spiel steht. Vorleseprogramme hören eine Zeile, die immer da ist.
- **Technik**: Ein Ball auf der Linie wird geholt. Ein Käfigspiel lässt sich auch nach einem Wechsel des Gegners laden. Geht das Laden nicht, sagt das die Seite, statt still von vorn zu beginnen. Ein Schuss verlässt den Fuß mit höchstens 12 m/s nach oben.
- **Trikots**: Ein Trikot gilt nicht mehr als anders, wenn Streifen oder Hose so aussehen wie beim Gegner.
- **Einstellungen**: „Kamera im Spiel“ wählt die Ansicht, „Wie nah“ die Stufe.

### Gemessen

Mitspieler im Bild, „Nah“, 8 Spiele, in denen gleich nach der Ballannahme gepasst wird:

| | PC vorher | PC jetzt | Telefon vorher | Telefon jetzt | „Weit“ am PC vorher |
|---|---|---|---|---|---|
| Empfänger, wenn die Taste gedrückt wird | 62,5 % | 67,5 % | 66,1 % | 73,6 % | 73,1 % |
| Empfänger, wenn der Pass losgeht | 60,9 % | 68,7 % | 65,1 % | 75,1 % | 70,6 % |
| Mitspieler vor dem Ball bis 30 m | 66,3 % | 70,4 % | 69,6 % | 74,7 % | 75,7 % |
| alle Mitspieler bis 30 m | 63,4 % | 59,8 % | 67,3 % | 63,9 % | 72,8 % |

- **Der Preis der Nähe** bleibt: „Nah“ zeigt den Empfänger etwa so oft wie früher „Weit“, hinter dem Ball aber weniger Mitspieler. Wer den Überblick will, nimmt „Weit“ (beim Loslassen jetzt 81 %) oder die Karte.
- **Figurengröße** 9,9 auf 9,7 %, im Käfig 11,9 auf 11,6 %. Mann draußen 0,7 auf 0,4 %. Die Kamera fährt am PC im Mittel 8,6 statt 8,1 m/s und ändert ihr Tempo mit 24,7 statt 23,8 m/s².
- **Unter Stick oder Tasten** am Telefon lag der Ball 2,3 % der Zeit, jetzt 0,2 %. Verdeckte Strecken über 0,5 s: 4,9 auf 0,4 je Spiel.
- **Wiederholung hinter dem Tor**, 79 Tore: falsches Tor 13 auf 0, Ball in den letzten 0,75 s draußen 1,3 auf 0 %. Im Käfig, 43 Tore: falsches Tor 9 auf 0, Ball zuletzt draußen 31,4 auf 0 %. Sieben Sprünge bleiben, es sind Schnitte in der Aufnahme (Abstoß, Ecke, Anstoß).
- **Preis dort**: Der Torschütze ist in 11,0 statt 6,4 % der Zeit draußen, weil die Kamera den Ball hält. Dafür ist er seltener winzig (unter 5 % der Bildhöhe: 10,4 auf 1,6 %).
- **Kopfball-Lektion am Telefon**: Mann hinter dem Feld 19 und 29 auf 0 %, Ziel hinter „Geschafft!“ 29 auf 0 %.
- **Flugbahnen**, 300 Spiele: Schüsse mit mehr als 18 m/s nach oben im Käfig 68 auf 0. Über 20 m hoch steigt der Ball noch in 2 statt 29 von 137 Käfigspielen, immer nach der Latte.
- **Trikots**, 6.624 Paarungen: schwer zu unterscheiden 748 (11 %) auf 155 (2 %). Dafür ziehen Gäste in 15 statt 1 % der Spiele das Ausweichtrikot an.
- **Käfig**, Tore eigene : fremde, 100 Spiele, mit dem Torwart von `6fe30c0`: allein laufen 2,44 : 0,55, von weit 3,24 : 0,83, um den Torwart 2,44 : 0,58, mit Schuss 2,79 : 0,53, geduldig (12 Spiele) 2,50 : 2,17. `solo-check` lässt jetzt höchstens 4 Tore und höchstens 3 Tore Vorsprung zu.
- **Referenzspiele**: alle 15 neu, weil sich die Ballannahme an der Linie und der Schuss absichtlich geändert haben.

`camera-match.spec.ts` spielt zwei ganze Spiele in drei Größen und verlangt: Empfänger beim Loslassen in über 70 % der Pässe im Bild, Mann oder Ball am PC höchstens 1 %, am Telefon höchstens 2,5 % (klein 4,5 %) der Zeit verdeckt. Mit der Kamera davor ist er rot. Dass die Eingabe während eines Halts nicht altert, prüft jetzt ebenfalls ein Test.

Prüfungen auf `c6e2cc1`, ohne offene Dateien anderer:

| Prüfung | Ergebnis |
|---|---|
| Unit-Tests | grün, 1.964 |
| Typen, Texte, Stile, Kit, Format, Version, Produktionsbau | grün |
| solo | grün |
| lesson, challenge, movement, motion, ball (Stand vor `6fe30c0`) | grün |
| Browser-Tests, 19 betroffene Dateien (ab `cc12d5c`) | grün, 1 übersprungen |
| balance | rot, nur `averageMatchMs` (663 statt höchstens 600 ms), der Rechner war ausgelastet |

### Offen

- Der Vorsprung im Käfig (gut 2 Tore für den, der allein läuft) ist begrenzt, seine Ursache nicht behoben. Das gehört zu C4.
- Ob der zweite Mann vor dem eigenen Tor im Käfig seit den Torwart-Duellen noch nötig ist, wurde nicht neu gemessen.
- Ein Namensschild kann auf einer fremden Figur liegen, wenn zwei dicht hintereinander stehen.
- Der Kreis im Sprint-Schritt („Laufen“, Schritt 2) liegt 34 m weg und ist gut 40 % der Zeit außerhalb des Bildes, dort hilft der Pfeil. Auf kleinen Telefonen liegt das Ziel des Steilpasses 23 % der Zeit unter einer Taste (vorher 32 %).
- Bilder wurden ohne Grafikkarte erzeugt. Wie sich die schnellere Kamera beim Spielen anfühlt, hat noch niemand beurteilt.

## M3. Räume der Karriereseiten: die ersten vier

### Was es jetzt gibt

- Umkleidewand mit Haken und Bank (`pegs`), Taktiktafel (`tactics`), Hinterzimmer im Café von oben (`cafe`) und Geräteschuppen (`shed`). Noch steht keine Seite darin, die Seiten folgen.
- Jeder Raum hat vier Bilder: PC, Telefon quer, Telefon hochkant und den Fuß am Ende der Seite, dazu je eine Maske für die Vereinsfarbe. Der Fuß scrollt mit, die Wand bleibt stehen. Seinen Platz hält `app-room` frei.
- Zum Schmunzeln: eine Ente im Vereinsschal, eine Freistoßmauer aus Kreide, ein Frühstück mit Gesicht, ein Igel mit Hütchen.
- Alle Räume kommen aus `tools/blender/build_menu_places.py`, gepackt werden sie mit `tools/menu-kit/pack-rooms.mjs`. Ansehen: `/kit` in einer Entwicklungsfassung.

### Gemessen

- Kontrast im ruhigen Bereich an der hellsten Stelle von Wortgröße: Kreideweiß mindestens 5,0 zu 1, leise Schrift mindestens 4,5 zu 1. Die Lichtkegel der Lampen werden dafür beim Entwickeln begrenzt.
- Auf der Bauteilseite in vier Fenstergrößen liegt im ruhigen Bereich keine Schrift unter 4,8 zu 1, und keine läuft in den Fuß.
- Größe mit Masken: 215, 89, 117 und 111 kB je Raum. Ein Gerät lädt davon nur sein Format.

### Offen

- Goldene Schrift direkt im Lichtkegel erreicht keine 4,5 zu 1, sie gehört dort auf ein Blatt.
- Über Wäscheleine, Haken, Tafelrahmen und den Dingen am rechten Rand ist Schrift ohne Unterlage nicht lesbar genug. Die Seiten müssen im ruhigen Bereich bleiben.
- Die übrigen Räume folgen im nächsten Abschnitt.

## M3. Räume der Karriereseiten: die übrigen zwölf und der Platz aus Pappe

### Was es jetzt gibt

- Schreibtisch von oben (`desk`), Kassenhäuschen (`booth`), Werkstatt (`workshop`), weiße Wand mit Zaun (`fence`), Pokalgang mit zwei Blicken (`trophies`, `trophies-far`), Bolzkäfig am Abend (`cage`), Trainingsplatz von oben am Morgen und unter Flutlicht (`pitch`, `pitch-evening`), Schneiderei (`tailor`), Schuhraum (`boots`) und Heizungskeller (`boiler`). Jeder hat die vier Formate und die Masken für die Vereinsfarbe. Die Seiten ziehen erst noch ein.
- Der Zaun ist der einzige helle Raum. `app-room` schaltet dort von selbst auf dunkle Schrift.
- Der Platz aus Pappe für die Anlagen ist ein eigenes, freigestelltes Bild in fünf Stufen (`workshop-model-1` bis `-5`), weil auch das Stadion fünf Stufen hat. Was noch nicht gebaut ist, ist mit Bleistift vorgezeichnet.
- Zum Schmunzeln: ein Zwerg, der mit Brille in der Schublade schläft, ein Sparschwein mit Pflaster, ein Korken als Torwart, eine Schnecke mit Fußball als Haus, der kleinste Pokal auf dem größten Kissen, ein Wischmopp mit Medaille, eine Katze auf der Latte, ein Maulwurf als Linienrichter, um dessen Hügel die Kreidelinie einen Bogen macht, ein Hutkopf mit Schnurrbart, ein bewohnter Schuhkarton und eine Maus im Liegestuhl vor dem Ofen.
- Die neuen Räume stehen in `tools/blender/menu_rooms.py`, gestartet wird weiter `build_menu_places.py`.

### Gemessen

- Kontrast an der ungünstigsten Stelle von Wortgröße im ruhigen Bereich: Kreideweiß mindestens 5,3 zu 1, leise Schrift mindestens 4,6 zu 1. Am Zaun hat dunkle Schrift mindestens 11 zu 1, leise dunkle 5,2 zu 1.
- Bauteilseite in vier Fenstergrößen: keine Wandschrift im ruhigen Bereich unter 4,6 zu 1, keine läuft in den Fuß.
- Alle Raumbilder zusammen 4,5 MB, davon 3,1 MB neu. Ein Gerät lädt je Raum 44 bis 248 kB und erst, wenn die Seite aufgeht.

### Offen

- Goldene Schrift direkt auf der weißen Wand fällt auf dunkleren Steinen auf 4,3 zu 1, sie gehört dort auf ein Blatt.
- Die Umkleidewand mit anderem Licht für den Spielbericht fehlt noch.
- Auf echten Telefonen hat die Räume noch niemand gesehen.

## M3. Transfers im Café, Training im Geräteschuppen

Transfers (`/transfer`) und Training (`/training`) sind ganz in die Welt „Aus der Kabine“ umgezogen. Keine Funktion ist weggefallen.

### Transfers

- Hinterzimmer eines Cafés an der Landstraße: Der Markt steht als Tageskarte auf der Schiefertafel, die Unterlagen eines Spielers liegen als Blatt daneben, Angebote sind Zettel mit Bierdeckel und Porträt. „Abgemacht“ ist ein Kaffeering. Budget und Gehälter stehen auf dem Kassenbon.
- Die Wirtin sagt je Lage einen Satz (`features/transfer/remarks.ts`), fest nach Verein, Saison und Woche.
- Repariert: Der Scoutpreis auf dem Knopf ist der, den der Dienst wirklich nimmt. Verlängerungen rechnen nur den Unterschied in den Gehaltsraum. „Kontern“ und das Agentenpaket nennen ihre Zahlen. Die Zahl an „Angebote“ zählt nur, was auf Antwort wartet. Alle Meldungen, Positionen, Länder und Zustände stehen in beiden Sprachen.
- Die Liste zeichnet 40 Spieler und wächst beim Rollen, vorher standen 471 Gesichter auf einmal darin.

### Training

- Die Woche ist eine Wäscheleine: drei Leibchen für die Einheiten (Montag, Dienstag, Donnerstag), dazwischen Pokal und Liga, an freien Tagen hängen Handtücher. Name, Risiko und zu hohe Last stehen in Worten auf dem Stoff (`week-line.component.ts`, `week.ts`).
- Programme liegen in der Kiste, das gewählte klappt an seinem Platz auf. Der Zeugwart hat eigene Sätze je Lage.
- Die Praxisübung ist ein eigener Baustein (`practice.component.ts`).
- Repariert: „Zum Plan“ hängt auf das gewählte freie Leibchen und nicht immer auf das erste. Die Vorschau einer Gruppe zeigt die ganze Spanne und nicht nur den ersten Spieler. Fitness steht ohne Nachkommareste da, Attribute und Kürzel in Worten.

### Bausteine

- `appThing="row"` und `appThing="card"`, `app-rate` mit `[to]` für Schätzungen, `shared/player-words.ts`.
- `.kit-actions` hat seitlich 4 px: Ein Klebestreifen ragte 2 px über jedes Dialogblatt hinaus.

### Offen

- Die Wochentage der Einheiten sind nur Bild. Die Spielregeln kennen drei Plätze in der Woche, keine Tage.

## M3. Spielmodi als Türenflur, Taktik an der Stahltafel

### Spielmodi (`/modes`)

- Acht Türen, jede anders: Edelholz mit Sternen, Schultür mit Aushang, Käfigtor, Spielertunnel in Vereinsfarbe, gelbe Tür mit Lernschild, Holzverschlag, Torwand, Schaltschrank. Sie sind gerechnet (`build_menu_corridor.py`, `pack-corridor.mjs`), zusammen 354 kB.
- Licht fällt unter einer Tür heraus, wenn dahinter wirklich etwas zu tun ist: Packs oder Belohnungen im Legends Team, eine laufende Geschichte, ein angefangenes Tutorial. Dasselbe steht als Satz daneben (`features/modes/doors.ts`).
- **Endstation** hat eine eigene Tür. Auf dem Titel steht sie nur, solange es keine Karriere gibt: Mit Karriere ist die Zeile voll, dann führt der Weg über die Spielmodi. Der Zettel „Neu hier?“ hängt jetzt dort, wo später das nächste Spiel steht.
- Ohne Karriere gibt es einen Weg zurück zum Hauptmenü, der fehlte.

### Taktik (`/tactics`)

- Magnete lassen sich mit Maus, Finger, Tasten und Controller verschieben, auf dem Feld, von der Bank und auf die Bank. Das alte Ziehen ging mit dem Finger gar nicht.
- Erster Druck wählt, zweiter nimmt in die Hand, dritter legt ab, Escape legt zurück.
- **Die Kreide zeigt, was die Spielregeln tun.** Die Pfeile kommen aus `tacticalIntent` selbst, für „Ordnung“, „Mit Ball“ und „Ohne Ball“. Eine andere Einstellung ändert sichtbar die Pfeile und die Abwehrlinie.
- Jede Karte der Spielidee und jede Rolle sagt in einem Satz, was sie bewirkt. Acht Rollen bewegen sich in den Spielregeln wie jeder auf der Position, auch das steht jetzt da.
- Rückgängig nimmt eine Folge gleicher Schritte zusammen zurück. „Beste Elf“ lässt Verletzte draußen, solange genug andere da sind.
- Die Vorschläge bei den Standards nennen jetzt die Werte, aus denen sie wirklich berechnet werden.
- Aufrechtes Handy: Feld hochkant, Bank zum Wischen. Querformat und große Schrift haben eigene Anordnungen.

### Offen

- Rollennamen und Beschreibungen in `data/roles.ts` sind nur englisch. Die deutschen Namen stehen in `features/tactics/words.ts`.

## C3. Echte Duelle mit dem Torwart

### Was es jetzt gibt

- **Der Torwart nimmt den Ball vom Fuß.** Wer allein vor ihm einfach weiterläuft, verliert ihn. Vorher konnte man ihn jedes Mal überlaufen.
- **Er zeigt vorher, was er tut.** Er kommt heraus und entscheidet sich: Er wirft sich vor die Füße (Ansatz 24 Ticks, 0,4 s: tief in die Hocke, Arme weit auf), er macht sich breit (Ansatz 18 Ticks, 0,3 s, dann gut eine halbe Sekunde breit und tief) oder er bleibt vorerst stehen. Der Ansatz zeigt, wohin er will. Beim Absprung gleicht er das meiste von dem aus, was der Angreifer seither geändert hat (bei Wert 75 zu 80 %, ein besserer Torwart mehr). Nur wenn er auf einen Trick hereinfällt, wirft er sich dorthin, wohin er gezeigt hat.
- **Er läuft mit**: Kommt der Ball im Ansatz aus seiner Reichweite, bleibt er auf den Beinen, hält sich zwischen Ball und Tor und geht nach einem kurzen zweiten Ansatz (10 Ticks) noch einmal hin. Auch nach einem Fehlgriff. Wer quer läuft, den begleitet er.
- **Er lernt Tricks**: Ein guter Dribbler täuscht ihn öfter, ein guter Torwart fällt seltener herein, und dieselbe Finte wirkt im selben Spiel jedes Mal schlechter.
- **Vier Ausgänge**: gehalten, weggespitzelt (zur Seite, nicht vors Tor), verfehlt und am Boden, oder Foul mit Elfmeter und Karte. Es entscheidet, wo Ball, Hände und Körper in diesem Moment sind, nicht ein Würfel.
- **Das schlägt ihn**: Heber über den Liegenden, Haken oder Trick zur Seite, angetäuschter Schuss, früher Flachschuss, Tempowechsel außen herum. Wird der Ball im Ansatz geschossen, geht er sofort hin und kommt noch ein Stück weit.
- **Gleiche Regel für alle**, Mensch und Computer, beide Seiten. Die Schwierigkeit ändert nur, was er wählt und wie früh er es sieht. Wie gut er springt, trifft und festhält, hängt an seinen Werten und an denen des Angreifers.
- **Der Computer kennt die Antworten auch**: Dribbler und Freche laufen auf den Torwart zu, wenn ihnen niemand im Nacken sitzt, und heben, haken, legen quer oder gehen außen herum. Etwa die Hälfte der Stürmer tut das, die anderen schießen früh.
- **Abpraller**: Steht einer dicht davor, lenkt er den Ball weiter und schärfer zur Seite.
- **Heber von weitem**: Ab etwa 14 m läuft er unter einem langsamen Heber zurück, weil er ihn früh erkennt und einen kaum begonnenen Ansatz abbricht. Aus 11 bis 13 m bleibt der blinde Heber ein Glücksspiel (15 bis 33 %), auf leicht geht er auch von weiter weg öfter hinein (bis 52 % aus 16 m).
- **Auch im Vorteil** gilt das Duell. Vorher war es dann abgeschaltet, und wer geradeaus lief, traf immer.
- **Von Hand**: Schuss ohne Richtung wirft ihn vor die Füße, Stellen macht ihn breit, beides mit demselben Ansatz.
- Bewegung aus den vorhandenen Knochen, keine neuen Bilder. Regel in `ai/keeper-duel.ts`, Werte in `T.oneOnOne`, Haltung in `clips-keeper.ts` und `keeper-pose.ts`.

### Gemessen

`duel-check`, 200 Versuche, allein ab 27 m, Tore. Das Werkzeug meldet jetzt selbst einen Fehler: geradeaus oder nur außen herum höchstens 15 %, jedes andere Rezept höchstens 65 %, die fünf guten Antworten mindestens 25 %.

| | leicht | normal | schwer |
|---|---|---|---|
| geradeaus im Sprint | 2 | 0 | 0 |
| außen herum und hineinlaufen | 15 | 2 | 2 |
| Heber über den Liegenden | 130 | 113 | 114 |
| Haken zur Seite | 116 | 101 | 103 |
| angetäuschter Schuss, dann weit zur Seite | 113 | 86 | 88 |
| früher Flachschuss in die Ecke | 94 | 95 | 98 |
| Tempowechsel weit außen herum | 67 | 78 | 68 |
| Computer allein ab 25 m | 63 | 69 | 83 |
| blinder Heber aus 11 / 12 / 13 m | 59 / 60 / 66 | 49 / 52 / 35 | 40 / 53 / 29 |
| blinder Heber aus 14 / 15 / 16 / 17 m | 37 / 52 / 103 / 78 | 8 / 8 / 28 / 14 | 8 / 4 / 21 / 22 |
| blinder Flachschuss aus 11 / 12 / 13 m | 96 / 126 / 119 | 115 / 117 / 93 | 104 / 116 / 95 |
| blinder Flachschuss aus 14 / 15 m | 103 / 69 | 31 / 12 | 41 / 13 |
| blinder Trick aus 10 / 12 m, dann zur Seite | 92 / 110 | 116 / 116 | 109 / 109 |
| blind zur Seite ab 10 / 12 m | 127 / 58 | 106 / 14 | 111 / 5 |

Vor der Nacharbeit traf der blinde Heber aus 14 m in 72 bis 94 % und jeder lange Weg zur Seite in 84 bis 93 % der Fälle.

`solo-check`, Tore des Spielers je Spiel (60 Spiele, Käfig 100), alle Zellen grün. „Vorher“ ist der Stand vor C3:

| | normal vorher | jetzt | schwer vorher | jetzt | leicht vorher | jetzt | Käfig vorher | jetzt |
|---|---|---|---|---|---|---|---|---|
| allein, läuft | 2,03 | 1,78 | 1,93 | 1,65 | 5,53 | 4,57 | 3,90 | 2,44 |
| allein, schießt früh | 2,12 | 1,68 | 1,32 | 1,50 | 3,80 | 3,17 | 4,38 | 3,24 |
| geduldig passen | 3,35 | 3,23 | 3,00 | 3,02 | 5,47 | 5,57 | 2,63 | 2,41 |
| allein, um den Torwart | 2,35 | 1,43 | 2,05 | 1,50 | 7,90 | 3,98 | 2,22 | 2,44 |
| dasselbe mit Schuss | 2,13 | 1,58 | 1,68 | 1,60 | 6,87 | 4,48 | 2,71 | 2,79 |
| nach vorn passen, dann um den Torwart | 4,75 | 3,13 | 4,37 | 3,03 | 10,10 | 4,85 | 2,06 | 2,38 |

- **500 Spiele Computer gegen Computer**: 2,74 Tore, Pässe 68,7 %, Fouls 0,78, gewonnene Zweikämpfe 1,55, Unentschieden 27,6 %, Elfmeter 0,09 je Spiel. Mit anderen Startwerten 2,54 / 68,3 % / 0,79 / 1,54 / 26,6 %. Alles in den Grenzen.
- **Ball nach einer Parade wieder beim Schützen** (binnen 1 s): aus 5 m 68 auf 46 %, aus 8 m 58 auf 49 %, aus 12 m unverändert 39 %.
- **Lektionen** alle 60 von 60. **Herausforderung Abschluss**, guter Spieler: Silber 61 auf 56 %, Gold 12 auf 4 %.
- **Spielstand mitten im Duell**: 1762 Vergleiche über 9 Ticks, keine Abweichung. Alte Stände ohne Duell laufen weiter.
- **Referenzspiele**: 12 von 15 neu, mit der Nacharbeit noch einmal alle 15, weil sich das Spiel vor dem Torwart absichtlich geändert hat.

### Offen

- **Die 65 % sind nicht ganz dicht.** Eine Zufallssuche über 1800 maschinell genaue Rezepte fand nach Nachmessen mit frischen Startwerten (600 Versuche) welche mit bis zu 68 %, die besten aus einer Finte oder einem Trick im Ansatz und danach langem Sprint zur Seite. Vor der Nacharbeit waren es bis 96 %. Die Suche lief vor der letzten kleinen Anpassung der Werte, das Nachmessen danach.
- Auf leicht trifft ein blinder Flachschuss aus 12 m in 63 % der Fälle, aus 14 m noch in gut der Hälfte.
- **`balance-check --styles`** verfehlt mit den festen Startwerten eine Grenze um ein Hundertstel: Flügelspiel 2,09 statt mindestens 2,1 Tore (vorher 2,13). Mit anderen Startwerten 2,13 und grün. Die Grenze ist nicht verändert. Flügelspiel lag schon vorher am Rand.
- Wer den eigenen Torwart von Hand führt, kassiert gegen einen allein durchgebrochenen Computer mehr als der Torwart allein (normal ab 24 m 71 bis 95 statt 38 von 200). Nicht behoben.
- Gold in der Herausforderung Abschluss ist für einen guten Spieler selten geworden (4 %).
- Im freien Training läuft ein einzelner Gegner bis zum Torwart, statt aus 24 m zu schießen: 104 Schüsse in 60 Minuten, in 9 von 60 Spielen keiner, weil ihm der Torwart den Ball vorher abnimmt. Er hat den Ball höchstens 15,55 s am Stück, der Test erlaubt 15,7 s mit und 15 s ohne Torwart.
- Der Test auf springende Passziele nimmt 18 statt 6 Spiele, bei gleicher Grenze (zuletzt 8,3 je Minute über 39 Spiele, Grenze 12).
- Ein Foul des Torwarts bringt den Gefoulten nicht zu Fall.
- Zwischen zwei Computermannschaften ist das Duell selten (eines in acht Spielen).

## M3. Kader an Haken, Spielerakte im Spind, Talentwand

### Kader (`/squad`)

- Jeder Mann hängt mit Trikot und Foto an seinem Haken. Wer zur Startelf gehört, hängt vorn, größer und heller, und trägt seine Position auf Weiß. Verletzte haben einen Eisbeutel am Trikot und die Wochen in Rot daneben.
- Alles Nötige steht ohne Öffnen da: Fitness, Stimmung, Form, Vertrag, Stärke, Potenzial, Wert, auf dem PC auch Spiele, Tore, Vorlagen, Note und Gehalt. Verträge ab acht Wochen abwärts warnen, hohe Trainingslast ebenso.
- Suche, Reihen, Seltenheit, Sortierung und der Vergleich von zweien sind geblieben. Der Vergleich zeigt jetzt Striche gegeneinander statt eines Netzes.
- **Keine Sperren:** Im Spiel gibt es keine Regel dafür, Karten sind nur Statistik. Darum hängt auch niemand gesperrt da.

### Spielerakte

- Man geht an seinen Spind. Fünf Karteikarten in der Reihenfolge Mensch, Platz, Wachsen: Übersicht, Mensch, Auf dem Platz, Talente, Training.
- Die Übersicht sagt zuerst in einem Satz, was für ein Mann und was für ein Fußballer er ist, dann Stimmung, Fitness, Form und das letzte Ereignis, dann die Torwand.
- **Torwand:** acht Löcher für acht Werte, nach Position sortiert. Bälle sind die Skillpunkte. Der Trainer zeigt auf das Loch, das am meisten bringt und bezahlbar ist. Das ist das eine Limettengrüne.
- **Talentwand:** neun Löcher, zuerst ansehen, dann schießen. Was noch zu ist, sagt warum.
- Akten fremder Spieler sind nur zum Lesen. Vorher hatten sie Knöpfe, die nichts taten.
- Das Fenster ist ganz gefüllt. Zurück geht es über das Schild, Escape, B am Controller und auf dem Handy auch am Ende der Seite. Der Fokus kehrt zum Haken zurück.
- Der Mann steht als Autogrammkarte im Spind und nicht freigestellt in Lebensgröße wie im Entwurf: Die Figur wird nur mit 256 Punkten gezeichnet.

### Repariert

- Die Feier einer neuen Signaturstufe zeigte zweimal den alten Stand. Diagnosen, Pläne, Spielertyp und Herkunft waren englische Kennungen. „Close“ war nicht übersetzt. Erklärungen steckten in `title` und waren mit Finger und Controller nicht erreichbar.
- Ein Fenster, das offen aus der Seite genommen wird, gibt den Fokus zurück (`modal.directive.ts`).

### Offen

- Übungen haben in `data/training-drills.ts` nur englische Namen; die deutschen stehen in `shared/drill-name.ts`.
- Mit dem größeren Bild der Figur kann die Autogrammkarte durch den freigestellten Mann ersetzt werden.

## R6. Menschen und Rivalen in der Karriere

### Was es jetzt gibt

- **Vereine:** Jeder Verein hat einen Gegner. Der eigene hat immer einen in seiner Liga, auch nach Aufstieg, Abstieg und Vereinswechsel. Bei den anderen kann der Gegner in der anderen Liga spielen (Auf- und Abstieg, alte Weltpläne). Alte Stände bekommen die fehlenden beim Laden, vorhandene behalten ihre Hitze (`club-rivals.ts`).
- **Rivalen:** Wer uns wehgetan hat, wird zum Rivalen, aber nicht schon für einen einfachen Doppelpack. Höchstens ein neuer je Spiel und drei je Saison, fünf insgesamt. Jeder hat eine Marotte, die wiederkommt. Nach zwei Siegen gegen ihn ist es gut (`personal-rivals.ts`).
- **Geschichten:** Zettel im Fach, zwei Stühle, der letzte Haken. Der Spieler fragt, der Trainer verspricht oder lehnt ab, und gezählt wird in echten Startelfeinsätzen (`story-arcs.ts`).
- **Wo man es sieht:** Frage, Versprechen und Rivale stehen auf dem Zettel „Vor dem Anpfiff“, Meldungen in der Zeitung, der Rivale in der Bauchbinde beim Anstoß.

### Was stimmen muss

- „Letztes Mal“ steht nur da, wenn es das letzte Spiel gegen diesen Verein war. Nach seinem Wechsel sagt es keiner mehr.
- Angekündigt wird ein Rivale nur, wenn er in der Elf des Gegners steht. Ein Torwart bekommt keine Sätze über einen Feldspieler, den man beschatten muss.
- Abschied nimmt nur, wer am Saisonende wirklich aufhört. Was danach kommt, wird erst erzählt, wenn er nicht mehr im Kader steht.
- Rivalen und Versprechen gehören zum Verein und bleiben beim Wechsel zurück.
- Eine Zeile kommt erst wieder, wenn alle anderen ihrer Art dran waren (`people-log.ts`).

### Erkenntnis

- Mehr Derbys heißt mehr Eintrittsgeld. Mit dem Zuschlag für alle neuen Paarungen lief der reichste Verein in der Zehnjahresprobe davon (das 15,1-Fache des mittleren statt 8,7). Nachträglich gefundene Rivalitäten bringen zwei Computervereinen deshalb keinen Zuschlag (`found`).
- Moral, Teamgeist und Derbyhitze ändern sich in einer Karriere durch die neuen Rivalen. Die Spiele selbst rechnen bei gleicher Eingabe gleich, die 15 Prüfwerte sind unverändert.

### Offen

- Die Texte sollte noch jemand mit frischem Blick lesen, deutsch und englisch.

## A2. Die neuen Männer stehen im Spiel

### Was es jetzt gibt

- **Dreizehn Köpfe, jeder Mann ein eigener:** Wer jemand ist, entscheidet sein Aussehen. Alter, Werte, Position und Charakter wählen Kopf, Statur, Blick und Ausrüstung (`core/player-casting.ts`, `footballer/casting.ts`). In einer Mannschaft sitzen ähnliche Männer weit auseinander.
- **Laufende Karrieren:** Haut, Frisur, Haarfarbe und Bart bleiben, nur das Gesicht wird einmal neu verteilt. Gespeicherte Nummern von Frauenfrisuren werden als Männerschnitt gezeichnet, die Nummer selbst bleibt.
- **Drei Stufen, neun gepackte Dateien:** Das Spiel lädt nur die Stufen, die ein Bildschirm braucht (`figure-assets.ts`).
- **Handys bekommen die neuen Männer auch,** ohne die feinste Stufe. Wird es auf dem niedrigsten Profil noch zu langsam, sinkt die Zahl der Dreiecke weiter. Die Wahl „Neu/Klassisch“ steht in den Einstellungen und in der Werkstatt.
- **Jeder steht anders:** zehn Haltungen beim Einlaufen und auf dem Ganzkörperbild (`animation/stance-pose.ts`).
- **Ein Bild für alle Menüs:** `app-player-portrait` zeichnet jedes Gesicht aus der echten Figur, einmal und mit begrenztem Speicher. Ohne WebGL rechnet der Prozessor dasselbe Gesicht (`portrait-still.ts`).
- **Schiedsrichter und Trainer** tragen nichts, was nur Spieler sich kleben oder malen: höchstens eine Brille.
- **Werkstatt:** Sie zeigt den echten Mann auch dann, wenn ein Rechner ohne Grafikkarte zeichnet. Was eine Figur nicht tragen kann, lässt sich dort nicht wählen: Ein Stirnband geht nur mit kurzen Haaren, Cornrows oder Locken.

### Was stimmen muss

- Hände, Kopfball, Flasche und Umarmung messen am eigenen Kopf des Mannes (`headForm`), nicht an festen Zahlen.
- Die Posen drehen um das Gelenk des Kopfes. Ein längerer Hals hebt nur die Haut.
- Die Aufwärmphase vor dem Anpfiff gibt nach 24 ms an das Bild zurück, sonst steht die Anzeige.
- Das Modell des letzten Porträts bleibt liegen, sonst wird der Shader für jedes Gesicht neu übersetzt.

### Gemessen

Alles auf einem Rechner ohne Grafikkarte, also Zeichenaufrufe, Speicher und Rechenzeit, keine Bildrate.

| | vorher | jetzt | Grenze |
|---|---|---|---|
| Figurendateien | | 5,03 MB | 6 MB |
| Speicher von 22 Mann mit Teilebibliothek | 49,2 MB | 57,4 MB (+17 %) | +33 % |
| Zeichenaufrufe, ganzes Spiel bei Nacht und Regen | 84 (bei Tag) | 88 | 250 |
| Zeichenaufrufe, alle in der feinsten Stufe | 124 | 134 | 250 |
| Dreiecke je Mann, mittlere Stufe | 9.434 | 10.062 | |
| 22 Mann bauen, mittlere Stufe, einmal vor dem Anpfiff | 0,13 bis 0,39 s | 1,0 bis 2,8 s | |

- Bewegung von 22 Mann je Bild, abwechselnd alt und neu gemessen: 0,45 bis 0,54 ms alt, 0,46 bis 0,57 ms neu (jeweils beste Runde).
- Handy nachgestellt (844 × 390): 66 Zeichenaufrufe, rund 138.000 Dreiecke.
- Die Prüfwerte der Spiele hat dieser Umbau nicht verändert.

### Offen

- Bildrate auf einer echten Grafikkarte und auf einem echten Handy.
- Das Bauen der 22 Figuren dauert vor dem Anpfiff deutlich länger als früher.
- Die Männer im Titel sind gemalt und bleiben es: Es sind dieselben wie im Spiel (`footballer/men.ts`).
