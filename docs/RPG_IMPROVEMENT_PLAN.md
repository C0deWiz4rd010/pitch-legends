# Pitch Legends RPG Verbesserungsplan

Stand 27. November 2026 · Grundlage `develop` bei `26d8938`

Die Karriere soll aus einem Kader von Fußballern eine Mannschaft mit erkennbaren Spielertypen und eigenen Geschichten machen. Dafür muss die Entwicklung vom Spieltag über Training und Aufstellung bis zum nächsten Einsatz nachvollziehbar sein. Die erste Ausbaustufe verbindet diese Schleife für einen jungen Innenverteidiger. Anschließend folgen weitere Positionen, die KI-Vereine, Kabine und Vereinsführung sowie die Sammlung in Legends Team.

Die Karriere mit Verein und Trainer bildet den Schwerpunkt. Das Projekt behält sein Arcade-Spielgefühl, sein deterministisches Matchmodell und lokale Offline-Spielstände. Kosmetik im Legenden-Weg bleibt rein visuell. Die bestehende [RPG-Referenz](RPG_SYSTEM_DESIGN.md) beschreibt die Grundlagen, der [3.0-Plan](PITCH_LEGENDS_3_0_PLAN.md) und sein [Umsetzungslog](IMPLEMENTATION_3_0_LOG.md) erklären die bisherigen Entscheidungen. Die folgende Reihenfolge bezieht sich auf den aktuellen Code.

## 1. Bestand und die wichtigsten Lücken

| Bereich | Heute im Projekt | Was zuerst verbessert werden sollte |
| --- | --- | --- |
| XP, Attribute und Ziele | 30 Level, acht Attribute, Skillpunkte, Saisonziele und Matchnoten. Tore und Vorlagen geben direkte Zusatz-XP. Die Matchabrechnung nutzt die Note für den Einsatz und kennt in `MatchContribution` keine Einsatzminuten. | Startelf, Kurzeinsatz und Bank sauber erfassen. Gleichwertige Leistungen je Rolle vergleichbar belohnen und XP erklären. [Saisonservice](../src/app/core/services/season.service.ts) · [Matchmodell](../src/app/models/match.model.ts) |
| Wachstum und Potenzial | Training, Punktekauf, KI-Training und Saisonwechsel verwenden eigene Wachstumsregeln. Das Training erlaubt Wachstum bei `overall < potential + 2` und hebt anschließend das Potenzial bei Bedarf auf den neuen Gesamtwert. | Für reguläres Wachstum einen gemeinsamen Grenzcheck einführen. Gezielte Potenzialänderungen als eigene Karriereereignisse behandeln. [Training](../src/app/core/services/training.service.ts) · [RPG-Service](../src/app/core/services/rpg.service.ts) · [Lebenszyklus](../src/app/core/career/lifecycle.ts) |
| Talente und Spielwirkung | Zwölf Archetypen mit je neun Talentknoten, Traits, Aktionsfreischaltungen und saisonaler Umschulung. Spielerakte, Taktik und Schnellsimulation berechnen ihre Werte mit unterschiedlichen Funktionen und Annahmen. | Dieselben Effektdefinitionen für Vorschau, Match und Simulation auswerten. Rollenpassung, effektive Spielwerte und Grundstärke verständlich begründen. [Talente](../src/app/data/talents.ts) · [Effekte](../src/app/core/rpg/stat-block.ts) · [Wertungen](../src/app/core/ratings.ts) |
| Signaturen und Spielidentität | Seltenheit, Signaturen, Quirks, Evolutionen, Chronik und mechanisch wirksame Schuhtypen. Evolutionsfortschritt liest Signaturberichte. In der Schnellsimulation fehlen diese vollständig. Bei einem Spiel des eigenen Vereins verbucht der Saisonservice den Signaturfortschritt nur für den eigenen Kader. | Fortschritt für beide Teams verbuchen und für Hintergrundspiele aus passenden Beiträgen ableiten. Evolutionsziele für Abwehr und Torwart an ihre eigenen Spielsituationen koppeln. [Evolution](../src/app/core/rpg/evolution.ts) · [Schnellsimulation](../src/app/core/career/quick-sim.ts) · [Saisonservice](../src/app/core/services/season.service.ts) |
| Training und Medizin | Wochenplan mit drei Slots, Belastungsampel, Meisterschaft, Mentoring, temporäre Effekte und Reha. Vorschau und Ausführung prüfen das Attributwachstum auf unterschiedlichen Wegen. | Eine gemeinsame Prognose für Wachstum, XP und Belastung, dazu Empfehlungen für Rotation und Rückkehr nach Verletzung. [Trainingsservice](../src/app/core/services/training.service.ts) · [Trainingsregeln](../src/app/core/rpg/training-rules.ts) · [Medizin](../src/app/core/services/medical.service.ts) |
| Kabine, Verträge und Scouting | Kabinenrollen entstehen aus dem Kader-Ranking. Die bei Vertragsverhandlungen angebotene Kaderrolle beeinflusst die Annahme, wird beim Abschluss aber nicht am Spieler als Zusage hinterlegt. Die Transferliste zeigt Schätzungen, während die verknüpfte Spielerakte den vollständigen Datensatz auflöst. | Zusage, Einsatzzeit und Stimmung verbinden. Dieselbe Scouting-Sicht für Liste, Vergleich und Spielerakte verwenden. [Kabine](../src/app/core/career/dressing-room.ts) · [Verträge](../src/app/core/transfer-engine.ts) · [Spielerakte](../src/app/shared/components/player-detail.component.ts) |
| Trainer, Verein und Welt | Trainerattribute, Perks, Personal, Infrastruktur, Finanzen, Nachwuchs, Leihen, Rivalitäten und Presse. Eigene und KI-Vereine nutzen bei Personal, Training und Kabine unterschiedlich detaillierte Regeln. | Spezialisierungen mit Budgetfolgen anbieten. Für KI-Vereine die plausiblen Entscheidungen und Resultate modellieren, die man im Kader und am Markt tatsächlich sieht. [Trainereffekte](../src/app/core/career/manager-effects.ts) · [Vereinsentwicklung](../src/app/core/career/lifecycle.ts) |
| Meta und Legends Team | Profilfortschritt, Erfolge, Ruhmeshalle und kosmetischer Legenden-Weg. Legends Team hat Karten-XP pro `baseId`, Aufstiege, Album, Wochenaufgaben und einen eigenen Draft. | Eigenen Kartenfortschritt klar erklären, problematische Belohnungsschleifen prüfen und bessere Saisonrückblicke zeigen. [Meta](../src/app/core/services/meta.service.ts) · [Kartenfortschritt](../src/app/core/legends/progression.ts) |

