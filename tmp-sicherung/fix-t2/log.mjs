import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
const f = 'docs/IMPLEMENTATION_4_0_LOG.md', raw = readFileSync(f, 'utf8'); let s = raw.replaceAll('\r\n', '\n');
const at = s.indexOf('## T (zweiter Teil)'); let head = s.slice(0, at), t = s.slice(at);
const cut = (from, to, text) => { const i = t.indexOf(from), j = t.indexOf(to, i); if (i < 0 || j < 0) throw new Error(from.slice(0, 60) + ' / ' + to.slice(0, 60)); t = t.slice(0, i) + text + t.slice(j); };
const rep = (a, b) => { if (t.split(a).length !== 2) throw new Error(a.slice(0, 60)); t = t.replace(a, () => b); };
const rows = execSync('node tmp/fix-t2/table.mjs', { encoding: 'utf8' }).trim().split('\n'), big = rows.slice(0, 14).join('\n'), small = rows.slice(14).join('\n');
cut('- **Wer nirgends hinkommt**', '- **Text** in der', `- **Wer nirgends hinkommt** (\`ai/settled.ts\`): Zusätzlich zur 12-m-Regel zählt, wie lange der Ballführer dem Tor nicht mehr um 3 m näher gekommen ist als je zuvor in diesem
  Ballbesitz: nach 3,3 s (schwer), 4 s (normal) oder 7 s (leicht) kommen die zwei Mann, egal wie groß der Kreis ist. Ein Pass setzt beide Uhren zurück, ebenso wer mit mindestens
  3,75 m/s aufs Tor zuläuft; dafür reicht gerader Trab. Im Lauf hingen die zwei nur an den Fersen; jetzt überholt ihn der erste und steht vor dem Ball, und beide gehen dort bei der
  ersten Gelegenheit hinein. Hat er den Ball nach neun weiteren Sekunden immer noch, grätscht auch im freien Feld einer, ob er steht oder läuft.
- **Ein weggespitzelter Ball ist weg** (\`actions/tackle.ts\`): Bisher hatte der Ballführer einen weggespitzelten oder geblockten Ball fast immer noch im selben Tick wieder am Fuß,
  und der Zweikampf zählte trotzdem als gewonnen (8 Spiele im Trab-Kreis auf normal: 451 solche Bälle blieben bei ihm, 6 nicht). Jetzt kommt er 8 Ticks lang nicht an ihn heran, und
  wenn seine Beine im Weg sind, springt der Ball seitlich weg statt durch ihn hindurch. Gewonnen zählt ein Zweikampf erst, wenn ein anderer den Ball hat. Das gilt für alle, KI wie
  Spieler, auf jeder Stufe; Reichweite, Zeitpunkt und Qualität des Zweikampfs sind unverändert.
`);
rep('| Tore je Spiel | 3,44 | 2,94 | 2,90 | 3,00 |', '| Tore je Spiel | 3,44 | 2,97 | 2,90 | 2,85 |');
rep('| 0,88 / 2,56 | 0,71 / 2,23 | 1,57 / 1,33 | 1,70 / 1,30 |', '| 0,88 / 2,56 | 0,74 / 2,23 | 1,57 / 1,33 | 1,63 / 1,22 |');
rep('| 0,42 / 2,40 | 0,50 / 2,32 | 1,53 / 1,18 | 1,67 / 1,08 |', '| 0,42 / 2,40 | 0,52 / 2,31 | 1,53 / 1,18 | 1,69 / 1,08 |');
rep('| 5,1 / 14,2 | 5,9 / 14,4 | 12,0 / 9,7 | 12,0 / 9,7 |', '| 5,1 / 14,2 | 5,5 / 14,1 | 12,0 / 9,7 | 11,6 / 9,9 |');
rep('| 63,8 / 68,5 | 65,9 / 68,8 | 70,0 / 67,9 | 71,0 / 67,7 |', '| 63,8 / 68,5 | 66,8 / 69,0 | 70,0 / 67,9 | 70,9 / 68,5 |');
rep('| 2,90 / 68,5 % / 0,65 | 2,85 / 68,4 % / 0,66 |', '| 2,90 / 68,5 % / 0,65 | 2,85 / 68,6 % / 0,59 |');
rep('| 8,61 / 5,70 / 2,57 | 8,47 / 5,61 / 2,58 |', '| 8,61 / 5,70 / 2,57 | 8,56 / 5,70 / 1,70 |');
rep('| 27,0 / 44,6 % | 28,2 / 44,8 % |', '| 27,0 / 44,6 % | 28,2 / 46,0 % |');
rep('| Kleinfeld, 600 Spiele: Tore | 2,33 | 2,50 |', '| Kleinfeld, 600 Spiele: Tore | 2,33 | 2,47 |');
rep('Solist nach der Änderung, je Zelle 12 Spiele', 'Es sind nicht weniger Zweikämpfe geworden: Die wirkungslosen zählen nur nicht mehr mit.\n\nSolist nach der Änderung, je Zelle 12 Spiele');
rep('Anteil über 12 s (%).\n', 'Anteil über 12 s (%). `jog` und `jogTight` sind neu: weite und engere Kreise im Trab, ohne Sprint.\n');
cut('| `run` |', '\n\nDie Kreise in der', big);
cut('Die Kreise in der größeren', '- **`solo-check`** prüft', `Die Kreise in der größeren Stichprobe (40 Spiele je Zelle), Mittel / längster (s) / Anteil über 12 s (%); \`run\` erzielt dort auf leicht 4,8 Tore:

| | normal | schwer | leicht | Kleinfeld |
|---|---|---|---|---|
${small}

Zweite Stichprobe mit anderen Seeds (40 Spiele je Zelle, normal / schwer), Anteil über 12 s: \`wide\` 0,3 / 0,2 %, \`jog\` 0,9 / 0,3 %, ein sehr weiter Kreis im Sprint (\`tick / 100\`) 0,7 / 0,8 %,
im Trab (\`tick / 120\`) 2,6 / 0,7 %. Zählt man die Zeit weiter, bis wirklich ein anderer den Ball hat, sind es bei \`wide\` 0,6 / 0,5 %, bei \`jog\` 1,4 / 0,5 % und bei \`tick / 120\` 3,8 / 1,1 %.

`);
cut('- **`solo-check`** prüft', '- **Referenz-Hashes**', `- **\`solo-check\`** prüft jetzt auch die Kreise, im Sprint und im Trab (höchstens 2 % über 12 s bei 12 Spielen, Ziel ist 1 %), und „leicht“ (im Mittel 8 s, höchstens 6 Tore), beides
  ohne weitere Angaben. Alle Zellen bestehen.
`);
cut('- **Referenz-Hashes**', '- **Rechenzeit**', `- **Referenz-Hashes**: alle 15 erneuert, und alle 15 Spiele verlaufen anders als vorher: \`auto-easy\` und \`auto-hard\` fast von Anfang an, wegen der Streuung und der Entscheidungen, die
  übrigen ab dem ersten weggespitzelten oder geblockten Ball oder der ersten Stelle, an der die neue Regel greift (Tick 1917 bis 18026). 29 Spielstände von vorher, alle mitten in
  einem Kreis gespeichert (13 von \`develop\`, 16 vom Zwischenstand dieses Teils), laden und spielen zweimal gleich zu Ende.
`);
rep('- **Rechenzeit**: in fünf Vergleichen,', '- **Rechenzeit** (am Zwischenstand vor der Änderung am Zweikampf gemessen): in fünf Vergleichen,');
rep('die Grenze von 600 ms je Spiel im `balance-check` wurde deshalb wieder verfehlt (1633 ms).', 'die Grenze von 600 ms je Spiel im `balance-check` wurde\n  damals verfehlt (1633 ms), im letzten Lauf mit 438 ms eingehalten.');
cut('  - Einzelne Kreise dauern', '  - Auf leicht hält `zigzag`', `  - Der weite Kreis im Trab verfehlt auf normal das Ziel von 1 % knapp (\`jog\` 0,9 bis 1,1 %), ein noch weiterer deutlicher (2,6 %). Einzelne Kreise dauern auf normal und schwer bis 31 s.
  - Auf leicht hält ein Kreis im Trab in 15 % der Fälle länger als 12 s, im Mittel aber unter 6 s.
  - Wer erst zurückgeht und dann angreift, bekommt auf normal und schwer Besuch von zwei Mann, bis er dem Tor näher ist als je zuvor in diesem Ballbesitz (gestellt: 0,7 bis 2,9 s lang, auch im
    Sprint nach vorn). Von einem halben Kreis ist das nicht zu unterscheiden. Dasselbe gilt für langsames Dribbeln unter 3,75 m/s.
`);
rep('Auf leicht hält `zigzag` noch in 11 % der Fälle', 'Auf leicht hält `zigzag` noch in 6 bis 7 % der Fälle');
rep('  - Nicht geprüft: wie sich „leicht“ von Hand', '  - Die Spielernoten und Statistiken in der Karriere sehen jetzt weniger gewonnene Zweikämpfe je Spiel (1,7 statt 2,6 für beide Seiten zusammen); Ziele oder Belohnungen wurden daran nicht angepasst.\n  - Nicht geprüft: wie sich „leicht“ von Hand');
s = head + t; writeFileSync(f, raw.includes('\r\n') ? s.replaceAll('\n', '\r\n') : s);
