# Pitch Legends 4.0: Geschichte („Kolleg Endstation“)

Stand: 02.01.2027. Paket R6 der Welle 5, vorgezogen. Ein eigener Modus neben der Karriere: eine Schulmannschaft, die keiner ernst nimmt, vier Turniere im Schuljahr, und jedes Jahr eine Stufe weiter hinaus: Bezirk, Stadt, Region, Land.

Alles, was vom Schauplatz abhängt (Namen, Wörter, Orte), steht in `src/app/data/story-mode/`. Der Code kennt nur Stufen, Abschnitte, Stationen und Personen. Ein Wechsel des Schauplatzes ist ein Wechsel der Daten.

## 1. Schauplatz

| | passt zu erwachsenen Figuren mit Bart | Jahr für Jahr aufsteigen | vier Turniere im Jahr | Rivalen mit Gesicht | Orte und Humor | Tunnel, Käfig, Kabine | Deutsch und Englisch |
|---|---|---|---|---|---|---|---|
| Schulmannschaften | nur mit Erklärung | sehr gut, bis ins ganze Land | sehr gut, das Schuljahr gibt den Takt | sehr gut | gut | gut | gut |
| Viertel einer Stadt | sehr gut | endet an der Stadtgrenze | gut | gut | sehr gut | sehr gut | „Viertel“ ist schwer zu übersetzen |
| Berufskolleg, Abendschule | sehr gut, 18 bis 60 | wie Schulen | wie Schulen | gut | sehr gut | gut | gut |
| Betriebsmannschaften | sehr gut | mittel | mittel | mittel | gut | mittel | gut |
| Mischung | gut | unklar | gut | gut | Gefahr der Beliebigkeit | gut | mittel |

**Entscheidung (Besitzer): Schulen.** Eine Schule bringt ihren Bezirk mit, und es kann bis ins ganze Land gehen. Gebaut wird sie aus Zeile drei: Kollegs mit Oberstufe, Berufsklassen und Abendklassen. Wer auf dem Platz steht, ist mindestens 18. Der Mann mit dem Vollbart macht den dritten Anlauf zur Prüfung, der Torwart fährt tagsüber Straßenbahn. Kinder kommen nicht vor.

Die eigene Schule heißt **Kolleg Endstation**, englisch **Last Stop College**: Sie steht dort, wo die Straßenbahnlinie 9 wendet, und ihr Platz liegt in der Wendeschleife. Die Hauptfigur wollte auf die feine Schule am neuen Hafen, schlief in der Bahn ein und wachte an der Endstation auf. Um zwölf war Anmeldeschluss. Ein Stempel war da.

## 2. Der Rahmen: ein Schuljahr ist ein Lauf

- Ein Jahr hat vier Abschnitte: **Herbst, Winter, Frühling, Sommer**. Jeder Abschnitt ist eine Strecke von sechs Stationen auf der Karte und endet mit einem Turnier. Im Sommer sind Prüfungen: Wer besteht, geht ab. Wer kommt, kommt im Herbst.
- Die Strecke verzweigt sich: an jeder Stelle zwei bis drei Wege. Man sieht die Art jeder Station und was sie ungefähr bringt und kostet, bevor man geht.
- Verlieren beendet höchstens ein Turnier, nie die Geschichte.
- **Bleibt über die Jahre:** Vertrauen der Leute, Bauten der Schule, entdeckte Bausteine, Erinnerungen, Ehemalige. **Geht:** Abgänger, Form, Fundsachen.
- Nach fünf Jahren endet die geschriebene Geschichte. Danach das **Langzeitstudium** (endlos): neue Schulen, von Jahr zu Jahr eine schärfere Schulordnung.

Urteil zum Roguelite: Es trägt, weil es die Zeit zwischen den Turnieren mit Entscheidungen füllt statt mit Menüs, und weil es dem Verlierer genauso viel zu tun gibt wie dem Sieger. Drei Gewohnheiten des Genres bleiben draußen: kein Neuanfang bei null, kein Pech ohne Ansage, keine Währung auf Vorrat.

