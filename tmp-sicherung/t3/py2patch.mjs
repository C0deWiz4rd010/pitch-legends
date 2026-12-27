// converts the python edit list once
import { readFileSync, writeFileSync } from 'node:fs';
let s = readFileSync('tmp/t3/edit1.py', 'utf8');
s = s.slice(s.indexOf("sub('core/football/ai/style.ts'"));
const calls = []; const sub = (p, l) => calls.push([p, l]);
s = s.replace(/"""([\s\S]*?)"""/g, (_, x) => JSON.stringify(x)).replace(/\("export function crossRunner[\s\S]*$/, '])').replace(/\("\(m\.isOffside[^\n]*/, '');
// tuples to arrays
s = s.replace(/^\(/gm, '[').replace(/,\[\(/g, ',[[').replace(/\),$/gm, '],').replace(/\)\]\)$/gm, ']])');
s = s.replace(/^sub\('core\/football\/actions\/pass[\s\S]*$/m, '');
new Function('sub', s)(sub);
let out = ''; for (const [p, l] of calls) { out += `@@ src/app/${p}\n`; for (const [a, b] of l) { if (a !== b) out += `<<<<\n${a}\n====\n${b}\n>>>>\n`; } }
writeFileSync('tmp/t3/edit1.patch', out);
