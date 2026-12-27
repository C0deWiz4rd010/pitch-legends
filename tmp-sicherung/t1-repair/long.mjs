// solo-check as it is, but every spell over 12 s prints what is going on in it.
import { readFileSync, writeFileSync } from 'node:fs';
let s = readFileSync('tools/solo-check.ts', 'utf8').replace(/\r\n/g, '\n');
const rep = (a, b) => { if (!s.includes(a)) throw new Error(a); s = s.replace(a, b); };
s = s.replaceAll("'../src/", "'../../src/");
rep(`      there = arrived;`, `      there = arrived;
      if (arrived && spell > 720 && spell % 240 === 1) console.log(\`\${cell} \${style} \${index} \${spell / 60 | 0}s \${m.phase} \${m.rule.phase} settled \${JSON.stringify(m.football.settled)} me \${me.x.toFixed(1)},\${me.y.toFixed(1)} face \${me.facingX.toFixed(1)},\${me.facingY.toFixed(1)} v \${Math.hypot(me.vx, me.vy).toFixed(1)} \${me.action} ball \${(m.ball.x - me.x).toFixed(2)},\${(m.ball.y - me.y).toFixed(2)} near \${m.actors.filter((q) => q.active && q !== me && Math.hypot(q.x - me.x, q.y - me.y) < 3).map((q) => \`\${q.side} \${q.player.positionGroup} \${q.action} \${(q.x - me.x).toFixed(2)},\${(q.y - me.y).toFixed(2)}\`).join(' / ')}\`);`);
writeFileSync('tmp/t1-repair/long.ts', s);