## 2. Der erste spielbare Ausbau

Ein junger Innenverteidiger ist für eine hohe Linie vorgesehen. In der Spielerakte wählt man das Entwicklungsziel **Antizipation**. Die Wochenplanung empfiehlt eine Übung für Stellungsspiel und zeigt den Preis in Fitness sowie die Alternative Regeneration. Vor dem Spiel zeigt die Aufstellung seine Rollenpassung, das aktuelle Risiko und den situativen Effekt des gewählten Talents. Im Match fängt er einen Pass in den Rückraum ab. Der Bericht zählt diese Aktion für das Entwicklungsziel und zeigt, welchen Anteil Einsatzzeit, Rollenleistung und Ergebnis an seinen XP hatten. In der Spielerakte lassen sich zwei Entwicklungspfade vergleichen, etwa aggressiver Vorstopper oder absichernder Aufbauspieler.

Dieser Durchstich verwendet die vorhandene Spielerakte, den Wochenplan, die Taktikseite und den Matchbericht. Er braucht einen rollenbezogenen Beitrag, eine Trainingsvorschau, zwei vergleichbare Talentoptionen und eine nachvollziehbare XP-Abrechnung. Er wird mit Startelf, Einwechslung, Spiel ohne Einsatz und gespeichertem Matchstand geprüft. Anschließend wandert dieselbe Entscheidungsschleife in Tor, Mittelfeld und Angriff.

## 3. Spieltagsdaten und Fortschritt

### Einsatzzeit, Beiträge und Form

- `MatchResult` um einen kompakten Einsatz- und Beitragsdatensatz je Spieler erweitern. Erfasst werden Startelf, Ein- und Auswechslung, Einsatzzeit in Fußballminuten und tatsächliche Rollenleistung. Beispiele sind Paraden, abgefangene Pässe, gewonnene Defensivduelle, linienbrechende Pässe und hochwertige Abschlüsse. Mit vorhandenen Engine-Ereignissen und Zählern beginnen. Zeit und Beiträge für Verlängerung und frühe Platzverweise ebenso wie für Kurzeinsätze prüfen.
- Form und Matchnote an genügend Spielzeit oder einen relevanten Beitrag koppeln. Einwechselspieler erhalten Einsatz-XP nach Minuten und behalten die Anerkennung einer entscheidenden Aktion. Ziele für weiße Westen zählen nach einer Mindestspielzeit und berücksichtigen Gegentore während des Einsatzes. Elfmeterschießen werden als eigener Wettbewerbsmoment behandelt.
- `ArcadeMatch`, Worker und `quickSimulate` liefern dieselbe fachliche Form. Live- und Worker-Partien verwenden erfasste Werte. Hintergrundspiele erzeugen plausible Beiträge und Einsatzzeiten über deterministische, rollenbezogene Wahrscheinlichkeiten. Der Bericht kennzeichnet Schätzwerte als simuliert, wenn er sie zeigt. Statistiken, Rollenversprechen und Duo-Chemie nutzen die tatsächlich abgerechneten Minuten. Duo-Chemie entsteht über gemeinsame Minuten und passende Aktionen. Herkunft bleibt ein kleiner Startfaktor.

### XP, Skillpunkte und Potenzial

- Match-XP aus Einsatzzeit, Rollenleistung und einem kleinen Ergebnisanteil aufbauen. Die Matchnote dient als Zusammenfassung und zur Kontrolle der Kalibrierung, damit ein Tor oder eine Parade nur einmal in der maßgeblichen Leistungswertung steckt. Im Bericht werden Basis-XP, Rollenbeitrag, Ergebnis, persönliches Ziel und der Effekt von `xpGain` ausgewiesen. Tagesform reagiert auf die Leistung, während Niederlagen, Erholung und Kabinenereignisse eigene begrenzte Wirkungen behalten.
- Die Kurve zunächst messen. Für Level 1–10 sind heute 9.150 XP nötig, für Level 25–30 allein 86.410 XP. Startlevel werden bei generierten Spielern aus der anfänglichen Stärke abgeleitet. Deshalb nach Archetyp, Startalter, Startlevel und Einsatzanteil messen. Der erste sinnvolle Entwicklungsschritt soll früh kommen. Später tragen Spezialisierung, Mentoring, Positionslernen und Karriereziele den Fortschritt auch bei ausgeschöpftem Attributwachstum.
- XP bleiben die Quelle für Level und reguläre Skillpunkte. Training verbessert gezielt Übung und Meisterschaft und kann begrenztes Attributwachstum liefern. Talente prägen Entscheidungen und Aktionen. Form, Moral und Fitness erklären die heutige Leistung. Persönliche Saisonziele werden aus Rollenprofil, erwarteter Spielzeit und Wettbewerb abgeleitet. Bewertungsziele brauchen eine Mindeststichprobe, und Vereinswechsel, Leihe und längere Verletzung erhalten klare Regeln für den verbleibenden Zielzeitraum.
- Eine reine Wachstumsfunktion prüft den Effekt auf den vorgeschlagenen Wert und den resultierenden Grund-Gesamtwert. Sie gilt für Punktekauf, reguläres Training, KI-Wachstum und Saisonentwicklung. Falls Potenzial langfristig steigen soll, erhält es einen begrenzten, nachvollziehbaren Auslöser mit eigener Historie. Bestehende Attribute, Skillpunkte und Level bleiben beim Übergang erhalten. Die aktuelle Levelposition wird bei einer neuen Kurve anteilig anhand des alten Fortschritts übernommen.

## 4. Spielertypen, Talente und besondere Fähigkeiten

