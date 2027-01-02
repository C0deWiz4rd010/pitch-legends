# Lane D (Geschichte) – Notizen
Port 4341, Commits nur mit: bash tmp/commit.sh tmp/d/msg.txt <pfade>
## Erkenntnisse
- Route `modes/story` passt schon auf die Regex in app.ts (standalonePage) und auf navAreaFor -> app.ts NICHT anfassen. app.routes.ts und modes.page.ts waren am 02.01. unveraendert (eine Zeile erlaubt, sofort committen).
- Spiele ueber ExhibitionService.start + navigateByUrl('/play'); Ergebnis ueber onResult. rivalTeamIds -> derby, knockout -> bigMatch.
- Im Kaefig (PITCH small) sind Spielstile fast gleich (ai/style.ts CAGE), Stil zeigt sich nur 11 gegen 11.
## Entwurf (Kurz)
Setting: Viertelmannschaften der Hafenstadt Brackwick, eigenes Viertel "Endstation"/"Last Stop" (Linie 9, Platz in der Wendeschleife).
## ENTSCHEIDUNG DES BESITZERS (02.01., per Lead): SCHULMANNSCHAFTEN statt Viertel; Baukaesten+Generatoren (Spieler, Schulen, Bezirke, Turniere, Events); viele Zufallsereignisse; Roguelite mit Pfaden (Rahmen des Modus)
- Leiter: Schule > Bezirk > Stadt > Region > Land. Alle ab 18 (Berufskolleg/Abendschule), Figuren nicht juenger. Ein Schuljahr (Herbst, Winter, Fruehling, Sommer) = ein Lauf. Karte je Halbzeit 6 Stationen. Endlosmodus mit Seed-Wort.
- Eigene Schule: "Kolleg Endstation" (Linie 9, Platz in der Wendeschleife), Stadt Brackwick. Held schlief in der Bahn ein und schrieb sich an der falschen Schule ein. Rivale: Torwart Leander Voigt, Neue Mole.
- Zusatzbeweise: 1000 Seeds Generatorpruefung, Vielfaltsmass, 200 Laeufe gut/mittel/schlecht, kein Pfad/Fund immer der beste, Siegquote je Jahr.
## WANDKARTE (Wunsch des Besitzers, hohe Messlatte, VOR den Seiten bauen)
Gerollte Schulwandkarte als Hauptbildschirm. 4 Massstaebe (Bezirk, Stadt, Region, Land), GROSS (groesser als Schirm, Ziehen/Zoomen), DETAILLIERT (einzelne Haeuser, Kraene, Gaerten, Tram...), NICHT BILLIG (4-6 Druckfarben, Schraffur, Fehldruck, Leinen, Falten, Passermarken, Blattnummer). Wollfaden = Pfadkarte der Halbzeit, Stationen an echten Orten. Kacheln auf Canvas, lebende Dinge darueber. Budget: erstes Blatt <1.5 s, kein Task >50 ms beim Bewegen, <120 MB. Keine Kreise+Linien, keine Emoji, keine Zufallskleckse. Mind. 3 Runden: tmp/d/karten/r1..r3, 6 Seeds x 4 Massstaebe, kritisch ansehen. 1000-Seed-Beweis (keine Schriftueberlappung, keine Schule im Wasser, alles erreichbar). Spaeter fuer die Karriere-Liga nutzbar (Ligaseite NICHT aendern). Bilder fuer Blender -> BILDER.md.
## Engine-Fakten
- Kaefig Abstand 0: S .50 U .38; 4: .30/.40; 8: .13/.35; 14: .03. 11er: 0 .43/.35; 4 .40/.23; 8 .25/.30. ~0.45 s Kaefig, ~0.75 s 11er je Spiel.
- Hebel, die die Engine wirklich liest: attributes, traitIds, dna.quirks/signatures, talentRanks, morale (+-4%), form (+-4%), fitness, training.buffs (EffectSpec mit Bedingungen -> Traeger der Fundsachen), team.partners (Duo), tactics/formation, Wetter, stadium.atmosphere (Nacht), derby, bigMatch(knockout).
- Ereignisse: goal(playerId, assistName, ownGoal), save(keeper id), red/yellow, injury, match.penalty (Seite des Foulenden), shots[], shootout.takers, endingFitness, participation.
## ENTSCHEIDUNG DES BESITZERS (02.01., per Lead): SCHULMANNSCHAFTEN statt Viertel; Baukaesten+Generatoren (Spieler, Schulen, Bezirke, Turniere, Events); viele Zufallsereignisse; Roguelite mit Pfaden (Rahmen des Modus)
- Alles im Plan docs/PITCH_LEGENDS_4_0_GESCHICHTE_PLAN.md. Stadt Brackwick, eigene Schule Kolleg Endstation, Rivale Leander Voigt (Neue Mole).
- Zusatzbeweise: 1000 Seeds Generatorpruefung, Vielfaltsmass, 200 Laeufe gut/mittel/schlecht, kein Pfad/Fund immer der beste, Siegquote je Jahr.
## WANDKARTE (hohe Messlatte, VOR den Seiten bauen; letzte Fassung des Leads)
- Hauptbildschirm = KLASSENZIMMER, Karte das Groesste darin (2/3 Breite, fast ganze Hoehe) + Tafel (naechster Gegner, EIN naechster Schritt), Fenster (Jahreszeit/Wetter), Heft (Mannschaft), Brett (Zeitung), 1-2 Maenner. Zweite Entfernung: herantreten, Karte fast fensterfuellend, Streifen mit naechstem Schritt + Rueckweg. Handy hochkant Karte oben gut halbe Hoehe. Nicht ueberladen.
- 4 Massstaebe (Bezirk Strassen+Haeuser, Stadt, Region, Land), viele Symbolvarianten, 4-6 Druckfarben, Schraffur, Fehldruck, Leinen, Falten, Passermarken, Blattnummer, Jahreszeiten, Nacht, etwas Leben (Faehre, Bahn, Rauch). VERBOTEN: Kreise+Linien, flache Vielecke, Emoji, gleichmaessig gestreute Symbole, Zufallskleckse, gleiche Strichstaerke.
- Budget: erstes Blatt <1.5 s, kein Task >50 ms beim Bewegen, <120 MB. Kacheln auf Canvas, live darueber.
- Mind. 3 Runden: tmp/d/karten/r1..r3, 6 Seeds x 4 Massstaebe, kritisch ansehen, Maengelliste; beste Bilder in NOTES nennen. 1000-Seed-Beweis. Ligaseite NICHT aendern. Blenderwuensche -> tmp/d/BILDER.md.
## Engine-Fakten
- Kaefig Abstand 0: S .50 U .38; 4: .30/.40; 8: .13/.35; 14: .03. 11er: 0 .43/.35; 4 .40/.23; 8 .25/.30; 14 .08/.30; 20 0. ~0.45 s Kaefig, ~0.75 s 11er je Spiel (40 Spiele je Wert).
- Hebel, die die Engine wirklich liest: attributes, traitIds, dna.quirks/signatures, talentRanks, morale (+-4%), form (+-4%), fitness, training.buffs (EffectSpec mit Bedingungen -> Traeger der Fundsachen), team.partners (Duo), tactics/formation, Wetter, stadium.atmosphere (Nacht), derby, bigMatch(knockout).
- Ereignisse: goal(playerId, assistName, ownGoal), save(keeper id), red/yellow, injury, match.penalty (Seite des Foulenden), shots[], shootout.takers, endingFitness, participation.
- Plan geschrieben+committet. NAECHSTES: Kartenstudie.
## STOPP AUSSEHEN (Lead, 02.01.): Besitzer waehlt aus 5 Entwuerfen, die jemand anders macht. Kein Zeichnen, keine Startseite, keine Bildrunden, bis der Lead die Entscheidung schickt.
- Weiter: Jahr, Turniere, Wege, Baukaesten, Leute, Texte, Folgen, Speichern, Tests und KARTENGEOMETRIE als reine Daten (4 Massstaebe; Art, Ort, Groesse, Richtung, Hoehe) + nur schlichtes Pruefbild.
- Bisher KEINE fertigen Kartenbilder. Angefangen und aufgehoben: tmp/d/karten/look/inks.ts (Druckfarben je Jahreszeit), symbols.ts (Baeume, Schiffe, Staedte, Leuchtturm, Ungeheuer als Canvas-Zeichnungen). Nie ausgefuehrt, nie angesehen. Gedruckte Woerter: src/app/data/story-mode/atlas-words.ts.
- Bezirksgeometrie fertig + committet: core/schoolworld/map/{shapes,field,sheet,letters,build,blocks,district}.ts. Pruefbilder (kein Entwurf!): tmp/d/karten/debug-district-1..6.png, erzeugt mit tmp/d/debug-map.ts + svg2png.mjs. Fuer Entwurfszeichner brauchbar: 1 und 3. 1000 Startwoerter: 0 Fehler (tmp/d/seeds-district.ts).
- NAECHSTES: Namen/Schulen-Generator, dann Jahr/Turniere/Wege, dann Szenen; Stadt/Region/Land-Geometrie danach.
- Geschrieben (noch nicht committet): core/schoolworld/{seed-word,choose,world,term-path}.ts, core/story/{year,rules,scene,squad,match,cast,engine,paper}.ts, models/story-mode.model.ts, data/story-mode/{school-words,written-schools,people,finds,year-words,promises,lessons,headlines}.ts. Ablauf = act(world, state, action). FEHLT: data/story-mode/scenes/{index,story,events,after}.ts (Texte), dann Tests, 200 Laeufe (tmp/d/runs.ts), Speichern (story.service), Seiten spaeter.
- COMMITTET: Ablauf, Leute, Texte (200 Szenen), Speichern (story.service.ts, story-sideline.ts), Specs story.spec.ts + schoolworld.spec.ts (20 Tests gruen). 1000 Welten: 0 Fehler (tmp/d/worlds.ts). Helfer: tmp/d/r.sh <skript>, tmp/d/t.sh <specs>, tmp/d/runs.ts (geschaetzte Laeufe), tmp/d/real.ts + realstat.cjs (echte Spiele).
- Echte Spiele vor SMALL_EDGE: Jahr 1-5 Siegquote 52/61/55/52/60 %. Hallenspiele zu leicht -> SMALL_EDGE 6. Neu messen.
- NAECHSTES: messen (Nutzen je Station/Fund, Vielfalt), Karte Stadt/Region/Land als Daten, Seiten (ohne Hauptbild-Aussehen), EINBAU.md, BILDER.md, R6-Teile Karriere, Log.
- COMMITTET: Karte Stadt/Region/Land als reine Daten: map/wide.ts + wide.spec.ts (wideSheet(world, 'city'|'region'|'country')); 1000 Welten x 3 Karten = 0 Fehler (tmp/d/wides.ts, Bilder tmp/d/karten/debug-{city,region,country}-{1..4}.svg/.png, nur Rohbild). place.way = Weg von zu Hause.
- Echte Spiele nach SMALL_EDGE (20 Geschichten x 5 J, 1100 Pokalspiele): Siegquote 47/44/56/50/50 %, fuenf gegen fuenf folgt jetzt dem Staerkeunterschied.
- IN ARBEIT: Seiten in src/app/features/story (face, scene, cards, ways, match fertig geschrieben, noch nie gelaufen; fehlen: report, cup, team, schools, chronicle, begin, story.page, Route).
- COMMITTET: Seiten features/story + Route modes/story + Kachel auf /modes. Server Port 4341 als Hintergrundaufgabe. play.mjs spielt im Browser, Bilder tmp/d/bilder.
- FERTIG bis auf Aussehen von Hauptbildschirm/Karten (Entscheidung des Besitzers fehlt). Commits: ac158f7 Seiten, ad6af7a Abstimmung, fcf71fd Karriere-Teile, afd0d01 Vornamen, bf4682b Kleinfeld+Anfuehrungszeichen+e2e, danach Log. EINBAU.md und BILDER.md geschrieben.
- Kartenbilder fuer die Entwuerfe (nur Pruefbilder): tmp/d/karten/debug-district-1/3, debug-city-3, debug-region-1/3, debug-country-3.
- Seitenbilder: tmp/d/bilder/{year-de,year-en,v}. Messungen: runs-final.txt, rr0-3.txt (vor SMALL_EDGE 9), rs0-2.txt (danach).

