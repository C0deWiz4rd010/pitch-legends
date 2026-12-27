import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => readFileSync(f, 'utf8').replace(/^\uFEFF/, '').replace(/\r/g, '');
const de = (v, d = 1) => Number(v).toFixed(d).replace('.', ',');
const solo = (...files) => { const out = {}; for (const line of files.flatMap((f) => read(f).split('\n'))) { const m = /^(\S+)\s+(\w+?)\s+goals (\S+?)\D+0?.*? spell (\S+) s, longest (\S+) s, (\S+) %/.exec(line); if (!m) continue; const goals = /goals (\d+\.\d+)/.exec(line)[1]; out[`${m[1]} ${m[2]}`] = [goals, m[4], m[5], m[6]]; } return out; };
const base = solo('tmp/t1/base-solo.txt', 'tmp/t1-repair/base-new-styles.txt'), now = solo('tmp/t1-repair/last-solo.txt', 'tmp/t1-repair/last-solo-easy.txt');
const cell = (v) => v ? `${de(v[0])} · ${de(v[1])} / ${de(v[2], 0)} / ${de(v[3])}` : (() => { throw new Error('missing'); })();
const STY = ['run', 'far', 'patient', 'circle', 'wide', 'zigzag', 'stand', 'shield', 'line', 'lineShield', 'corner', 'ownCorner'];
const table = (all) => ['| Spielweise | normal | schwer | leicht | Kleinfeld |', '|---|---|---|---|---|', ...STY.map((s) => `| \`${s}\` | ${['normal', 'hard', 'easy', 'small'].map((c) => cell(all[`${c} ${s}`])).join(' | ')} |`)].join('\n');
const PRESS = [['normal, tief', 'normal:low'], ['normal, hoch', 'normal:high'], ['normal, Gegenpressing', 'normal:gegenpress'], ['schwer, tief', 'hard:low'], ['schwer, hoch', 'hard:high'], ['leicht, tief', 'easy:low']];
const press = ['| Pressing der Gegner | `stand` vorher | `stand` nachher | `shield` vorher | `shield` nachher |', '|---|---|---|---|---|', ...PRESS.map(([n, c]) => `| ${n} | ${['stand', 'shield'].flatMap((s) => [cell(base[`${c} ${s}`]), cell(now[`${c} ${s}`])]).join(' | ')} |`)].join('\n');
const sides = Object.fromEntries(['easy', 'normal', 'hard', 'gap', 'small'].map((n) => [n, Object.fromEntries(read(`tmp/t1/base-${n}.txt`).split('\n').slice(2).filter(Boolean).map((l) => { const [k, ...r] = l.trim().split(/\s+/); return [k, r.join(' ').split(' | ')]; }))]));
const row = (name, f) => `| ${name} | ${['easy', 'normal', 'hard', 'gap', 'small'].map((n) => f(sides[n])).join(' | ')} |`, two = (k, d = 1) => (s) => s[k].map((v) => de(v, d)).join(' / ');
const more = [row('Ballbesitz (%)', two('possession')), row('Passlänge (m)', two('passMetres')), row('Pässe je Ballbesitz', two('passesPerPossession')),
  row('Ball vorn links, Mitte, rechts (%)', (s) => s.leftCentreRight.map((t) => t.split(' ').map((v) => de(v, 0)).join(', ')).join(' / ')), row('Angriffe über außen (%)', two('wideAttacks')), row('Flanken', two('crosses')),
  row('Ballgewinne: Höhe (m)', two('ballWinDepth')), row('… in der gegnerischen Hälfte (%)', two('highBallWins')), row('Fouls', two('fouls', 2))].join('\n');
