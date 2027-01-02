# Einbau der Geschichte: was andere Dateien brauchen

Erledigt (je eine Zeile, Dateien waren unveraendert):
- `src/app/app.routes.ts`: Route `modes/story` -> `StoryPage`.
- `src/app/features/modes/modes.page.ts`: Kachel "Endstation / Last Stop".

## Titel (Spur B)
Eintrag neben Karriere und Schnellspiel, sobald der Hauptbildschirm entschieden ist:
- Ziel `/modes/story`. Text `Endstation` / `Last Stop`.
- Laeuft schon eine Geschichte: `inject(StoryService).story()` ist dann nicht null; Untertitel aus `story.year`, `story.part`, `story.word`. Der Dienst liest nur den eigenen Speicherplatz `pitch-legends:legends-story:v1`.

## Hauptbildschirm (Klassenzimmer, D2 baut die Seite)
Alle Teile sind eigene Bausteine mit `story` als Eingang und koennen neu angeordnet werden: `app-story-ways` (wohin), `app-story-scene`, `app-story-cards`, `app-story-match`, `app-story-report`, `app-story-cup`, `app-story-team`, `app-story-schools`, `app-story-chronicle`, `app-story-ending`, `app-story-begin`. `StoryPage` entscheidet nur, was gezeigt wird.
`app-story-match` hat zusaetzlich die Eingaenge `kicked`, `standing`, `again` und den Ausgang `giveAway` (Frage nach einem verlassenen Spiel): bitte beim Umordnen mitnehmen, e2e/story.spec.ts prueft sie ueber `story-left`, `story-play`, `story-forfeit`. `app-story-cards` zeigt auch Wetterwahl, Sonderregel, "noch einmal spielen" und den Ziegeltausch.
Karten: core/schoolworld/map gehoert dem Kartenbauer.
- Bezirk: `districtSheet(world)` aus `core/schoolworld/map/district.ts`.
- Stadt, Region, Land: `wideSheet(world, 'city' | 'region' | 'country')` aus `core/schoolworld/map/wide.ts`.
- Jeder Ort hat `id` (bei Schulen die Schul-Id), Lage, Schriftplatz und `way` (Weg von zu Hause). Haeuser haben Art, Lage, Groesse, Richtung und Hoehe.

## Spielseite (Spur C): fertiger Patch
`node tmp/d/patch/match-page.cjs --apply` aendert nur `src/app/features/match/match.page.ts` (zuletzt geprueft am 02.01. gegen den Stand mit offenen Aenderungen von Spur C: passt; acht Stellen, jede muss genau einmal da sein, sonst wird nichts geschrieben). Ohne `--apply` entsteht eine Kopie unter `tmp/d/patch/`; die Typpruefung dieser Kopie ist sauber (`npx tsc -p tmp/d/patch/tsconfig.json`, EXIT 0). Gelaufen ist der Patch im Browser NICHT.
Die neuen Felder stehen schon in `exhibition.service.ts`: `onCheckpoint`, `resume`, `reportAtWhistle`, `walkOn`. Andere Aufrufer setzen sie nicht, fuer sie aendert sich nichts.
1. `saveCheckpoint()` gibt den Zwischenstand auch an `exhibition.onCheckpoint`. Ohne das gibt es in der Geschichte nach einem Abbruch keinen Zwischenstand, nur einmal "von vorn".
2. `exhibition.resume`: das Spiel geht von dort weiter, ohne Vorschau. Misslingt es, wird angepfiffen; der Zwischenstand der KARRIERE wird dabei nicht mehr geloescht (heute wuerde `checkpoints.clear()` ihn treffen).
3. `walkOn`: Vorschau wird uebersprungen, der Einlauf bleibt.
4. `reportAtWhistle`: das Ergebnis wird beim Abpfiff gemeldet, nicht erst mit "Weiter". `report()` meldet nur einmal.
5. Vorschau einer Partie ausserhalb der Karriere zeigt deren eigenes Wetter.
- Wunsch: Einblendung unten vor dem Anpfiff mit dem Kapitaen des Gegners. Text: Name + `school.captain.line`.
- Wunsch: `match.night` setzt nur `stadium.atmosphere`. Ein kleiner Platz ohne Tribuene (Wendeschleife) und der Kaefig waeren die richtigen Orte (K2).

## Karriere (season.service.ts, Dashboard, lower-third.ts)
EINGEBAUT am 02.01.2027 (Spur D3, 6955db9 bis 99288dc), die Schritte unten sind erledigt und zum Teil anders geloest. Dateien: `core/career/club-rivals.ts`, `personal-rivals.ts`, `story-arcs.ts`.
1. Neue Karriere und Laden alter Staende: `game.world.rivalries.push(...missingRivalries(game.world))`, danach `rivalTeamIds` der beiden Vereine ergaenzen wie in `generators.ts` Zeile 325 bis 330. Kein Zugriff auf einen Zufallsstrom der Spiele, Hashes bleiben.
2. Zwei freiwillige Felder in `GameState`: `personalRivals?: PersonalRival[]`, `arcs?: CareerArc[]`. Fehlend = leere Liste.
3. Nach jedem eigenen Spiel (dort, wo heute `derbyHeat` steht): `rivalsAfter(game.personalRivals ?? [], result, own, opponent, { season, week })` und `arcsAfterMatch(game.arcs ?? [], result)`; `news` als Meldung, `effects` auf `player.morale`.
4. Am Wochenende: `rivalsNextWeek(list, game.teams, game.clubId)`, `arcsNextWeek(arcs, own, { season, week })`, dann `offerArc(...)`; eine neue Geschichte mit `arcQuestion(arc)` als Frage mit zwei Antworten zeigen, Antwort mit `answerArc(arcs, ja)`.
5. Vor dem Anpfiff: `rivalBefore(rivals, opponent, fixtureId)` fuer die Einblendung.

## Baukasten (Spur B)
- `shared/kit/sheet.scss`, Zeile 31: `tr:last-child td { background: none }` nimmt auch der eigenen Zeile (`.kit-own`) den hellen Grund, wenn sie letzte ist: dunkle Schrift auf dunkler Tafel. In der Geschichte ueberschrieben, in anderen Tabellen noch so.

## Namen und Haare (Spur A / Karriere)
- Die Namenslisten fuehren unter "maennlich" auch Namen wie Elita, Erenia, Falba, Felicite, Eterie, Taide. Die Geschichte nimmt deshalb `data/story-mode/first-names.ts` (224 Namen, von Hand). Die Karriere zieht weiter aus der alten Liste.
- Die Frisur `waves` liest sich auf dem kleinen Portraet als Frauenhaar und wird noch verlost.
