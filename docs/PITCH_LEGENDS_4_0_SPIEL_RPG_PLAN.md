# Pitch Legends 4.0: Gameplay, RPG und Extras

Stand: 01.01.2027. Anlass, Entscheidungen, Reihenfolge, Arbeitsweise und Grenzen stehen im [Figuren- und Titelplan](PITCH_LEGENDS_4_0_FIGUREN_TITEL_PLAN.md).

## Plan B: Gameplay und RPG

#### C1 Saubere Grundlage
- U1-Befunde: Absturz nach Rot, Pass-, Schuss-, Ecken- und Kopfball-Lektion, gehaltene Tasten, Gerätenamen, Neuladen und Zurück, Fokus, Vorleseprogramme.
- Niemand steht mehr neben einem freien Ball. Ballannahme für Mensch und Computer auf gleicher Grundlage.
- **Nur Männer:** Vornamen in `world-generator.ts` nur noch männlich. Eindeutig weibliche Vornamen in alten Spielständen werden beim Laden ersetzt, selbst vergebene Namen bleiben. Frisuren wie Doppeldutt werden nicht mehr zufällig vergeben, die weibliche Körperbasis fliegt aus dem Restplan.
- Vorher messen: Tore nach Art, Tore je Ecke, „um den Torwart herumlaufen“.

#### C2 Näher und wuchtiger
- Spieler in offener Lage rund 10 %, im Strafraum rund 12 % der Bildhöhe, Zoom in drei Stufen. Tor und Torwart sind beim Schuss im Bild. Dazu die U1-Kamerafehler.
- Grätsche, Schulterduell und Sturz bekommen kurzen Stopp, Schlag, Vibration und Rasenfetzen, leicht übertrieben. Raunen bei knappen Schüssen.

#### C3 Echte Duelle mit dem Torwart
Er kommt heraus und wirft sich auf den Ball. Man muss lupfen, früh schießen, täuschen oder vorbeigehen. Dieselben Regeln gelten für beide Seiten.

#### C4 Versprechen halten, dann ein Held in jedem Team
- Erst alles reparieren, was die Spielerakte verspricht, aber nicht wirkt.
- Dann: Gutes Spiel füllt den Fokus eines Stars. Auf Knopfdruck wirkt seine Signatur etwa zehn Sekunden, sichtbar an Figur, Ring, Publikum und Einblendung. Der Gegner kann das auch.

#### C5 Spielertypen und verschiedene Tore
Zwei Stürmer mit verschiedenen Builds spielen auch unter Computersteuerung verschieden. Mehr Flanken, Rückpässe, Abpraller und Fernschüsse.

#### C6 Spezialaktionen
Außenrist, Flatterball und Rabona-Flanke als echte Aktionen, dazu bessere Faustabwehr und schneller Abwurf für Torhüter. Jede hat einen Preis, keine ist immer die beste.

#### C7 Standards als Moment (bisher U2)
Vorschau der Flugbahn, kurze lesbare Pause, drei Eckenvarianten und ein Freistoß von außen.

#### R5 Charakterkarte, Wachstum und Belohnung
Die Akte zeigt einen Menschen statt neun Zahlenebenen. In neuen Karrieren starten etwa fünf Schlüsselspieler mit offenem Entwicklungsweg. Regelmäßige Ziele, echte Wahl beim Aufstieg, eine eigene Szene bei der Evolution. Pokale, Medaillen und Packs werden mit Blender gerendert.

#### R6 Menschen und Rivalen
Jeder Verein bekommt einen Rivalen, persönliche Rivalen entstehen aus echten Spielszenen. Drei kurze Geschichten, die sich merken, was du versprochen hast.

## Plan C: Kreative Extras und „alles funktioniert“

#### K Extras (gibt es heute nicht)
- **K1 Zeitung nach dem Spiel:** Titelseite mit gerendertem Bild deines Helden, Schlagzeile aus echten Szenen, Spitznamen und Rivalen.
- **K2 Bolzplatz:** Käfig zwischen Häusern bei Sonnenuntergang als eigener Spielort für kleine Spiele, mit Blender gebaut.
- **K3 Fotomodus:** in Pause und Wiederholung frei drehen, Pose und Rahmen wählen, Bild lokal speichern.
- **K4 Ein Faden vom Titel zum Anpfiff:** Der vorhandene Einlauf (`intro-director.ts`) startet im selben Tunnel wie das Titelmenü.
- **K5 Album mit Charakter:** Das vorhandene Sammelalbum zeigt die neuen Porträts mit Pose und Spitzname.