### Stationen

| Art | bringt | kostet |
|---|---|---|
| Training | Können für die Gruppe, die man wählt | Kraft |
| Testspiel | Erfahrung, man kennt den Gegner danach | Kraft, echtes Spiel |
| Käfig | eine Fundsache nach Wahl | Kraft; bei Niederlage Stimmung, echtes Spiel 5 gegen 5 |
| Begegnung | Zufallsereignis mit Entscheidung | je nach Wahl |
| Freistunde | Kraft und Stimmung | die anderen trainieren: im nächsten Turnier um 1 stärker |
| Neuzugang | ein erzeugter Schüler, den man gewinnen kann | Stimmung oder Noten |
| Lernen | Noten | etwas Stimmung |
| Fehde | etwas mit dem Rivalen: Achtung oder Reibung | Risiko mit Ansage |
| Fundbüro | eine von drei Fundsachen | Noten (man schwänzt) |
| Werkraum | ein Bau an der Schule kommt voran | Kraft |

Vier Größen, mehr nicht: **Kraft** (Frische jedes Mannes, in der Engine `fitness`), **Stimmung** (`morale`), **Noten** (unter 40 vor dem Turnier sitzt ein Stammspieler nach, der Name steht vorher da), **Ziegel** für Bauten. Dazu Vertrauen je Person und die Beziehung zum Rivalen.

### Fundsachen
Dinge aus dem Fundbüro des Hausmeisters, höchstens fünf im Jahr. Jede ändert eine **Regel** oder wie die Mannschaft spielt, keine bringt nur zwei Prozent: Der Wetterhahn lässt das Wetter wählen, die Münze mit zwei Köpfen die Sonderregel des Turniers, die Pfeife ohne Kugel lässt einmal im Jahr ein verlorenes Turnierspiel wiederholen. Zwei Paare gehören zusammen, weil die eine Sache schafft, was die andere braucht: Regenjacken und Wetterhahn, Projektorlampe und Sicherung. Einen Zuschlag obendrauf gibt es nicht: In 180 Spielen war er vom Zufall nicht zu unterscheiden.

## 3. Der Bogen über fünf Jahre

Die Schulverwaltung will die Endstation schließen: zu wenige Schüler, zu lange Linie. Jedes Jahr hat seine eigene Frage.

| Jahr | Kapitel | Stufe im besten Fall | Was anders ist |
|---|---|---|---|
| 1 | Falsch ausgestiegen | Bezirk | Einer fehlt immer. Aus Leuten wird eine Mannschaft. |
| 2 | Die Liste | Stadt | Die Endstation steht auf der Schließliste. Der Rivale wirbt um Kaan. |
| 3 | Ersatzverkehr | Region | Der Platz ist Baustelle, alle Spiele auswärts. Hinnerk könnte die Prüfung bestehen und müsste gehen. |
| 4 | Umsteigen | Land | Andere wollen etwas von uns. Was war versprochen? |
| 5 | Endstation | Land, großes Finale | Alle kommen zurück, auch die, mit denen es Streit gab. |

**Aufstieg:** In jedem Turnier gibt es Jahrespunkte. Wer genug hat, steigt im Sommer auf. Wer zwei Jahre auf einer Stufe bleibt, rückt nach („Aufstieg nach Dienstjahren, Paragraf 7“). Niemand bleibt fünf Jahre auf dem Schulhof.

**Enden:** sieben. Zuerst zählt, was gewonnen wurde, dann, wie man zueinander steht, damit kein Ende etwas Falsches sagt: Umgestiegen; Die Linie bleibt (Landesfinale gewonnen); Eine Nummer kleiner (letzter Sommerpokal auf einer tieferen Stufe); Immer da gewesen (fünf Jahre ohne Sieg in einem Turnier); Verloren und geblieben; Der lange Weg; Letzte Bahn. Dazu ein Nachsatz für jede Person, je nachdem, was wirklich geschah.

### Die vier Turniere