const file = 'docs/IMPLEMENTATION_4_0_LOG.md'; let s = readFileSync(file, 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
const start = s.indexOf('## T (erster Teil)'), head = s.slice(0, start); s = s.slice(start);
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error(`${s.split(a).length - 1}x ${a.slice(0, 80)}`); s = s.replace(a, () => b); };
const cut = (from, to, b) => { const i = s.indexOf(from), j = to ? s.indexOf(to, i) : s.length; if (i < 0 || j < 0) throw new Error(from); s = s.slice(0, i) + b + s.slice(j); };
cut('- **`solo-check`**: Das Kleinfeld wird jetzt', '- **`balance-check`** mit', `- **\`solo-check\`**: Das Kleinfeld wird jetzt wirklich auf dem kleinen Platz gemessen; frühere Kleinfeldwerte des Solisten galten dem großen. Neu sind die Spielweisen
  \`stand\` (steht nur), \`shield\` (schirmt nur ab), dasselbe an der Seitenlinie (\`line\`, \`lineShield\`) und abschirmend in den Ecken (\`corner\`, \`ownCorner\`), ein weiter Kreis
  (\`wide\`), der längste Ballbesitz und der Anteil über 12 s. An Linie und Ecke zählt die Zeit erst ab der Ankunft. Eine Zelle kann das Pressing der Gegner nennen (\`normal:low\`).
  Grenzen auf normal, schwer und dem Kleinfeld: im Mittel 8 s; wer steht oder abschirmt, höchstens 1 % über 12 s und auf dem großen Platz nie über 30 s.
`);
rep(`21 bis 41 s. Der normale Lauf über 500 Spiele behält Seeds und Ausgabe.`, `21 bis 41 s. Der normale Lauf über 500 Spiele behält Seeds und Ausgabe. Unbekannte Stufen, Stile und Werte brechen mit einer Meldung ab.`);
const pass = '| Passquote (%) | 63,8 / 68,7 | 68,5 / 68,9 | 70,5 / 67,7 | 69,9 / 68,1 | 69,0 / 68,9 |';
rep(pass, `${pass}\n${more}`);
rep('**Warum niemand den stehenden Mann angriff**', `Solist, je Zelle 12 Spiele: Tore · Ballbesitz im Mittel / längster (s) / Anteil über 12 s (%).

${table(base)}

**Warum niemand den stehenden Mann angriff**`);
cut('- **Neue Regel** (', '- **Passempfänger** (', `- **Neue Regel** (\`ai/settled.ts\`, Feld \`football.settled\`, wahlfrei): Kommt jemand mit dem Ball 1,8 s (schwer), 2,5 s (normal) oder 7 s (leicht) nicht weiter als 12 m von seinem
  Platz weg, schickt der Gegner zwei Mann: einen guten Zweikämpfer, der um ihn herum vor den Ball geht, und den nächsten Mitspieler. Alle 1,5 s wird neu gewählt, ein guter
  Verteidiger darf dann von immer weiter her kommen. Die übrigen halten die Ordnung, solange er steht. In den Rücken eines stehenden Mannes tritt die KI kaum noch.
  Zweikampf, Reichweite und Tempo sind unverändert. Ausgenommen sind der Torwart mit dem Ball in der Hand und Standards; der vom Spieler gelenkte Mann wird nie geschickt.
- **An der Linie und in der Ecke** passt niemand zwischen Mann und Linie. Dort kommen die zwei von beiden Seiten an der Linie entlang, in der Ecke geht einer hin und der zweite
  hält Abstand. Hilft das nach 4,5 s nicht, grätscht einer; im eigenen Strafraum immer der, der näher am Ball ist. Alle Ziele liegen auf dem Teil des Platzes, den Spieler
  erreichen: Auf der Stelle läuft dort niemand mehr (gestellt an neun Stellen: 0 bis 4 % der Zeit in Reichweite).
`);
cut('| Messung | vorher | nachher |', '- **Referenz-Hashes**', `Solist nach der Änderung, gleiche Zellen und Seeds:

${table(now)}

${press}

| Messung | vorher | nachher |
|---|---|---|
| Fouls am abschirmenden Solisten je Spiel, normal / schwer / Kleinfeld | 64,8 / 56,6 / 63,3 | 10,3 / 9,8 / 15,2 |
| 500 KI-Spiele: Tore / Passquote / Fouls | 2,94 / 68,5 % / 0,70 | 2,90 / 68,5 % / 0,65 |
| Aufs Tor / Paraden / gewonnene Zweikämpfe | 8,68 / 5,74 / 2,63 | 8,61 / 5,70 / 2,57 |
| Unentschieden / Heimsiege | 26,8 / 46,0 % | 27,0 / 44,6 % |
| Tore: leicht / schwer / Klassenunterschied / Kleinfeld | 3,36 / 2,80 / 3,95 / 2,34 | 3,44 / 2,90 / 3,94 / 2,33 |
| Tore je Stil (Reihenfolge wie oben) | 2,95 / 2,66 / 2,45 / 3,01 / 3,12 | 2,89 / 2,76 / 2,53 / 2,90 / 3,14 |
| Marke verschwindet und kommt binnen 0,5 s zurück (24 Seeds, drei Arten zu zielen) | 34 | 2 |

`);
cut('- **Rechenzeit**: kein', null, `- **Rechenzeit**: kein Unterschied erkennbar. Fünfmal alte und neue Engine gleichzeitig, Prozessorzeit je Tick: 29,7 bis 37,9 µs gegen 31,0 bis 36,9 µs. Die Grenze von 600 ms je
  Spiel im \`balance-check\` wurde verfehlt (1688 ms) auf einem Rechner, der mit anderen Programmen belastet war; auch die alte Engine verfehlte sie hier.
- **Offen**:
  - „Keiner länger als 12 s“ ist knapp verfehlt. In einer zweiten Stichprobe (24 Spiele je Zelle, andere Seeds) dauern auf normal und schwer höchstens 0,4 % länger, einzelne aber bis
    15 s (auf der Stelle), 27 s (Seitenlinie), 10 s (vordere Ecke) und 17 s (eigene Ecke). Auf dem Kleinfeld waren es bis 16 s.
  - Ein **weiter Kreis** ist nicht gelöst: Wer mehr als 12 m weit herumkommt, setzt die Uhr zurück, und niemand wird geschickt. Im Sprint (\`tick / 70\`, 24 Spiele) dauern auf normal
    5,0 % über 12 s, der längste 171 s; im Trab (\`tick / 90\`) 13,8 %, der längste 152 s. Auf leicht hält \`wide\` im Mittel 59 s. Auf dem Kleinfeld gelten 5 m statt 12 m, dort
    rutscht auch der enge Kreis durch (längster 58 s). Teil 2.
  - Leicht: Der enge Kreis hält im Mittel 9 s, bei tiefem Pressing dauern Stehen und Abschirmen zu 12 bis 15 % über 12 s, und der Solist bleibt mit 9 Toren zu stark (Teil 2).
  - Wer sich ganz in die Ecke stellt und abschirmt, bekommt nach rund 7 s meist einen Freistoß. In der eigenen Ecke sind es auf normal 19 Fouls und 0,28 Platzverweise je Spiel (vorher 35 und 0,73; je 40 Spiele).
    Fliegen auf dem Kleinfeld alle Feldspieler einer Seite vom Platz, kann ihr niemand mehr den Ball nehmen; deshalb gilt dort keine Grenze für den längsten Ballbesitz.
  - Abschirmen bringt mehr Zeit als Stehen (3,7 gegen 2,3 s), aber keine Freistöße am laufenden Band mehr; dadurch erzielt so ein Solist 0,3 statt 2,4 Tore.
  - Nicht geprüft: wie es sich von Hand anfühlt, echtes Handy, echtes Gamepad.
`);
s = head + s;
writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s);