- Die vorhandenen Archetypen zuerst auf unterschiedliche Entscheidungen prüfen. Ein Spielmacher erzeugt Passwinkel und Tempo, ein Balleroberer gewinnt Zweikämpfe und schließt Räume, ein mitspielender Torwart eröffnet unter Druck. Je Archetyp zwei Kernpfade definieren und mit ähnlicher Grundstärke gegen unterschiedliche Gegner prüfen. Einen schwachen Pfad zuerst durch Auslöser, Raum oder Spielrolle verbessern. Neue Attributkategorien erst ergänzen, wenn die bestehenden Werte die gewünschte Unterscheidung kaum abbilden.
- Talente gestalten den gewählten Spielstil, Traits beschreiben wiederkehrende Eigenschaften, Signaturen sind seltene und erkennbare Matchmomente, Quirks kombinieren Stärken und Schwächen. Jede Definition nennt Auslöser, Wirkung, Dauer, Grenzen und KI-Nutzung. Basistechniken bleiben für alle verfügbar. Besondere Varianten wie Trivela oder Rabona erhalten eindeutige Voraussetzungen, Steuerhinweise und einen Übungsweg. Die KI wägt Risiko und Situation vor der Nutzung ab.
- Talentvorschau und Umschulung zeigen vorher und nachher Rollenpassung, neue Aktionen, situative Effekte und zurückerstattete Punkte. Die bereits vorhandene jährliche Umschulung bleibt der normale Einstieg. Ein optionaler Entwicklungsassistent schlägt einen Pfad vor und kann mit Zustimmung Punkte in diesem Pfad ausgeben. KI-Builds priorisieren Rollenbedarf, Alter und vorhandene Stärken. Das bisherige deterministische Auswahlverfahren bietet einen stabilen Ausgangspunkt.
- Evolutionspfade erhalten rollenspezifische Kriterien. Ein Torwart entwickelt sich über Paraden und Strafraumbeherrschung, ein Innenverteidiger über abgefangene Bälle und abgesicherte Räume, ein Stürmer über Abschlussqualität. Fortschritt aus Live- und KI-Partien wird vergleichbar kalibriert. Quirks werden über passende Erfahrungen entdeckt und behalten ihre erzählerische Spur, wenn Training den Nachteil mildert. Seltenheit verleiht Wiedererkennung und geringe Sonderwirkung. Ein gewöhnlicher Spieler mit passendem Profil soll im direkten Rollenvergleich attraktiv bleiben.
- Beim Fokus und Ultimate zuerst Sichtbarkeit, Auslöser und Häufigkeit prüfen. Ausrüstung nutzt die vorhandenen Vor- und Nachteile der Schuhtypen. Die Oberfläche benennt den Vorteil samt Gegenleistung im Spielkontext, etwa bessere erste Berührung bei geringerem Antritt. Versorgungsverträge bringen eine wirtschaftliche Entscheidung. Kosmetikfarben übernehmen weder Effektwerte noch Ausrüsterstufen.

## 5. Von der Trainingswoche zur Vereinskarriere

| Thema | Konkreter Ausbau | Woran man die Wirkung erkennt |
| --- | --- | --- |
| Wochenplanung | Vorlagen für Entwicklung, Vorbereitung und Erholung. Matchdichte, Reha, Fitness, Gegner und Positionsziele ändern die Vorschläge. Erwartete Werte und ausgeführte Ergebnisse verwenden dieselben Regeln. Ein optionaler Trainingsdrill kann die Qualität begrenzt steigern. | Eine Standardwoche lässt sich mit wenigen Aktionen planen. Die Vorschau sagt, welche Spieler profitieren und welches Risiko entsteht. Drill und automatische Auswertung bleiben konkurrenzfähig. |
| Medizin und Form | Reha-Ziele, erwartetes Rückkehrfenster, Minutenempfehlung beim Wiedereinstieg und ein klarer Vergleich der Behandlungsoptionen. Belastung zählt Trainings- und Matchminuten sowie vorhandene Reiseeffekte, jeweils über eine zentrale Prognose. | Reha, Regeneration oder Rotation haben erkennbare Vorteile in unterschiedlichen Situationen. Wiederholte intensive Wochen zeigen ihr Risiko, bevor die Planung ausgeführt wird. |
| Akademie und Alterung | Für Talente einen Plan mit Ausbildung, geschützten Einsatzminuten oder Leihe anbieten. Positionsvertrautheit wächst über Training und Einsätze. Leihen zeigen Minuten, Rolle und Fortschritt beim anderen Verein. Routiniers behalten ihren Wert über Stellungsspiel und Mentoring. | Ein Talent entwickelt sich anhand seines Einsatzwegs. Ein älterer Spieler bekommt eine plausible neue Aufgabe. Ein Rückkehrer führt dieselbe Identität, Entwicklung und Historie fort. |
| Scouting und Transfers | Berichte mit abgestufter Sicherheit für Rolle, Potenzial, beobachtete Eigenschaften und Gehaltsrahmen. Eine gemeinsame Projektion versorgt alle Fremdspieleransichten. Kaderbedarf und Ablöse, Gehalt und Vertragsdauer im Vergleich zeigen. | Beobachtung reduziert Unsicherheit auch in der Spielerakte. Ein teurer Star und ein passender Rotationsspieler sind anhand sportlicher und finanzieller Kriterien vergleichbar. |
| Vertragszusagen und Kabine | Vereinbarte Rolle je Klubzugehörigkeit speichern, inklusive Leih- und Rückkehrregeln. Rollen aus dem Vertrag mit realer Spielzeit und Verfügbarkeit abgleichen. Gespräche ermöglichen Rotation, neue Absprachen oder geordneten Wechsel. | Eine erteilte Stammplatz-Zusage wird sichtbar und hat nach einem angemessenen Bewertungsfenster Folgen. Verletzungen und fehlende Auswahlmöglichkeit verzerren die Quote möglichst wenig. |
| Trainer, Personal und Finanzen | Bestehende Perks als Entwicklungsrichtungen profilieren, etwa Nachwuchs, Kaderführung, Analyse oder Verhandlung. Personal, Einrichtungen und Ausrüster geben begrenzte, klar erklärte Wirkungen. Investitionen zeigen laufende Kosten und den erwarteten Mehrwert. | Auch kleine Vereine können einen Weg wählen. Gute Finanzen öffnen Optionen. Die Kombination aus Trainer, Personal und Anlage hat abnehmenden Zusatznutzen. |
| Spielwelt und Ereignisse | Presse, Rivalitäten und Kabinenereignisse stärker an belegte Vorgeschichte, Spielstil, Transfer und Vereinsziele koppeln. KI rotiert bei Belastung, reagiert auf auslaufende Verträge, plant nach Kaderprofil und verteilt Jugendminuten passend zum Vereinsmodell. | Ereignisse nennen einen konkreten Anlass und ihre möglichen Folgen. In Liga, Tabelle und Markt bleiben Clubprofile über mehrere Saisons erkennbar. |

