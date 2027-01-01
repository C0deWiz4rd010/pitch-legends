# Pitch Legends 4.0: Restplan und Übergabe

Stand: 01.01.2027. O und T sind veröffentlicht, U1 ist gebaut und wird gerade repariert.

**Neue Reihenfolge seit 01.01.2027, sie hat Vorrang vor der Reihenfolge weiter unten:** zuerst Spieler mit Charakter, Gameplay, RPG, Titelmenü und ein eigener Menüstil.

- [Figuren, Titelmenü und eigener Menüstil](PITCH_LEGENDS_4_0_FIGUREN_TITEL_PLAN.md), mit Entscheidungen, Wellen und Arbeitsweise
- [Gameplay, RPG und Extras](PITCH_LEGENDS_4_0_SPIEL_RPG_PLAN.md)

- Ursprünglicher Plan mit allen Unterpunkten: [PITCH_LEGENDS_4_0_PLAN.md](PITCH_LEGENDS_4_0_PLAN.md)
- Was gebaut und gemessen wurde: [IMPLEMENTATION_4_0_LOG.md](IMPLEMENTATION_4_0_LOG.md)
- Aufträge, Voruntersuchungen und Werkzeuge für die nächste Sitzung: [uebergabe-4.0/LIESMICH.md](uebergabe-4.0/LIESMICH.md)
- Dieses Dokument: was fehlt, in welcher Reihenfolge, und am Ende der Prompt für eine neue Sitzung

## Aktueller Stand

| Zweig | Inhalt |
|---|---|
| `develop` | O und T vollständig, alle 38 Prüfungen bestanden (26.12.2026), auf GitHub Pages online |
| `feature/4.0-training` | U1 als WIP: Tutorial, freies Training, Symbole, erreichbare Medaillen. **Nicht veröffentlichen**, bevor die Liste in [U1_BEFUNDE.md](uebergabe-4.0/U1_BEFUNDE.md) abgearbeitet ist, darin ein Absturz |
| `master` | Letztes Release v1.11.0; release-please schlägt 2.0.0 vor |
| `sicherung/2026-12-27` | Notizen, Messskripte und Rohdaten aus `tmp/`, nur zum Nachschlagen |

**Als Nächstes:**

1. U1 abschließen: die zwei abgebrochenen Prüfungen wiederholen, Befunde beheben, voll testen, veröffentlichen.
2. U2 (einstudierte Ecken und Freistöße mit Vorschau), dann U3 (zu zweit an einem Rechner).
3. V1, V2, W1, W2 nach den fertigen Aufträgen, dann der Rest von X, dann Z.

**Entscheidet der Nutzer:** Freigabe und Nummer des Releases (2.0.0 oder 4.0.0), Downloads. Für echtes Handy, Gamepads und Klang braucht es seine Hilfe.

## Fortschritt

| Etappe | Erledigt | Offen |
|---|---|---|
| 1 Fundament | A, B | |
| 2 Gameplay-Kern | C, D, E, F, G, H | |
| 3 Charaktermodelle | I, J, K, L, M, N, O, P | Vierte Stufe (Entscheidung in V), neuer Figurenstil (A1 bis A4) |
| 4 Animation | Q, R, S | |
| 5 Spieltiefe | T | U (Teil 1 gebaut, nicht veröffentlicht) |
| 6 Grafik | Bank, Trainer und Ersatzspieler aus W3 | V, Rest von W |
| 7 UI und UX | Hauptmenü, Karriere-Seiten, Y | Rest von X |
| 8 Abschluss | | Z |

**Reihenfolge:** Wellen 1 bis 7 aus dem Figuren- und Titelplan. U1 steckt in C1, U2 in C7, V1 in C2, X in M. Jeder Schritt ist einzeln auslieferbar.

## O. Materialien und Detailstufen (erledigt)

Oberflächen, Hautlicht, Tape, Tattoos, Narben und das Umschalten nach echten Gerätepixeln sind drin, siehe Umsetzungslog. Übrig:

1. Vierte Stufe für die Taktikkamera (bis 900 Dreiecke): in V entscheiden, wenn die Kamera feststeht. Sie lässt sich im Code aus der fernen Stufe ableiten.
2. Weibliche Körperbasis: gestrichen (Entscheidung vom 01.01.2027). Alle Spieler sind Männer, die Vornamen passen dazu.
3. Bildzeit der nahen Stufe bei hoher Pixeldichte in V messen.

## T. KI mit erkennbarem Stil (erledigt)

Teamstile, Stars, Seitengedächtnis, Schwierigkeit über Entscheidungen, stehender Ballführer, Torwarttiefe, Elfmeter, Kleinfeld und Abseitsfalle sind drin.
Die Tabellen im Umsetzungslog (vier Abschnitte) sind die Vergleichsbasis für alles Weitere. Übrig:

