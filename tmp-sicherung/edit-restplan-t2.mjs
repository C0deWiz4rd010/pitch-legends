import { readFileSync, writeFileSync } from 'node:fs';
const f = 'docs/PITCH_LEGENDS_4_0_RESTPLAN.md';
let t = readFileSync(f, 'utf8'); const crlf = t.includes('\r\n'); t = t.replaceAll('\r\n', '\n');
const rep = (a, b) => { if (t.split(a).length !== 2) throw new Error('not once: ' + a.slice(0, 60)); t = t.replace(a, () => b); };
rep('nach dem ersten Teil von T.', 'nach dem zweiten Teil von T.');
rep('T, erster Teil: Messwerkzeuge, stehender Ballführer, Passempfänger', 'T, erste zwei Teile: Messwerkzeuge, stehender und kreisender Ballführer, Passempfänger, Schwierigkeit');
rep('Der erste Teil ist erledigt, seine Tabellen im Umsetzungslog sind die Vergleichsbasis.', 'Die ersten beiden Teile sind erledigt, ihre Tabellen im Umsetzungslog sind die Vergleichsbasis.');
rep('4. Schwierigkeit nur über Entscheidungen, nie über bessere Werte.\n', '4. Schwierigkeit nur über Entscheidungen, nie über bessere Werte: erledigt.\n');
rep('5. Aus früheren Schritten: Leichte Spiele haben mit 3,44 Toren zu viele, Kleinfeldspiele mit 2,33 zu wenige, ein großer Klassenunterschied bringt 3,94. Auf leicht erzielt der Solist\n   9 Tore, und ein enger Kreis hält den Ball im Mittel 9 s. Ein weiter Kreis hält ihn auf jeder Stufe bis zu Minuten.',
 '5. Aus früheren Schritten: Kleinfeldspiele haben mit 2,47 Toren wenige, ein großer Klassenunterschied bringt 3,94. Leichte Spiele (2,97) und Kreise mit dem Ball sind erledigt.');
writeFileSync(f, crlf ? t.replaceAll('\n', '\r\n') : t);
