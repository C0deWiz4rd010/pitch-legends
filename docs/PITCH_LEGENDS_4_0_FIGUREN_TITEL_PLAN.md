# Pitch Legends 4.0: Figuren, Titelmenü und eigener Menüstil

Stand: 01.01.2027. Gegenstück: [Gameplay, RPG und Extras](PITCH_LEGENDS_4_0_SPIEL_RPG_PLAN.md), Stand des Ganzen: [Restplan](PITCH_LEGENDS_4_0_RESTPLAN.md)

## Anlass

Laut `docs/PITCH_LEGENDS_4_0_RESTPLAN.md` ist 4.0 bis Etappe T live. U1 (Tutorial, freies Training) ist gebaut, hat aber 15 offene Befunde, darunter einen Absturz. Dort geht es weiter, ohne Pause und mit mehreren Strängen nebeneinander.

Den ersten Planentwurf hast du abgelehnt. **Jetzt zählen zuerst:** ordentliche Spieler mit Vielfalt, Stil und Charme, das Gameplay, die RPG-Mechaniken und ein schönes Titelmenü. Stadion, Symbole und Nebenseiten kommen danach.

**Deine Entscheidungen**
- Figuren: sportliche Comicfiguren. Laufende Karrieren bekommen die neuen Gesichter.
- Nur Männer, alles Weibliche wird entfernt.
- Titelmenü: Spielertunnel.
- **Eigener Stil und Charme überall, nichts Generisches:** keine Standardmenüs, keine Standardknöpfe. Farben und Wege durchs Spiel bleiben vertraut, die Formen werden neu.
- Spielgefühl: Arcade mit fairen Regeln und **etwas** Übertreibung.
- RPG: auf dem Platz spürbar, Entwicklung und Builds, Persönlichkeit und Story, Belohnung und Sammeln.
- **Freie Hand:** Was nebenbei auffällt, verbessere ich mit. Am Ende steht eine Version, in der alles funktioniert.

## Was heute schwach ist (am Code und an Bildern geprüft)

- **Spieler:** Es ist ein Mann mit wechselnder Frisur. Gesichter unterscheiden sich um Millimeter, die Schulterbreite wird nie benutzt. Brauen und Lider bewegen sich nicht, alle stehen gleich.
- **Gameplay:** Der Torwart kann den Ball nie vom Fuß nehmen. Zweikämpfe haben kein Gewicht. Eigene Mitspieler nehmen den Ball schlechter an als die des Computers.
- **RPG:** 8 von 12 freischaltbaren Aktionen tun nichts. Die Ultimate-Taste wirkt nur bei Mythic-Spielern (0,3 %). Viele Boni sind zu klein, um sie zu merken.
- **Titel:** Ein einzelner Mann steht vor einem verwischten Foto, links ist es dunkel. Am Handy steht dort die alte grobe Figur.
- **Menüs:** 374 Knöpfe, fast alle abgerundete Kästen mit Rand, viele Seiten bauen eigene. Auswahllisten und Regler sehen aus wie vom Browser. Die Seiten könnten zu jeder beliebigen App gehören.

## Plan A: Figuren, Titelmenü und eigener Menüstil (Blender)

#### A1 Stilprobe: sechs Spieler
- Erst die heutigen Figuren unverändert mit Blender 5.2 nachbauen und vergleichen, denn das Skript stammt von 4.5.
- Dann: größerer Kopf (rund 5,75 statt 6,8 Köpfe hoch), schlanker Hals, abfallende Schultern, größere Hände, Augen mit schwerem Lid, kräftige Brauen, matte Haut ohne rote Flecken.
- Grundform je Spieler: Kreis, Block oder Keil. Ein Merkmal ist groß, eines klein.
- Bilder dazu: Gesichter, schwarze Umrisse, Spielgröße, Porträt, drei Ausdrücke, daneben die heutigen.
- Ein unabhängiger Prüfer bewertet sie, ich bessere bis zu dreimal nach und baue dann ohne Wartepause weiter. Du siehst die Bilder sofort und kannst jederzeit umsteuern.

