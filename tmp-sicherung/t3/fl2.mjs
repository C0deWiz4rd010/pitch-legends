import {readFileSync,writeFileSync} from 'node:fs';
let s=readFileSync('tmp/t3/flank-lab.ts','utf8');
const rep=(a,b)=>{if(s.split(a).length!==2)throw new Error(a);s=s.replace(a,()=>b)};
rep(`d < length * 0.78) c.intentY`,`d < length * 0.88) c.intentY`);
rep(`depth > length * 0.78) return`,`depth > length * 0.84) return`);
rep(`const zero =`,`home.tactics.width = 'wide'; for (const { attributes } of home.players as any[]) for (const k of Object.keys(attributes)) attributes[k] = Math.min(99, attributes[k] + 10);
const zero =`);
writeFileSync('tmp/t3/flank-lab.ts',s);
let f=readFileSync('src/app/core/football/ai/flank.ts','utf8');const e=f.includes('\r\n');f=f.replace(/\r\n/g,'\n');
const r2=(a,b)=>{if(f.split(a).length!==2)throw new Error(a);f=f.replace(a,()=>b)};
r2(`    const kept = 1 - 90 / (m.totalSeconds * 60 * T.flank.minutes);`,`    const kept = 1 - 90 * Math.LN2 / (m.totalSeconds * 60 * T.flank.minutes);`);
r2(`  now[side] += ((Math.abs(across) > T.flank.wide ? Math.sign(across) : 0) - now[side]) * T.flank.weight;`,`  now[side] = Math.abs(across) > T.flank.wide ? clamp(now[side] + Math.sign(across) * T.flank.weight, -1, 1) : now[side] * (1 - T.flank.weight / 2);`);
writeFileSync('src/app/core/football/ai/flank.ts',e?f.replace(/\n/g,'\r\n'):f);
let t=readFileSync('src/app/core/football/tuning.ts','utf8');const e2=t.includes('\r\n');t=t.replace(/\r\n/g,'\n');
const r3=(a,b)=>{if(t.split(a).length!==2)throw new Error(a);t=t.replace(a,()=>b)};
r3(`    /** How much one of them counts, and over how many football minutes it is forgotten. */
    weight: 0.17,`,`    /** How much each of the two counts (one through the middle takes half as much away), and in how many football minutes half of it is forgotten. */
    weight: 0.22,`);
r3(`{ easy: Infinity, normal: 0.5, hard: 0.36 }`,`{ easy: Infinity, normal: 0.65, hard: 0.5 }`);
r3(`    full: 0.85,
    /** The whole`,`    full: 0.95,
    /** The whole`);
writeFileSync('src/app/core/football/tuning.ts',e2?t.replace(/\n/g,'\r\n'):t);
