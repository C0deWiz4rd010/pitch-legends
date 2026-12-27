import { readFileSync, writeFileSync } from 'node:fs';
const f = 'src/app/core/football/ai/settled.ts'; let s = readFileSync(f, 'utf8');
const a = s.indexOf('  // A man who only stands has the ball'), b = s.indexOf('/** Which edge of the pitch');
s = s.slice(0, a) + `  const wait = T.settled.stand + T.settled.wait, roomAt = (side: Direction) => isOnGround(carrier.x + side.x * wait, carrier.y + side.y * wait);
  const first = leads ? own : direction(carrier, m.actors.find((other) => other.player.id === m.football.settled!.sent![0])!);
  // A man who only stands has the ball on one side, and that is where the first one goes. Whoever shields it turns away from the nearer of the two,
  // and that is the second one: so the first one stays where he is, a little further off, if there is room for that.
  const turns = !!shieldFrom(m, carrier), leanX = first.x * 0.5 + (turns ? 0 : toBall.x), leanY = first.y * 0.5 + (turns ? 0 : toBall.y);
  const atOne = turns && roomAt(one) !== roomAt(two) ? roomAt(one) : (one.x - two.x) * leanX + (one.y - two.y) * leanY >= 0;
  return round(carrier, own, atOne === leads ? one : two, leads ? wait : T.settled.stand, { x: -edgeX, y: -edgeY });
}

` + s.slice(b);
s = s.replace(`const onPitch = `, `const isOnGround = (x: number, y: number) => x >= PLAYER_MARGIN && y >= PLAYER_MARGIN && x <= FIELD_LENGTH - PLAYER_MARGIN && y <= FIELD_WIDTH - PLAYER_MARGIN;\nconst onPitch = `);
writeFileSync(f, s);
let w = readFileSync('tmp/t1-repair/way.ts', 'utf8');
if (!w.includes('outcomes')) {
  w = w.replace(`      if (stay % 180`, `      const lt = m.football.lastTackle as { tick: number; actorId: string; outcome: string } | undefined; if (lt && lt.tick === m.tick) outcomes += \` \${lt.outcome}@\${m.actors.find((q) => q.player.id === lt.actorId)!.player.positionGroup}\`;\n      if (stay % 180`).replace(`snap = '', last`, `outcomes = '', snap = '', last`).replace(`best = 0; snap = '';`, `best = 0; snap = ''; outcomes = '';`).replace('\'loose\'}${snap}`', '\'loose\'}${outcomes}${snap}`');
  writeFileSync('tmp/t1-repair/way.ts', w);
}
