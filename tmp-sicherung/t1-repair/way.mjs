// Makes way.ts out of the reviewer's spells-new.ts: also counts the time since he last got 12 m away, and prints what the long ones look like.
import { readFileSync, writeFileSync } from 'node:fs';
let s = readFileSync('tmp/review-play/spells-new.ts', 'utf8').replace(/\r\n/g, '\n');
const rep = (a, b) => { if (!s.includes(a)) throw new Error(a); s = s.replace(a, b); };
rep(`const raws: number[] = [], reals: number[] = [];`, `const raws: number[] = [], reals: number[] = [], stays: number[] = [], notes: string[] = []; let ax = 0, ay = 0, stay = 0, best = 0, snap = '', last = '';`);
rep(`    if (mine) { raw++;`, `    if (mine) {
      if (!had || Math.hypot(me.x - ax, me.y - ay) >= 12) { ax = me.x; ay = me.y; stay = 0; if (!had) { best = 0; snap = ''; } }
      best = Math.max(best, ++stay);
      const sent = m.football.settled?.sent ?? [];
      last = \`\${m.football.settled ? ((m.tick - m.football.settled.sinceTick) / 60).toFixed(0) : '-'}s me \${(d > 0 ? me.x : m.pitch.length - me.x).toFixed(1)},\${me.y.toFixed(1)} v \${Math.hypot(me.vx, me.vy).toFixed(1)} \${me.action} face \${me.facingX.toFixed(1)},\${me.facingY.toFixed(1)} ball \${(m.ball.x - me.x).toFixed(2)},\${(m.ball.y - me.y).toFixed(2)} sent \${sent.map((id) => { const a = m.actors.find((q) => q.player.id === id)!; return \`\${(a.x - me.x).toFixed(2)},\${(a.y - me.y).toFixed(2)} \${a.player.positionGroup} \${a.action}\`; }).join(' / ')}\`;
      if (stay % 180 === 0 && stay >= 540) snap += \`\\n      \${last}\`;
    }
    if (had && !mine) { stays.push(best / 60); if (best > 720) notes.push(\`seed \${index} \${(best / 60).toFixed(0)} s ended \${m.rule.phase} \${owner ? owner.side === me.side ? 'mate' : 'opponent' : 'loose'}\${snap}\`); }
    if (mine) { raw++;`);
rep(`  if (raw) raws`, `  if (had) stays.push(best / 60);\n  if (raw) raws`);
rep(`return { raws,`, `return { stays, notes, raws,`);
rep(`| REAL \${line(r.flatMap((x) => x.reals))}`, `| STAY \${line(r.flatMap((x) => x.stays))}`);
rep(`goals \${avg('scored')}:\${avg('conceded')}\`);`, `goals \${avg('scored')}:\${avg('conceded')}\`);\n    for (const note of r.flatMap((x) => x.notes).slice(0, +(process.argv[5] ?? 0))) console.log('   ', note);`);
rep('Math.min(6, avail', 'Math.min(10, avail');
writeFileSync('tmp/t1-repair/way.ts', s);
