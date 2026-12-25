import { ACTION_CONTACT_TICKS } from './core/football/action-timing';
import { BALL_RADIUS } from './core/football/ball-physics';
import { ArcadeActor } from './core/football/match-types';
import { createPracticeTeams } from './core/football/practice';
import { MATCH_TUNING as T } from './core/football/tuning';
import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand, TackleOutcome } from './models/match.model';

interface Duel { gap?: number; across?: number; ballAhead?: number; carrierFacing?: number; carrierVx?: number; carrierVy?: number; defenderVx?: number; defending?: number; dribbling?: number; seed?: number }

/** The home defender at x = 40 looks at a carrier `gap` metres ahead; `carrierFacing` is 1 when he runs away and -1 when he comes at him. */
function duel(options: Duel = {}) {
  const { gap = 1.3, across = 0, ballAhead = 0.55, carrierFacing = -1, carrierVx = 0, carrierVy = 0, defenderVx = 0, defending = 75, dribbling = 65, seed = 5 } = options;
  const { home, away } = createPracticeTeams();
  const match = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed, assist: 'balanced', halfMinutes: 3, difficulty: 'normal', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', effects: false, camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as never);
  match.rule = { ...match.rule, phase: 'playing', restartSide: null, elapsed: 0 };
  match.tick = 100;
  const defender = match.actors.find((a) => a.side === 'home' && a.player.positionGroup === 'DEF')!;
  const carrier = match.actors.find((a) => a.side === 'away' && a.player.positionGroup === 'ATT')!;
  for (const actor of match.actors) actor.active = actor === defender || actor === carrier;
  Object.assign(defender, { x: 40, y: 34, vx: defenderVx, vy: 0, facingX: 1, facingY: 0, tackleCooldown: 0 });
  Object.assign(carrier, { x: 40 + gap, y: 34 + across, vx: carrierVx, vy: carrierVy, facingX: carrierFacing, facingY: 0 });
  Object.assign(match.ball, { x: carrier.x + carrierFacing * ballAhead, y: 34 + across, z: BALL_RADIUS, vx: 0, vy: 0, vz: 0, ownerId: carrier.player.id, lastTouch: 'away', lastTouchPlayerId: carrier.player.id });
  match.selectedPlayerId = defender.player.id;
  const stat = (actor: ArcadeActor, key: 'defending' | 'dribbling', value: number) => { actor.attrs = { ...actor.attrs!, [key]: value }; };
  stat(defender, 'defending', defending); stat(carrier, 'dribbling', dribbling);
  return { match, defender, carrier };
}

/** Lets the foot arrive without moving anybody: only the contact itself is under test. */
function land({ match }: ReturnType<typeof duel>, sliding: boolean): TackleOutcome | undefined {
  match.tick += ACTION_CONTACT_TICKS[sliding ? 'slide' : 'standing-tackle']!;
  match.processTackles();
  return match.football.lastTackle?.outcome;
}

function go(options: Duel = {}, sliding = false) {
  const scene = duel(options);
  scene.match.attemptTackle(scene.defender, sliding);
  return { ...scene, outcome: land(scene, sliding) };
}