#### B1 Titelprobe: zwei Bilder
Blender rendert den Tunnel: warme Lampen innen, Flutlichtrasen draußen, Spieler davor, das echte Menü auf der Wand. Einmal für PC, einmal für Handy.

#### A2 Die neuen Spieler
- Starke Unterschiede bei Gesicht, Alter, Statur und Schultern. Alle Frisuren und Bärte passen auf den neuen Kopf.
- Aussehen passt zur Person: Ein 17-Jähriger sieht jung aus, niemand im Kader gleicht einem anderen.
- Dateien zuerst packen; die Figuren bleiben unter 6 MB.
- Auch Handys bekommen die neuen Figuren in leichter Fassung. Läuft es dort zu langsam, schaltet das Spiel selbst zurück; in den Einstellungen gibt es einen Schalter.

#### B2 Das neue Titelmenü
- Gerendertes Bild mit Tiefe, davor lebende Spieler mit passendem Licht und Schatten.
- Fünf feste Figuren: Kapitän, Spaßvogel, Torwart, Routinier, Neuling. Sie spielen auch in „Sofort spielen“.
- Blicke, kleine Szenen, Reaktionen auf Menüpunkte, gezeichnetes Logo, gedämpfte Stadiongeräusche nach der ersten Eingabe.
- Eigener Ausschnitt für PC, Handy quer und hoch. Die alte Figur erscheint hier nie mehr.

#### A3 Lebendige Gesichter, A4 Charakter in Bewegung
- Blinzeln, Blickkontakt, fünf Ausdrücke, Porträts mit Haltung.
- Haltung, Laufstil, Jubel und kleine Angewohnheiten folgen Persönlichkeit, Alter, Spitzname und entdeckten Macken. Der Hitzkopf protestiert, der Showman tanzt.

#### B3 Dein Verein im Titel
Kapitän, Star, Torwart und Trainer stehen in deinen Farben im Tunnel, mit Stimmung nach dem letzten Ergebnis und einer Karte zum nächsten Gegner. Der Titel öffnet sich dann bei jedem Start, „Karriere fortsetzen“ ist vorgewählt, abschaltbar.

#### M Eigene Handschrift für alle Menüs: „Aus der Kabine“
**Leitidee:** Jede Bedienfläche ist ein Ding aus der Fußballwelt, passend zum Tunnel im Titel. Gemalte Wand, Trikotstoff, Kreide, Klebeband, Blechschilder.

| Statt | Wird es |
|---|---|
| Hauptknopf | Kapitänsbinde aus Stoff in Limette, mit Naht, spannt sich beim Drücken |
| Nebenknopf | Streifen Sporttape mit gerissener Kante und Handschrift-Charakter |
| Gefährlicher Knopf | Rote Karte, die gezogen wird |
| Reiter | Spindschilder aus Blech, das gewählte hängt vorn |
| Ein/Aus, Auswahlliste | Wechseltafel, die umklappt |
| Regler | Ball auf einer Kreidelinie |
| Karten und Listen | Aushang, Eintrittskarte, Trikotrücken, Taktiktafel, je nach Inhalt |
| Dialoge | Zettel des Trainers, Vertrag, Schiedsrichterkarte |
| Laden, leere Seiten | Kleine Szene mit einer der fünf Titelfiguren |

