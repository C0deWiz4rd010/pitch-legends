import { readFileSync } from 'node:fs';
const rd = (f) => readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)), o = rd('tmp/t1/g-old.txt'), n = rd('tmp/t1-repair/g-final.txt');
o.forEach(([name, h, m], i) => { const at = m.findIndex((v, k) => v !== n[i][2][k]); console.log(name, h, '->', n[i][1], at < 0 ? 'same course of play' : `differs from second ${at} of ${m.length}`); });

