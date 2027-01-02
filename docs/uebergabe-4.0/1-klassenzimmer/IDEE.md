# Klassenzimmer: die Schulwandkarte

**Idee:** Die Mannschaft trifft sich nach dem Unterricht vor einer alten Schulwandkarte. Die Karte ist das Spielfeld der Geschichte, das Zimmer drumherum ist das Menü. Sie füllt etwa zwei Drittel der Breite und nie den ganzen Bildschirm; geht man nahe heran, füllt sie ihn doch.

**Bewegen und wählen:** Ein Fußball als Nadel zeigt, wo ihr seid. Von ihm gehen genau die Wege ab, die ihr jetzt habt, jeder aus eigenem Stoff: lindgrüne Wolle zum nächsten Halt, Absperrband zum Käfig, ein Streifen Rechenpapier zur Klausurwoche. Der Zettel am Ziel trägt denselben Stoff. Dünne rote Wolle ist der gegangene Weg. Tippt man einen Halt an, wird er lindgrün, der Spielmacher zeigt mit dem Stock darauf, und die Tafel schreibt Gegner, Zeit, Platz und Wetter neu. Das Armband bringt euch hin. Album = Mannschaft, Kalender = Jahr, Schwarzes Brett = Ereignisse.

**Gegner:** Jede bekannte Schule hängt als Wimpel an ihrem Ort, der Kapitän des Rivalen als Foto. Unbekannte Schulen liegen unter Pauspapier mit Fragezeichen, das beim ersten Treffen abgenommen wird.

**Bezirk, Stadt, Region, Land:** Über der Karte hängen drei weitere aufgerollt. Steigt ihr auf, rollt die nächste herunter: gleiche Druckart, kleinerer Maßstab, der alte Bezirk ist darauf nur noch ein Viertel. Zurückrollen geht immer.

**Das Jahr:** Fenster, Licht und Druckfarben wechseln: Kirschzweig, Sommerhitze, Laub, Schnee und frühe Dunkelheit. Auf der Karte sammeln sich Wolle, Eintrittskarten, Kaffeeflecken und Randnotizen; am Jahresende bleibt sie als Andenken.

**Aufwand, ehrlich:** groß, geschätzt drei bis vier Arbeitspakete: Kartenzeichner an echte Weltdaten anschließen, Zimmer, Wege und Bedienung, danach Stadt, Region und Land mit eigenem Zeichensatz. Die Karte entsteht schon jetzt ganz aus Programm (rund 2.300 gezeichnete Dinge), aber aus von Hand gesetzten Küsten, Straßen und Plätzen. Ein Zufallsbezirk, der genauso gut aussieht, ist die schwerste Aufgabe.

**Schon da:** Jede Karte wird für ihren Abstand gedruckt: auf dem Handy wenige große Namen, nah dran auch kleine Randnotizen. Die Zettel suchen sich ihren Platz selbst und prüfen, dass sie auf keiner Schule, keinem Spielfeld, keinem Namen und keinem Weg liegen (`place.mjs`).

**Im Browser:** Das Zimmer käme als fertiges Bild je Jahreszeit und Format, dazu Licht und Schatten als eigene Ebene über der Karte, geschätzt 0,3 bis 0,6 MB je Bild. Die Karte wird einmal auf dem Gerät gezeichnet und gespeichert: am Entwicklungsrechner gut 6 Sekunden in 7200 x 4800; für das Spiel reicht weniger als die halbe Kantenlänge, auf dem Handy muss das in Stücken im Hintergrund laufen. Wege, Nadeln und Zettel liegen als leichte Ebene darüber.

**Risiken:** Die beiden Männer sind hier fest ins Bild gerechnet. Im Spiel müssten es Leute aus der eigenen Mannschaft sein, also entweder feste Figuren im Bild oder Ausschnitte aus dem Spiel mit etwas schlechterem Licht. Das Hauptbild ist reich und damit voll; auf dem Handy bleibt ein Ausschnitt der Karte, den man schieben muss. Der Speicherbedarf großer Karten auf alten Handys ist nicht gemessen.