- **M1 Stilprobe** (Welle 1, mit B1): alle Bauteile auf einem Bogen, dazu Titel, Übersicht und Spielerakte als Bilder. Ein Prüfer vergleicht sie mit üblichen App-Menüs; was verwechselbar ist, wird neu entworfen.
- **M2 Bausatz:** gemeinsame Bauteile in `src/app/shared/components/` und `src/styles/`, damit keine Seite mehr eigene Knöpfe baut. Oberflächen aus Blender, Logo, Überschriften und Ziffern selbst gezeichnet, eigene Symbole statt Emojis.
- **M3 Alle Seiten umstellen:** zuerst Übersicht, Kader, Spielerakte und Spielmodi, dann Taktik, Transfer, Training, Büro und der Rest, auch Pausenmenü und Anzeigen im Spiel. Jede Seite bekommt einen eigenen Ort, etwa Taktikraum, Büro oder Trophäengang.
- Kurze Bewegung und eigener Ton je Bauteil, Trainer und Spieler kommentieren mit Witz statt Standardtexten.
- **Schön darf nie unklar sein:** Limette bleibt der nächste Schritt, Schrift mindestens 13 px, Tastatur, Controller, Touch, Vorleseprogramme, hoher Kontrast und reduzierte Bewegung funktionieren weiter. Textur liegt am Rand, nie hinter Zahlen.

## Reihenfolge

| Welle | Nebeneinander | Was du siehst |
|---|---|---|
| 1 | A1 · B1 und M1 · C1, dann C2 | Stilbogen der Spieler und der Menüs, Titelbilder, spielbares Match mit neuer Kamera und Wucht |
| 2 | A2 · B2 mit M2 · C3, dann K4 | Neue Spieler, neuer Titel mit eigenen Knöpfen, Torwartduelle, Einlauf aus dem Tunnel |
| 3 | A3, dann A4, K5 · B3, dann M3 (erste Seiten) · C4 | Spieler mit Charakter, dein Verein im Titel, erste Seiten im neuen Stil, Heldenmoment |
| 4 | C5, C6, C7 nacheinander · R5, dann K1 · M3 (restliche Seiten) | Verschiedene Spielertypen und Tore, Spezialaktionen, neue Akte, Zeitung |
| 5 | R6, danach U3 (zu zweit), K3 | Geschichten und Rivalen, Spiel zu zweit, Fotomodus |
| 6 | V2, W, K2, Rest von X | Licht, Stadion aus Blender, Bolzplatz, letzter Schliff |
| 7 | Z | Gesamtabnahme, dann frage ich nach dem Release |

**Ich warte nicht auf Zwischenfreigaben.** Nur wenn die Figuren nach drei Runden nicht überzeugen, sage ich das offen und frage dich. Die heutigen bleiben so lange im Spiel.

## Arbeitsweise

- Ein Ordner, ein Zweig, keine Worktrees. Höchstens drei Stränge, jede Datei hat je Welle einen Besitzer. `match.page.ts`, `three-pitch.renderer.ts`, `arcade-match.ts` und `tuning.ts` gehören nur dem Gameplay-Strang.
- Commits einzeln nach Pfaden durch mich. `publish.sh` bleibt aus, weil es alles auf einmal vormerkt. Bildentwürfe bleiben in `tmp/`, Halbfertiges kommt nicht nach `src/`.
- Je Paket bauen, von einem unabhängigen Prüfer angreifen lassen, reparieren. Nach C1/C2 drei Prüfer, weil U1 so lange offen war.
- Erste Schritte: ältere `tmp/`-Vorlagen sichern und durch die aus `docs/uebergabe-4.0/` ersetzen; Plan A als `docs/PITCH_LEGENDS_4_0_FIGUREN_TITEL_PLAN.md`, Plan B und C als `docs/PITCH_LEGENDS_4_0_SPIEL_RPG_PLAN.md` ablegen, mit Dateilisten je Paket; Restplan anpassen.
- Blender ohne Fenster und **nur auf dem Prozessor**, weil der Grafiktreiber im Verdacht steht, Bluescreens auszulösen. Keine Downloads, keine fremden Modelle.

## Grenzen und Prüfung