## 6. Oberfläche und Rückmeldung

| Ort | Wichtigste Information und nächste Handlung |
| --- | --- |
| Zentrale | Bis zu drei relevante Entscheidungen für die Woche bündeln, etwa Rückkehr eines Spielers, freier Trainingsslot oder gefährdete Vertragszusage. Direkt zur jeweiligen Aktion springen. |
| Spielerakte | Einstieg mit Rolle, Zustand, nächstem Entwicklungsziel und nächster sinnvoller Aktion. Attribute nach Basis, zeitweiligem Zustand und situativer Wirkung erläutern. Bedingungen und der konkrete Auslöser stehen im Detail. |
| Kader, Taktik und Transfermarkt | Im Vergleich dieselbe Formation, Rolle und denselben Zustand als Kontext verwenden. Bei fremden Spielern nur die bekannte Auskunftsstufe zeigen. Gesamtwert, Rollenpassung und Matchzustand klar benennen und mit identischen Begriffen verwenden. |
| Match und Bericht | Einblendungen für tatsächlich ausgelöste Signaturen sparsam zeigen. Nach Abpfiff Entwicklung je Spieler mit Einsatzzeit, Beiträgen, XP-Quellen und Fortschritt erklären. Chronik und Trainingsplan aus dem Bericht erreichbar machen. |
| Saisonabschluss | Zugänge, Abgänge, Leihspieler und Akademiepromotionen im Entwicklungsverlauf erfassen. Entwicklung vor und nach Training oder Rollenwechsel zeigen. Signaturen nach Beitrag zum Spiel einordnen, sofern genug Daten vorliegen. Chronik und Ruhmeshalle verbinden. |

Die Oberfläche bleibt auf Mobilgeräten mit Touch und auf Desktop per Tastatur und Gamepad bedienbar, soweit die vorhandene Menüführung das unterstützt. Vorschauen und Bestätigungen brauchen einen klaren Fokus und eine verständliche Erklärung gesperrter Aktionen. Status wird mit Text und Symbol ausgedrückt. Deutsch und Englisch verwenden dieselben lokalisierten Begriffe. In der Spielerakte stehen derzeit unter anderem die internen Typen persönlicher Ziele und englische Statuslabels direkt im Template.

## 7. Legends Team und Legenden-Weg

- Kartenfortschritt pro Spieleridentität `baseId` sichtbar machen. In der Vorschau anzeigen, welche Varianten Erfahrung teilen, welche Kopien ein Aufstieg verbraucht und welche Änderungen dauerhaft sind. Prüfen, dass bestehende Signaturidentitäten und Varianten beim Aufstieg konsistent bleiben. Fortschrittsboni an sinnvolle Kartenprofile koppeln und mit Kadern ähnlicher Stärke testen.
- Münzen, Marken, Packs, Album und Squad-Building-Aufgaben als einen Wirtschaftskreislauf messen. Knappheit von Kopien und Marken offen anzeigen. Belohnung und Aufstieg nachvollziehbar ausweisen. Geschützte Kopien im Kader und auf der Bank bleiben beim Verbrauch unberührt. Ein dauerhaft verfügbarer Markenpfad hält Aufstiege auch bei verpassten Wochen erreichbar. Echtgeldeinsatz ist für diesen Modus weiterhin ausgeschlossen.
- Draft behält seine eigene Laufprogression. Profil-Erfolge können Draft-Momente, Karrieremeilensteine und Trainingsmedaillen würdigen. Der Legenden-Weg und die Ruhmeshalle zeigen dauerhafte Anerkennung und kosmetische Belohnungen. Für neue Erfolge nur sicher rekonstruierbare Meilensteine aus bestehenden Daten übernehmen. Wiederholte Abschlussmeldungen dürfen weder Aufgaben noch Profilfortschritt doppelt buchen.

## 8. Daten, Speicherung und technische Umsetzung

- Die Match-Engine bleibt für erfasste Aktionen zuständig, `SeasonService` für Karriereabrechnung, `TrainingService` für den Wochenplan und `core/rpg` für reine Regeln. Aus der Karriereabrechnung zunächst den Teil für Einsatz, XP, Ziele und Fortschritt in eine testbare Funktion herauslösen. Einheitliche Inputs für die konkreten Quellen dieser Abrechnung einführen. Ein Match aus einem anderen Modus erhält seine eigenen Belohnungen über den dafür vorgesehenen Service.
- `buildStatBlock` bleibt die Grundlage der Match-Effekte. Vorschau und Erklärung bauen auf demselben Effektkatalog, gleichen Bedingungen und Grenzen auf. Rollenpassung hat eine eigene Gewichtung. Schnellsimulation approximiert situative Aktivierung und multiplizierende Effekte anhand kalibrierter Szenarien. Den Vergleich derselben Spieler und Rollen über alle drei Sichten automatisieren. Abgeleitete Ansichten vorberechnen oder auf Anfrage erzeugen. Auf dem 60-Hz-Pfad nur kompakte Zähler und die vorhandenen Effektmasken pflegen.
- Mit `SAVE_VERSION = 8` als Ausgangspunkt neue Felder additiv einführen und eine neue Schema-Stufe nutzen, sobald ein Feld fachlich erforderlich wird. Fehlende alte Einsatzminuten bleiben unbekannt. Aktive Vertragsrollen aus eindeutig zuordenbaren Vereinbarungen übernehmen, sonst die bisherige Rollenableitung als Ausgangswert verwenden. Identitäten, freigeschaltete Aktionen, Kartenbesitz, Evolutionspfade sowie verdiente und ausgegebene Punkte absichern. Import, Export und Backup mit bestehenden Versionen testen.
- Karriereabschluss und Checkpoint-Löschung nutzen bereits eine gemeinsame Persistenzoperation. Profilereignisse werden während der Abrechnung über `MetaService` separat geschrieben. XP, Ziele und Prämien je gültigem Fixture genau einmal anwenden. Modusübergreifende Belohnungen über stabile Ereignis-IDs und eine atomare oder wiederholbare Speicherung absichern. Fehlgeschlagene Speicherung, Neustart, erneute Ergebnisübergabe und abgebrochener Saisonwechsel werden Teil der Tests. Historie begrenzen und kompakte Entwicklungsdaten im Archiv erhalten.

