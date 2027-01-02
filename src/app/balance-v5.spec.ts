import { createPracticeTeams } from './core/football/practice';
import { FULL_PITCH, FIELD_LENGTH, FIELD_WIDTH, ArcadeActor, SMALL_PITCH, applyPitch } from './core/football/match-types';
import { tryBallControl } from './core/football/actions/reception';
import { planShot, styleOfPlayer, wantsOneTwo } from './core/football/ai/attack';
import { keeperPlace } from './core/football/ai/keeper';
import { keeperPositionIntent, oneOnOneDepth } from './core/football/keeper-ai';
import { passLanePressure } from './core/football/pitch-analysis';
import { aiKeeperDive } from './core/football/shootout';
import { smallSidedTeam } from './core/football/small-sided';
import { ShapeContext, tacticalIntent } from './core/football/tactical-intent';
import { MATCH_TUNING as T } from './core/football/tuning';
import { shotXg } from './core/football/xg';
import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { Rng } from './core/util';
import { EMPTY_MATCH_COMMAND, MatchConfig } from './models/match.model';
import { Tactics } from './models/tactics.model';

const neutral: ShapeContext = { scoreDiff: 0, minute: 30, lostTicks: 100000, shortHanded: false };

function play(seed: number, smallSided = false, tactics: Partial<Tactics> = {}): ArcadeMatch {
  const teams = createPracticeTeams(), [home, away] = smallSided ? [smallSidedTeam(teams.home), smallSidedTeam(teams.away)] : [teams.home, teams.away];
  Object.assign(home.tactics, tactics);
  const config: MatchConfig = {
    mode: 'instant', controllerMode: 'auto', controlledTeamId: home.id, halfMinutes: 3, seed, difficulty: 'normal', assist: 'balanced', playerLockId: null,
    weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, smallSided,
  };
  return new ArcadeMatch(home, away, config);
}

/** The away side has the ball in midfield; the home side defends, attacking towards +x. */
function defending(tactics: Partial<Tactics> = {}, pressed = true) {
  const match = play(5, false, tactics);
  const owner = match.actors.find((a) => a.side === 'away' && a.player.positionGroup === 'MID')!;
  Object.assign(owner, { x: 60, y: 34, vx: 0, vy: 0, facingX: -1, facingY: 0, action: 'carry' });
  Object.assign(match.ball, { x: 60, y: 34, vx: 0, vy: 0, ownerId: owner.player.id, lastTouch: 'away' });
  const home = match.actors.filter((a) => a.side === 'home' && a.player.positionGroup !== 'GK');
  Object.assign(home.find((a) => a.player.positionGroup === 'ATT')!, { x: 60 + (pressed ? 1.5 : 12), y: 34 });
  if (!pressed) for (const actor of home) if (Math.hypot(actor.x - 60, actor.y - 34) < 9) actor.x = 40;
  const back = home.find((a) => a.player.positionGroup === 'DEF' && Math.abs(a.homeY - FIELD_WIDTH / 2) < 12)!;
  const intent = (actor: ArcadeActor, context = neutral) => tacticalIntent(actor, owner, match.ball, match.actors, match.home, 1, 0, 'normal', context);
  return { match, owner, home, back, intent };
}

/** A man of the home side with the ball, so many metres from goal and in the middle; everybody else but the keeper is far away. */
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

afterEach(() => applyPitch(FULL_PITCH));