KARTE UEBERGEBEN: db5ce50
- core/schoolworld/map gehoert jetzt dem Kartenbauer, ich fasse es nicht mehr an. Winkelfunktionen NUR aus core/schoolworld/exact.ts (nie Math.sin/cos/atan2): schoolworld-exact.spec.ts prueft das mit gestoerten Nachkommastellen. Stand: 6/6 Tests (exact, district, wide), 1000 Welten 0 Fehler.
- Commits der Nacharbeit bisher: f2d977a Rivale, 522dcb0 Ausgaenge, 556a175 Regeln/Funde/Bauten/Aufstieg/Abschiede, db5ce50 Winkel, 2a2fa53 Texte und Enden. OFFEN: e2e mit IndexedDB, Messung mit echter Engine, Paare neu messen, ein Jahr im Browser DE/EN, Plan und Log.

NACHARBEIT FERTIG: 7ea3480
- Commits der Nacharbeit: f2d977a, 522dcb0, 556a175, db5ce50, 2a2fa53, 72a4382, 4568c61, bb7b7cf, 032becf, 98befaf, 7ea3480. Offene eigene Aenderungen: keine.
- Gemessen mit der Engine vom Stand 032becf (Torwartduelle von Spur E noch NICHT drin): tmp/d/h5-*.txt (node tmp/d/small.cjs h5), Lampe tmp/d/p3-*.txt, Jacken tmp/d/p2-*.txt, Enden tmp/d/ends.ts, Wiederholungen tmp/d/freq7.txt, Gegenprobe tmp/d/mut/result.txt.
- NACH SPUR E neu messen: node tmp/d/head-build.cjs real real5, dann je Prozess node tmp/d/real5.mjs <start> 7 7 > tmp/d/h5-<k>.txt; node tmp/d/small.cjs h5. Lampe: node tmp/d/head-build.cjs pairs3. Regler: SMALL_EDGE, autumnEdge, SUMMER_EDGE in core/story/year.ts, ENDLESS_MAX in core/story/rules.ts.
- features/story ist frei fuer den Seitenbauer. Was er wissen muss, steht in EINBAU.md.
