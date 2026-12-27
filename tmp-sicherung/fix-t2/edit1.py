import re
def sub(path, pairs):
    raw=open(path,'rb').read().decode('utf-8'); crlf='\r\n' in raw; s=raw.replace('\r\n','\n')
    for a,b in pairs:
        assert s.count(a)==1,(path,s.count(a),a[:70]); s=s.replace(a,b)
    open(path,'wb').write((s.replace('\n','\r\n') if crlf else s).encode('utf-8'))
sub('src/app/core/football/actions/tackle.ts',[
("""        // Past the carrier, on the side the ball already was.
        const side = Math.sign(ballX * aimY - ballY * aimX) || 1;
        const power = sliding ? 7 : 5;
        knockBall(m, actor, aimX * power + aimY * side * power * 0.45, aimY * power - aimX * side * power * 0.45, sliding ? 1.2 : 0.4);
        creditTackle(m, actor, owner);
        m.startRecovery(owner, 8);
""","""        // Past the carrier, on the side the ball already was. With his legs in the way it goes out beside them instead.
        const past = Math.sign(ballX * aimY - ballY * aimX) || 1, power = sliding ? 7 : 5;
        const manX = owner.x - ball.x, manY = owner.y - ball.y, beside = manX * aimY - manY * aimX;
        const legs = manX * aimX + manY * aimY > 0 && Math.abs(beside) < T.tackle.legWidth + BALL_RADIUS;
        const side = legs ? -Math.sign(beside) || past : past, on = legs ? 0.25 : 1, out = legs ? 1 : 0.45;
        knockBall(m, actor, (aimX * on + aimY * side * out) * power, (aimY * on - aimX * side * out) * power, sliding ? 1.2 : 0.4);
        // It is out of his reach for a moment. Whether the tackle was won shows when somebody has the ball again.
        (m.football.beatenUntil ??= {})[owner.player.id] = m.tick + T.tackle.pokedTicks;
        m.football.poked = { actorId: actor.player.id, carrierId: owner.player.id };
        m.startRecovery(owner, 8);
"""),
("""/** Tackles whose foot arrives this tick. */
export function processTackles(m: ArcadeMatch): void {
""","""/** A poked ball counts as a won tackle once somebody else than the man who lost it has it. */
function settlePoke(m: ArcadeMatch): void {
  const poked = m.football.poked, owner = m.owner();
  if (!poked || !owner) return;
  m.football.poked = null;
  const actor = m.actors.find((other) => other.player.id === poked.actorId), carrier = m.actors.find((other) => other.player.id === poked.carrierId);
  if (actor && carrier && owner !== carrier) creditTackle(m, actor, carrier);
}

/** Tackles whose foot arrives this tick. */
export function processTackles(m: ArcadeMatch): void {
  settlePoke(m);
"""),
("import { ACTION_CONTACT_TICKS, isDown } from '../action-timing';\n","import { ACTION_CONTACT_TICKS, isDown } from '../action-timing';\nimport { BALL_RADIUS } from '../ball-physics';\n"),
])
sub('src/app/models/match.model.ts',[
("""      lastTackle?: { tick: number; actorId: string; outcome: TackleOutcome };
""","""      lastTackle?: { tick: number; actorId: string; outcome: TackleOutcome };
      /** Who poked the ball away from whom, until somebody has it again. */
      poked?: { actorId: string; carrierId: string } | null;
"""),
("""beaten by a trick until this tick; the ball that went past him is out of his reach.""","""beaten by a trick or a foot until this tick; the ball that went past him is out of his reach."""),
])
sub('src/app/core/football/tuning.ts',[
("""    blocked: 0.38,
""","""    blocked: 0.38,
    /** For so many ticks the carrier cannot get at a ball that was poked away from him. */
    pokedTicks: 8,
"""),
])
sub('src/app/core/football/ai/settled.ts',[
("""  if (goal < (settled.goal ?? Infinity) - T.settled.nearer * scale) Object.assign(settled, { goal, goalTick: m.tick });
""","""  // Nearer to the goal than ever: both clocks start again, however slowly he got there.
  if (goal < (settled.goal ?? Infinity) - T.settled.nearer * scale) Object.assign(settled, { goal, goalTick: m.tick, x: owner.x, y: owner.y, sinceTick: m.tick });
"""),
])
# the block without a condition
p='src/app/core/football/tactical-intent.ts'
raw=open(p,'rb').read().decode('utf-8'); crlf='\r\n' in raw; L=raw.replace('\r\n','\n').split('\n')
i=next(k for k,l in enumerate(L) if l=='    {'); j=next(k for k in range(i+1,len(L)) if L[k]=='    }')
print(i+1,j+1)
L[i:j+1]=[l[2:] if l.startswith('  ') else l for l in L[i+1:j]]
s='\n'.join(L); open(p,'wb').write((s.replace('\n','\r\n') if crlf else s).encode('utf-8'))
sub('tools/solo-check.ts',[
("""  zigzag: {""","""  jog: { shootAt: 0, hold: 0, sprint: false, keep: (tick) => [Math.cos(tick / 90), Math.sin(tick / 90)] },
  jogTight: { shootAt: 0, hold: 0, sprint: false, keep: (tick) => [Math.cos(tick / 60), Math.sin(tick / 60)] },
  zigzag: {"""),
("const CIRCLING = ['circle', 'wide'],","const CIRCLING = ['circle', 'wide', 'jog', 'jogTight'],"),
("'normal,hard,small,normal:low,normal:high').split","'normal,hard,small,easy,normal:low,normal:high').split"),
("[run,far,patient,circle,wide,zigzag,","[run,far,patient,circle,wide,jog,jogTight,zigzag,"),
("the second one in one that leads right across a side's half.","the second one in one that leads right across a side's half;\n * `jog` and `jogTight` do the same without sprinting."),
])
