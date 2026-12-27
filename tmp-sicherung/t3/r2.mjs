import { readFileSync, writeFileSync } from 'node:fs';
const edit = (path, pairs) => { let s = readFileSync(path, 'utf8'); const crlf = s.includes('\r\n'); s = s.replaceAll('\r\n', '\n'); for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(path + ' ' + s.split(a).length + ': ' + a.slice(0, 80)); s = s.replace(a, () => b); } writeFileSync(path, crlf ? s.replaceAll('\n', '\r\n') : s); };
const F = 'src/app/core/football/';
edit(F + 'ai/flank.ts', [
[`pulls it towards its own flank, or towards 0 when it comes through the middle. Time`, `pulls it towards its own flank, or less firmly towards 0 when it comes through the middle. Time`],
[`- now[side]) * T.flank.weight;`, `- now[side]) * T.flank.weight * (wide ? 1 : T.flank.middle);`]]);
edit(F + 'tuning.ts', [
[`    /** How far one attack pulls the figure towards its own flank, and in how many football minutes half of it is forgotten. */
    weight: 0.25,
    minutes: 30,
`, `    /** How far one attack pulls the figure towards its own flank, how much of that one through the middle does, and in how many football minutes half of it is forgotten. */
    weight: 0.22,
    middle: 0.5,
    minutes: 45,
`], ['normal: 0.58, hard: 0.45 }', 'normal: 0.54, hard: 0.41 }']]);