| | Herbst: Laubpokal | Winter: Hallenpokal | Frühling: Pfützenpokal | Sommer: das große Turnier der Stufe |
|---|---|---|---|---|
| Feld | 11 gegen 11 | 5 gegen 5 | 5 gegen 5 | 11 gegen 11 |
| Modus | Gruppe zu viert | Halbfinale, Finale oder Platz 3 | Gruppe zu viert | K.-o. mit acht, Verlierer spielen Plätze aus |
| Ort und Wetter | draußen, Wind, Regen | Halle, Licht | nasser Platz | Stadion der Stufe, Sonne, Abend |
| Eigene Regel | ab drei Toren ein Zusatzpunkt | der Jahresbeste sucht sich den Gegner aus | niemand außer dem Torwart beginnt alle drei Spiele | ein Ehemaliger darf mitspielen |

**Der Aufstieg soll zu spüren sein:** Im Herbst kommen Schulen, die man hinter sich gelassen hat (ab dem zweiten Jahr zuerst die, gegen die man noch etwas offen hat). Im Sommer kommt jeder in Bestform, dazu eine Schule der nächsten Stufe und der Rivale. Das erste Ergebnis gegen eine Schule steht beim Wiedersehen auf dem Spielzettel. Im Langzeitstudium wird der Gegner höchstens um zwei Punkte stärker; schwerer wird es durch zwei neue Hausregeln im Jahr.

**Fünf gegen fünf:** Dort entschied die Spielweise des Gegners allein zwischen 14 und 94 % Siegen (gemessen). Beide Seiten bringen deshalb nur eine kleine Fassung ihrer Spielweise mit, und es gewinnt die bessere Mannschaft.

Generierte Turniere mischen Modus, Regel, Ort und Preis aus dem Baukasten; die vier großen behalten ihre Regel.

## 4. Die Leute

Alle mit Aussehen, Typ, Signatur und Marotte aus dem vorhandenen Spiel.

| Person | Rolle | will | Fehler | Humor | Weg |
|---|---|---|---|---|---|
| Jonte Brandt, 19 (änderbar) | Sturm, Hauptfigur | dazugehören | rennt los, bevor er denkt | schläft überall ein | vom Falschen am falschen Ort zum Kapitän |
| Piet Harmsen, 34 | Tor | einmal bis zum Schlusspfiff bleiben | schaut immer auf die Uhr | sieben Minuten Wendezeit | lässt eine Bahn ohne sich fahren |
| Hinnerk Voss, 46 | Abwehr, Kapitän | das Abitur, drittes Mal | sagt alles | Aufwärmen ist für Motoren | besteht oder bleibt, kommt als Ehemaliger zurück |
| Momo Diallo, 27 | rechts hinten | eine eigene Bäckerei | schläft im Stehen | Brötchen als Argument | eröffnet sie, hat weniger Zeit |
| Kaan Yıldız, 22 | links vorne | gesehen werden | passt nicht ab | schneidet in der Pause Haare | geht oder bleibt, je nach Versprechen |
| Ole und Arne Petersen, 24 | Mitte und Abwehr | recht haben | reden nicht miteinander | Nachrichten über Dritte | das erste Wort, ein Duo in der Engine |
| Tadek Nowak, 29 | vor der Abwehr | einen ordentlichen Rasen | wird wild, wenn ihn jemand kaputt macht | spricht mit Tomaten | legt den Platz an |
| Emil Sörensen, 23 | Spielmacher | alles aufschreiben | denkt zu lange | Schülerzeitung „Der Anschluss“ | schießt endlich selbst |
| Bashir Rahmani, 31 | links hinten | Ruhe | sagt ein Wort | dieses eine Wort | sagt einen ganzen Satz |
| Luca Ferrante, 20 | rechts vorne | pünktlich sein | ist es nie | kommt zur Pause, mit Pizza | ist einmal zu früh |
| Gustl Wrede, 52 | Bank | ein Tor, das erste seit 19 Jahren | bleibt wegen der Kantine | kennt jede Ausrede | trifft, wenn man ihn bringt |
| Nils Okafor, 19 (ab Jahr 2) | Innenverteidiger | nicht mehr umziehen | vertraut keinem | packt den Koffer nie aus | packt ihn aus |
| Herr Reimers | Hausmeister, Trainer wider Willen | das verlorene Finale vergessen | schiebt alles auf Montag | Fundbüro | erzählt, was damals war |
| Direktor Quast | Schulleiter | keinen Ärger | liest jeden Brief dreimal | Paragrafen | stellt sich einmal quer |

