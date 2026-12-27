import { readFileSync, writeFileSync } from 'node:fs';
const f = 'src/app/settled-carrier.spec.ts'; let s = readFileSync(f, 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
const at = "describe('Nobody is sent', () => {\n"; if (s.split(at).length !== 2) throw 1;
s = s.replace(at, `/** Moves the man and his ball along a path, whatever happens to them, and returns after how many ticks somebody is sent, or null. */
function lead(s: ReturnType<typeof start>, ticks: number, path: (tick: number) => [x: number, y: number]): number | null {
  for (let i = 0; i < ticks; i++) {
    const [x, y] = path(i), [nextX, nextY] = path(i + 1), vx = (nextX - x) * 60, vy = (nextY - y) * 60, pace = Math.hypot(vx, vy) || 1;
    s.match.football.pendingTackles = [];
    Object.assign(s.me, { x, y, vx, vy, facingX: vx / pace, facingY: vy / pace });
    Object.assign(s.match.ball, { x: x + vx / pace * 0.5, y: y + vy / pace * 0.5, z: 0.11, vx, vy, vz: 0, ownerId: s.me.player.id, lastTouch: 'home', lastTouchPlayerId: s.me.player.id });
    s.step(1);
    if (s.match.football.settled?.sent) return i;
  }
  return null;
}

describe('A man who runs round in circles', () => {
  it.each([4, 8, 14, 20])('is noticed on a circle of %s m', (radius) => {
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      const s = start({ difficulty, pressing: 'low' }), circle = (tick: number): [number, number] => [45 - Math.cos(tick * 0.12 / radius) * radius, 34 + Math.sin(tick * 0.12 / radius) * radius];
      const once = 2 * Math.PI * radius / 0.12, sent = lead(s, 1500, circle);
      expect(sent).not.toBeNull();
      // The way to the far side of the circle still counts as getting nearer to the goal.
      expect(sent!).toBeLessThan(once / 2 + T.settled.roaming[difficulty] + T.settled.rethinkTicks);
    }
  });

  it('does not keep the ball much longer than one who stands', () => {
    for (const pace of [45, 70, 90]) {
      let sum = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const s = start({ seed, x: 45 });
        sum += s.step(40 * 60, {}, () => {
          const angle = s.match.tick / pace;
          s.match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX: Math.cos(angle), moveY: Math.sin(angle), sprint: true });
          return s.match.ball.ownerId !== null && s.match.ball.ownerId !== s.me.player.id;
        });
      }
      expect(sum / 12 / 60).toBeLessThan(8);
    }
  }, 60_000);

  it('has one of the two overtake him and get before the ball', () => {
    const s = start({ x: 45 }), circle = (tick: number): [number, number] => [45 - Math.cos(tick * 0.1 / 9) * 9, 34 + Math.sin(tick * 0.1 / 9) * 9];
    let front = 0, watched = 0;
    for (let i = 0; i < 1200; i++) {
      lead(s, 1, () => circle(i));
      Object.assign(s.me, { vx: (circle(i + 1)[0] - circle(i)[0]) * 60, vy: (circle(i + 1)[1] - circle(i)[1]) * 60 });
      const sent = sentTo(s.match, 'away');
      if (!sent || i < 700) continue;
      const first = s.man(sent[0]);
      watched++;
      if (distance(first, s.me) < 3 && (first.x - s.me.x) * s.me.vx + (first.y - s.me.y) * s.me.vy > 0) front++;
    }
    expect(front / watched).toBeGreaterThan(0.5);
  });
});

` + at);
s = s.replace(`  it('to a keeper with the ball in his hands', () => {`, `  it('to a man who dribbles forward, be it slowly and with turns, nor to one who keeps the ball by passing', () => {
    const dribble = start({ difficulty: 'hard', pressing: 'low' });
    expect(lead(dribble, 1200, (tick) => [25 + tick * 0.05, 34 + Math.sin(tick / 25) * 4])).toBeNull();
    const s = start({ difficulty: 'hard', pressing: 'low' }), mate = s.match.actors.find((actor) => actor.side === 'home' && actor !== s.me && actor.player.positionGroup === 'DEF')!;
    for (let i = 0; i < 1200; i++) {
      const [man, other] = i % 200 < 100 ? [s.me, mate] : [mate, s.me];
      s.match.football.pendingTackles = [];
      Object.assign(s.me, { x: 25, y: 30, vx: 0, vy: 0 });
      Object.assign(mate, { x: 25, y: 40, vx: 0, vy: 0 });
      Object.assign(s.match.ball, { x: man.x + 0.4, y: man.y, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: man.player.id, lastTouch: 'home', lastTouchPlayerId: man.player.id });
      s.match.selectedPlayerId = other.player.id;
      s.step(1);
      expect(sentTo(s.match, 'away')).toBeUndefined();
    }
  });

  it('by an old checkpoint that does not know how near he came to the goal, before the time is up again', () => {
    const s = start();
    s.hold(20);
    const saved = structuredClone(s.match.checkpoint()), old = saved.runtime.football!.settled!;
    delete old.goal; delete old.goalTick; delete old.gotTick;
    s.match.restore(saved);
    expect(lead(s, 1, () => [25, 34])).toBeNull();
    expect(s.match.football.settled!.goalTick).toBe(s.match.tick);
    expect(s.match.football.settled!.sinceTick).toBe(old.sinceTick);
  });

  it('to a keeper with the ball in his hands', () => {`);
writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