## 9. Reihenfolge und Freigaben

P0 bezeichnet die Grundlage für die nächste spielbare Version. P1 baut die Karriere darauf aus. P2 folgt nach den Messungen und dem Spieltest. Größen sind relativ geschätzt. S steht für eine begrenzte Änderung, M für mehrere gekoppelte Bereiche und L für einen eigenen Meilenstein.

| Etappe | Priorität und Größe | Lieferumfang | Freigabe |
| --- | --- | --- | --- |
| 0 · Stand messen | P0 · S | Feste Karriere-Seeds und Rollenreferenzen anlegen. Bestehende Kurven, Stärken, Effektverteilung und Kategorien erfassen. Mit dem vorhandenen Langzeittest, der Match-Balance und einem frischen Spielstand beginnen. | Reproduzierbare Ausgangswerte für Einsatz, XP, Entwicklung, Wirtschaft und Speichervorgänge liegen vor. |
| 1 · Ein Spieler vom Training bis zum Bericht | P0 · M | Einsatzdatensatz, rollenbezogener Abwehrbeitrag, XP-Aufschlüsselung, zwei Talentpfade und Trainingsvorschau für das Beispiel aus Abschnitt 2. Ein knapper Handlungszugang aus der Zentrale. | Der Ablauf funktioniert im eigenen Spiel, im Worker und nach Fortsetzung eines Checkpoints. Bank, Wechsel und Doppelabschluss sind geprüft. |
| 2 · Einheitliche Karriereentwicklung | P0 · L | Rollenbeiträge für alle Positionen, gemeinsame Wachstumsgrenze, weniger auseinanderlaufende Wertungen, rollenspezifische Ziele und Signaturfortschritt für Gegner und Hintergrundspiele. | Faire Entwicklung über Positionen, nachvollziehbare Vorschau, gültige Altsaves und plausible Verteilungen aus Live-Engine und Schnellsimulation. |
| 3 · Kader, Training und Nachwuchs | P1 · L | Wochenvorlagen, Reha, positionsbezogene Entwicklung, Mentoring, Leihen, gemeinsame Scouting-Sicht und Vertragszusagen. | Eine Saison mit Aufstieg, Talententwicklung, Leihe, Verletzung und Vertragswechsel lässt sich vollständig spielen und fortsetzen. |
| 4 · Trainer und lebendige Vereine | P1 · L | Trainerpfade, Personal und Finanzen kalibrieren. KI-Rotation, Clubprofile und kontextbezogene Ereignisse ausbauen. Chronik und Saisonarchiv aufwerten. | Mehrere Zehn-Saisons-Läufe halten Kader, Finanzen, Moral und Talententwicklung in stabilen Bereichen. Ein kleiner und ein großer Verein erlauben unterschiedliche Strategien. |
| 5 · Sammlung und Langzeitmotivation | P2 · M | Kartenentwicklung, Wirtschaft, Album, Draft-Abrechnung und Meta-Fortschritt verbinden. Signaturpräsentation und optionale Trainingsdrills nach Spieltest ergänzen. | Karriere-, Profil- und Kartenfortschritt werden sicher und je einmal verbucht. Der kosmetische Pfad bleibt in Determinismus- und Stat-Block-Vergleichen wirkungsfrei. |

Etappe 1 beginnt mit vier zusammenhängenden Aufgaben. Erstens erfasst die Engine Einsatzzeiten und einen Abwehrbeitrag. Zweitens verarbeitet die Karriere daraus einen nachvollziehbaren XP-Eintrag. Drittens zeigt die Spielerakte zwei Wege samt Trainingsvorschau. Viertens führt der Matchbericht Fortschritt und nächste Aktion wieder zur Spielerakte zurück. Nach diesem Ablauf lässt sich entscheiden, welche Teile auch bei anderen Archetypen funktionieren und wo weitere Daten nötig sind.

## 10. Messung und Abnahme

| Prüffeld | Metriken und Prüffälle |
| --- | --- |
| Lernkurve | Nach Startalter, Startlevel und Rolle Zeit bis zur ersten bedeutsamen Entscheidung sowie Fortschritt bis zur Winterpause und zum Saisonende messen. Als erste Hypothese erhält ein regelmäßig eingesetztes Talent innerhalb von drei bis fünf Spieltagen eine sinnvolle Wahl. In einem frischen Spielstand prüfen, ob man sie ohne Anleitung findet und ihre Wirkung erklären kann. |
| Rollenbalance | Mediane und Streuung für Match-XP, Minuten, Form und Evolutionsfortschritt je Position vergleichen. Als vorläufige Toleranz liegen die Median-XP vergleichbar gut gespielter Starterrollen höchstens rund 15 Prozent auseinander. Die Grundspielstärke zweier gleich teurer Talentpfade über mehrere Gegnerprofile vergleichen und ihren jeweiligen situativen Nutzen überprüfen. |
| Match-Balance | Vorher und nachher mit denselben Seeds und mit aktivierten und deaktivierten RPG-Effekten messen. `tools/balance-check.ts` um Rollenprofile und Signaturhäufigkeit ergänzen. Bestehende Korridore für Tore, Schüsse, Passquote, Remis und Heimsiege verwenden. Die aktuelle Skriptgrenze für den Standardlauf liegt bei 600 ms pro Match und ist auf derselben Maschine zu vergleichen. Trade-offs anhand von Chancenqualität, Positionsverhalten und Spielberichten kontrollieren. |
| Welt über zehn Saisons | Mehrere Seeds mit Autopilot, aktiver Entwicklung und knappen Budgets verwenden. Kadergröße, Gehälter, Kassen, Altersprofile, Ausfälle, angehobenes Potenzial, Skillpunkte, Minutenanteile, Leihentwicklung, Moral, Wechselwünsche und KI-Build-Varianz prüfen. Ausreißer bis zu Verein, Spieler und auslösender Woche nachverfolgen. |
| Speicherintegrität | Ältere Karriereimporte, aktive Leihen, Saisonübergang, alte Karten, Speichermangel und Match-Resume abdecken. Dasselbe Resultat zweimal übergeben. Nach dem Neustart pro berechtigtem Ereignis genau einen XP-, Finanz- und Profileintrag sehen. Gleiche Seeds und Inputs liefern reproduzierbare Resultate. |
| Bedienung und Spielgefühl | Bestehende Desktop- und Mobile-Tests für Training, Transfer und Karriere als Startpunkt verwenden. Den vollständigen Durchstich auf kleinen Ansichten, mit Tastatur und mit den vorgesehenen Eingabegeräten spielen. Fokus, Texte in DE und EN, bestätigte Ausgaben, Rollenauswahl und lesbaren Bericht prüfen. Ergänzend echte Spielproben für Talentwirkung, Trainingstempo und Informationslast durchführen. |