**Der große Rivale:** Leander Voigt. Er stand zwei Jahre im Tor der Endstation, dienstags meistens allein. Irgendwann nahm er das Netz ab (es war seines) und ging zur Neuen Mole, wo er gebraucht wird und keinen Namen am Spind hat. Er ist nicht ihr Kapitän und nicht ihr Held. Die Frage zwischen ihm und der Endstation heißt nicht, wer besser ist, sondern ob inzwischen alle kommen. Die Neue Mole spielt überall mit, denn sie zahlt die Startgelder. Achtung und Reibung wachsen aus echten Szenen: Tore gegen ihn, Paraden gegen Jonte, verschossene Elfmeter, Karten, und daraus, wie man mit ihm umgeht. Aus beiden Werten folgen verschiedene letzte Kapitel.

**Schulen mit eigener Spielweise (11 gegen 11, von der Engine gezeigt):**

| Schule | Spielweise | Spielertypen | Gesicht |
|---|---|---|---|
| Neue Mole | tief und dicht, überragender Torwart | starker Torwart, zwei schnelle Spitzen | Justus Ahrendt; im Tor Leander Voigt, der zwei Jahre allein im Tor der Endstation stand |
| Werft Drei | Gegenpressing | Kraft und Ausdauer | Boje Klaasen, singt |
| Handelsschule Fischmarkt | Konter, lange Bälle | Tempo | Enno Tiedemann, spricht wie ein Marktschreier |
| Internat Oberstadt | Ballbesitz | Passen und Technik | Konstantin von Reuth, höflich |
| erzeugte Schulen | aus Bezirk und Tradition, auch Flügelspiel | je nach Spielweise | erzeugter Kapitän mit Eigenart |

Im Käfig gibt es fast keine Spielweisen (`ai/style.ts`), dort unterscheiden sich die Gegner durch Spielertypen und einen herausragenden Mann.

## 5. Was das RPG trägt

- **Training und Spiele** heben echte Attribute, begrenzt durch Anlage. Die Mannschaft soll im Jahr rund vier bis sechs Punkte zulegen, der Gegner je Stufe etwa gleich viel.
- **Lektion nach jedem Turnier:** drei Leute bieten Jonte etwas an, das sie können; man nimmt eines. Das sind vorhandene Eigenschaften (`traitIds`) oder Attribute.
- **Duos:** Ole und Arne und andere Paare wirken über `team.partners`.
- **Versprechen** werden an echten Spieldaten geprüft: gespielt, getroffen, Turnier gewonnen. Gehalten oder gebrochen kommt in einer späteren Szene zurück.
- **Spielidee:** balanciert, Ballbesitz, Pressing, Konter, Riegel, Flügel. Drei kennt man am Anfang, die anderen lernt man von Menschen.
- **Keine Scheinwahl:** Ein Test prüft für jede Wahl, dass sie den Stand ändert, und für jede gesetzte Marke, dass eine Szene, ein Ende oder eine Regel sie liest.

**Niederlagen:** eigene Szenen für die knappe, die hohe und die dritte in Folge; Erfahrung gibt es auch dann; Trost und Streit statt Strafe; Nachrücken nach zwei Jahren.

## 6. Baukästen

Reine Funktionen ohne Angular in `src/app/core/schoolworld/`, nutzbar auch für Karriere und Schnellspiel. Ein Startwort (`MOLE-KRAN-07`) ergibt immer dieselbe Welt und lässt sich weitergeben.

