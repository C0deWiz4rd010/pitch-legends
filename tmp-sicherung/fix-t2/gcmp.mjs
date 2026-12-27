import { readFileSync } from 'node:fs'; const r = (s) => JSON.parse(readFileSync(`tmp/fix-t2/gr-${s}.json`, 'utf8')), n = r('now'), b = r('before'), d = r('develop');
const first = (a, c) => { for (let i = 0; i < Math.max(a.length, c.length); i++) if (a[i] !== c[i]) return i; return 'same'; };
for (const k in n) console.log(k.padEnd(16), n[k].hash, 'vs reviewed', first(n[k].line, b[k].line), 'vs develop', first(n[k].line, d[k].line), n[k].score, b[k].score, d[k].score);