- Simulation: 60 Hz, gleicher Seed ergibt gleiches Spiel, alte Spielstände laden. C1 und C3 bis C7 ändern das Verhalten absichtlich: je eine Erneuerung der Referenz-Hashes mit Begründung und 500 Spielen.
- Balance: 2,2 bis 3,4 Tore, 65 bis 88 % Pässe, Fouls um 0,7. Die RPG-Effekte heben die Tore schon auf 3,1, neue Stärke **ersetzt** deshalb alte Boni.
- C1: Absturztest mit 40 Startwerten zu je fünf Minuten (vorher 39 Abstürze, Ziel 0). Pass-Lektion mit Tastatur zu mindestens 90 % geschafft.
- C3: „Geradeaus ins Tor laufen“ trifft höchstens noch 3 von 8 statt 8 von 8.
- C4: Ein Test prüft für jedes Talent, jede Macke und jede Signatur, dass sie im Spiel etwas ändert.
- Figuren: Ein Prüfer, der sie nicht gebaut hat, ordnet mindestens 5 von 6 Spielern zwischen Spielansicht und Porträt richtig zu.
- Menüs: Ein Test meldet jeden Knopf, Regler und jede Liste ohne eigenes Bauteil, Ziel 0. Bilder aller Seiten auf PC und Handy; vorhandene Browsertests bleiben grün.
- Am Ende jeder Welle, wenn alle Stränge ruhen: `node tools/full-test.mjs --gameplay --animation`, Bilder vergleichen, unter 250 Draw-Calls, nach `develop` zusammenführen, pushen, auf grünes `quality` warten.
- **Hier nicht prüfbar:** echte Bildzeiten, echtes Handy, Controller, Klang und ob es Spaß macht. Laut Log hat diese Fassung noch kein Mensch von Hand gespielt. 15 Minuten von dir am Ende jeder Welle helfen mehr als jedes Skript.

## Arbeitsunterlage je Paket

Aus der Voruntersuchung am Code, englisch wie die Aufträge. Die Entscheidungen oben haben Vorrang. Zeilen und Dateien vor dem Bauen nachprüfen.

