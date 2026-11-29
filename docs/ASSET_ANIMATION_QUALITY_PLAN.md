# Grafik- und Animationsqualität: Entscheidung vom 14. September 2026

Ergänzung zum [Masterplan](PITCH_LEGENDS_2_0_MASTERPLAN.md). Gameplay, ruhige Kamera, bewusste Spielerwahl und glaubwürdige Torwartaktionen haben weiterhin Vorrang. Dieser Plan beschreibt Arbeit und Abnahmekriterien; offene Punkte gelten nicht als umgesetzt.

## Ergebnis der unabhängigen Prüfung

Ein zusätzlicher Agent hat Renderer, Spielerfabrik und vorhandene Assets ausschließlich gelesen. Aseprite ist lokal unter `D:\Tools\Aseprite-1.3.17.2\build\bin\aseprite.exe` vorhanden. Eine Installation ist nicht erforderlich.

Die Matchspieler sind individuelle prozedurale 3D-Figuren mit einem gemeinsamen SkinnedMesh, 16 Knochen, Vertexfarben und Bein-/Arm-IK. Derzeit hängt jeder Geometrievertex vollständig an einem Knochen. Das Skelett bewegt sich kontinuierlich, die einzelnen Körperteile verformen sich jedoch starr. Ein neuer Spriteatlas oder eine andere Grafikbibliothek behebt weder Gelenkübergänge noch das Zusammenspiel zwischen Parade und Ballphysik.

**Entscheidung:** Jetzt keine umfangreiche Rasterassetproduktion und kein Rendererwechsel. Die vorhandene 3D-Grundlage wird gezielt verbessert. Aseprite bleibt ein optionales Werkzeug für kleine, bewusst pixelige UI-Animationen; moderne Handbuchdiagramme entstehen skalierbar in SVG/CSS.

## Reihenfolge und Abnahme

| Schritt | Umsetzung | Abnahme | Stand |
| --- | --- | --- | --- |
| A – Gameplay-Paket abschließen | Ruhige Kameraführung, drei Wechselmodi, Fang-/Hecht-/Erholungsabläufe, Kontaktgeräusche und vollständige Torwiederholung prüfen und veröffentlichen | Kamera-Geschwindigkeitsgrenze, Schutz manueller Auswahl, Handkontakt, Ballbesitz beim Fangen, Browserbedienung, Build und CI grün; veröffentlichte Revision prüfen | Lokal umgesetzt, Abschlussprüfung läuft |
| B – Animationsqualität absichern | Werkstatt-Zeitleiste für Kontakt und Erholung nutzen; kurze/große und schmale/kräftige Figuren, beide Füße und Spielrichtungen prüfen | Kontaktbilder und Bewegungsfolgen zeigen erreichbaren Ballkontakt und nachvollziehbares Wiederaufstehen; keine neue Bildabstandsverschlechterung | Teilweise geprüft; breitere Variantenabnahme offen |
| C – Gelenke verbessern | Zuerst Nahaufnahmen auf Lücken prüfen. Bei sichtbaren Brüchen zusammenhängende Übergangsgeometrie und gezielte Gewichte an Schultern, Ellbogen, Hüfte und Knie entwickeln | Keine offenen Gelenke beim Sprint, Schuss oder Hechten. Keine kollabierenden Knie und keine losgelösten Trikotdetails. Weiterhin ein Mesh und ein Material pro Figur | Ärmel und Trikotrumpf sowie Bund, Schritt und Hosenbeine bilden durchgehende Stoffflächen. Die Gewichte an Schultern und Schritt verteilen die Verformung auf Rumpf und Gliedmaßen. |
| D – Interaktives Handbuch | Aktuelle Eingaben, ruhige Spielerwahl und Torwartautomatik erklären; bedienbares Aufladen/Loslassen-Diagramm, klare Typografie und mobile Darstellung | Bedienbar mit Maus, Touch und Tastatur; Escape schließt nur die Hilfe; Spiel bleibt während der Hilfe angehalten; keine Demo schreibt Karrierefortschritt | Geplant |
| E – Asset-Pilot nur bei konkretem Nutzen | Optional das weiterhin pixelige Startbild durch eine zum tatsächlichen 3D-Spiel passende Aufnahme/Illustration ersetzen; höchstens ein kleines Aseprite-UI-Experiment | Vergleich bei realer Anzeigegröße, lesbarer Text, Mobilbeschnitt, sauberes Alpha, geringe Dateigröße und reduzierte Bewegung berücksichtigt | Zurückgestellt |

