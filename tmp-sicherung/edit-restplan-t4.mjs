import { readFileSync, writeFileSync } from 'node:fs';
const f = 'docs/PITCH_LEGENDS_4_0_RESTPLAN.md'; let s = readFileSync(f, 'utf8'); const crlf = s.includes('\r\n'); s = s.replaceAll('\r\n', '\n');
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error('not once: ' + a.slice(0, 60)); s = s.replace(a, () => b); };
rep('Stand: 25.12.2026, nach dem dritten Teil von T.', 'Stand: 26.12.2026, T ist abgeschlossen.');
rep(/\| 5 Spieltiefe \|.*\n/.exec(s)[0], '| 5 Spieltiefe | T | U |\n');
rep('**Reihenfolge:** T, U, V,', '**Reihenfolge:** U, V,');
const from = s.indexOf('## T. KI mit erkennbarem Stil'), to = s.indexOf('## U. Lernen und neue Modi');
s = s.slice(0, from) + `## T. KI mit erkennbarem Stil (erledigt)

Teamstile, Stars, Seitengedächtnis, Schwierigkeit über Entscheidungen, stehender Ballführer, Torwarttiefe, Elfmeter, Kleinfeld und Abseitsfalle sind drin.
Die Tabellen im Umsetzungslog (vier Abschnitte) sind die Vergleichsbasis für alles Weitere. Übrig:

1. Beim Spielen von Hand prüfen, ob man die Stile erkennt.
2. Knapp am Rand des Ziels: Tiefer Block und Ballbesitz mit 0,9 Punkten, Passquote auf dem Kleinfeld mit 66 %.
3. Abseitsfalle und Gegenpressing zusammen bringen rund 0,25 Punkte über ausgewogen. Nur angehen, wenn es beim Spielen stört.

` + s.slice(to);
writeFileSync(f, crlf ? s.replaceAll('\n', '\r\n') : s);