Extras kommen nur dazu, wenn das Kernpaket ihrer Welle fertig ist. Sie dürfen nichts aufhalten.

#### Q Funktionsdurchgang
- Am Ende jeder Welle geht ein Prüfer alle Seiten aus `app.routes.ts` durch, auf Deutsch und Englisch, mit Tastatur, Touch und nachgestelltem Controller, im PC- und Handyformat. Jeder Knopf muss etwas tun, kein Text darf etwas Falsches versprechen.
- Ganze Abläufe: neue Karriere bis Saisonende, Transfer, Training, Legends, Turniere, Herausforderungen, Tutorial, alter Spielstand.
- Funde landen in `docs/PITCH_LEGENDS_4_0_FUNDE.md`. Fehler behebe ich in derselben Welle. Verbesserungen setze ich nach Nutzen um; was offen bleibt, steht dort mit Grund.
- **Fertig heißt:** kein bekannter Absturz, keine tote Funktion, keine Sackgasse, alle Tests grün.

## Arbeitsunterlage je Paket

Aus der Voruntersuchung am Code, englisch wie die Aufträge. Die Entscheidungen oben haben Vorrang. Zeilen und Dateien vor dem Bauen nachprüfen.

- C1 CLEAN BASE. For the player: no crash after a red card, nobody stands beside a loose ball, own team-mates control the ball as well as the opponents, every lesson reacts. What: U1 findings 1, 2, 4, 5, 7 (measure only), 8 to 10, 12, 13, 15; one base for the first touch of human and AI side, by raising the human side; first names that match the bodies. Before any change, in its own commit: count goals by kind and goals per corner, and add a scripted player who runs round the keeper. Files: rules/fouls.ts, actions/reception.ts, actions/pass.ts, tuning.ts, tutorial.ts, training.ts, scenario.ts, lesson and training panels, match.page.ts, data/world-generator.ts, tools/balance-check.ts, tools/solo-check.ts, engine-golden.spec.ts. Proof: a failing test first for the crash and the loose ball; the measuring commit leaves all 15 hashes unchanged; then one deliberate renewal with 500 matches in the corridor. Risk: more interceptions push passes towards 65 %; change one thing at a time. Size: medium.
- C2 CLOSER AND HEAVIER (after C1, same lane). For the player: you recognise who you are steering, goal and keeper are in the picture when you shoot, tackles and shoulder duels land. What: about 10 % figure height in open play and 12 % in the box, zoom with three steps that is remembered, calm following, U1 camera faults 3, 6, 11 and 14, less foot sliding; tackle, shoulder duel and fall get a short stop, thud, rumble and turf; a groan for a near miss and a crowd swell that is no longer overwritten. Files: broadcast-camera.ts, three-pitch.renderer.ts, foot-planner.ts, core/football/impact.ts, impact-time.ts, match.page.ts, audio.service.ts, haptics.service.ts, settings and pause menu. Proof: hashes unchanged; before and after pictures of the same scenes; the steered man leaves the picture no more often than today; under 250 draw calls. Risk: less overview for passes; zoom and radar are the way out. Size: medium.
- C3 REAL ONE ON ONES. For the player: alone before the keeper you must chip, cut, shoot early or go round him; a ball pushed too far is his. What: a visible wind-up, then smother or spread; clear outcomes (won, poked loose, missed, foul with penalty); tricks count against keepers; the same rule for human and AI; only in clear situations. Files: ai/keeper.ts, ai/keeper-body.ts, keeper-ai.ts, actions/tackle.ts, skill.ts, kick.ts, dribble.ts, rules/fouls.ts, tuning.ts, animation/clips-keeper.ts, challenge-check.ts, solo-check.ts. Proof: running straight into the goal falls from 8 of 8 to at most about 3 of 8; the scripted runner does not beat patient passing in whole matches; penalties counted before and after; 500 matches in the corridor; one deliberate hash renewal; old mid-match saves load. Risk: too strong and goals drop, too weak and nothing changes. Size: medium.
- C4 KEEP THE PROMISES, THEN A HERO IN EVERY TEAM (two commits, engine lane). For the player: what the sheet says is true; and each team has one star whose focus fills through good play. Press the button and his signature wakes for about ten seconds, with a caption that gives nickname and effect. The opponent's star can do it too. What: first repair 'Tandemspieler', evolution path B, equal weather and derby rules in played and simulated matches, the overall number, and test the keeper reflex timing; the 8 dead actions are labelled honestly. Then open the existing focus meter to both sides, with one star per team; Mythic players keep their larger version. Files: services/arcade-match.ts, match-engine.service.ts, season.service.ts, core/rpg/signatures.ts, stat-block.ts, partners.ts, ai/keeper-body.ts, tuning.ts, three-pitch.renderer.ts, lower-third.ts, match.page.*, focus-meter, tactics page, control-bindings.ts, texts, player-detail (wording). Proof: a table test that every talent, trait, quirk and signature changes a value the engine reads; same strength and duration for human and AI; 1 to 2 hero moments per team and match; 500 matches with the share of goals in hero moments. Risk: effects already lift goals from 2.28 to 3.09 (measured in the 3.0 log), so the hero moment must replace automatic bonuses, not add to them. Size: medium to large.
- C5 PLAYER TYPES (engine lane, first). For the player: two strikers with different branches play differently even when the computer steers them; goals come from crosses, cut-backs, rebounds and distance, not always from the middle. What: archetype, branch and signature steer the runs and choices of the AI; strengthen the two or three rarest kinds of goals from the count in wave 1; replace flat attribute points by one noticeable effect per branch. Files: ai/strengths.ts, attack.ts, carrier.ts, tactical-intent.ts, aerial.ts, actions/shot.ts, tuning.ts, data/talents.ts, core/rpg/effects.ts, talent-preview.ts, tools/balance-styles.ts. Proof: same player and seeds, branch A against B, clearly different numbers of runs and shots with similar win rates; goal kinds before and after; 500 matches. Risk: highest balance risk, passes have little room; one change per commit. Size: large.
- C6 SPECIAL MOVES, FIRST HALF (after C5). For the player: a learned action is a move you see and press: outside-of-the-foot shot, knuckleball, rabona cross. Keepers who learned it punch further and throw faster. What: own ball path, own animation and a price for each move; abilities everybody has today stay. Files: data/actions.ts, actions/shot.ts, pass.ts, release.ts, ai/carrier.ts, ai/keeper-body.ts, tuning.ts, animation/clips-ball.ts, clips-keeper.ts, control-bindings.ts, controls page. Proof: one test per move for path, price and who can do it; no move is best in every situation; use and success counted. Risk: the modifier button is already busy, so the button plan comes first. Size: large.
- C7 SET PIECES AS A MOMENT (after C6; may be swapped with it). For the player: you see where the corner will land, have time to choose your man, and pick one of three ideas. What: preview from the same function as the kick; a readable, skippable pause before dangerous set pieces instead of 0.42 s; three corner routines and one wide free kick. Files: rules/restarts.ts, set-pieces.ts, aim-preview.ts, tactics.model.ts, tactics page, match.page.ts. Proof: preview and flight agree; goals per corner at most 1.5 times the wave 1 count; old saves load. Risk: more waiting. Size: large.
- R5 CHARACTER CARD AND GROWTH (beside the engine lane). For the player: the sheet shows one person: figure, nickname, what he can do, how he plays, next goal. In a new career about five key players start with an open branch; every level brings a real choice. What: three headings instead of nine layers, smoother levels in the middle, signature progress independent of match length, a 'decide later' button. The open branch is set in the career start flow, not in createNewGame. Files: player-detail, player-sheet/*, progression.ts, core/rpg/evolution.ts, personal-goal.ts, auto-build.ts, rpg.service.ts, season.service.ts. Proof: ten-season run with three seeds stays in today's range; old saves lose nothing. Risk: faster growth can inflate the league. Size: large.
- R6 PEOPLE AND RIVALS. For the player: one rival for every club, personal rivals born from real match events, and three short stories that remember what you promised. Files: core/career/rivalry.ts, dressing-room.ts, core/rpg/story.ts, social.ts, data/story.ts, season.service.ts, dashboard, lower-third.ts. Proof: every story starts, survives saving, and ends even if the player is sold; ten-season run; the owner reads all texts. Risk: weak texts do harm. Hashes unchanged if rivals use their own random stream. Size: medium.
- U3 TWO PLAYERS ON ONE SCREEN, as already prepared. Hashes stay unchanged as long as there is no second seat. Files: the match engine, match page, renderer, quick match. Therefore after R6, not beside it. Risk: two real gamepads are needed for a real test. Size: large.

## Berichtigungen und Kollisionen

BASIS. I read the code, the docs and about a dozen saved pictures. I ran no build, test, browser or Blender. "Read" means seen in code, "seen" means seen in a picture, "est." is my judgement.

CONFIRMED, can be relied on
- Players (read): the face changes only by millimetres or a few percent, and recipe.shoulderWidth is never used by the modelled figure. setExpression ignores the brow, and the faceMotion attribute is all zeros.
- Players (seen): in gallery-builds the builds can hardly be told apart. Faces 1 and 2 are visibly rounder, but it is still one man with other hair. Every head stands on a neck almost as wide as the jaw.
- Keeper (read): handlePostsAndKeeper stops as soon as anybody owns the ball. Pressure tackles and tricks leave keepers out. An AI keeper cannot take the ball off a carrier's feet.
- RPG (read): 8 of 12 unlockable actions do nothing. The focus meter fills only for a side with a Mythic player. Simulated matches always use clear weather and carry no derby flag. 'Tandemspieler' has no effect, because the match reads the stored pair strength, which ignores the trait.
- Title (read): the start route opens the dashboard when a save exists. stadium-night.jpg is unused but downloaded by everyone.

WRONG OR INCOMPLETE
1. Players, package 4: "moves no golden hashes" is wrong.
   - The match hash includes the event list, and events carry player names. The reference matches use createNewGame.
   - Changing first names therefore renews the hashes. The name fix belongs in an engine package; looks alone do not touch the hash.
2. Players: 12 stored face and body shapes, with hair following the nearest corner, are more expensive than needed.
   - Today's face and body bending already moves hair, beard and glasses with the head.
   - The Blender script already has one HEAD_SIZE constant that scales head and hair together. The eye and jaw helper joints must follow it, and the neck must be taken out of that scaling.
   - So first try a bigger head, a slim neck and much stronger bending. Model extra shapes only where that fails. The pilot becomes cheaper.
3. Players: new face numbers 8 to 11 are not free. Loading a saved look accepts only 0 to 7 and replaces anything else, so the limit must be raised in the same step.
4. Players: wider shoulders by bending alone only go so far, because the arm joint stays put. My estimate is a few percent before the sleeve looks wrong. The pilot must show the limit.
5. Gameplay: "blocks have no impact kind" is wrong. Blocked shots already have a kind, a camera shake and a strength. What is missing is tackle, shoulder duel and fall. A won tackle only rumbles.
6. Gameplay: a 10 % figure height is not a big step everywhere.
   - At kick-off the man in the middle is already about 85 of 900 pixels, and in the cross scene about 90 to 100 (measured by eye).
   - The gain is in open play, where the earlier study calculated 7.3 %. I would try about 10 % in open play and 12 % in the box and in duels, and let the owner compare.
7. Gameplay: the camera already has a zoom value and four presets. What is missing is the setting, remembering it, and framing.
8. Gameplay: the unfair first touch is confirmed (AI +10, +8 more for the intended receiver; human side +14 / +7 / +1; pressure and body angle count only for the steered man). But do not add pressure to the AI first: passes are at 67.5 % and the floor is 65 %. Raise the human side to the same base.
9. RPG: "whoever has not learned it cannot do it" would take things away.
   - Every keeper already punches in a crowd, kicks long and can be sent out by button. Everybody can do the step-over.
   - Those nodes must become better versions. Only truly new moves (outside-of-the-foot shot, knuckleball, rabona) may be exclusive.
10. RPG: a few open branches in new careers need not move the hashes, if the choice is opened in the career start flow and not inside createNewGame.
11. Title, T1: "the quickest visible gain" is true only for phones and for computers without a graphics card.
   - A PC with a graphics card already shows the modelled figure.
   - In this project's test browsers the old figure appears because the switch file tmp/software-gl exists; an earlier report here shows 6 to 9 ms per picture. Whether the owner's own browser uses the graphics card was not checked.
   - T1 therefore becomes part of the title build, not a package of its own.
12. Title, T2: a live 3D tunnel with three baked light amounts is too much for a fixed camera.
   - Better: Blender renders a finished high-quality picture of the tunnel, split into background and foreground, plus a mask for the club colour. The live players stand in it with matching light and a real floor shadow.
   - It looks better and costs little. New figures do not force a new picture, except the still used when 3D is missing.

NOT CHECKED BY ME
- Path B of the evolutions, the keeper reflex timing, and the calculated effect sizes of talents.
- That Blender 5.2 rebuilds today's files the same way. I only saw that it is installed and contains the needed volume module.

1. FIGURE PROPORTIONS AGAINST THE SIMULATION
- I found no use of height or looks in the match engine, so reach, headers and tackles are calculated without them. The new look cannot change a match.
- Condition: the 16 posed joints stay where they are. A head of about 5.75 heads per body height fits that. A strong cartoon (about 4.5) does not.
- What must move together with the head sits in the drawing only: header contact in ball-pose.ts, hands on the head, drinking, portrait framing. One shared table, done in A2.
- Visible body and real reach drift apart if heights spread too far. I would stay near today's 169 to 193 cm at first and let shoulders, build and head make the difference.

2. FIGURES AGAINST PORTRAITS
- Faces change once, in A2. The portrait position moves with them in A2; mood and pose follow in A3.
- The portrait cache therefore gets a new version twice. That costs a short reload, nothing else.

3. FIGURES AGAINST THE TITLE
- The title uses a rendered picture with live players in front. It can be built with today's figures and gets the new ones automatically.
- Only the still for devices without 3D must be taken again, with one command.
- Both need the same degree of seriousness, so the style decision comes before the final cast.

4. CAMERA AGAINST FIGURES
- The camera distance decides how much detail is worth modelling. C2 and the pilot are judged at the same stop, and the pilot sheet shows the six at the new distance.

5. RPG AGAINST HASHES AND BALANCE
- Packages that move hashes: C1, C3, C4, C5, C6 and C7. They form one lane, strictly one after another, each with one renewal, a reason in the log and 500 matches.
- C1 also takes the name fix, because names are part of the hash.
- The effect layer already adds about 0.8 goals. New strength always replaces old flat bonuses. Order: keeper first (lowers goals), hero moment second (raises them).
- R5 must not touch createNewGame, otherwise it collides with the engine lane.

6. U1 REPAIR
- It shares match.page.ts, the renderer and the engine with gameplay. So it is not a separate job: C1 takes lessons and engine faults, C2 takes the camera faults. Nothing else touches these files in wave 1.

7. FILES SHARED BY SEVERAL PACKAGES, with one owner at a time
- tuning.ts, arcade-match.ts, the golden test: engine lane only.
- match.page.ts and three-pitch.renderer.ts: engine lane only. The title sets its looks in practice.ts, and character reaches the match through the figure files.
- build_footballer.py, player-material.ts, figure files, portrait: figure lane only.
- features/start/*: title lane only. audio.service.ts: C2 in wave 1, B2 in wave 2.
- clips-emotion.ts: A2 in wave 2, A4 in wave 3.
- season.service.ts: C4 in wave 3, R5 in wave 4, R6 in wave 5.
- clips-keeper.ts: C3 in wave 2, C6 in wave 4.

8. ONE WORKING TREE
- At most three lanes at once. Each commits only its own files.
- The full test run, screenshots and publishing happen when all lanes pause, because a half-finished lane breaks the build for everyone.
- The balance run starts only from a committed state of the engine lane.
- Rendering and balance runs both load the processor. Not at the same time, or the time limits of the tests give false alarms.
- Frame times can only be measured without the switch file tmp/software-gl.

CRITICAL FILES FOR IMPLEMENTATION
- C:\Meine Projekte\pitch-legends\tools\blender\build_footballer.py
- C:\Meine Projekte\pitch-legends\src\app\features\match\footballer\figure-shape.ts
- C:\Meine Projekte\pitch-legends\src\app\features\start\menu-stage.ts
- C:\Meine Projekte\pitch-legends\src\app\core\football\ai\keeper.ts
- C:\Meine Projekte\pitch-legends\src\app\core\services\arcade-match.ts
