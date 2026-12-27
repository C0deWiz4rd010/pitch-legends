import { readFileSync, writeFileSync } from 'node:fs';
const f = 'docs/PITCH_LEGENDS_4_0_RESTPLAN.md';
let t = readFileSync(f, 'utf8');
const crlf = t.includes('\r\n'); t = t.replaceAll('\r\n', '\n');
const rep = (a, b) => { if (t.split(a).length !== 2) throw new Error('not once: ' + a.slice(0, 60)); t = t.replace(a, () => b); };
rep('Stand: 24.12.2026, nach Schritt O.', 'Stand: 25.12.2026, nach dem ersten Teil von T.');
rep('| 5 Spieltiefe | | T, U |', '| 5 Spieltiefe | T, erster Teil: Messwerkzeuge, stehender Ballführer, Passempfänger | Rest von T, U |');
rep('Vorher lesen: `core/football/tactical-intent.ts`, `core/football/ai/`.', 'Vorher lesen: `core/football/tactical-intent.ts`, `core/football/ai/`. Der erste Teil ist erledigt, seine Tabellen im Umsetzungslog sind die Vergleichsbasis.');
rep('5. Aus früheren Schritten: Wer mit dem Ball steht, wird bis zu 45 s nicht angegriffen. Leichte Spiele haben mit 3,75 Toren zu viele, Kleinfeldspiele mit 1,78 zu wenige.\n   Leichte Spiele nach H neu messen, eine kleinere Messung ergab 3,29 Tore. Ein großer Klassenunterschied bringt jetzt 3,6 Tore statt 3,2.',
 '5. Aus früheren Schritten: Leichte Spiele haben mit 3,44 Toren zu viele, Kleinfeldspiele mit 2,33 zu wenige, ein großer Klassenunterschied bringt 3,94. Auf leicht erzielt der Solist\n   9 Tore, und ein enger Kreis hält den Ball im Mittel 9 s. Ein weiter Kreis hält ihn auf jeder Stufe bis zu Minuten.');
rep('| Passempfänger am Rand der Reichweite blinkt gelegentlich | T |\n', '');
rep('3. Direkt auf develop committen und pushen, ohne Branch und ohne Pull Request. Ein Push veröffentlicht auf GitHub Pages, also nur Getestetes.',
 '3. Auf einem Zweig feature/<thema> arbeiten, nach develop zusammenführen und pushen, ohne Pull Request. Ein Push veröffentlicht auf GitHub Pages, also nur Getestetes.\n   Keine Worktrees und keine zweiten Kopien des Projekts.');
writeFileSync(f, crlf ? t.replaceAll('\n', '\r\n') : t);
