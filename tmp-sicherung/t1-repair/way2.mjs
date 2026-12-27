import { readFileSync, writeFileSync } from 'node:fs';
let f = 'src/app/core/football/ai/settled.ts', s = readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error(a); s = s.replace(a, b); };
rep(`return leads ? round(carrier, own, toBall, T.settled.stand) : beside(carrier, own, T.settled.stand);`, `{
    if (leads) return round(carrier, own, toBall, T.settled.stand);
    // Before the ball the second one would only be in the first one's way.
    const inTheWay = !turns && own.x * toBall.x + own.y * toBall.y > T.settled.ballSide;
    return inTheWay ? round(carrier, own, { x: -toBall.x, y: -toBall.y }, T.settled.stand) : beside(carrier, own, T.settled.stand);
  }`);
writeFileSync(f, s);
