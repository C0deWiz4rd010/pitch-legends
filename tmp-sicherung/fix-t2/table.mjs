import { readFileSync } from 'node:fs';
const de = (s, d = 1) => Number(s).toFixed(d).replace('.', ',');
const parse = (f) => { const o = {}; for (const l of readFileSync(f, 'utf8').split('\n')) { const m = l.match(/^(\S+)\s+(\S+)\s+goals ([\d.]+)±\S+ : .*tackled ([\d.]+)\s+fouled ([\d.]+)\s+spell ([\d.]+) s, longest ([\d.]+) s, ([\d.]+) %/); if (m) o[m[1] + ' ' + m[2]] = m.slice(3); } return o; };
const a = parse('tmp/fix-t2/solo-final.txt'), b = parse('tmp/fix-t2/solo-40.txt'), C = ['normal', 'hard', 'easy', 'small'];
for (const s of ['run', 'far', 'patient', 'circle', 'wide', 'jog', 'jogTight', 'zigzag', 'stand', 'shield', 'line', 'lineShield', 'corner', 'ownCorner']) console.log(`| \`${s}\` | ` + C.map((c) => { const [g, , , m, l, p] = a[`${c} ${s}`]; return `${de(g)} · ${de(m)} / ${Math.round(l)} / ${de(p)}`; }).join(' | ') + ' |');
for (const s of ['circle', 'wide', 'jog', 'jogTight']) console.log(`| \`${s}\` | ` + C.map((c) => { const [, , , m, l, p] = b[`${c} ${s}`]; return `${de(m)} / ${Math.round(l)} / ${de(p)}`; }).join(' | ') + ' |');
