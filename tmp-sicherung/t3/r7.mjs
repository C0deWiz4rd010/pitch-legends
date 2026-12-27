import { readFileSync, writeFileSync } from 'node:fs';
const saved = readFileSync(process.argv[2], 'utf8').replaceAll('\r\n', '\n').split('\n');
const start = saved.findIndex((l) => l.startsWith('@@ -706,3 +706,72 @@')), end = saved.findIndex((l, i) => i > start && l.startsWith('diff --git'));
const added = saved.slice(start, end).filter((l) => l.startsWith('+')).map((l) => l.slice(1));
console.log('added lines', added.length);
const base = readFileSync('tmp/t3/log-develop.md', 'utf8').replaceAll('\r\n', '\n');
writeFileSync('docs/IMPLEMENTATION_4_0_LOG.md', base.replace(/\n*$/, '\n') + added.join('\n') + '\n');
