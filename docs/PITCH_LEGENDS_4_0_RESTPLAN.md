# Pitch Legends 4.0: Restplan und Übergabe

Stand: 24.12.2026, Pause nach Schritt H.

- Ursprünglicher Plan mit allen Unterpunkten: [PITCH_LEGENDS_4_0_PLAN.md](PITCH_LEGENDS_4_0_PLAN.md)
- Was gebaut und gemessen wurde: [IMPLEMENTATION_4_0_LOG.md](IMPLEMENTATION_4_0_LOG.md)
- Dieses Dokument: was fehlt, in welcher Reihenfolge, und am Ende der Prompt für eine neue Sitzung

## Fortschritt

| Etappe | Erledigt | Offen |
|---|---|---|
| 1 Fundament | A, B | |
| 2 Gameplay-Kern | C, D, E, F, G, H | |
| 3 Charaktermodelle | I, J, K, L, M, N, P | O, Rest von K und L |
| 4 Animation | Q, R, S | |
| 5 Spieltiefe | | T, U |
| 6 Grafik | Bank, Trainer und Ersatzspieler aus W3 | V, Rest von W |
| 7 UI und UX | Hauptmenü, Karriere-Seiten, Y | Rest von X |
| 8 Abschluss | | Z |

**Reihenfolge:** O, T, U, V, W, Rest von X, Z. Jeder Schritt ist einzeln auslieferbar.

## O. Materialien und Detailstufen

Schon da: ein Netz und eine Zeichnung je Spieler, drei Stufen (nah ab 175 px Figurhöhe, Spiel, fern unter 38 px), 5,6 von 6 MB Modelldaten,
Figuren werden erst bei Bedarf geladen.

1. Gemeinsame Texturen für Haut, Stoff und Leder. Hautton und Farben kommen weiter aus Vertexdaten.
2. Hautshader mit weichem Randlicht. Schweiß, Schlamm und Nässe bleiben erhalten.
3. Vierte Stufe für die Taktikkamera (bis 900 Dreiecke). Heute hat die kleinste Stufe 2.919, angezogen bis 3.800.
4. Umschalten nach echten Bildschirmpixeln prüfen, auch bei hoher Pixeldichte, ohne sichtbares Springen.
5. Aus K und L übrig: Narben und Tattoos über Masken, Oberschenkeltape, weibliche Körperbasis. Die Körperbasis passt kaum ins Modellbudget
   (noch 0,4 MB); erst messen, dann entscheiden.
6. Aus J übrig: Korrekturformen für Schulter, Hüfte und Knie, falls in Nahaufnahmen Fehler zu sehen sind.

**Fertig, wenn** Vorher/Nachher-Bilder in Spielkamera und Nahaufnahme besser aussehen, die Bildzeit am PC gleich bleibt (Spielkamera zuletzt 8,4 ms)
und die Modelldaten höchstens 6 MB haben. Texturen selbst erzeugen; ein Download braucht die Zustimmung des Nutzers.

## T. KI mit erkennbarem Stil

Vorher lesen: `core/football/tactical-intent.ts`, `core/football/ai/`.

1. Teams mit Identität: Ballbesitz, Konter, Pressing, Flügelspiel, tiefer Block, jeweils mit typischen Laufwegen.
2. Starspieler spielen nach ihren Stärken; ein Dribbler sucht das Eins-gegen-eins.
3. Die KI reagiert auf wiederholte Angriffe über dieselbe Seite.
4. Schwierigkeit nur über Entscheidungen, nie über bessere Werte.
5. Aus früheren Schritten: Wer mit dem Ball steht, wird bis zu 45 s nicht angegriffen. Leichte Spiele haben mit 3,75 Toren zu viele, Kleinfeldspiele mit 1,78 zu wenige.
   Leichte Spiele nach H neu messen, eine kleinere Messung ergab 3,29 Tore. Ein großer Klassenunterschied bringt jetzt 3,6 Tore statt 3,2.
6. Aus H: Gewaltschüsse eines ganz freien Schützen aus 18 bis 20 m treffen nur zu 1 bis 4 %, weil der Torwart beim Ausholen fast 6 m herauskommt.
   Beim Elfmeter trifft die Mitte (72 %) öfter als die Ecke (60 %); Torhüter müssten öfter stehen bleiben.
   Schüsse aufs Tor (8,7) und Paraden (5,7) liegen unter dem Stand vor H (9,7 und 7,1).

**Fertig, wenn** sich die Stile in Messwerten unterscheiden (Ballbesitz, Passlänge, Seitenverteilung, Ballgewinne nach Feldhöhe) und beim Spielen erkennbar sind.

## U. Lernen und neue Modi

1. Spielbares Tutorial mit sechs kurzen Lektionen. Heute gibt es nur das Handbuch.
2. Freies Training mit einstellbaren Gegnern und Wiederholung per Knopfdruck.
3. Standards: Laufwege und einstudierte Varianten im Taktikbereich wählen.
4. Lokales Spiel zu zweit mit zwei Gamepads, gegeneinander oder zusammen.
5. Weitere Ideen, zuerst kürzbar: Turniermodus, tägliche Herausforderung mit festem Seed, Fotomodus, Replay-Editor mit Videoexport.

