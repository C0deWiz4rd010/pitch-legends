import { readFileSync, writeFileSync } from 'node:fs';
const file = 'docs/IMPLEMENTATION_4_0_LOG.md';
let text = readFileSync(file, 'utf8');
for (const [a, b] of [
  [`  Ruhelage aufgelegt. Sie blendet mit dem bisherigen Gewebe aus. Schuhe und Torwarthandschuhe sind jetzt Leder. Klassische Figuren (Handy,
  Software-Rendering) bekommen sie nicht; das steht beim Anlegen des Materials fest, im Spiel wird nichts neu übersetzt.`,
  `  Ruhelage aufgelegt. Jedes Muster blendet nach seiner eigenen Feinheit aus: ganz weg, sobald ein Bildpunkt ein Drittel einer Masche (Pore, Narbe) deckt,
  das Relief früher als die Farbe. Sonst entstehen Ringe auf dem Stoff. Eine Masche ist 5,2 mm hoch, größer als echt. Schuhe und Torwarthandschuhe sind
  jetzt Leder, Ohrstecker nicht. Klassische Figuren (Handy, Software-Rendering) bekommen die Kachel nicht; das steht beim Anlegen des Materials fest, im
  Spiel wird nichts neu übersetzt. Die Kachel entsteht beim Laden der Figuren (rund 40 ms in Node auf diesem Rechner), nicht im ersten Bild.`],
  [`mittel ab 40
  (zurück unter 34); klassische Figuren 96/80 und 32/26. Mindestens 0,3 s je Stufe, außer bei einem Kameraschnitt.`,
  `mittel ab 32
  (zurück unter 27); klassische Figuren 96/80 und 32/26. Mindestens 0,3 s je Stufe, außer bei einem Kameraschnitt. Im laufenden Spiel ist bei 1600 x 900
  niemand in der fernen Stufe. Integrierte Grafik zeichnet mit 0,75 der Auflösung: dort sind es bei 1366 x 768 5 % (alte Regel 3 %).`],
  [`| Bildzeit im Wechsel gemessen, gleiche Stufen (Match / Nahaufnahme / alle nah) | 100 % | 101,9 / 101,8 / 101,5 % |
| Bildzeit beim Anstoß mit den neuen Schwellen (11 statt 1 Figur mittel) | 100 % | 103,4 % |`,
  `| Bildzeit im Wechsel gemessen, gleiche Stufen (Match / Nahaufnahme / alle nah) | 100 % | 101,4 / 100,9 / 101,7 % |
| Bildzeit beim Anstoß mit den neuen Schwellen (20 statt 1 Figur mittel) | 100 % | 101,3 % |`],
  [`Einzelne Läufe derselben Fassung lagen zwischen 3,7 und 22,6 ms, ein Vergleich mit 6,0 und 8,1 ms ist
  damit nicht belastbar. Die Prozente sind Mediane aus 40 abwechselnden Paaren; die mittlere Hälfte streut um etwa 10 %, alt gegen alt wich um 2 % ab.`,
  `Der letzte Einzellauf kam auf 13,7 ms (ganzes Spiel) und 22,2 ms (alle nah), ein
  Vergleich mit 6,0 und 8,1 ms ist damit nicht belastbar. Die Prozente sind Mediane aus 40 abwechselnden Paaren; die mittlere Hälfte streut um 5 bis 11 %,
  alt gegen alt wich um 2 % ab. Integrierte Grafik wurde nur über die Auflösung nachgestellt, ihre Bildzeit nicht gemessen.`],
]) { if (text.split(a).length !== 2) throw new Error(a); text = text.replace(a, () => b); }
writeFileSync(file, text);