## Einsatz weiterer Agents

- Sinnvoll: unabhängige Animations-/Kontaktprüfung mit reproduzierbaren Szenen, während der Hauptagent einen anderen abgegrenzten Bereich bearbeitet.
- Später sinnvoll: ein einzelner Bildauftrag mit festem Format, Palette, Dateibudget und Referenz der tatsächlich vorhandenen Figuren. Erst nach Sichtvergleich integrieren.
- Derzeit nicht sinnvoll: parallele Produktion kompletter Spieleratlanten, große Texturpakete oder konkurrierende Änderungen an Spielerfabrik und Renderer.

Rasen, Spielfeldlinien, Publikum, Ballspur und Konfetti bleiben vorerst prozedural. Zusätzliche Assets müssen einen sichtbaren Nutzen aus der normalen Matchkamera liefern. Ein grüner Software-WebGL-Test mit etwa 30 FPS ist kein Nachweis des 60-FPS-Ziels auf realen Mobilgeräten.

## Fortschritt am 15. September

Die ursprüngliche Feststellung zur vollständig starren Knochenzuordnung beschreibt den Ausgangspunkt. Die Überarbeitung mischt die Gewichte benachbarter Körperteile innerhalb begrenzter Gelenkbereiche. Die erste Sichtprüfung zeigte, dass Gewichte allein die Ellbogenlücken nicht schließen. Dort ersetzt nun eine zusammenhängende Oberfläche die getrennten oberen/unteren Armstücke und das Ellbogengelenk. Es entstehen keine zusätzlichen Meshes oder Materialien. Füße und Handschuhspitzen behalten ihre bisherigen Kontaktbezüge. Tests prüfen die durchgängige Armoberfläche, identische Verformung an berührenden Flächen, normierte Gewichte und endliche Posen für drei Körperformen; die bestehenden Stützfuß- und Ballkontaktprüfungen bleiben grün. Diese technischen Prüfungen ersetzen keine vollständige Sichtabnahme aller 128 Identitäten und Bewegungen.

## Spielerprofile und Baukasten

