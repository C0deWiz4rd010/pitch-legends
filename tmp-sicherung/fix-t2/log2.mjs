import { readFileSync, writeFileSync } from 'node:fs';
const f = 'docs/IMPLEMENTATION_4_0_LOG.md', raw = readFileSync(f, 'utf8'); let s = raw.replaceAll('\r\n', '\n');
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error(a.slice(0, 60)); s = s.replace(a, () => b); };
rep('Es sind nicht weniger Zweikämpfe geworden: Die wirkungslosen zählen nur nicht mehr mit.', 'Die gewonnenen Zweikämpfe sinken, weil ein Ball, den der Ballführer gleich wiederhat, nicht mehr zählt.');
rep('451 solche Bälle blieben bei ihm, 6 nicht)', '451 weggespitzelte Bälle blieben bei ihm, 6 nicht)');
rep(`in fünf Vergleichen, alte und neue Engine gleichzeitig, brauchte die neue 2 bis 7 % mehr Prozessorzeit je Tick (25,7 gegen 26,4 bis 40,6 gegen 41,6 µs). Der Rechner war
  belastet; die Grenze von 600 ms je Spiel im \`balance-check\` wurde
  damals verfehlt (1633 ms), im letzten Lauf mit 438 ms eingehalten.`, `in fünf Vergleichen, alte und neue Engine gleichzeitig, brauchte die neue 2 bis 7 % mehr
  Prozessorzeit je Tick (25,7 gegen 26,4 bis 40,6 gegen 41,6 µs). Der Rechner war belastet; die Grenze von 600 ms je Spiel im \`balance-check\` wurde damals verfehlt (1633 ms), im
  letzten Lauf mit 438 ms eingehalten.`);
writeFileSync(f, raw.includes('\r\n') ? s.replaceAll('\n', '\r\n') : s);
