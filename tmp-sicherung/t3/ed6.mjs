import {readFileSync,writeFileSync} from 'node:fs';
const ed=(p,...pairs)=>{let s=readFileSync(p,'utf8');const crlf=s.includes('\r\n');s=s.replace(/\r\n/g,'\n');for(const [a,b] of pairs){const n=s.split(a).length-1;if(n!==1)throw new Error(p+': '+n+': '+a.slice(0,80));s=s.replace(a,()=>b)}writeFileSync(p,crlf?s.replace(/\n/g,'\r\n'):s)};
ed('src/app/gameplay-ai-v3.spec.ts',[`import { ArcadeActor, FIELD_LENGTH } from './core/football/match-types';`,`import { ArcadeActor, FIELD_LENGTH, FULL_PITCH, applyPitch } from './core/football/match-types';`],
[`describe('Phase 3 – expected threat', () => {
`,`describe('Phase 3 – expected threat', () => {
  // No match is played here, and the spec before this one may have ended in the cage.
  beforeEach(() => applyPitch(FULL_PITCH));

`]);
ed('src/app/core/football/tactical-intent.ts',[`  const width = t.width === 'wide' ? 1.18 : t.width === 'narrow' ? .72 : 1;

  const ballDepth`,`  const width = t.width === 'wide' ? 1.18 : t.width === 'narrow' ? .72 : 1;
  const ballDepth`]);
