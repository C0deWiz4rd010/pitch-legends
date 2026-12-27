import { readFileSync, writeFileSync } from 'node:fs';
const file = 'tools/balance-check.ts';
let s = readFileSync(file, 'utf8');
const swap = (a, b) => { if (s.split(a).length !== 2) throw new Error('not once: ' + a); s = s.replace(a, () => b); };
swap(`  return inline ?? (next && !next.startsWith('--') ? next : '');`, `  return inline ?? (next && !next.startsWith('--') && (name === 'gap' || !/^\\d+$/.test(next)) ? next : '');`);
swap(`// The npm script always passes 500 first: a number after the options counts more.
const numbers`, `const numbers`);
swap(`const count = Math.max(1, measuring ? numbers.filter((value) => value !== 500).at(-1) ?? (option('styles') === undefined ? 300 : 80) : numbers[0] || 500);`,
`// The npm script always passes 500 first; a number after that is meant.
const asked = numbers.length > 1 || numbers[0] !== 500 ? numbers.at(-1) : undefined;
const count = Math.max(1, measuring ? asked ?? (option('styles') === undefined ? 300 : 80) : numbers[0] || 500);`);
writeFileSync(file, s);
