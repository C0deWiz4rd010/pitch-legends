import { CHALLENGES } from '../../src/app/core/football/challenges';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { ArcadeMatch } from '../../src/app/core/services/arcade-match';
for (const d of CHALLENGES) { const { home, away } = createPracticeTeams(d.seed); const m = new ArcadeMatch(home, away, home.id, 8, d.seed); const h = m.actors.filter(a=>a.side==='home'), k = m.actors.find(a=>a.side==='away')!;
 console.log(d.id, 'striker', h[9].player.attributes.shooting, m.stat(h[9],'shooting').toFixed(1), h[9].player.overall, h[9].player.dna?.rarity, 'keeper', k.player.attributes.goalkeeping, m.stat(k,'goalkeeping').toFixed(1), k.player.overall, k.player.dna?.rarity, 'fk', m.stat(h[9],'shooting').toFixed(0), home.tactics.freeKickTakerId, home.tactics.penaltyTakerId); }
let ks: number[] = [], ss: number[] = [];
for (let s = 0; s < 300; s++) { const { home, away } = createPracticeTeams(80000 + s); const m = new ArcadeMatch(home, away, home.id, 8, 1); ks.push(m.stat(m.actors.find(a=>a.side==='away')!, 'goalkeeping')); ss.push(m.stat(m.actors.filter(a=>a.side==='home')[9],'shooting')); }
const q = (l: number[]) => { l.sort((a,b)=>a-b); return [0,.1,.25,.5,.75,.9,1].map(p=>l[Math.min(299,Math.floor(p*300))].toFixed(0)).join(' '); };
console.log('keepers', q(ks), 'strikers', q(ss));