describe('The keeper against a lone man', () => {
  it('meets a runner and anybody near far out and waits for one who stands or strolls further away', () => {
    applyPitch(FULL_PITCH);
    for (const depth of [18, 20, 24]) {
      expect(oneOnOneDepth(depth, 7)).toBeCloseTo(Math.min(9, depth * T.keeper.oneOnOneDepth), 9);
      expect(oneOnOneDepth(depth, 0)).toBeCloseTo(T.keeper.waitDepth, 9);
      expect(oneOnOneDepth(depth, 2)).toBeCloseTo(T.keeper.waitDepth, 9);
      expect(oneOnOneDepth(depth, 4.2)).toBeGreaterThan(T.keeper.waitDepth + 1);
    }
    expect(oneOnOneDepth(12, 0)).toBeCloseTo(oneOnOneDepth(12, 7), 9);
    // No jump on the way in: a step of 10 cm never moves him by more than half a metre.
    for (let depth = 10; depth < 25; depth += 0.1) expect(Math.abs(oneOnOneDepth(depth, 0) - oneOnOneDepth(depth + 0.1, 0))).toBeLessThan(0.5);
  });

  it('comes out less to anybody he is not alone against, whatever the pace', () => {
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
});

describe('The keeper at a penalty', () => {
  it('stays in the middle about a third of the time in a shoot-out and dives evenly otherwise', () => {
    const rng = new Rng(9), count = { '-1': 0, 0: 0, 1: 0 };
    for (let i = 0; i < 6000; i++) count[aiKeeperDive(rng)]++;
    expect(count[0] / 6000).toBeGreaterThan(T.keeper.penaltyStay - 0.03);
    expect(count[0] / 6000).toBeLessThan(T.keeper.penaltyStay + 0.03);
    expect(Math.abs(count[1] - count['-1']) / 6000).toBeLessThan(0.04);
  });

  it('does so just as often in a match', () => {
    let stays = 0;
    for (let seed = 1; seed <= 240; seed++) {
      const match = play(seed);
      (match as unknown as { keeperGuessesPenalty(side: string): void }).keeperGuessesPenalty('away');
      const keeper = match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'GK')!;
      if (Math.abs((keeper.actionTarget?.y ?? FIELD_WIDTH / 2) - FIELD_WIDTH / 2) < 0.8) stays++;
    }
    expect(stays / 240).toBeGreaterThan(0.24);
    expect(stays / 240).toBeLessThan(0.42);
  });
});

describe('Five a side', () => {
  it('sees a small goal from near like a full one from further away and leaves the full pitch as it was', () => {
    applyPitch(FULL_PITCH);
    const full = shotXg(11, 0, 70, 0);
    applyPitch(SMALL_PITCH);
    expect(shotXg(11, 0, 70, 0)).toBeLessThan(full * 0.6);
    expect(shotXg(11 * SMALL_PITCH.goalWidth / FULL_PITCH.goalWidth, 0, 70, 0)).toBeCloseTo(full, 9);
  });

  it('plays past a man who stands beside the line of the pass', () => {
    const from = { x: 10, y: 14, side: 'home' as const }, to = { x: 20, y: 14 };
    const other = { active: true, side: 'away', x: 15, y: 15.6 } as ArcadeActor;
    applyPitch(FULL_PITCH);
    expect(passLanePressure(from, to, [other])).toBe(1);
    applyPitch(SMALL_PITCH);
    expect(passLanePressure(from, to, [other])).toBe(0);
  });

  it('picks the strike for the distance the cage has, not the one of a full pitch', () => {
    const match = play(3, true), shooter = match.actors.find((a) => a.side === 'home' && a.player.positionGroup !== 'GK')!;
    match.actors.forEach((a) => { if (a !== shooter && a.player.positionGroup !== 'GK') Object.assign(a, { x: FIELD_LENGTH / 2, y: 2 }); });
    match.stat = () => 80;
    const goalX = match.attackDirection('home') > 0 ? FIELD_LENGTH : 0;
    Object.assign(shooter, { x: Math.abs(goalX - 9), y: FIELD_WIDTH / 2 });
    expect(planShot(match, shooter, 9).kind).toBe('finesse');
    expect(planShot(match, shooter, 5).kind).toBe('placed');
  });

  it('asks for as much room for a one-two as the pitch is big', () => {
    const asked = (small: boolean, share: number) => {
      const match = play(3, small), direction = match.attackDirection('home');
      (match as unknown as { rng: { bool: () => boolean } }).rng.bool = () => true;
      const [actor, mate] = match.actors.filter((a) => a.side === 'home' && a.player.positionGroup !== 'GK');
      for (const other of match.actors) if (other.side === 'away') Object.assign(other, { x: FIELD_LENGTH / 2 - direction * FIELD_LENGTH * 0.4, y: 1 });
      const scale = FIELD_LENGTH / 105;
      Object.assign(actor, { x: FIELD_LENGTH / 2, y: FIELD_WIDTH / 2 });
      Object.assign(mate, { x: FIELD_LENGTH / 2 + direction * share * scale, y: FIELD_WIDTH / 2 });
      return wantsOneTwo(match, actor, mate, 1.5);
    };
    for (const small of [false, true]) { expect(asked(small, 14)).toBe(true); expect(asked(small, 26)).toBe(false); }
  });

  it('sees a keeper who is off his line for the size of the cage', () => {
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

  it('sends one man to the ball in the cage and keeps the second between it and the goal, for both sides alike', () => {
    const shape = (small: boolean, side: 'home' | 'away', away: number, aside: number, owned = true) => {
      const match = play(5, small), direction = match.attackDirection(side), middle = FIELD_WIDTH / 2, goalX = direction > 0 ? 0 : FIELD_LENGTH;
      const owner = match.actors.find((a) => a.side !== side && a.player.positionGroup === 'ATT')!, spot = { x: goalX + direction * away, y: middle + aside };
      Object.assign(owner, spot, { vx: 0, vy: 0, facingX: -direction, facingY: 0 });
      Object.assign(match.ball, spot, { vx: 0, vy: 0, ownerId: owned ? owner.player.id : null, lastTouch: owner.side });
      const men = match.actors.filter((a) => a.side === side && a.player.positionGroup !== 'GK').sort((a, b) => Math.hypot(a.x - spot.x, a.y - spot.y) - Math.hypot(b.x - spot.x, b.y - spot.y));
      return men.map((man) => {
        const to = tacticalIntent(man, owned ? owner : undefined, match.ball, match.actors, match.teamOf(side), direction, 0, 'normal', neutral), depth = Math.abs(to.x - goalX);
        // How far he stands beside the straight way from the ball to the middle of the goal.
        return { depth, beside: Math.abs(to.y - (middle + aside * depth / away)) };
      });
    };
    for (const side of ['home', 'away'] as const) for (const owned of [true, false]) for (const [away, aside] of [[4, 6], [9, -3], [18, 8]]) {
      const [first, second] = shape(true, side, away, aside, owned);
      expect(Math.abs(first.depth - away)).toBeLessThan(0.5);
      // Without the rule he would come along as far as a metre and a half behind the first.
      expect(second.depth).toBeLessThanOrEqual(away - 2.5);
      expect(second.beside).toBeLessThan(3);
    }
    // On a full pitch the second man still goes for a loose ball as well.
    expect(shape(false, 'home', 30, 8, false)[1].beside + Math.abs(shape(false, 'home', 30, 8, false)[1].depth - 30)).toBeLessThan(6);
  });

  it('lets nobody in the cage cut out a pass that is already past him, whichever side played it', () => {
    /** One moment of a pass: does the man who stands `ahead` metres before the ball (negative: behind it) try to cut it out? */
    const tries = (small: boolean, side: 'home' | 'away', ahead: number) => {
      const match = play(5, small), passer = match.actors.find((a) => a.side === side && a.player.positionGroup === 'MID')!;
      const man = match.actors.find((a) => a.side !== side && a.player.positionGroup === 'DEF')!, x = FIELD_LENGTH / 2, y = FIELD_WIDTH / 2;
      match.actors.forEach((a, i) => Object.assign(a, { x: 2 + i, y: 1, vx: 0, vy: 0 }));
      Object.assign(man, { x: x + ahead, y: y + 0.2, facingX: -1, facingY: 0 });
      Object.assign(match.ball, { x, y, z: 0.11, vx: 9, vy: 0, ownerId: null, lastTouch: side, lastTouchPlayerId: passer.player.id, controlledTouch: 1 });
      match.lastPasser = { id: passer.player.id, side, at: match.elapsed };
      match.football.interceptTried = [];
      tryBallControl(match, EMPTY_MATCH_COMMAND);
      return match.ball.ownerId === man.player.id || match.football.interceptTried.includes(man.player.id);
    };
    for (const side of ['home', 'away'] as const) {
      expect(tries(true, side, 0.4)).toBe(true);
      expect(tries(true, side, -0.4)).toBe(false);
      expect(tries(false, side, -0.4)).toBe(true);
    }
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

  it('lets the AI finish a pass first time', () => {
    let first = 0;
    for (let seed = 1; seed <= 6 && !first; seed++) {
      const match = play(seed, true);
      for (let tick = 0; tick < 60 * 360 && !match.finished && !first; tick++) {
        if (match.phase === 'halftime') match.resumeSecondHalf();
        if (match.phase === 'goalReplay') match.endReplay();
        match.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
        if (match.football.pendingKick?.type === 'first-time') first++;
      }
    }
    expect(first).toBeGreaterThan(0);
  }, 60_000);
});

describe('The offside trap', () => {
  it('steps up while the carrier is under pressure and holds back when he has time to look up', () => {
    const up = (trap: boolean, pressed: boolean) => { const { back, intent } = defending({ offsideTrap: trap }, pressed); return intent(back).x; };
    const pressed = up(true, true) - up(false, true), free = up(true, false) - up(false, false);
    expect(pressed).toBeGreaterThan(3);
    expect(free).toBeCloseTo(0, 6);
    // It never runs up to the ball any more: there is always room behind the midfield.
    expect(up(true, true)).toBeLessThan(60 - 8 - 5);
  });

  it('is caught standing by a ball to a man who is level with it', () => {
    for (const trap of [true, false]) {
      const { match, owner, home } = defending({ offsideTrap: trap });
      const backs = home.filter((a) => a.player.positionGroup === 'DEF'), runner = match.actors.find((a) => a.side === 'away' && a.player.positionGroup === 'ATT')!;
      for (const back of backs) Object.assign(back, { x: 40, vx: 0, vy: 0 });
      Object.assign(runner, { x: 41, y: 20 });
      match.rule.phase = 'playing';
      Object.assign(match.ball, { ownerId: null, lastTouch: 'away', lastTouchPlayerId: owner.player.id, x: 52, y: 30, vx: -20, vy: -6 });
      match.lastPasser = { id: owner.player.id, side: 'away', at: match.elapsed };
      match.intendedReceiverId = runner.player.id;
      const back = backs.find((a) => Math.abs(a.homeY - FIELD_WIDTH / 2) < 12)!;
      match.chooseAiIntent(back);
      expect(Math.hypot(back.intentX - back.x, back.intentY - back.y) < 1e-9).toBe(trap);
      // A ball to a man well in front of the line is no reason to stop.
      runner.x = 55;
      (match as unknown as { tick: number }).tick++;
      match.chooseAiIntent(back);
      expect(Math.hypot(back.intentX - back.x, back.intentY - back.y)).toBeGreaterThan(0.1);
      runner.x = 41;
      // Nobody can be offside straight from these, so there is nothing to appeal for.
      for (const phase of ['goalKick', 'throwIn', 'corner', 'freeKick'] as const) {
        match.football.restartRelease = { phase, side: 'away', takerId: owner.player.id, indirect: false };
        (match as unknown as { tick: number }).tick++;
        match.chooseAiIntent(back);
        expect(Math.hypot(back.intentX - back.x, back.intentY - back.y) < 1e-9).toBe(trap && phase === 'freeKick');
      }
      match.elapsed += T.trap.appeal + 0.1;
      (match as unknown as { tick: number }).tick += 40;
      match.chooseAiIntent(back);
      expect(Math.hypot(back.intentX - back.x, back.intentY - back.y)).toBeGreaterThan(0.1);
    }
  });
});

describe('Width and a clear lead', () => {
  it('keeps a narrow side close together with the ball, but its wide men go out to the wings without it', () => {
    const spread = (width: Tactics['width'], ours: boolean) => {
      const { match, home, owner } = defending({ width });
      const carrier = ours ? home.find((a) => a.player.positionGroup === 'MID')! : owner;
      Object.assign(match.ball, { x: 40, y: 34, ownerId: carrier.player.id, lastTouch: carrier.side }); Object.assign(carrier, { x: 40, y: 34 });
      const ys = home.filter((a) => a !== carrier && a.player.positionGroup === 'DEF').map((a) => tacticalIntent(a, carrier, match.ball, match.actors, match.home, 1, 0, 'easy', neutral).y);
      return Math.max(...ys) - Math.min(...ys);
    };
    expect(spread('narrow', true) / spread('balanced', true)).toBeCloseTo(T.narrow.ball, 1);
    expect(spread('narrow', false) / spread('balanced', false)).toBeCloseTo(T.narrow.block, 1);
  });

  it('takes the foot off the gas three goals ahead, long before the end', () => {
    const { home, back, intent } = defending();
    const pressers = (scoreDiff: number) => home.filter((a) => ['press', 'support-press'].includes(intent(a, { ...neutral, scoreDiff }).action)).length;
    expect(pressers(3)).toBeLessThan(pressers(2));
    expect(pressers(2)).toBe(pressers(0));
    expect(intent(back, { ...neutral, scoreDiff: 3 }).x).toBeLessThan(intent(back).x - 2);
  });
});