describe('Tackle timing', () => {
  it('leaves the ball with the carrier until the foot arrives', () => {
    const scene = duel({ gap: 1.1 });
    scene.match.attemptTackle(scene.defender, false);
    expect(scene.defender.action).toBe('standing-tackle');
    expect(scene.match.ball.ownerId).toBe(scene.carrier.player.id);
    scene.match.tick += ACTION_CONTACT_TICKS['standing-tackle']! - 1;
    scene.match.processTackles();
    expect(scene.match.ball.ownerId).toBe(scene.carrier.player.id);
    scene.match.tick++;
    scene.match.processTackles();
    expect(scene.match.ball.ownerId).not.toBe(scene.carrier.player.id);
  });

  it('gives the same result for the same situation whatever the dice say', () => {
    for (const options of [{}, { gap: 1.7 }, { defending: 50, dribbling: 80 }, { carrierFacing: 1, defenderVx: 6 }] as Duel[]) {
      const outcomes = new Set([1, 2, 3, 4, 5, 6].map((seed) => go({ ...options, seed }).outcome));
      expect(outcomes.size).toBe(1);
    }
  });

  it('separates won, poked, blocked and missed by the quality of the defender against the carrier', () => {
    const won = go({ gap: 1.1, defending: 90, dribbling: 50 });
    expect(won.outcome).toBe('won');
    expect(won.match.ball.ownerId).toBe(won.defender.player.id);
    const order: TackleOutcome[] = ['missed', 'blocked', 'poked', 'won'];
    let previous = 0;
    const seen = new Set<TackleOutcome>();
    for (let defending = 5; defending <= 95; defending += 5) {
      const { outcome, match } = go({ gap: 1.45, defending, dribbling: 78 });
      seen.add(outcome!);
      expect(order.indexOf(outcome!)).toBeGreaterThanOrEqual(previous);
      previous = order.indexOf(outcome!);
      if (outcome === 'poked' || outcome === 'blocked') {
        expect(match.ball.ownerId).toBeNull();
        expect(Math.hypot(match.ball.vx, match.ball.vy)).toBeGreaterThan(2);
      }
    }
    expect([...seen]).toEqual(expect.arrayContaining(['missed', 'blocked', 'poked']));
  });

  it('puts a poked or blocked ball out of the reach of the man who had it, and beside his legs', () => {
    const seen = new Set<TackleOutcome>();
    for (let defending = 5; defending <= 95; defending += 5) {
      const { outcome, match, carrier } = go({ gap: 1.45, defending, dribbling: 78 });
      if (outcome !== 'poked' && outcome !== 'blocked') continue;
      seen.add(outcome);
      expect(match.ball.x).toBeLessThan(carrier.x);
      if (outcome === 'poked') expect(Math.abs(match.ball.vy)).toBeGreaterThan(Math.abs(match.ball.vx) * 2);
      for (let i = 0; i < T.tackle.lostTicks - 1; i++) {
        match.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
        expect(match.ball.ownerId).not.toBe(carrier.player.id);
      }
    }
    expect([...seen].sort()).toEqual(['blocked', 'poked']);
  });

  it('counts as won only when somebody else gets the ball', () => {
    const poke = () => {
      let defending = 5;
      while (go({ gap: 1.45, defending, dribbling: 78 }).outcome !== 'poked') defending++;
      return go({ gap: 1.45, defending, dribbling: 78 });
    };
    for (const back of [true, false]) {
      const { match, defender, carrier } = poke(), rating = match.ratings[carrier.player.id];
      expect(match.homeStats.tacklesWon).toBe(0);
      match.ball.ownerId = (back ? carrier : defender).player.id;
      match.processTackles();
      match.processTackles();
      expect(match.homeStats.tacklesWon).toBe(back ? 0 : 1);
      expect(match.ratings[carrier.player.id] === rating).toBe(back);
    }
  });

  it('falls short when started too early, and costs the defender time', () => {
    const early = go({ gap: 2.05, ballAhead: 0.2 });
    expect(early.outcome).toBe('missed');
    expect(early.match.football.recoveryUntil![early.defender.player.id]).toBeGreaterThan(early.match.tick + 10);
  });

  it('is a foul when the man is hit before the ball', () => {
    // From behind at a run, the ball in front of the carrier.
    const behind = go({ gap: 1.1, carrierFacing: 1, defenderVx: 6 }, true);
    expect(behind.outcome).toBe('foul');
    expect(behind.match.homeStats.fouls).toBe(1);
    // Standing and at walking pace the shielding body just holds the leg off.
    const shielded = go({ gap: 1.1, carrierFacing: 1 });
    expect(shielded.outcome).toBe('missed');
    expect(shielded.match.homeStats.fouls).toBe(0);
  });

  it('can be dodged by a skill inside the wind-up, even with the defender right on top', () => {
    const scene = duel({ gap: 1.04, defending: 95, dribbling: 50 });
    scene.match.attemptTackle(scene.defender, false);
    scene.match.performSkill(scene.carrier, 0, 1);
    expect(scene.carrier.action).toBe('ball-roll');
    expect(land(scene, false)).toBe('missed');
    expect(scene.match.homeStats.fouls).toBe(0);
    // Without a tackle on the way the same move this close loses the ball.
    const idle = duel({ gap: 1.04 });
    idle.match.performSkill(idle.carrier, 0, 1);
    expect(idle.carrier.action).toBe('skill-failed');
  });

  it('is beaten by a cut the defender did not expect', () => {
    const straight = duel({ gap: 1.5, defending: 70, dribbling: 60 }), cut = duel({ gap: 1.5, defending: 70, dribbling: 60 });
    for (const scene of [straight, cut]) scene.match.attemptTackle(scene.defender, false);
    Object.assign(cut.match.ball, { y: cut.match.ball.y + 0.7 }); Object.assign(cut.carrier, { y: cut.carrier.y + 0.7 });
    expect(land(straight, false)).not.toBe('missed');
    expect(land(cut, false)).toBe('missed');
  });

  it('touches the ball with the foot on its side', () => {
    const left = go({ gap: 1.2, across: -0.35, defending: 90 }), right = go({ gap: 1.2, across: 0.35, defending: 90 });
    expect(left.defender.contact?.foot).toBe('left');
    expect(right.defender.contact?.foot).toBe('right');
  });

  it('survives saving and loading in the middle of the wind-up', () => {
    const scene = duel({ gap: 1.1 });
    const press: MatchCommand = { ...EMPTY_MATCH_COMMAND, shoot: true };
    scene.match.step(MATCH_TICK, press);
    expect(scene.match.football.pendingTackles).toHaveLength(1);
    const copy = duel({ gap: 1.1 }).match;
    copy.restore(JSON.parse(JSON.stringify(scene.match.checkpoint())));
    for (let i = 0; i < 40; i++) { scene.match.step(MATCH_TICK, EMPTY_MATCH_COMMAND); copy.step(MATCH_TICK, EMPTY_MATCH_COMMAND); }
    expect(scene.match.football.lastTackle).toBeDefined();
    expect(copy.football.lastTackle).toEqual(scene.match.football.lastTackle);
    expect(copy.stateHash()).toBe(scene.match.stateHash());
  });
});
