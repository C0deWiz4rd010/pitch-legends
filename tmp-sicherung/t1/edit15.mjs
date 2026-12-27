import { readFileSync, writeFileSync } from 'node:fs';
let f = 'src/app/core/football/actions/pass.ts', s = readFileSync(f, 'utf8');
s = s.replace(`  if (sameDirection(last.fromX ?? last.aimX, last.fromY ?? last.aimY, aimX, aimY) <= Math.cos(T.pass.holdTurn)) return undefined;
`, '').replace(`import { AssistPreset } from`, `import { AssistPreset, PassTarget } from`);
writeFileSync(f, s);
