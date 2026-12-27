// ablate.mjs <in> <out>: numbers every place that asks for the level; NORMAL=3,5 lets these places answer 'normal' instead of 'easy'
import { readFileSync, writeFileSync } from 'node:fs';
let s = readFileSync(process.argv[2], 'utf8'), n = 0;
s = s.replace(/^.*\.aiLevel\(.*$/gm, (line) => { return line.replace(/\.aiLevel\(/g, () => { console.log(n, line.trim().slice(0, 150)); return `.aiLevelAt(${n++}, `; }); });
s = s.replace(/^(\s*)aiLevel\(side\) \{/m, `$1aiLevelAt(n, side) { const l = this.aiLevel(side); return l === 'easy' && NORMAL_AT.has(n) ? 'normal' : l; }\n$1aiLevel(side) {`);
writeFileSync(process.argv[3], `const NORMAL_AT = new Set((process.env.NORMAL || '').split(',').filter(Boolean).map(Number));\n` + s);