- A1 STYLE PILOT. For the player: nothing in the game yet; the owner sees six people with charm beside today's figure. What: first rebuild today's files unchanged in Blender 5.2 and compare. Then a bigger head, slimmer neck, larger eyes with a heavy lid, strong brows, matte skin, three body types. One character is shown in two strengths (about 6.3 and 5.75 heads tall). Sheets: faces, black silhouettes, the same six at match size, portrait, three expressions. At most three correction rounds. Files: tools/blender/build_footballer.py (new style as an option, default output unchanged), tools/pilot-viewer.mjs and .ts, output only in tmp/pilot-style. Proof: a reviewer who did not build it matches match view and portrait for at least 5 of 6; silhouettes differ more than today's. Risk: charm cannot be calculated; this is the biggest risk of the whole plan. Size: medium.
- B1 TITLE PICTURE FOR APPROVAL. For the player: nothing in the game yet; the owner sees the tunnel before kick-off in PC and phone format. What: Blender renders the tunnel (warm lamps inside, floodlit pitch outside, light wall for the list). Posed figures from the game are placed in it. Files, all new: tools/blender/build_tunnel.py, tools/title-pilot.mjs, output in tmp/title-pilot. Proof: two pictures with the real menu on top, text readable, no dark half. Risk: a tunnel can turn bleak again; that is why it is shown first. Render time on the processor is unknown. Size: small to medium.
- A2 THE NEW PLAYERS AND WHO GETS WHICH LOOK (only after the yes to A1). For the player: tall, stocky, lanky, young, old, big-nosed and square-jawed people, recognisable on the pitch. No two team-mates look alike; a 17-year-old looks young. What: pack the files first and prove today's look is unchanged; new head, hands, boots and body; strong face and body bending, age, real shoulder width as far as the joint allows; all 28 hairstyles and 4 beards on the new head with the same numbers; one shared table of head measures for headers, hands on head and portraits; weighted combinations instead of independent dice; loading single detail levels. Existing players keep skin, hair, hair colour and beard. Files: build_footballer.py, public/assets/figures, footballer/figure-shape.ts, figure-assets.ts, modelled-footballer.ts, skin-marks.ts, surface-texture.ts, player-material.ts, footballer-portrait.ts (head position), animation/ball-pose.ts, clips-emotion.ts, clips-touchline.ts, touchline.ts, core/player-appearance.ts, visual-identity.ts, player-style.ts, player-studio-fields.ts. Proof: sheets of every face, body, hair and beard, including hair on the narrowest and widest head; ten squads as silhouettes; existing bone, stretch and contact tests; under 6 MB; old saves load; hashes unchanged. Risk: hair cutting into heads, prints bending on broad chests, hands missing the larger head. Size: large.
- B2 THE NEW TITLE (after the yes to B1). For the player: a place with depth and light and five people who live in it. What: the finished picture as background and foreground, live players with matching light and floor shadow, five fixed characters (captain, joker, keeper, veteran, newcomer) who also play in 'Sofort spielen', glances and two small scenes, four reactions to menu entries, drawn logo, muffled crowd after the first key press. Own framing for PC, phone upright and phone sideways. Picture first, live scene fades in; where 3D is missing the picture stays and the old figure never appears. Files: features/start/*, new title-cast and menu-set files, core/football/practice.ts (looks and names), graphics-capabilities.ts (own rule for the title), audio.service.ts, public/assets/menu, ngsw-config.json, e2e/main-menu.spec.ts (additions only); delete stadium-night.jpg. Proof: existing menu tests unchanged and green; six screen sizes in both languages; start bundle under its warning; opening and leaving 100 times without growing graphics memory. Risk: matter of taste; figures and picture must share one light. Size: medium to large.
- A3 LIVING FACES (first in the figure lane). For the player: players blink, look at the ball and at you, grit their teeth, rejoice and despair; portraits show a mood. What: brows, lids and mouth corners move in the existing shader hook, extended from two to four values; five expressions plus blinking, timed by player seed and display clock; portraits with pose and expression. Files: player-material.ts, three-player.factory.ts, modelled-footballer.ts, helper-bones.ts, a new face-state file, footballer-portrait.ts, portrait.service.ts. Proof: expression sheet named correctly by an independent reviewer for at least 4 of 5; same draw calls; hashes unchanged. Risk: overacting looks cheaper than no face; calm stays the normal state. Size: medium.
- A4 CHARACTER IN MOTION (after A3, same lane). For the player: you know your striker by how he stands, runs and celebrates; the hothead protests, the showman dances. What: one pure function that turns personality, age, position, rarity, nickname and discovered quirks into posture, run, celebration, mood and four habits. Saves nothing. Hidden quirks never show. Files: new core/player-character.ts, animation/locomotion-pose.ts, emotion-pose.ts, clips-emotion.ts, match-moods.ts, celebration-stage.ts, pose-footballer.ts. Proof: a reviewer assigns five personalities from grey film strips, at least 4 of 5; no more foot sliding; hashes unchanged. Risk: habits that repeat too often become a joke; a habit must stop at once when the ball comes. Size: medium.
- B3 MY CLUB ON THE TITLE. For the player: your captain, best player, keeper and manager stand in the tunnel; after a win they laugh, after a defeat heads hang; one card shows last result and next opponent. What: a pure function turns the save into a scene; crest and club colour in the picture; if the owner agrees, the title opens at every fresh start with 'Karriere fortsetzen' selected, as its own last commit. Files: new features/start/menu-story.ts, start component and menu-cast, app.routes.ts, settings page, e2e helpers. Proof: saves after win, defeat, season end, tiny squad and an old save; the save is only read. Risk: opening at the title touches many browser tests. Size: medium.
- NEW FIGURES ON PHONES during matches, only after a measurement on a real phone. Files: graphics-capabilities.ts and quality settings. Size: small to medium.
