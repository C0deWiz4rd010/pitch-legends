import { readFileSync, writeFileSync } from 'node:fs';
const edit = (p, pairs) => { let s = readFileSync(p, 'utf8'); const crlf = s.includes('\r\n'); s = s.replaceAll('\r\n', '\n'); for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(p + ': ' + a.slice(0, 80)); s = s.replace(a, () => b); } writeFileSync(p, crlf ? s.replaceAll('\n', '\r\n') : s); };
edit('src/app/balance-v5.spec.ts', [
[`import { planShot, wantsOneTwo } from './core/football/ai/attack';`, `import { planShot, styleOfPlayer, wantsOneTwo } from './core/football/ai/attack';
import { keeperPlace } from './core/football/ai/keeper';`],
[`afterEach(() => applyPitch(FULL_PITCH));`, `/** A man of the home side with the ball, so many metres from goal and in the middle; everybody else but the keeper is far away. */
function attacking(small: boolean, goalDistance: number) {
  const match = play(3, small), direction = match.attackDirection('home'), goalX = direction > 0 ? FIELD_LENGTH : 0, middle = FIELD_WIDTH / 2;
  match.actors.forEach((a, index) => { if (a.player.positionGroup !== 'GK') Object.assign(a, { x: goalX - direction * (FIELD_LENGTH - 3), y: 2 + index % 5, vx: 0, vy: 0 }); });
  const [actor, mate] = match.actors.filter((a) => a.side === 'home' && a.player.positionGroup === 'ATT').concat(match.actors.filter((a) => a.side === 'home' && a.player.positionGroup === 'MID'));
  const keeper = match.actors.find((a) => a.side === 'away' && a.player.positionGroup === 'GK')!;
  Object.assign(actor, { x: goalX - direction * goalDistance, y: middle, facingX: direction, facingY: 0 });
  Object.assign(keeper, { x: goalX - direction * 0.5, y: middle });
  Object.assign(match.ball, { x: actor.x, y: middle, z: 0, vx: 0, vy: 0, vz: 0, ownerId: actor.player.id, lastTouch: 'home', lastTouchPlayerId: actor.player.id });
  match.rule.phase = 'playing';
  match.stat = () => 80;
  match.tryAiSkill = () => false;
  return { match, actor, mate, keeper, direction, goalX, middle };
}

afterEach(() => applyPitch(FULL_PITCH));`],
[`  it('places him that way, whatever the charge bar of the shooter says', () => {
    const match = play(1), keeper = match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'GK')!;
    const ball = { ...match.ball, x: 20, y: FIELD_WIDTH / 2, z: 0, vx: 0, vy: 0, vz: 0 };
    const standing = keeperPositionIntent(keeper, ball, true, 1, true, false, 0), running = keeperPositionIntent(keeper, ball, true, 1, true, false, 7);
    expect(running.x - standing.x).toBeGreaterThan(4);
  });
`, `  it('comes out less to anybody he is not alone against, whatever the pace', () => {
    const match = play(1), keeper = match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'GK')!;
    const ball = { ...match.ball, x: 20, y: FIELD_WIDTH / 2, z: 0, vx: 0, vy: 0, vz: 0 };
    const place = (alone: boolean, closing: number) => keeperPositionIntent(keeper, ball, true, 1, alone, false, closing).x;
    expect(place(true, 7) - place(true, 0)).toBeGreaterThan(4);
    expect(place(false, 7)).toBe(place(false, 0));
  });

  it('reads in the match how fast the carrier comes, not how far his shot is charged', () => {
    const { match, actor, keeper, direction, goalX } = attacking(false, 19);
    const out = (pace: number, charge = 0) => { actor.vx = direction * pace; match.actionHeld.shoot = charge; return Math.abs(goalX - keeperPlace(match, keeper).x); };
    expect(out(0)).toBeCloseTo(T.keeper.waitDepth, 9);
    expect(out(7)).toBeCloseTo(19 * T.keeper.oneOnOneDepth, 9);
    // Running away from goal is no attack.
    expect(out(-7)).toBeCloseTo(T.keeper.waitDepth, 9);
    match.isHumanControlled = (a) => a === actor;
    for (const pace of [0, 4, 7]) expect(out(pace, 0.9)).toBe(out(pace));
  });
`],
[`  it('lets the AI finish a pass first time', () => {`, `  it('sees a keeper who is off his line for the size of the cage', () => {
    // 4 m out is little on a full pitch, in the cage it leaves room for a chip.
    for (const small of [true, false]) {
      const { match, actor, keeper, direction, goalX } = attacking(small, 8);
      keeper.x = goalX - direction * 4;
      expect(planShot(match, actor, 8).kind === 'chip').toBe(small);
    }
  });

  it('waits for a slightly better chance than on a full pitch', () => {
    const shoots = (small: boolean, over: number) => {
      const { match, actor } = attacking(small, 6), value = 0.098 + styleOfPlayer(match, actor).shotBias + over;
      match.shotValue = () => value;
      match.chooseAiIntent(actor);
      return match.football.pendingKick?.type === 'shoot';
    };
    expect(shoots(false, T.cage.waits / 2)).toBe(true);
    expect(shoots(true, T.cage.waits / 2)).toBe(false);
    expect(shoots(true, T.cage.waits * 1.5)).toBe(true);
  });

  it('asks less of a chance out of the run than on a full pitch', () => {
    /** The least value of a chance that the man in front of goal takes with one touch. */
    const least = (small: boolean) => {
      const { match, actor, mate, direction, middle } = attacking(small, 6);
      const takes = (value: number) => {
        match.shotValue = () => value;
        // Whether he tries it at all is drawn from the time of the pass.
        for (let at = 0; at < 40; at++) {
          match.football.pendingKick = null;
          Object.assign(match.ball, { ownerId: null, x: actor.x + direction * 0.9, y: middle, vx: -direction * 6, vy: 0, lastTouchPlayerId: mate.player.id });
          match.lastPasser = { id: mate.player.id, side: 'home', at };
          if (match.tryAerialStrike()) return true;
        }
        return false;
      };
      let low = 0, high = 1;
      expect(takes(high)).toBe(true);
      for (let i = 0; i < 12; i++) { const middleValue = (low + high) / 2; if (takes(middleValue)) high = middleValue; else low = middleValue; }
      return high;
    };
    expect(least(true) / least(false)).toBeCloseTo((T.ai.firstTimeValue + T.cage.firstTime) / T.ai.firstTimeValue, 1);
  });

  it('comes out further for the small goal, whoever has the ball near it', () => {
    applyPitch(SMALL_PITCH);
    expect(oneOnOneDepth(5, 0)).toBeCloseTo(5 * T.cage.meet, 9);
    expect(oneOnOneDepth(1.5, 0)).toBeCloseTo(T.cage.meetLeast, 9);
    // Far out for a cage: against a man who stands there he waits here, too.
    expect(oneOnOneDepth(9, 0)).toBeCloseTo(T.keeper.waitDepth, 9);
    expect(oneOnOneDepth(9, 7)).toBeCloseTo(9 * T.cage.meet, 9);
  });

  it('sprints over distances that are long for the pitch', () => {
    const sprints = (small: boolean, way: number) => {
      const { match, mate, direction } = attacking(small, 8);
      let sprinted = false;
      Object.assign(mate, { action: 'formation', decisionCooldown: 10, stamina: 90, intentX: mate.x + direction * way, intentY: mate.y });
      match.moveActor = (_actor, _dx, _dy, sprint) => { sprinted = sprint; };
      match.moveAi(mate, MATCH_TICK);
      return sprinted;
    };
    expect([sprints(false, 8), sprints(true, 8), sprints(true, 5)]).toEqual([false, true, false]);
    expect(sprints(false, 15)).toBe(true);
  });

  it('plays shorter passes and through balls than on a full pitch', () => {
    const pass = (small: boolean, ahead: number) => {
      const { match, actor, mate, direction, middle } = attacking(small, 20);
      Object.assign(mate, { x: actor.x + direction * ahead, y: middle, vx: direction * 5 });
      const found = match.bestPassOption(actor, direction)?.target === mate;
      match.shotValue = () => 0;
      match.bestPassOption = () => ({ target: mate, value: 1 });
      (match as unknown as { rng: { bool: () => boolean } }).rng.bool = () => false;
      match.chooseAiIntent(actor);
      return { found, through: match.football.pendingKick?.through };
    };
    expect(pass(true, 3).found).toBe(true);
    expect(pass(false, 3).found).toBe(false);
    expect(pass(true, 9).through).toBe(true);
    expect(pass(false, 9).through).toBe(false);
  });

  it('lets the AI finish a pass first time', () => {`],
[`      match.elapsed += T.trap.appeal + 0.1;`, `      // Nobody can be offside straight from these, so there is nothing to appeal for.
      for (const phase of ['goalKick', 'throwIn', 'corner', 'freeKick'] as const) {
        match.football.restartRelease = { phase, side: 'away', takerId: owner.player.id, indirect: false };
        (match as unknown as { tick: number }).tick++;
        match.chooseAiIntent(back);
        expect(Math.hypot(back.intentX - back.x, back.intentY - back.y) < 1e-9).toBe(trap && phase === 'freeKick');
      }
      match.elapsed += T.trap.appeal + 0.1;`],
]);
edit('src/app/balance-qa.spec.ts', [
[`    for (const seed of [11, 12, 13]) {
      const { home, away } = createPracticeTeams(seed * 31);`, `    const matches = 12;
    for (let seed = 11; seed < 11 + matches; seed++) {
      const { home, away } = createPracticeTeams(seed * 31);`],
[`    // Since a small goal counts as a small one and shots wait for a better chance there are about 20 (3 matches, so it moves a little).
    expect(shots / 3).toBeLessThan(45);
    expect(completed / passes).toBeGreaterThan(0.65);
`, `    // Since a small goal counts as a small one and shots wait for a better chance there are about 20; before, these teams had about 40.
    expect(shots / matches).toBeLessThan(30);
    // About 66 % on average. Three matches swing by 2 points either way, a dozen by one.
    expect(completed / passes).toBeGreaterThan(0.63);
`],
[`over twelve matches (2.3-2.6 %), and these three alone swing by a point either way.`, `over twelve matches (2.3-2.6 %).`],
]);
