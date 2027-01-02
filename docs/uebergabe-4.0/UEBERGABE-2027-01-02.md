# Übergabe vom 02.01.2027

Für die nächste Sitzung, die Pitch Legends 4.0 genau hier weiterführt. Diese Datei zuerst lesen, sie geht dem Restplan vor.

## Kurz

- Zweig `feature/4.0-training`, auf GitHub gesichert. **Noch nicht veröffentlicht**: `develop` steht auf dem Stand vom 01.01.
- Auftrag: die laufenden Stränge fertig machen, zusammen testen, als ersten großen Stand veröffentlichen, dann **Pause**. Welle 4 beginnt erst, wenn der Besitzer „weiter“ sagt.
- Sprache mit dem Besitzer: Deutsch, einfach und kurz. Er sieht gern Bilder.

## Entscheidungen des Besitzers

| Thema | Entscheidung |
|---|---|
| Vorrang | Spieler mit Vielfalt, Stil und Charme, dann Gameplay, RPG, schönes Titelmenü |
| Figuren | Sportliche Comicfiguren. Laufende Karrieren bekommen neue Gesichter; Haut, Haar, Haarfarbe und Bart bleiben |
| Nur Männer | Alles Weibliche ist entfernt, auch Vornamen |
| Menüs | Eigener Stil, nichts Generisches, keine Standardknöpfe. Titel ist der Spielertunnel |
| Spielgefühl | Arcade mit ehrlichen Regeln, dazu etwas Übertreibung |
| Geschichte | Schulmannschaften, Jahr für Jahr, Turniere je Jahreszeit, Baukästen und Generatoren, Zufallsereignisse, Wege wie im Roguelite, große detaillierte Karten |
| Startbild der Geschichte | Konzept 1, das Klassenzimmer. Die anderen vier liegen mit Vermerk in `docs/archiv/geschichte-startbild-konzepte` |
| Freie Hand | Was auffällt, darf verbessert werden. Am Ende muss alles funktionieren |
| Modelle | Einfache Aufgaben an Sonnet 5.6 mit mittlerem Aufwand, auch als Subagent. Anspruchsvolles an Opus |
| Veröffentlichen | Push nach `develop` nach jeder bestandenen Welle ist freigegeben |
| Vorher fragen | Release und Versionsnummer, Downloads, Löschen geleisteter Arbeit |

## Feste Regeln

Vollständig in [notizen-2027-01-02/regeln.md](notizen-2027-01-02/regeln.md), lokal in `tmp/REGELN.md`. Das Wichtigste:

- Keine Git-Worktrees, keine zweite Kopie. Getane Arbeit nie löschen, `tmp/archiv` und `tmp/zeigen` nie aufräumen.
- Ein Push nach `develop` ist sofort live. Nur Getestetes, danach auf den grünen Job `quality` warten (`node tmp/ci-watch.mjs <Commit>`). Versionen nur über release-please.
- `src/app/game/` und die Ports 4275 bis 4279 gehören zu einem anderen Projekt.
- Ton in Tests immer stumm. Blender nur ohne Fenster und auf dem Prozessor. Keine Downloads ohne Frage.
- Simulation: 60 Hz, gleicher Startwert ergibt gleiches Spiel, kein `Math.pow` und kein `**`. Alte Spielstände laden. Referenz-Hashes nur bei gewollter Änderung erneuern.
- Balance: 2,2 bis 3,4 Tore, 65 bis 88 % Pässe, Fouls 0,55 bis 0,9, gewonnene Zweikämpfe 1,2 bis 2,2, Unentschieden nicht unter 20 %.
- Das Repo ist öffentlich: keine persönlichen Daten und keine Pfade dieses Rechners.
- Commits nur mit `bash tmp/commit.sh <Nachricht> <Pfade>`.

## Stand je Strang

Alle Berichte liegen vollständig in [notizen-2027-01-02/](notizen-2027-01-02/). „Unabhängig geprüft“ heißt: von jemandem, der es nicht gebaut hat.