U ist groß. Sinnvoll sind drei Teile mit eigenem Commit: 1 und 2, dann 3, dann 4.

## V. Kamera und Licht

1. Arcade-Kamera näher, Spieler mindestens 10 % der Bildhöhe, Zoom als Einstellung. Vorher nachsehen, was die Kameraeinstellungen schon bieten.
2. Ruhiges Folgen, sanftes Herauszoomen bei langen Bällen, engerer Ausschnitt im Strafraum. Passring und Schusskegel müssen lesbar bleiben.
3. Weichere Schatten, Kontaktschatten an den Füßen, Randlicht je Tageszeit.
4. Eigene Farbstimmung für Tag, Abend, Flutlicht, Regen und Schnee.
5. Replay mit Tiefenschärfe und drei Schnittfolgen.

## W. Stadion und Stimmung

1. Halme nur im Nahbereich, feinere Linien, Fußspuren im nassen Rasen.
2. Zuschauer in drei Qualitätsstufen mit Welle, Schals, Fahnen und Reaktion auf Chancen.
3. Ordner, Fotografen, Balljungen. Bank, Trainer und Ersatzspieler gibt es schon.
4. Stadionausbau sichtbar von Dorfplatz bis Arena.
5. Tonkulisse: Gesänge je Verein, Raunen bei Chancen, Stadionsprecher. Ein CC0-Samplepaket nur nach Freigabe mit Name, Quelle und Größe.

Grenze: unter 250 Draw-Calls. In der Totale waren es zuletzt 132.

## X. Rest der Menüs

1. SVG-Symbole statt der übrigen Unicode-Zeichen.
2. Pixel-Porträts der Manager und Pixel-Symbole in den Vereinswappen ersetzen.
3. Feste Bausteine statt Einzellösungen: Knopf, Karte, Reiter, Tabelle, Balken, Dialog, Tooltip; vier einheitliche Umbruchbreiten. Erst zählen, was noch abweicht.
4. 3D-Figuren in Kader und Spielerakte.
5. Prüfen und bei Bedarf ausbauen: Aufstellung per Ziehen (Maus und Touch), Vergleich direkt im Transfermarkt. Ansätze sind vorhanden.
6. Anzeige im Canvas: Kamera-Aussparung und verschobene Touch-Tasten beachten.
7. Schmalschrift: Bahnschrift gibt es nur unter Windows. Eine mitgelieferte Schrift wäre ein Download und braucht Zustimmung.
8. Unbenutzt: `public/assets/pixel/stadium-night.jpg`.

## Z. Abnahme und Release

1. 500 Balance-Spiele, Zehn-Saisons-Lauf, alle Unit- und E2E-Tests, Chrome, Firefox und WebKit.
2. Bildzeit am PC: Median um 16,7 ms, P95 höchstens 20 ms. Handy: stabiles 30-FPS-Profil auf einem echten Gerät, mit Hilfe des Nutzers.
3. Alte Spielstände laden und Aussehen vergleichen.
4. README, Handbuch, Screenshots und Drittlizenzen aktualisieren.
5. **Release erst nach ausdrücklicher Freigabe durch den Nutzer.**

## Bekannte offene Punkte

| Punkt | Passt zu |
|---|---|
| Einzelne WebKit-Tests sind unzuverlässig; der Job hält die Veröffentlichung nicht auf | Z |
| Zeitlimit von 600 ms je simuliertem Spiel wird auf dem Entwicklungslaptop schon immer verfehlt | Z |
| Einige Unit-Tests überschreiten unter Last 5 s und bestehen allein: `centre-back-development`, `match-flow`, `quirks-story`, `gameplay-actions-v3b`, `presentation-v2` | Z |
| Passempfänger am Rand der Reichweite blinkt gelegentlich | T |
| Langsames Wischen auf der Wechseltaste zählt manchmal als Tippen (2 von 9) | X |
| Hinweisleiste kann bei vergrößerter Anzeige umbrechen | X |
| Beim Abstoß gibt es keine Vorschau, bei Standards keine Marker | U3 |
| Fuß rutscht seitwärts (4,6 cm) und beim Drehen auf der Stelle (5,8 cm) über das Ziel von 3 cm | O oder V, falls sichtbar |
| Einmal fehlten Name und Nummer auf einem Trikot, Ursache unbekannt | O |
| Nie getestet: echtes Handy, echtes Gamepad, Klang, ganzes Elfmeterschießen von Hand | Z |

## Übergabe-Prompt

Die neue Sitzung im Projektordner öffnen (Klon von `develop`), einmal `npm ci` ausführen und diesen Text einfügen:

```text
Setze den Plan "Pitch Legends 4.0" fort. Antworte auf Deutsch. Ultracode ist gewünscht: Nutze für jeden größeren Schritt einen Workflow.

ZUERST LESEN
- docs/PITCH_LEGENDS_4_0_RESTPLAN.md (was fehlt, Reihenfolge, offene Punkte)
- docs/IMPLEMENTATION_4_0_LOG.md (was gebaut und gemessen wurde; die letzten Werte sind die Vergleichsbasis)
- docs/PITCH_LEGENDS_4_0_PLAN.md (ursprünglicher Plan)
Prüfe dann git status, git log und ob der letzte Lauf der Veröffentlichung grün ist (gh run list oder die öffentliche GitHub-API).

AUFGABE
Arbeite O, T, U, V, W, den Rest von X und Z der Reihe nach ab, ohne Pause und ohne Rückfrage zwischen den Schritten. Beginne mit O.
Halte nur an für: Downloads (Name, Quelle, Größe nennen), den Release in Z und echte Entscheidungen.
Schwerpunkt sind Gameplay und Charaktermodelle. PC zuerst mit 60 FPS, Handy mit reduzierten Details. Look: stilisiert, hochwertig, moderner Broadcast-Stil.

ABLAUF JE SCHRITT
1. Workflow: bauen, zwei unabhängige Prüfer (Spiel und Balance; Technik und Aussehen), reparieren, Abschnitt im Umsetzungslog. Eine Vorlage liegt lokal in
   tmp/gameplay-step.js (args: step, task, optional fixNote). Subagents immer ausdrücklich mit model "opus" und effort "high".
2. Diff selbst ansehen, dann alles testen: node tools/full-test.mjs im Hintergrund, auf 16 Kernen rund fünf Minuten. Bei Gameplay mit --gameplay, bei Animation mit
   --animation. Ab Node 25 brauchen einzelne Unit-Tests NODE_OPTIONS=--no-experimental-webstorage; der Testlauf setzt das selbst.
3. Direkt auf develop committen und pushen, ohne Branch und ohne Pull Request. Ein Push veröffentlicht auf GitHub Pages, also nur Getestetes.
4. Den Lauf beobachten. Der Job "quality" muss grün sein, bevor wieder gepusht wird, denn ein neuer Push bricht ihn ab; "cross-browser" ist nur ein Hinweis.
5. Restplan aktualisieren, den nächsten Schritt sofort beginnen.

FESTE REGELN
- Git Flow: develop ist der Arbeitsstand, master zeigt das letzte Release (Tag pitch-legends-vX.Y.Z) und wird nach jedem Release nachgezogen.
  Versionen und Tags macht nur release-please, deshalb kein "git flow release finish" und kein "hotfix finish".
- src/app/game/ gehört zu einem anderen Projekt: nie committen, nie löschen. Ports 4275 bis 4279 kann dieses Projekt belegen.
  Zum Vormerken: git add -A -- docs src tools e2e package.json ':!src/app/game'
- Ton immer stumm, bevor das Match lädt: Chrome mit --mute-audio, sonst im localStorage
  pitch-legends:audio-volumes:v1 = {"musicVolume":0,"sfxVolume":0,"crowdVolume":0}.
- E2E nutzt das installierte Chrome: PLAYWRIGHT_CHROMIUM_EXECUTABLE="C:/Program Files/Google/Chrome/Application/chrome.exe".
- Simulation: fest 60 Hz, gleicher Seed ergibt gleiches Spiel. Zufall nur aus m.rng, nie aus Vorschau oder Zeichnung. Kein Math.pow und kein ** in der Engine
  (rundet unter Linux anders); power und square aus src/app/core/util.ts nehmen. ACTION_CONTACT_TICKS und ACTION_DURATION_TICKS nicht ändern.
  Referenz-Hashes nur erneuern, wenn sich das Verhalten absichtlich ändert. Alte Spielstände müssen weiter laden.
- Balance: 2,2 bis 3,4 Tore, 65 bis 88 % Pässe, Fouls um 0,7. KI und Mensch folgen derselben Physik.
- Oberfläche: Limette ist der nächste Schritt, Kreideweiß ausgewählt, Gold Geld. Mindestens 13 px in Menüs. Texte über i18n.pick('de','en').
- Eigene Skripte und Bilder nach tmp/ (von git ignoriert). Nur Prozesse beenden, die du selbst gestartet hast.
- Commit-Nachrichten im Stil von git log, auf Englisch.
- Das Repository ist öffentlich: keine persönlichen Angaben in Dateien, Commits oder an externe Dienste.
- Ehrlich berichten, was gemessen, was nur angesehen und was nicht geprüft wurde.

WERKZEUGE
Entwicklungsserver: npm start -- --host 127.0.0.1 --port 4200. Szenenbilder: SCENE_URL=http://127.0.0.1:4200 node tools/scene-capture.mjs <name> [szenen].
Bewegungsstreifen: node tools/pose-film.mjs. Figuren: node tools/pilot-viewer.mjs --gallery. Modelle baut
tools/blender/build_footballer.py mit Blender 4.5 LTS (nur nötig, wenn sich die Modelle ändern).
```