| Bereich | Umsetzung | Abnahme |
| --- | --- | --- |
| Vereinsidentität | Das Vereinsstudio im Hauptmenü hält die Generatoren für Wappen, Farben und Heim-, Auswärts- und Torwarttrikot zugänglich. Über „Verein gründen“ springt man zum Vereinsaufbau. | Wappen und Trikots ändern sich beim Würfeln und die gewählte Vereinsidentität kommt in der Karriere an. |
| Gesichter | Augenabstand, Öffnung und Lidwinkel als vier erkennbare Kombinationen modellieren. Augen, Brauen und Nasenschattierung folgen der Kopfoberfläche. Front und Dreiviertelprofil prüfen, mit unterschiedlichen Hauttönen, Bart und Sportbrille. | Die Varianten sind in Nahansicht unterscheidbar. Kompakte Modelle behalten eine saubere Silhouette. |
| Haare | Den bestehenden Katalog um kurze Textur, Seiltwists, diagonalen Pony, zwei kleine Dutts und geflochtenen Pferdeschwanz ergänzen. Namen, Familien und Vorschausilhouetten gemeinsam pflegen. Die Einzelsträhnen werden mit dem Kopf in das vorhandene Spielermesh gebaut. | Bestehende Frisurnummern behalten ihre Bedeutung. Jede neue Frisur ist von vorne, seitlich und hinten erkennbar und hat eine reduzierte Variante für das Match. |
| Figurenbau | Frisurenfamilien für Würfelvarianten anbieten. Einen Figuren-Seed anzeigen und wieder anwenden können. Gesperrte Gruppen beim Anwenden erhalten. Kopfschutz in der Werkstatt als mögliche Verdeckung der Frisur kennzeichnen. Körpergröße im bewährten Modellbereich von 169 bis 193 cm ins Rezept aufnehmen. | Gleicher Seed und gleiche Würfeleinstellungen ergeben die gleichen entsperrten Merkmale. Sperren und gespeicherte Figuren überstehen einen neuen Würfelvorgang. Ältere Profile beziehen ihre Größe aus dem bisherigen Identitäts-Seed. |
| Spielerakte und Bibliothek | Gesicht, Frisur, Körperlinie und Laufstil im Profil sichtbar machen. Vorlagen vor der Übernahme anzeigen. Das aktuelle Aussehen aus der Spielerakte als Vorlage sichern und in den Spielmodi wiederverwenden. | Vorschau und Speichern ändern das Aussehen erst beim Anwenden. Rücksetzen stellt den ursprünglichen Look wieder her. Position, Attribute und Spielstatistik behalten ihre Werte. |
| Renderabnahme | Geometrie und Farben aus demselben Rezept für Bühne, Profil, Match und Canvas-Vorschau ableiten. Kleine Bilder nutzen eine sparsame 2D-Silhouette. | Geometrieprüfungen decken alle Frisuren und Detailstufen ab. Die Browserprüfung deckt Figurenbibliothek, Übernahme und Darstellung mit und ohne WebGL ab. |

### Sichtprüfung

Die neuen Haaransätze folgen der geformten Kopfoberfläche. Der Flechtzopf wurde von vorn, seitlich und von hinten geprüft. Texturschnitt, Seiltwists, diagonaler Pony und die beiden Dutts wurden jeweils aus dem Winkel geprüft, in dem ihre Silhouette am deutlichsten ist.

Die Tests für die Stoffübergänge decken 169, 181 und 193 cm, alle vier Körperlinien und die drei Detailstufen ab. Sie prüfen die geschlossene Verbindung an Schulter und Schritt sowie die deckungsgleiche Bewegung der Farbkanten in sieben Animationen. Die Browserprüfung stellt eine 169 cm kleine und eine 193 cm große Figur in der Werkstatt und im laufenden 5-gegen-5 dar.

Rundhals, V-Ausschnitt und Polokragen sind mit Trikot und Hals verbunden. Unterarm, Manschette, optionale Bänder und Hand teilen die Kanten am Handgelenk. Die Nahaufnahmen vergleichen kurze und lange Ärmel beim Sprinten und zeigen Handgelenktape beim Jubeln und die Handschuhmanschette beim Fangen.

Trikot und Shorts teilen dieselbe Naht am Bund. Beim losen Trikot bildet die Naht einen nach innen umgeschlagenen Saum. Beim eingesteckten Trikot liegt der Bund frei. Die Hüft- und Oberschenkelverformung der Shorts setzt unterhalb dieser Kante ein. In der Nahaufnahme richtet sich der Bildausschnitt nach Kopf, Bund und beiden Händen. Die Browserprüfung zeigt beide Trikotvarianten beim Sprinten von vorn und schräg sowie im laufenden 5-gegen-5.

Der Hosensaum geht über eine schmale Stoffkante in den Oberschenkel über. Unterziehshorts verwenden dieselbe Oberfläche und bleiben als kurzes, farblich abgestimmtes Stück sichtbar. Die Werkstatt speichert die Einstellung im Figurenprofil. In älteren Profilen wird sie aus der Spieleridentität abgeleitet.
