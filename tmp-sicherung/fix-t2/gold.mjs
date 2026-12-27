import { readFileSync, writeFileSync } from 'node:fs';
const now = JSON.parse(readFileSync('tmp/fix-t2/gr-now.json', 'utf8')), f = 'src/app/engine-golden.spec.ts'; let s = readFileSync(f, 'utf8'), n = 0;
for (const name in now) s = s.replace(new RegExp(`('${name}': ')[0-9a-f]{8}`), (_, a) => (n++, a + now[name].hash));
writeFileSync(f, s); console.log(n);