1. Beim Spielen von Hand prüfen, ob man die Stile erkennt.
2. Knapp am Rand des Ziels: Tiefer Block und Ballbesitz mit 0,9 Punkten, Passquote auf dem Kleinfeld mit 66 %.
3. Abseitsfalle und Gegenpressing zusammen bringen rund 0,25 Punkte über ausgewogen. Nur angehen, wenn es beim Spielen stört.

## U. Lernen und neue Modi

1. Spielbares Tutorial mit sechs kurzen Lektionen. Gebaut, siehe Log, Abschnitt U1.
2. Freies Training mit einstellbaren Gegnern und Wiederholung per Knopfdruck. Gebaut, siehe Log, Abschnitt U1.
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
| Langsames Wischen auf der Wechseltaste zählt manchmal als Tippen (2 von 9) | X |
| Hinweisleiste kann bei vergrößerter Anzeige umbrechen | X |
| Der Gegnerbericht schreibt jedes Wort groß („Mehr Scouting Nötig“) | X |
| Dribbel-Parcours gibt Gold fürs Geradeauslaufen, Passkombination meist schon für überlegtes Spiel | Z |
| Beim Abstoß gibt es keine Vorschau, bei Standards keine Marker | U3 |
| Fuß rutscht seitwärts (4,6 cm) und beim Drehen auf der Stelle (5,8 cm) über das Ziel von 3 cm | V |
| Einmal fehlten Name und Nummer auf einem Trikot, Ursache unbekannt; seit O meldet die Konsole ein fehlendes Druckfeld | Z |
| Nie getestet: echtes Handy, echtes Gamepad, Klang, ganzes Elfmeterschießen von Hand | Z |

## Übergabe-Prompt

Die neue Sitzung im Projektordner öffnen (Klon von `develop`), einmal `npm ci` ausführen und diesen Text einfügen:

```text
Setze den Plan "Pitch Legends 4.0" fort. Antworte auf Deutsch. Ultracode ist gewünscht: Nutze für jeden größeren Schritt einen Workflow.

ZUERST LESEN
- docs/PITCH_LEGENDS_4_0_RESTPLAN.md (was fehlt, Reihenfolge, offene Punkte)
- docs/IMPLEMENTATION_4_0_LOG.md (was gebaut und gemessen wurde; die letzten Werte sind die Vergleichsbasis)
- docs/uebergabe-4.0/LIESMICH.md (fertige Aufträge, Voruntersuchungen, Werkzeuge) und docs/uebergabe-4.0/U1_BEFUNDE.md
- docs/PITCH_LEGENDS_4_0_PLAN.md (ursprünglicher Plan)
Richte danach ein, was im LIESMICH unter "Einrichten" steht.
Prüfe dann git status, git log und ob der letzte Lauf der Veröffentlichung grün ist (gh run list oder die öffentliche GitHub-API).

AUFGABE
Beginne mit U1: git switch feature/4.0-training, git merge develop, dann den Workflow tmp/step-parts.js mit dem Auftrag tmp/tasks/U1-rest.json (prüfen und reparieren).
Danach U2, U3, V1, V2, W1, W2 mit den fertigen Aufträgen, dann der Rest von X und Z. Der Reihe nach, ohne Pause und ohne Rückfrage zwischen den Schritten.
Halte nur an für: Downloads (Name, Quelle, Größe nennen), den Release in Z und echte Entscheidungen.
Schwerpunkt sind Gameplay und Charaktermodelle. PC zuerst mit 60 FPS, Handy mit reduzierten Details. Look: stilisiert, hochwertig, moderner Broadcast-Stil.

ABLAUF JE SCHRITT
1. Workflow tmp/step-parts.js: bauen, drei unabhängige Prüfer (Spiel und Balance; Technik und Aussehen; Blick eines neuen Spielers), reparieren, Abschnitt im
   Umsetzungslog. args ist der Inhalt der Auftragsdatei. Subagents immer ausdrücklich mit model "opus" und effort "high".
2. Diff selbst ansehen, dann alles testen: node tools/full-test.mjs im Hintergrund, auf 16 Kernen rund fünf Minuten. Bei Gameplay mit --gameplay, bei Animation mit
   --animation. Ab Node 25 brauchen einzelne Unit-Tests NODE_OPTIONS=--no-experimental-webstorage; der Testlauf setzt das selbst.
3. Auf einem Zweig feature/<thema> arbeiten, nach develop zusammenführen und pushen, ohne Pull Request. Ein Push veröffentlicht auf GitHub Pages, also nur Getestetes.
   Keine Worktrees und keine zweiten Kopien des Projekts.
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