| Strang | Fertig | Offen | Unabhängig geprüft |
|---|---|---|---|
| **A Spieler** (`f8d5c86`, `ffd62fd`) | 13 Köpfe, Besetzung nach Person, Haltungen, Porträts aus der echten Figur, Handy, Werkstatt | Aufbau vor dem Anpfiff dauert 1,0 bis 2,8 s statt 0,1 bis 0,4 s. Dunkle Gesichter sind auf den kleinen Taktikmagneten schlecht zu erkennen. Stirnband zur Tolle in `data/story-mode/people.ts` wird nicht gezeichnet | **Nein**, der Einbau ins Spiel noch nicht ([bericht-figuren.md](notizen-2027-01-02/bericht-figuren.md)) |
| **B Menüs** (`15fff7e`, `ca5aca5`) | Kader, Akte, Spielmodi, Taktik, Transfers, Training, 16 Räume | **9 größere und rund 13 kleinere Punkte, noch keiner behoben**, Liste unten | Ja, zweimal ([bericht-menue.md](notizen-2027-01-02/bericht-menue.md), Berichte 6 und 7) |
| **C2 Kamera und Wucht** (`c6e2cc1`, `fdc6821`) | Kamera, Zoom, Halt, Rasen, Ton, drei Prüfungen, 27 von 30 Befunden behoben | Im Käfig führt ein Mann allein noch mit rund 2 Toren (Ursache nach C4). Ein Namensschild kann auf einem anderen Mann landen. Hinweise zu Titel und Gründung in [b-wuensche.md](notizen-2027-01-02/b-wuensche.md). Auswärtsteams tragen das Ausweichtrikot jetzt in 15 statt 1 % der Spiele | Gebautes ja, die Reparatur nicht ([bericht-c2.md](notizen-2027-01-02/bericht-c2.md)) |
| **C3 Torwartduelle** (`6fe30c0`) | Duelle, sechs Befunde bearbeitet | `balance-check --styles` bricht ab: Flügelspiel 2,09 statt mindestens 2,1 Tore. Ein maschinell genauer Weg trifft 68 statt höchstens 65 %. Den eigenen Torwart zu steuern lohnt sich nicht. Die kurze Ausholbewegung hat im Browser noch niemand angesehen | Gebautes ja, die Reparatur nicht ([bericht-c3.md](notizen-2027-01-02/bericht-c3.md)) |
| **D2 Klassenzimmer** (`210e94d`, `f1b1db7`) | Zimmer aus Blender, Kartengenerator mit vier Blättern | **Die Seite ist nicht begonnen**, die bisherige Startseite der Geschichte läuft weiter. Plan in sieben Schritten und offene Kartenpunkte in [d2-klassenzimmer.md](notizen-2027-01-02/d2-klassenzimmer.md) | Karten zweimal, die letzte Reparatur nicht |
| **D3 Rivalen** (`61f2b4a`) | Rivalen, drei Geschichten, alle neun Befunde | Nichts aus der Prüfung | Ja, die Reparatur nicht |
| **Geschichte, Regeln** (`7ea3480`) | Ablauf, Texte, Baukästen | Siegquoten, Lampe und Jacken mit der neuen Engine neu messen, Befehle in [d-geschichte.md](notizen-2027-01-02/d-geschichte.md) | Ja |

### Menüs: die neun größeren Punkte

1. **Spielmodi:** Zwischen den Türen fehlt die Wand bei 1366x768, 1280x720 und 2560x1080.
2. **Taktik:** Magnete verdecken sich bei 1280x720 und 1024x768.
3. **Training:** „Zum Plan“ liegt bei 1366x768 und 1280x720 unter dem Fensterrand.
4. **Transfers:** Namen zerbrechen bei 390 px und 130 % Schrift.
5. **Kader:** weniger Spieler im Bild als früher, Beschriftung nur einmal oben.
6. **Fokus** geht nach vielen Knöpfen verloren (Training, Taktik, Transfers), der Controller springt zum Wappen.
7. **Transfers:** Nach dem Bezahlen eines Scoutberichts liegt die Akte eines anderen Mannes offen.
8. **Hoher Kontrast:** freie Tage auf der Trainingsleine unlesbar.
9. **Seitentitel** läuft bei 360 px und 130 % Schrift aus der Leiste.