Die Zahlen zur Lernkurve und Rollenbalance sind Zielhypothesen für den ersten Prototyp. Die verbindlichen Zahlen folgen aus der Ausgangsmessung, den Simulationen und den Spielproben. Bestehende Test- und Prüfpfade stehen in [CONTRIBUTING](../CONTRIBUTING.md), darunter Unit-Tests und Playwright. Für RPG-Änderungen zusätzlich `typecheck`, `i18n:check`, `format:check`, `styles:check`, den Produktionsbuild und die passenden Karriere-Langzeitläufe ausführen.

## Umsetzung der Etappen 0 und 1

### Ausgangsmessung vor der Änderung

`npm run rpg:baseline` spielt für die Karriere-Seeds `101010`, `20260809` und `27112026` jeweils die ersten drei Ligapartien unabhängig voneinander mit den Startkadern. Das Skript gibt Alter, Startlevel, Potenzialreserve, situative Modifikatoren, Gehälter und Matchdaten aus. Es rechnet die alte Match-XP-Formel für Vergleichsläufe mit demselben Input weiter. Persönliche Ziele und Training sind in den Match-XP unten ausgenommen. Für gerade Stichproben zeigt das Skript den oberen Median.

| Stichprobe | Tor | Abwehr | Mittelfeld | Angriff | Einsätze mit Note | Abgefangene Pässe der eigenen Teams | Signaturberichte gesamt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Match-Engine · 9 Partien | 69 XP | 67 XP | 67 XP | 98 XP | 99 | 143 | 146 |
| Schnellsimulation · 9 Partien | 27 XP | 31 XP | 33 XP | 52 XP | 99 | 0 | 0 |

Beide Wege hatten je 81 unbewertete Kaderplätze. Individuelle Minuten und abgefangene Pässe fehlten im Ergebnis. Die drei Abwehrreihen starteten im Median auf Level 8 bei zwei bis vier Punkten Potenzialreserve und fünf situativen Modifikatoren je Spieler. Das Startbudget betrug je 250.000 CR, die wöchentlichen Spielergehälter lagen zwischen 35.600 und 36.750 CR. Die Kurve kostet 9.150 XP von Level 1 bis 10 und 86.410 XP von Level 25 bis 30. Der Zehn-Saisons-Lauf für Seed `101010`, die Karriereintegrität, die Speichermigration und die Engine-Referenzen bestanden vor dem Eingriff. Zusammen waren es 33 Tests.

Ein zusätzlicher Lauf des bestehenden Balance-Skripts mit 80 Seeds ergab 2,89 Tore, 13,39 Schüsse je Team, 68,68 % Passquote und 30 % Remis. Die gemessenen 40 % Heimsiege lagen unter dem Skriptkorridor von 42–52 %. Die mittlere Rechenzeit lag mit 1.188,67 ms ebenfalls über der Skriptgrenze von 600 ms. Der Lauf war kürzer als der Standardlauf und lief neben den Ausgangstests. Diese beiden Abweichungen waren bereits vor dem Eingriff sichtbar.

### Spielbarer Ablauf

Die Zentrale schlägt einen Innenverteidiger vor und bevorzugt junge Spieler auf ihrer Hauptposition. In seiner Spielerakte wählst du **Vorstopper** oder **Aufbauspieler**. Beide Wege nutzen das Ziel **Antizipation**. Eine absolvierte Stellungsspiel-Einheit und fünf tatsächlich als Innenverteidiger abgefangene Pässe schalten den gewählten situativen Effekt frei. Bis dahin kannst du den Pfad wechseln und behältst bereits erarbeitete Fortschritte.

Die Trainingsvorschau stellt Stellungsspiel und Regeneration mit Fitnessänderung und Verletzungsrisiko gegenüber. Das Matchcenter zeigt die geplante Position, Rollenpassung, Belastung und den Effekt. Im Bericht siehst du Einsatzminuten einschließlich Nachspielzeit, abgefangene Pässe und Match-XP aus Spielzeit, Abwehrbeitrag und Ergebnis. Die Aktion **Ergebnis übernehmen und Spielerakte öffnen** verbucht den Spieltag und zeigt den gespeicherten Fortschritt. Die Minutenerfassung gilt für Live-Partien und Worker-Simulationen. Bei älteren Checkpoints und in der Schnellsimulation gilt die bisherige XP-Abrechnung, weil dort individuelle Einsatzdaten fehlen.

Im Kontrolllauf mit den neun Referenzpartien wurden alle 143 abgefangenen Pässe der eigenen Teams einzelnen Spielern zugeordnet. Die 99 aufgezeichneten Einsätze dauerten einschließlich Nachspielzeit 92 bis 97,21 Minuten. Die Referenzpartien enthielten keine Wechsel. Einwechslung, Platzverweis und Nichteinsatz werden deshalb in gezielten Tests geprüft.

Bei der Abnahme bestanden 55 fokussierte Tests einschließlich Engine-Referenzen, Zehn-Saisons-Lauf, Checkpoint-Wiederaufnahme und doppelter Ergebnisübergabe. Drei Chrome-Tests prüften die Trainingsplanung auf Desktop und Mobilgröße sowie den Weg von der Zentrale über Training und Aufstellung zur Worker-Partie, Ergebnisübernahme und zum Neuladen der Spielerakte. Im Browser erzielte der Beispielspieler einen abgefangenen Pass in 92 Minuten und ging damit auf 1 von 5 für sein Entwicklungsziel.