| Generator | aus | Ergebnis |
|---|---|---|
| Wähler | Kennzeichen, Gewicht, Gedächtnis | passender Baustein, der nicht bald wiederkommt |
| Land, Region, Stadt, Bezirk | Küste, Fluss, Höhen, Bahn | Geometrie und Namen, die zum Ort passen |
| Schule | Bezirk, Art, Tradition | Name, Farben, Wappen, Platz, Spielweise, Kapitän, Gerücht |
| Schüler | vorhandener Spielergenerator | Mann mit Beruf, Eigenart, Grund, hier zu sein |
| Turnier | Modus, Regel, Ort, Wetter, Preis | Spielplan |
| Strecke | Orte der Karte, Regeln | verzweigter Abschnitt |
| Ereignis | Vorlage, Besetzung, Ort, Gedächtnis | Szene mit Wahl |
| Zeitung | echte Spielszenen | Schlagzeile und zwei Sätze |

Damit nichts nach Lückentext klingt: Namen sind Eigennamen ohne Artikel, Sätze brauchen daher keine Fälle; ein Ereignis nennt nur Leute, die da sind, und merkt sich, was schon war.

## 7. Hauptbildschirm und Karte

**Offen:** Wie der Hauptbildschirm aussieht, entscheidet der Besitzer nach fünf Entwürfen. Bis dahin steht hier nur, was er zeigen muss, nicht wie.

- wo ich bin und auf welcher Stufe (Bezirk, Stadt, Region, Land)
- der nächste Gegner: Name, Ort, Platz, Wetter, Entfernung, was man über ihn sagt, frühere Spiele
- **ein** nächster Schritt
- die Wege des Abschnitts mit Art, Nutzen und Kosten jeder Station
- Mannschaft, Ereignisse, Kalender des Schuljahrs
- Spuren der eigenen Geschichte: besiegte Schulen, Eroberungen des Rivalen, große Niederlagen

**Die Karte als reine Daten** (`core/schoolworld/map/`), damit jedes Aussehen darauf passt, ob Druck, Brett auf einem Tisch oder räumliches Modell:

- Vier Maßstäbe aus einem Startwort: Bezirk (Straßen, Blöcke, einzelne Häuser), Stadt, Region, Land, mit Küste, Flüssen, Straßen, Schienen, Flächen.
- Jedes Gebäude und jedes Zeichen hat Art, Ort, Größe, Richtung und Höhe. Schriften haben eine Grundlinie und überdecken einander nicht.
- Orte der Geschichte liegen auf echten Plätzen, mit Nachbarn und Entfernungen.
- **Ort zählt:** Nachbarn sind Derbys (`derby`), lange Wege kosten Kraft, Wetter und Platz kommen aus der Lage.
- Bedienbar mit Pfeilen und Controller von Ort zu Ort in Blickrichtung; daneben dieselbe Auskunft als Liste für Vorleseprogramme und kleine Geräte. Ruhemodus steht still.
- Vorbild für Entfernungen und Reisen ist `travel-engine.ts`; die Ligakarte der Karriere bleibt unverändert.

## 8. Seiten
Beginn (Name, Gesicht, Spielart, Startwort) · Hauptbildschirm mit Karte (Aussehen offen) · Szene · Kabine vor dem Spiel (Aufstellung, Spielidee) · Nach dem Spiel (Zeitung, was sich geändert hat) · Turnier (Tabelle oder Baum) · Lektion · Jahresende · Leute · Schule (Bauten, Fundsachen) · Chronik (alles nachlesen). Alle mit dem Menübaukasten, Weg: `modes/story`.

## 9. Daten und Speichern
- `StoryState` (Version, Startwort, Jahr, Abschnitt, Schritt, Kader, Werte, Marken, Versprechen, Strecke, Turnier, Gedächtnis, Chronik). Gegner werden nie gespeichert, sondern aus dem Startwort neu erzeugt.
- Eigener Platz `pitch-legends:legends-story:v1` über den `PersistentStore`, nach jedem Schritt gespeichert. Karriere und alte Stände bleiben unberührt. `migrateStory` füllt fehlende Felder; Unlesbares wird nie überschrieben, sondern zur Seite gelegt.
- Spiele laufen über `ExhibitionService`, dieselbe Tür wie Schnellspiel und Legends. Zufall nur aus eigenen Strömen, nie `m.rng`; die Referenzwerte der Engine bleiben gleich.