Dazu vom Lead: In der Spielerakte läuft ein langer Name über die Lampe. Die Akte soll den Mann größer zeigen.

### Kleinigkeiten ohne Besitzer

- Der Vorname Falba gehört in `female-sounding-names.ts`; danach zwei Referenz-Hashes erneuern (`auto-rain`, `play-balanced`).
- Der Geschichte-Plan nennt das Startbild an zwei Stellen noch „offen“, entschieden ist das Klassenzimmer.
- `e2e/story.spec.ts:81` und `career-people.spec.ts:76` sind unter Last unzuverlässig.
- `6955db9`, `be2c625` und `1badc90` lassen sich einzeln nicht bauen, beim Suchen mit `git bisect` überspringen.

### Geprüft auf dem gemeinsamen Stand `c6e2cc1`

| Prüfung | Ergebnis |
|---|---|
| Alle Unit-Tests | 1.964 von 1.964 |
| Typen, Texte, Stile, Menübausatz, Format | grün |
| Produktions-Build | grün, Startpaket 99 kB übertragen |
| `balance-check` über 500 Spiele (Engine `6fe30c0`) | 2,74 Tore, 68,7 % Pässe, Fouls 0,78, Zweikämpfe 1,55, 27,6 % Unentschieden |
| `balance-check --styles` | **rot**, Flügelspiel 2,09 statt mindestens 2,1 Tore |
| Browsertests auf dem gemeinsamen Stand | **nicht gelaufen**, nur je Strang |
| `full-test` mit Spielprüfungen und Animation | **nicht gelaufen** |
| Echte Grafikkarte, echtes Handy, Firefox, Safari | nicht geprüft |

Die Browsertests des Strangs C2 (19 Dateien) sind nach der Reparatur grün, `free-training` und `game-modes` liefen danach nicht noch einmal. `balance-check` meldet zusätzlich die Rechenzeit je Spiel (663 statt höchstens 600 ms), gemessen auf einem ausgelasteten Rechner.

## Reihenfolge ab hier

1. Offene Befunde der Tabelle beheben, zuerst die neun größeren der Menüs und der rote Wert beim Flügelspiel.
2. Mit frischem Blick prüfen lassen, was in dieser Sitzung nicht mehr geprüft wurde (steht in der Tabelle).
3. Das Klassenzimmer als Startseite der Geschichte bauen ([d2-klassenzimmer.md](notizen-2027-01-02/d2-klassenzimmer.md)).
4. Alles zusammen testen, wenn niemand mehr im Quellcode arbeitet: `node tools/full-test.mjs --gameplay --animation`. Den letzten vollen Test gab es vor diesen Strängen.
5. Inhalt von `develop..HEAD` auf private Daten prüfen, Log und Restplan nachziehen, nach `develop` zusammenführen, pushen, auf `quality` warten, Seite ansehen.
6. Dem Besitzer Bilder zeigen, dann Pause.

**Nach der Pause, erst auf „weiter“:**

- Gameplay: C4a Versprechen der Spielerakte ([c4-plan.md](notizen-2027-01-02/c4-plan.md)), C4b Heldenmoment, C5 Spielertypen und verschiedene Tore, C6 acht Spezialaktionen, C7 Standards mit Vorschau.
- Spieler: A3 lebendige Gesichter, A4 eigener Laufstil und Jubel, K5 Album.
- RPG: R5 Charakterkarte, Wahl beim Aufstieg, Szene bei der Evolution, Pokale und Packs aus Blender.
- Menüs: Büro, Finanzen, Stadion, Nachwuchs, Liga, Saisonrückblick, Legends, Herausforderungen, Tutorial, freies Training, Werkstatt, Steuerung, Einstellungen, Handbuch, Pause, Anzeigen im Spiel ([b-menue-plan.md](notizen-2027-01-02/b-menue-plan.md), Schritte 8 bis 14).
- Extras: Zeitung, Bolzplatz, Fotomodus, Einlauf aus dem Tunnel, Spiel zu zweit. Danach Licht, Stadion, Zuschauer, Ton und die Gesamtabnahme.

