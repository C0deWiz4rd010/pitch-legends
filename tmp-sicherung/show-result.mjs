import { readFileSync } from 'node:fs';
const o = JSON.parse(readFileSync(process.argv[2], 'utf8')); const r = o.result || o;
for (const v of r.reviews || []) { console.log('VERDICT', v.verdict); for (const f of v.findings) console.log(`- [${f.severity}] ${f.where}: ${f.problem.slice(0, 700)}`); console.log('NOT CHECKED', v.notChecked.slice(0, 600), '\n'); }
console.log('=== REPAIRED\n' + r.repaired);