## 10. Zeit
Ein Abschnitt hat sechs Stationen (je eine halbe bis zwei Minuten) mit höchstens zwei Spielen und ein Turnier mit zwei oder drei Spielen zu je sechs bis acht Minuten: rund 35 bis 45 Minuten, ein Abend. Ein Jahr also vier Abende, der ganze Bogen rund 13 Stunden (geschätzt, nicht gemessen). Jedes Spiel kann man auch vom Rand aus austragen lassen.

## 11. Angriff auf den eigenen Plan

**Als Spieler, der Texte überspringt.** Zehn Klicks bis zum Anpfiff wären zu viel. → Jede Szene hat „Überspringen“ bis zur Wahl; der Schalter „Nur Fußball“ zeigt nur noch Szenen mit Wahl, in einer Zeile. Die Karte bleibt verständlich, weil Nutzen und Kosten an der Station stehen.

**Als Spieler, der jedes Spiel verliert.** Ohne Punkte keine Bauten, ohne Bauten noch schwächer: eine Abwärtsspirale. → Erfahrung fast wie beim Sieg, Ziegel auch aus Stationen, Platzierungsspiele statt Aus, Nachrücken nach zwei Jahren. Ein eigenes Ende ohne einen einzigen Sieg, das keine Strafe ist.

**Als Spieler, der jedes Spiel gewinnt.** Wer 6:0 siegt, langweilt sich. → Stufen steigen schneller, der Rivale wächst mit dem direkten Vergleich, und die Schwierigkeit aus den Einstellungen gilt auch hier.

**Als derjenige, der es pflegen muss.** Hundert Szenen mit verstreuten Bedingungen sind nicht zu warten. → Szenen sind Daten mit einer kleinen festen Sprache für Bedingungen und Folgen; ein Prüfer findet unbekannte Personen, tote Marken, unerreichbare Szenen und fehlende Übersetzungen. Ablauf als reine Funktion `(Stand, Handlung) → Stand`, ganz ohne Seite testbar.

**Als Zahlenmensch.** Eine Station könnte immer die beste sein. → 200 Läufe mit verschiedenen Vorlieben messen den Nutzen jeder Art und jeder Fundsache; was heraussticht, wird geändert.

**Umfang.** Karte, Baukasten und Geschichte zusammen sind viel. → Reihenfolge: Ablauf und Baukästen ohne Bild, dann ein ganzes erstes Schuljahr von Anfang bis Ende, dann die Jahre danach. Weniger Turnierarten, dafür jede mit einer Regel, die man merkt.

## 12. Für die normale Karriere aus R6
In eigenen, geprüften Dateien, Einbau später: ein Rivale für jeden Verein (eigener Zufallsstrom, auch für alte Stände), persönliche Rivalen aus echten Spielszenen (`core/career/personal-rivals.ts`) und drei Geschichten, die sich Versprechen merken (`core/career/story-arcs.ts`).

## 13. Beweise
- Jahr, Turniere, Strecke, Speichern, Umstellung, gleicher Startwert gleicher Ablauf.
- Jede Szene erreichbar, jede Wahl mit Folge, keine Sackgasse bei Abgang, Verletzung, lauter Niederlagen.
- 1.000 Startwörter: keine doppelten Namen, keine kaputten Sätze, keine weiblichen Vornamen, keine Schule im Wasser, alles erreichbar, keine Schrift über Schrift.
- 200 ganze Läufe guter, mittlerer und schlechter Spieler, Häufigkeit der Enden und Szenen, Nutzen je Station und Fundsache.
- Echte Spiele gegen jede Spielweise, Siegquote je Jahr.

## 14. Später
Zweite große Geschichte, Zeitung als Bild (K1), Käfig zwischen Häusern (K2) als Ort der Käfigspiele, Karte in der Karriereliga, Bilder für den gewählten Hauptbildschirm.
