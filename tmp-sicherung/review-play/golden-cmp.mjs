import { readFileSync } from 'node:fs';
const [a, b] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')));
for (const k of Object.keys(a)) { const x = a[k], y = b[k]; let i = 0; while (i < x.line.length && x.line[i] === y.line[i]) i++; console.log(k.padEnd(16), 'hash', x.hash, '->', y.hash, i >= x.line.length && x.line.length === y.line.length ? 'same course' : `differs from tick ${i} of ${x.line.length}`, `first sent old ${x.sentAt} new ${y.sentAt}`, x.score, y.score); }
