import {readFileSync,writeFileSync} from 'node:fs';
let s=readFileSync('tmp/t3/flank-lab.ts','utf8');
const rep=(a,b)=>{if(s.split(a).length!==2)throw new Error(a);s=s.replace(a,()=>b)};
rep(`      const off = this.actors.filter((a: any) => a.active && a.side === mine && a !== actor && a.player.positionGroup !== 'GK' && (dir > 0 ? a.y : width - a.y) < width * 0.42);
      for (const a of off) a.active = false;
      const best = pick.call(this, actor, dir);
      for (const a of off) a.active = true;
      return best;`,`      for (const limit of [0.66, 0.42]) {
        const off = this.actors.filter((a: any) => a.active && a.side === mine && a !== actor && (dir > 0 ? a.y : width - a.y) < width * limit);
        for (const a of off) a.active = false;
        const best = pick.call(this, actor, dir);
        for (const a of off) a.active = true;
        if (best) return best;
      }
      return null;`);
rep(`      m.step(MATCH_TICK, EMPTY_MATCH_COMMAND);`,`      const c = m.owner();
      if (!args.includes('free') && c?.side === mine && c.player.positionGroup !== 'GK') { const f = m.attackDirection(mine) > 0, d = f ? c.x : length - c.x; if (d > length * 0.4 && d < length * 0.78) c.intentY = f ? width - 7 : 7; }
      m.step(MATCH_TICK, EMPTY_MATCH_COMMAND);`);
writeFileSync('tmp/t3/flank-lab.ts',s);
