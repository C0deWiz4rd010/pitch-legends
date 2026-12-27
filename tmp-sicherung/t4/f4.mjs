import { readFileSync, writeFileSync } from 'node:fs';
const p = 'docs/IMPLEMENTATION_4_0_LOG.md'; let s = readFileSync(p, 'utf8').replaceAll('\r\n', '\n');
const cut = s.indexOf('## T (vierter Teil)'); let head = s.slice(0, cut), t = s.slice(cut);
const rep = (a, b) => { if (t.split(a).length !== 2) throw new Error(a.slice(0, 70)); t = t.replace(a, () => b); };
rep('Jetzt rückt sie 30 % des Weges dorthin auf und nur, solange der\n  Ballführende gestört wird. Geht der Pass zu einem Mann an der Linie, steht sie 0,6 s still und reklamiert.',
 'Jetzt rückt sie 25 % des Weges dorthin auf und nur, solange der\n  Ballführende gestört wird. Geht der Pass zu einem Mann an der Linie, steht sie 0,6 s still und reklamiert. Direkt nach Abstoß, Einwurf und Ecke nicht, da gibt es kein Abseits.');
const a = t.indexOf('Eine einzige Einstellung gegen ihr ausgewogenes Doppel'), b = t.indexOf('Ratschläge im Gegnerbericht, Punkte');
if (a < 0 || b < a) throw 2;
t = t.slice(0, a) + `Eine einzige Einstellung gegen ihr ausgewogenes Doppel. Zwei gleiche Teams holen im Mittel 1,36 Punkte (das folgt aus 27 % Unentschieden); einzelne Stichproben der ausgewogenen
Seite liegen zwischen 1,33 und 1,43.

| Einstellung | Spiele | Punkte | Abseits der Gegner |
|---|---|---|---|
| Ausgewogen | 3.840 | 1,34 | 1,35 |
| Abseitsfalle (vorher 2,20, 240 Spiele) | 3.840 | 1,45 | 1,85 |
| Enge Breite (vorher 1,67, 240 Spiele) | 960 | 1,43 | 1,44 |
| Hohe Linie | 960 | 1,46 | 1,73 |
| Gegenpressing | 960 | 1,39 | 1,56 |
| Falle und eng / Falle und hohe Linie / Falle und Gegenpressing | je 960 | 1,56 / 1,55 / 1,61 | 2,05 / 2,29 / 2,14 |

Die Falle bringt damit rund 0,1 Punkte, das Ziel (höchstens 0,15) ist erreicht. Mit 30 % des Weges waren es 1,51 (1.920 Spiele), also genau an der Grenze. Mit niedrigem Pressing bringt
sie nichts Messbares (1,04 mit und ohne, je 1.920 Spiele; eine kleinere Stichprobe mit 960 Spielen hatte 1,12 zu 0,99).

` + t.slice(b);
rep('- Tests: `balance-v5.spec.ts` (13).', '- Tests: `balance-v5.spec.ts` (20), auch für die Torwarttiefe im laufenden Spiel und die Regeln des Kleinfelds; nimmt man eine dieser Regeln einzeln heraus, schlägt je ein Test an. Der\n  Kleinfeld-Test in `balance-qa.spec.ts` spielt jetzt 12 statt 3 Spiele (Grenzen: 30 Schüsse, 63 % Passquote), mit dreien entschied der Zufall.');
rep('  - Die Passquote auf dem Kleinfeld liegt mit 66 % nah an der unteren Grenze von 65 %.', '  - Die Passquote auf dem Kleinfeld liegt mit 66 % nah an der unteren Grenze von 65 %. Einzelne Spiele liegen oft darunter.\n  - Das Ziel gilt für eine einzelne Einstellung. Mehrere zusammen bringen mehr: Falle und Gegenpressing rund 0,25 Punkte über ausgewogen.');
rep('12 von 15 erneuert, das Verhalten ändert sich mit Absicht.', '12 von 15 erneuert, das Verhalten ändert sich mit Absicht. Keiner davon spielt die Abseitsfalle.');
writeFileSync(p, (head + t).replaceAll('\n', '\r\n'));