## Umsetzung der Etappe 2

### Rollenentwicklung und Wachstum

Der Reiter **Entwicklung** im Matchbericht zeigt Einsatzzeit, Aktionen und die XP-Aufschlüsselung jeder eingesetzten Rolle. Für Torhüter zählen Paraden, für die Abwehr abgefangene Pässe und gewonnene Tacklings, fürs Mittelfeld angekommene progressive Pässe und für den Angriff Abschlüsse ab 0,12 xG. Die Rolle ergibt sich aus der Position im Match. Persönliche Ziele können diese Beiträge über die Saison sammeln. Neu erzeugte Spieler starten mit einem Rollenziel, laufende Ziele aus importierten Karrieren werden aus ihrem gespeicherten Fortschritt weitergeführt. Der bereits gewählte Antizipationspfad behält seinen eigenen Fortschritt.

Punktekauf, Trainingsvorschau und -ausführung, KI-Training und Saisonentwicklung prüfen dieselbe Attributsteigerung gegen den resultierenden Grund-Gesamtwert und das gespeicherte Potenzial. Ein Durchbruch kann am Limit einen erlaubten Teilgewinn liefern. Die Rollenpassung in der Aufstellung und die Stärke der Schnellsimulation verwenden dieselben Matchattribute mit einer Schätzung für situative Effekte. Die Aufstellung berücksichtigt zusätzlich die Fitness. Der Zuschlag aus einzelnen Spielsituationen wird im Live-Match von der Effekt-Pipeline aufgelöst.

### Signaturen und Hintergrundspiele

Die Saisonabrechnung verbucht Signaturfortschritt für beide Mannschaften. Während einer aktiven Signatur zählen neben den bisherigen Toren und Abschlüssen auch passende Paraden, Abwehraktionen und progressive Pässe. KI-Spieler wählen bei erfüllter Voraussetzung ihre Evolution zum Saisonwechsel. Hintergrundspiele schätzen die Einsatzzeit aus Startelf, Platzverweisen und Verlängerung. Für die individuellen Aktionen und Signaturen verwenden sie einen reproduzierbaren Zufallsstrom je Partie und Seite. Die Schätzung verarbeitet den Auslöser der jeweiligen Signatur sowie die möglichen Aktionen und trägt nur gezählte Beiträge in den Fortschritt ein.

Ältere Spielstände, Ergebnisse und Checkpoints behalten ihre vorhandenen Werte. Bei fehlenden individuellen Aktionsdaten greift die bisherige XP-Abrechnung für den betroffenen Einsatz.

### Kontrollmessung

`npm run rpg:baseline` verwendet weiterhin dieselben drei Kader-Seeds und neun Ligapartien je Modus. Die nachfolgende Tabelle zeigt den oberen Median der neuen Match-XP pro Einsatz. Zwischen den beiden Modi beträgt die Differenz je Positionsgruppe in dieser Stichprobe höchstens elf XP.

| Modus | Tor | Abwehr | Mittelfeld | Angriff | Signaturberichte | Median der Wirkungspunkte je Signaturbericht |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Match-Engine | 76 XP | 67 XP | 74 XP | 68 XP | 146 | 9 |
| Schnellsimulation | 84 XP | 66 XP | 63 XP | 74 XP | 157 | 5 |

In den eigenen Teams standen 143 tatsächlich abgefangenen Pässen 146 geschätzte gegenüber. Die Schnellsimulation liefert häufiger einen Signaturbericht, die einzelnen Berichte bringen in dieser Stichprobe weniger Wirkungspunkte. Das beschreibt die ausgewählten Referenzpartien. In der Summe über mehrere Saisons hängt die Entwicklung zusätzlich von Level, Seltenheit, Einsatzzeit und Signaturtyp ab.

Der Zehn-Saisons-Lauf erfüllt die vorhandenen Grenzen für Kadergrößen, Finanzen, Alter, Gesamtwerte und ungenutzte KI-Skillpunkte. Die gezielten RPG-Tests prüfen die eingesetzte Position, die Zuordnung der Live-Aktionen, die deterministischen Schätzungen, die Wachstumsgrenze sowie die einmalige Buchung von Zielen und Signaturen für beide Vereine.

## Umsetzung der Etappe 3

- Der Wochenplan bietet Vorlagen für Entwicklung, Spielvorbereitung und Erholung. Die Auswahl berücksichtigt freie Slots, Gegnerpressing, Doppelspieltage, Fitness, Belastung durch Einsätze und Reisen sowie den Wiedereinstieg nach Verletzungen. Der Entwurf lässt sich vor der Ausführung bearbeiten.
- In der Spielerakte lassen sich Reha-Wege nach Dauer, Kosten, Rückfallrisiko und Zielfitness vergleichen. Die Taktik zeigt beim Wiedereinstieg eine Empfehlung für die Einsatzzeit.
- In der Akademie erhalten Talente eine Zielposition und optional einen Mentor. Nach der Übernahme in den Kader erhöhen Training und Einsätze auf der Zielposition die Vertrautheit. Eine abgeschlossene Ausbildung schaltet die Nebenposition dauerhaft frei.
- Für verliehene und geliehene Spieler zeigt die Kaderplanung Einsätze, Minuten, Bewertung und die Zusage des Leihvereins. Beim Stammverein bleiben Entwicklungsplan und dauerhafte Vertragszusage erhalten.
- Markt, Vergleich, Spielerakte und Regionalberichte verwenden dieselben Scouting-Spannen. Vertragszusagen erscheinen im Büro und bei der Vertragsübersicht. Die Kabine bewertet sie nach sechs verfügbaren Spielen anhand der Einsatzminuten der letzten zehn verfügbaren Spiele. Verletzungen und die empfohlene Wiedereinstiegsphase zählen nicht in die Quote.

## Umsetzung der Etappe 4