Ausführlich: [Figuren und Titel](../PITCH_LEGENDS_4_0_FIGUREN_TITEL_PLAN.md), [Gameplay und RPG](../PITCH_LEGENDS_4_0_SPIEL_RPG_PLAN.md), [Geschichte](../PITCH_LEGENDS_4_0_GESCHICHTE_PLAN.md), [Umsetzungslog](../IMPLEMENTATION_4_0_LOG.md).

## Wo was liegt

| Ort | Inhalt |
|---|---|
| [notizen-2027-01-02/](notizen-2027-01-02/) | Notizen und Prüfberichte aller Stränge |
| [1-klassenzimmer/](1-klassenzimmer/) | Der gewählte Entwurf des Startbilds, Messlatte für die Seite |
| `tmp/` (nur auf diesem Rechner) | Werkzeuge, Bilder, Messungen je Strang; `tmp/uebergabe/` mit den Ablaufskripten und dem freigegebenen Plan |
| `tmp/zeigen/` | Bilder, die der Besitzer schon gesehen hat |
| `tmp/journal.mjs <Lauf> [ab] [Zeichen]` | Berichte eines alten Ablaufs lesen |

Alte Abläufe lassen sich aus einer neuen Sitzung nicht fortsetzen. Die Skripte in `tmp/uebergabe/` sind Vorlagen für neue: bauen, angreifen lassen, reparieren, prüfen.

## Hier nicht prüfbar

Echte Bildzeiten, echtes Handy, Controller, Klang und ob es Spaß macht. Dafür braucht es den Besitzer.

## Startprompt

```text
Du übernimmst Pitch Legends 4.0 genau an der Stelle, an der die letzte Sitzung aufgehört hat.

Lies zuerst vollständig:
1. docs/uebergabe-4.0/UEBERGABE-2027-01-02.md
2. tmp/REGELN.md (falls es fehlt: docs/uebergabe-4.0/notizen-2027-01-02/regeln.md)
3. tmp/uebergabe/freigegebener-plan.md, den von mir freigegebenen Plan

Den alten Gesprächsverlauf findest du über die Kennung dcd06325 in den lokalen Claude-Daten dieses Projekts. Er ist sehr groß: nur gezielt durchsuchen, nie ganz lesen.

Die Entscheidungen, Freigaben und Grenzen in der Übergabe stammen von mir und gelten weiter. Ultracode ist gewünscht: Workflows und Subagenten nach deinem Ermessen, einfache Aufgaben an Sonnet 5.6 mit mittlerem Aufwand, Anspruchsvolles an Opus 5.6 mit hohem Aufwand. Keine Git-Worktrees.

Prüfe als Erstes, ob der Ordner sauber ist und feature/4.0-training dem Stand auf GitHub entspricht. Arbeite dann den Abschnitt „Reihenfolge ab hier“ ab:
- zuerst die neun größeren Punkte der neuen Menüseiten und der rote Wert beim Flügelspiel,
- dann eine unabhängige Prüfung der neuen Spieler im Spiel und der letzten Reparaturen an Kamera, Torwart und Karten,
- dann das Klassenzimmer als Startseite der Geschichte,
- dann alles zusammen testen, nach develop veröffentlichen und auf grünes quality warten.
Zeig mir zwischendurch Bilder. Danach machst du Pause. Welle 4 beginnst du erst, wenn ich „weiter“ sage.

Vorher fragen: Release und Versionsnummer, Downloads, Löschen geleisteter Arbeit. Antworte auf Deutsch, kurz und einfach.
```