- Im Trainerbüro lässt sich einmal je Saison ein Schwerpunkt wählen: Nachwuchs, Kaderführung, Analyse oder Verhandlung. Die Spezialisierung ergänzt die erworbenen Perks. Das Büro zeigt, welche Boni aktiv sind und welcher Wochensaldo nach einer Neueinstellung zu erwarten ist. Bei spezialisierten Mitarbeitern fällt der zusätzliche Effekt kleiner aus, wenn eine passende Anlage bereits weit ausgebaut ist.
- Die Finanzen zeigen eine Ligaprognose für einen durchschnittlichen Spielplan mit Unentschieden. Spielergehälter, Personal, Ausrüster und Anlagen fließen in den laufenden Aufwand ein. Für einen Ausbau sind die zusätzlichen Fixkosten sichtbar. Die Stadionvorschau rechnet die erwarteten Einnahmen anhand von Liga, Reputation und Ausbaustufe vor.
- KI-Vereine behalten ihre Rekrutierungsprofile. Sie unterscheiden sich in Nachwuchsminuten, Umgang mit Belastung, Kaderwechseln und bevorzugten Anlagen. Die Aufstellung reagiert auf Fitness, Form, verfügbare Alternativen und Rückkehr nach Verletzungen. Transferentscheidungen prüfen Positionsbedarf, Gehaltsrahmen und Rücklage.
- Kabinenereignisse nutzen konkrete Angebote, Einsatzbeschwerden, Serien und Belastung als Anlass. Pressekonferenzen zeigen, soweit verfügbar, das letzte Ligaduell, hohes Gegnerpressing und die Stärke der Rivalität. Die Antworten zeigen die möglichen Auswirkungen auf den Teamgeist.
- Akademieaufnahmen, Vereinswechsel und Leihen erscheinen in der Spielerchronik. Die Saisonübersicht und das Ligaarchiv zeigen Kaderbewegungen, Entwicklung der Gesamtstärke und Positionsvertrautheit, erfasste Jugendminuten, Moral und Finanzen. Die Minuten zählen für den eigenen Verein, auch wenn ein Spieler den Klub im Laufe der Saison verlässt.

### Zehn-Saisons-Läufe

Drei deterministische Karrieren liefen je zehn volle Saisons mit Schnellsimulation und Jahreswechsel. Geprüft wurden unter anderem Kadergrenzen, Finanzen, Alter, Gesamtwerte, Moral, Jugendminuten und die archivierte Vereinsentwicklung. Die Finanzwerte stammen aus den zehn Saisonwechseln. Die Jugendminuten sind der Median der am Saisonende in KI-Ausbildungskadern verbuchten Minuten für Spieler bis 22 Jahre.

| Seed | Startliga | Schwerpunkt | Mittlere Gesamtstärke Start → Ende | Niedrigster KI-Kontostand an einem Saisonwechsel | Median Jugendminuten |
| --- | --- | --- | ---: | ---: | ---: |
| 101010 | 1 | Kaderführung | 59,4 → 61,6 | 78.280 CR | 13.157 |
| 20260809 | 2 | Nachwuchs | 60,1 → 61,6 | 79.907 CR | 9.390 |
| 27112026 | 1 | Verhandlung | 60,3 → 61,3 | 86.040 CR | 11.754 |

Die Kader lagen an allen Saisonwechseln zwischen 16 und 26 Spielern. Der Median der Spielermoral lag an den Saisonenden bei 70. Ein separater Vergleich bestätigte, dass Personalkosten und Ausbauvorhaben den erwarteten Wochensaldo eines Zweitligisten anders beeinflussen als den eines Erstligisten mit größerem Stadion.

## Umsetzung der Etappe 5

- In der Kartensammlung zeigt **Entwicklung** die gemeinsam über `baseId` geführten XP, die nächste Schwelle, geschützte Varianten und die betroffenen Attribute. Rivals vergibt XP für Einsatzzeit und positionsbezogene Beiträge, auch nach Einwechslungen. Die Stufen 2 und 4 geben je einen Punkt auf zwei rollentypische Attribute.
- Vor dem Aufstieg zeigt die Vorschau die neue Wertung, die genaue Kopienauswahl und den Markenbedarf. Startelf, Bank und höherwertige Kopien sind geschützt. Der Aufstieg behält Kartenidentität, Erfahrung, Signaturvarianten und Signaturstufen bei. Drei absolvierte Rivals-Partien ergeben unabhängig von Wochenwechseln eine Aufstiegsmarke.
- Das Album behält einmal entdeckte Varianten auch nach Verkauf, Tausch und Aufstieg. Ältere Spielstände übernehmen vorhandene Karten und beanspruchte Sätze. Bauaufgaben zeigen den Sofortverkaufswert der Auswahl. Einmalige Aufgaben gewähren eine Marke, und die Premium-Bauaufgabe ist einmalig verfügbar.
- Der Draft hält Ergebnisse je Runde im Durchlauf fest und nutzt eigene Karten. Ein wiederholter Ergebnisaufruf vergibt keine weiteren Münzen, XP oder Aufgabenpunkte. Das Profil würdigt entwickelte Karten und den siegreichen Draft-Durchlauf. Profilerfolge und Kosmetik bleiben ohne Einfluss auf Matchwerte.
- Rivals, Draft, Packöffnungen und Bauaufgaben verbuchen ihren Fortschritt zusammen mit dem Profil. Die Karriere legt abgerechnete Spieltage, Profilfortschritt und das Entfernen des Checkpoints in dieselbe Transaktion. Belege schützen auch beim erneuten Laden einer Sicherung vor doppeltem Profilfortschritt.

### Stichprobe zur Packwirtschaft

Für jeden Packtyp wurden 600 deterministische Ziehungen über die Seeds `101010`, `20260809` und `27112026` verglichen. Der Auszahlungswert ist die Summe der Sofortverkaufswerte aller gezogenen Karten. Einzelne hochwertige Ziehungen können weiter über dem Preis liegen.

| Pack | Alter Preis | Neuer Preis | Mittlerer Sofortverkaufswert | Ziehungen mit mindestens dem Kaufpreis vorher → nachher |
| --- | ---: | ---: | ---: | ---: |
| Bronze | 750 | 2.000 | 1.499 | 600 → 61 |
| Silber | 2.500 | 4.100 | 3.036 | 301 → 100 |
| Gold | 7.500 | 9.600 | 7.152 | 190 → 110 |
| Premium | 15.000 | 19.000 | 14.056 | 229 → 95 |
