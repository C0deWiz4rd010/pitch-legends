import { ArcadeMatch, FIELD_LENGTH, FIELD_WIDTH, GOAL_WIDTH, MATCH_TICK } from './core/services/arcade-match';
import { PassKind, chargeForPass, choosePass, passReach, passSpeed, playedReach } from './core/football/actions/pass';
import { STEEPEST_SHOT, shotLaunch, shotPlan, shotValue } from './core/football/actions/shot';
import { BALL_RADIUS } from './core/football/ball-physics';
import { eventImpact, impactOf, impactShake } from './core/football/impact';
import { ArcadeActor } from './core/football/match-types';
import { createPracticeTeams } from './core/football/practice';
import { firstTimeError, strikeSetup } from './core/football/strike';
import { MATCH_TUNING as T } from './core/football/tuning';
import { AssistPreset, EMPTY_MATCH_COMMAND, MatchCommand } from './models/match.model';

type Place = { side: 'home' | 'away'; index: number; x: number; y: number };

/** Outfield players on an empty pitch; the home side attacks to the right and its first man is the player's. */
function stage(places: Place[], options: { assist?: AssistPreset; mode?: 'human' | 'auto'; seed?: number } = {}) {
  const { home, away } = createPracticeTeams();
  const match = new ArcadeMatch(home, away, { mode: 'play', controllerMode: options.mode ?? 'human', seed: options.seed ?? 515, fixtureId: 'passing', controlledTeamId: home.id,
    halfMinutes: 3, difficulty: 'normal', assist: options.assist ?? 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard',
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  match.rule = { ...match.rule, phase: 'playing', restartSide: null };
  match.phase = 'firstHalf';
  match.tick = 100;
  const placed = places.map(({ side, index, x, y }) => {
    const actor = match.actors.filter((candidate) => candidate.side === side && candidate.player.positionGroup !== 'GK')[index];
    Object.assign(actor, { x, y, vx: 0, vy: 0, facingX: 1, facingY: 0, intentX: x, intentY: y, decisionCooldown: 1000, stamina: 100 });
    return actor;
  });
  for (const actor of match.actors) actor.active = placed.includes(actor);
  match.selectedPlayerId = placed[0].player.id;
  Object.assign(match.ball, { ownerId: null, x: 50, y: 60, z: BALL_RADIUS, vx: 0, vy: 0, vz: 0, controlledTouch: 1, lastTouchPlayerId: null });
  return { match, placed };
}
function give(match: ArcadeMatch, actor: ArcadeActor, ahead = 0.5, side = 0.2) {
  Object.assign(match.ball, { x: actor.x + ahead * actor.facingX - side * actor.facingY, y: actor.y + ahead * actor.facingY + side * actor.facingX, z: BALL_RADIUS,
    vx: 0, vy: 0, vz: 0, ownerId: actor.player.id, lastTouch: actor.side, lastTouchPlayerId: actor.player.id, controlledTouch: 0 });
}
function tick(match: ArcadeMatch, command: Partial<MatchCommand> = {}, count = 1) {
  for (let i = 0; i < count; i++) match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...command });
}

describe('The receiver shown is the receiver played', () => {
  const mates: Place[] = [{ side: 'home', index: 0, x: 40, y: 34 }, { side: 'home', index: 1, x: 52, y: 30 }, { side: 'home', index: 2, x: 56, y: 38 }, { side: 'home', index: 3, x: 66, y: 33 }, { side: 'away', index: 0, x: 50, y: 40 }];

  it.each(['pass', 'through', 'lob'] as const)('for a %s of every charge and direction, sharp or not', (button) => {
    for (const assist of ['assisted', 'balanced'] as const) for (const ticks of [3, 15, 30, 48]) for (const aimY of [-0.4, 0, 0.35]) for (const modifier of [false, true]) {
      const { match, placed } = stage(mates, { assist });
      give(match, placed[0]);
      const command = { [button]: true, aimX: 1, aimY, modifier };
      tick(match, command, ticks);
      const shown = match.passPreview();
      expect(shown?.charging).toBe(true);
      tick(match, { aimX: 1, aimY }, 6);
      expect(match.ball.ownerId).toBeNull();
      expect(match.intendedReceiverId).toBe(shown!.actor.player.id);
    }
  });

  it('shows the man a tap would find while the player only aims, more faintly', () => {
    const { match, placed } = stage(mates);
    give(match, placed[0]);
    tick(match, { aimX: 1, aimY: -0.35 });
    const shown = match.passPreview()!;
    expect(shown.charging).toBe(false);
    expect(shown.actor).toBe(placed[1]);
  });

  it('shows nothing in manual assistance, while shooting and once the ball is struck', () => {
    const manual = stage(mates, { assist: 'manual' });
    give(manual.match, manual.placed[0]);
    tick(manual.match, { pass: true, aimX: 1 }, 10);
    expect(manual.match.passPreview()).toBeNull();
    expect(manual.match.shotCone()).toBeNull();
    const { match, placed } = stage(mates);
    give(match, placed[0]);
    tick(match, { shoot: true, aimX: 1 }, 10);
    expect(match.passPreview()).toBeNull();
    const passing = stage(mates);
    give(passing.match, passing.placed[0]);
    tick(passing.match, { pass: true, aimX: 1 }, 10);
    tick(passing.match, { aimX: 1 });
    expect(passing.match.football.pendingKick).toBeTruthy();
    expect(passing.match.passPreview()).toBeNull();
  });

  it('does not flicker between two equal team-mates when the stick trembles', () => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 40, y: 34 }, { side: 'home', index: 1, x: 54, y: 30.5 }, { side: 'home', index: 2, x: 54, y: 37.9 }]);
    give(match, placed[0], 0.5, 0);
    let changes = 0, last = '';
    for (let i = 0; i < 40; i++) {
      tick(match, { pass: true, aimX: 1, aimY: 0.005 * (i % 2 ? 1 : -1) });
      const id = match.passPreview()!.actor.player.id;
      if (last && id !== last) changes++;
      last = id;
    }
    expect(changes).toBe(0);
    // A clear change of direction still changes the man.
    tick(match, { pass: true, aimX: 1, aimY: last === placed[1].player.id ? 0.3 : -0.3 }, 2);
    expect(match.passPreview()!.actor.player.id).not.toBe(last);
  });

  it('plays to the shown man when the stick springs back in the tick of the release', () => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 40, y: 34 }, { side: 'home', index: 1, x: 44, y: 22 }, { side: 'home', index: 2, x: 52, y: 34 }]);
    give(match, placed[0]);
    tick(match, { pass: true, aimX: 0.2, aimY: -0.98 }, 8);
    expect(match.passPreview()!.actor).toBe(placed[1]);
    tick(match, {}, 5);
    expect(match.intendedReceiverId).toBe(placed[1].player.id);
  });

  it('only reads: asking for it changes neither the state nor the dice', () => {
    const { match, placed } = stage(mates);
    give(match, placed[0]);
    tick(match, { through: true, aimX: 1 }, 20);
    const before = match.stateHash();
    match.passPreview(); match.shotCone(); match.aimPreview();
    expect(match.stateHash()).toBe(before);
    const other = stage(mates);
    expect(other.match.restore(match.checkpoint())).toBe(true);
    tick(match, { aimX: 1 }, 30); tick(other.match, { aimX: 1 }, 30);
    expect(other.match.stateHash()).toBe(match.stateHash());
  });
});

describe('The receiver stays the same man', () => {
  it('when his team-mates run and the stick trembles', () => {
    for (const seed of [1, 2, 3, 4]) {
      const { match, placed } = stage([{ side: 'home', index: 0, x: 40, y: 34 }, { side: 'home', index: 1, x: 54, y: 30 }, { side: 'home', index: 2, x: 55, y: 38 }, { side: 'home', index: 3, x: 62, y: 35 }, { side: 'away', index: 0, x: 48, y: 33 }], { seed });
      give(match, placed[0]);
      let noise = seed, previous = '';
      const seen: string[] = [];
      for (let i = 0; i < 90; i++) {
        noise = noise * 16807 % 2147483647;
        placed.slice(1, 4).forEach((mate, index) => { mate.intentX = mate.x + 6; mate.intentY = mate.y + Math.sin(i / 9 + index * 2) * 5; });
        tick(match, { pass: true, aimX: 1, aimY: (noise / 2147483647 - 0.5) * 0.06 });
        const shown = match.passPreview()?.actor.player.id ?? '';
        if (shown !== previous) seen.push(shown);
        previous = shown;
      }
      // Never back to somebody who had already been given up.
      expect(new Set(seen).size).toBe(seen.length);
      tick(match, { aimX: 1 }, 6);
      expect(match.intendedReceiverId).toBe(previous);
    }
  });

  it('in whole matches, where he hardly ever jumps away and back within half a second', () => {
    // One match alone says little: in some it never happens, in others four times. Six of them still swing between 5 and 13 a minute, so it takes eighteen.
    let back = 0, lost = 0, aimed = 0;
    for (let seed = 77; seed < 95; seed++) {
      const { home, away } = createPracticeTeams();
      const match = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed, fixtureId: 'steady', controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal',
        assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'gamepad', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
      const changes: { tick: number; from: string }[] = [];
      let previous = '', carrier = '';
      for (let i = 0; i < 9000 && !match.finished; i++) {
        if (match.phase === 'halftime') match.resumeSecondHalf();
        if (match.phase === 'goalReplay') match.endReplay();
        const mine = match.ball.ownerId === match.selectedPlayerId, playing = match.rule.phase === 'playing';
        tick(match, playing && mine ? { moveX: 0.6, aimX: 1, aimY: Math.sin(i / 400) * 0.6, pass: i % 150 > 110 } : { pass: i % 60 < 10, aimX: 1 });
        const shown = match.passPreview()?.actor.player.id ?? '';
        if (carrier !== match.selectedPlayerId || !mine) { changes.length = 0; carrier = match.selectedPlayerId ?? ''; } else if (shown !== previous) {
          // Between two men it must not flicker, and nobody may drop out at the edge of reach and come back.
          if (changes.some((change) => change.from === shown && i - change.tick <= 30)) { if (shown && previous) back++; else lost++; }
          changes.push({ tick: i, from: previous });
        }
        if (mine && shown) aimed++;
        previous = shown;
      }
    }
    expect(aimed).toBeGreaterThan(1800 * 3);
    expect(back).toBeLessThanOrEqual(1 * 3);
    // Per minute with a man shown: 12.8 in the same six matches before everybody had the same first touch (8.7 in forty), and it must not get worse.
    expect(lost * 3600 / aimed).toBeLessThanOrEqual(12);
  }, 120_000);

  it('for a moment more when he slips out of reach by a little, but not when the ball cannot get to him', () => {
    const slip = (change: (mate: ArcadeActor, match: ArcadeMatch) => void) => {
      const { match, placed } = stage([{ side: 'home', index: 0, x: 20, y: 34 }, { side: 'home', index: 1, x: 65, y: 34 }]);
      give(match, placed[0]);
      tick(match, { pass: true, aimX: 1 }, 5);
      expect(match.passPreview()?.actor).toBe(placed[1]);
      let shown = 0;
      for (let i = 0; i < 40; i++) {
        change(placed[1], match);
        tick(match, { pass: true, aimX: 1 });
        if (match.passPreview()) shown++;
      }
      return shown;
    };
    const away = (metres: number) => slip((mate, match) => { Object.assign(mate, { x: match.ball.x + metres, y: match.ball.y, vx: 0, vy: 0 }); });
    const limit = 50 + T.pass.keepRange;
    expect(away(limit - 1)).toBe(40);
    expect(away(limit + 1)).toBe(T.pass.graceTicks);
    expect(away(limit + T.pass.graceRange + 1)).toBe(0);
    expect(slip((mate) => { mate.active = false; })).toBe(0);
  });

  it('and he gets the ball when the button is let go in that moment', () => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 20, y: 34 }, { side: 'home', index: 1, x: 65, y: 34 }]);
    give(match, placed[0]);
    tick(match, { pass: true, aimX: 1 }, 5);
    Object.assign(placed[1], { x: match.ball.x + 50 + T.pass.keepRange + 1, vx: 0, vy: 0 });
    tick(match, { pass: true, aimX: 1 });
    expect(match.football.passTarget?.lostTick).toBeDefined();
    tick(match, { aimX: 1 }, 6);
    expect(match.intendedReceiverId).toBe(placed[1].player.id);
  });
});

describe('Slowing down out of a sprint', () => {
  it.each([[{}], [{ moveX: 0.5 }], [{ moveX: 0.2 }]])('keeps the ball, so that he can set himself and shoot (%o)', (slow) => {
    for (const seed of [1, 2, 3]) {
      const { match, placed } = stage([{ side: 'home', index: 0, x: 60, y: 34 }], { seed });
      give(match, placed[0]);
      tick(match, { moveX: 1, sprint: true }, 60 + seed * 7);
      tick(match, { moveX: 1, sprint: true, shoot: true, aimX: 1 });
      const running = match.shotCone()!.stance;
      tick(match, { ...slow, shoot: true, aimX: 1 }, 32);
      expect(match.ball.ownerId).toBe(placed[0].player.id);
      expect(match.shotCone()!.stance).toBeLessThan(running - 0.15);
      tick(match, { aimX: 1 }, 26);
      expect(match.stats('home').shots).toBe(1);
    }
  });
});

describe('A pass asked for while the ball is on its way', () => {
  const served = (away: Place[] = []) => {
    // A forward with a good first touch.
    const { match, placed } = stage([{ side: 'home', index: 9, x: 55, y: 34 }, { side: 'home', index: 1, x: 30, y: 34 }, { side: 'home', index: 2, x: 70, y: 28 }, ...away]);
    match.football.selectionUntilTick = 9999;
    Object.assign(match.ball, { x: 46, y: 34, vx: 13, vy: 0, lastTouch: 'home', lastTouchPlayerId: placed[1].player.id });
    match.intendedReceiverId = placed[0].player.id;
    return { match, placed };
  };

  it('is played as soon as it arrives, to the man who was shown', () => {
    const { match, placed } = served();
    tick(match, { pass: true, aimX: 1, aimY: -0.35 }, 10);
    expect(match.passPreview()!.actor).toBe(placed[2]);
    let kicked = false;
    for (let i = 0; i < 90 && !kicked; i++) {
      tick(match, { aimX: 1, aimY: -0.35 });
      kicked = match.ball.lastTouchPlayerId === placed[0].player.id && !match.ball.ownerId && match.ball.vx > 5;
      if (!kicked && !match.football.pendingKick && !match.ball.ownerId) expect(match.passPreview()?.actor).toBe(placed[2]);
    }
    expect(kicked).toBe(true);
    expect(match.intendedReceiverId).toBe(placed[2].player.id);
  });

  it('is off when an opponent touches the ball or another button is pressed', () => {
    const touched = served([{ side: 'away', index: 0, x: 75, y: 60 }]);
    tick(touched.match, { pass: true, aimX: 1 }, 8);
    tick(touched.match);
    expect(touched.match.football.queuedAction).not.toBeNull();
    Object.assign(touched.match.ball, { lastTouch: 'away', lastTouchPlayerId: touched.placed[3].player.id });
    tick(touched.match);
    expect(touched.match.football.queuedAction).toBeNull();
    const { match } = served();
    tick(match, { pass: true, aimX: 1 }, 8);
    tick(match);
    tick(match, { shoot: true, aimX: 1 });
    expect(match.football.queuedAction).toBeNull();
  });

  it('is not promised a man while the ball is still too far away', () => {
    const { match } = served();
    match.ball.x = 30; match.ball.vx = 9;
    tick(match, { pass: true, aimX: 1 }, 5);
    expect(match.passPreview()).toBeNull();
  });
});

describe('Running alone at the defence', () => {
  it('full power is wild, most of all out of a sprint, and the cone says so', () => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 88, y: 34 }]);
    give(match, placed[0]);
    const width = (power: number, pace: number) => { placed[0].vx = pace; return shotPlan(match, placed[0], { power, aimX: 1, aimY: 0, finesse: false, low: false, chip: false, driven: false }).sigma; };
    expect(width(1, 0) / width(0.6, 0)).toBeCloseTo(1 + T.shot.fullForce, 1);
    expect(width(1, 8.5) / width(0.6, 8.5)).toBeGreaterThan(1.7);
    expect(width(0.7, 8.5) / width(0.6, 8.5)).toBeLessThan(1.1);
  });

  it('is met: the nearest men in front of him come at a sprint', () => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 50, y: 34 }, { side: 'away', index: 0, x: 68, y: 30 }, { side: 'away', index: 1, x: 72, y: 42 }, { side: 'away', index: 5, x: 47, y: 34 }]);
    give(match, placed[0]);
    for (const actor of placed.slice(1)) actor.decisionCooldown = 0;
    let fastest = 0;
    tick(match, { moveX: 1, sprint: true }, 30);
    for (let i = 0; i < 40; i++) { tick(match, { moveX: 1, sprint: true }); fastest = Math.max(fastest, Math.hypot(placed[1].vx, placed[1].vy)); }
    expect(fastest).toBeGreaterThan(match.maxSpeed(placed[1], false) * 1.05);
    expect(placed[1].action).toMatch(/press|tackle|slide/);
  });
});

describe('Power curves of the passes', () => {
  const kinds = Object.keys(T.pass.power) as PassKind[];
  const charges = Array.from({ length: 15 }, (_, index) => 0.3 + index * 0.05);

  it.each(kinds)('%s: more charge is always further and never slower, and a tap is far from a full charge', (kind) => {
    const reach = charges.map((power) => passReach(kind, power)), speed = charges.map((power, index) => passSpeed(kind, reach[index], power));
    for (let i = 1; i < charges.length; i++) {
      expect(reach[i]).toBeGreaterThan(reach[i - 1]);
      expect(speed[i]).toBeGreaterThanOrEqual(speed[i - 1]);
    }
    expect(reach.at(-1)! / reach[0]).toBeGreaterThan(2.5);
    expect(speed.at(-1)! / speed[0]).toBeGreaterThan(1.3);
    expect(reach[0]).toBeGreaterThan(6);
    expect(reach.at(-1)!).toBeLessThan(50);
  });

  it('keeps the kinds apart at the same charge', () => {
    for (const power of [0.3, 0.65, 1]) {
      const at = (kind: PassKind) => passSpeed(kind, passReach(kind, power), power);
      expect(at('sharp')).toBeGreaterThan(at('through'));
      expect(at('through')).toBeGreaterThan(at('ground'));
      expect(at('sharpThrough')).toBeGreaterThan(at('through'));
    }
  });

  it('helps a pass that is too soft, forgives a little too much and leaves the rest as it was hit', () => {
    const aid = T.pass.aid.balanced;
    expect(playedReach('ground', 20, 0.3, aid)).toBe(20);
    // Not without limit: a tap does not cross half the pitch.
    expect(playedReach('ground', 45, 0.3, aid)).toBeCloseTo(20, 5);
    const near = chargeForPass('ground', 12);
    expect(playedReach('ground', 12, near, aid)).toBe(12);
    expect(playedReach('ground', 12, 1, aid)).toBeCloseTo(30, 5);
    expect(playedReach('ground', 12, 1, T.pass.aid.manual)).toBeGreaterThan(playedReach('ground', 12, 1, T.pass.aid.assisted));
  });

  it('really runs past the man when it is overcharged, and says so before', () => {
    const at = (ticks: number) => {
      const { match, placed } = stage([{ side: 'home', index: 0, x: 40, y: 34 }, { side: 'home', index: 1, x: 50, y: 34 }]);
      give(match, placed[0], 0.5, 0);
      tick(match, { pass: true, aimX: 1 }, ticks);
      const over = match.passPreview()!.over;
      tick(match, { aimX: 1 }, 4);
      const speed = Math.hypot(match.ball.vx, match.ball.vy);
      placed[1].active = false;
      match.config.playerLockId = placed[0].player.id;
      tick(match, {}, 150);
      return { over, speed, x: match.ball.x };
    };
    const tap = at(3), full = at(48);
    expect(tap.over).toBe(0);
    expect(full.over).toBeGreaterThan(8);
    expect(full.speed).toBeGreaterThan(tap.speed * 1.4);
    expect(full.x).toBeGreaterThan(tap.x + 10);
  });

  it('carries a lob about as far as it was charged for', () => {
    for (const ticks of [3, 24, 48]) {
      const { match, placed } = stage([{ side: 'home', index: 0, x: 30, y: 34 }]);
      give(match, placed[0], 0.5, 0);
      tick(match, { lob: true, aimX: 1 }, ticks);
      const reach = passReach('lob', match.charge(match.actionHeld.lob, 0.8));
      tick(match, { aimX: 1 }, 5);
      let landed = 0;
      for (let i = 0; i < 300 && !landed; i++) { tick(match); if (match.ball.z <= BALL_RADIUS + 0.03 && i > 10) landed = match.ball.x; }
      expect(Math.abs(landed - 30.5 - reach)).toBeLessThan(reach * 0.25);
    }
  });
});

describe('The body decides the scatter of a shot', () => {
  const goal = { x: 105, y: 34 };
  const set = (patch: Partial<Record<'vx' | 'vy' | 'facingX' | 'facingY', number>>, ball: { ahead: number; side: number; z?: number; vz?: number }) => {
    const { placed } = stage([{ side: 'home', index: 0, x: 85, y: 34 }]);
    const actor = Object.assign(placed[0], patch);
    actor.player = { ...actor.player, foot: 'Right' };
    return strikeSetup(actor, { x: 85 + ball.ahead, y: 34 + ball.side, z: ball.z ?? BALL_RADIUS, vz: ball.vz ?? 0 }, goal.x, goal.y).total;
  };
  const ready = { ahead: 0.5, side: 0.25 };

  it('is narrowest for a man who stands, faces the goal and has the ball beside his standing foot', () => {
    const best = set({}, ready);
    expect(best).toBeLessThan(1);
    for (const [name, value] of Object.entries({
      sprint: set({ vx: 8.5 }, ready),
      sideways: set({ facingX: 0, facingY: 1 }, { ahead: 0.25, side: 0.25 }),
      weakSide: set({}, { ahead: 0.5, side: -0.35 }),
      underBody: set({}, { ahead: 0, side: 0.1 }),
      behind: set({}, { ahead: -0.4, side: 0.1 }),
      stretch: set({}, { ahead: 1.35, side: 0.2 }),
      bouncing: set({}, { ...ready, z: 0.6, vz: -3 }),
    })) expect([name, value > best * 1.15]).toEqual([name, true]);
  });

  it('gets narrower step by step as he slows down and turns in', () => {
    const pace = [8, 6, 4, 2, 0].map((vx) => set({ vx }, ready));
    const turn = [1.6, 1.2, 0.8, 0.4, 0].map((angle) => set({ facingX: Math.cos(angle), facingY: Math.sin(angle) }, ready));
    for (const row of [pace, turn]) for (let i = 1; i < row.length; i++) expect(row[i]).toBeLessThan(row[i - 1]);
  });

  it('is what the real shot scatters by: four in five land in the cone shown before', () => {
    for (const [name, patch, side] of [['set', { vx: 0 }, 0.25], ['hurried', { vx: 8, facingX: 0.5, facingY: 0.866 }, -0.3]] as const) {
      let inside = 0, on = 0, width = 0, chance = 0;
      const shots = 260;
      for (let i = 0; i < shots; i++) {
        const { match, placed } = stage([{ side: 'home', index: 0, x: 84, y: 30 }], { assist: 'assisted', seed: 3000 + i });
        Object.assign(placed[0], patch);
        give(match, placed[0], 0.5, side);
        match.actionHeld.shoot = 0.45;
        match.previousInput = { ...EMPTY_MATCH_COMMAND, shoot: true, aimX: 1, aimY: 0.3 };
        const cone = match.shotCone()!;
        width = cone.right - cone.left; chance = cone.onTarget;
        match.shoot(placed[0], match.charge(0.45, 0.9), 1, 0.3, false, false);
        for (let t = 0; t < 120 && match.ball.x < FIELD_LENGTH && match.homeScore === 0; t++) {
          const y = match.ball.y, x = match.ball.x, z = match.ball.z, { vx, vy, vz } = match.ball;
          tick(match);
          if (match.homeScore || match.rule.phase !== 'playing' || match.ball.x >= FIELD_LENGTH) {
            const at = y + vy * (cone.goalX - x) / vx, height = z + vz * (cone.goalX - x) / vx;
            if (at >= cone.left && at <= cone.right) inside++;
            if (Math.abs(at - FIELD_WIDTH / 2) < GOAL_WIDTH / 2 - BALL_RADIUS && height < 2.33) on++;
            break;
          }
        }
      }
      expect([name, inside / shots > 0.73 && inside / shots < 0.87]).toEqual([name, true]);
      expect([name, Math.abs(on / shots - chance) < 0.1]).toEqual([name, true]);
      expect(width).toBeGreaterThan(1);
    }
  }, 30_000);

  it('shows the whole way with full assistance and half of it with balanced', () => {
    const cone = (assist: AssistPreset) => {
      const { match, placed } = stage([{ side: 'home', index: 0, x: 84, y: 34 }], { assist });
      give(match, placed[0]);
      tick(match, { shoot: true, aimX: 1 }, 20);
      return match.shotCone();
    };
    expect(cone('assisted')!.share).toBe(1);
    expect(cone('balanced')!.share).toBe(0.5);
    expect(cone('manual')).toBeNull();
  });

  it('lets the player narrow it: braking and turning towards goal while he charges', () => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 82, y: 30 }]);
    Object.assign(placed[0], { vx: 0, vy: -7.5, facingX: 0, facingY: -1 });
    give(match, placed[0]);
    tick(match, { shoot: true, aimX: 1, moveY: -1, sprint: true }, 2);
    const running = match.shotCone()!;
    tick(match, { shoot: true, aimX: 1, moveX: 0.6, moveY: 0.1 }, 25);
    const set = match.shotCone()!;
    expect(set.stance).toBeLessThan(running.stance * 0.85);
    expect(set.right - set.left).toBeLessThan(running.right - running.left);
  });

  it('is weighed by the AI as well: the same place is worth less with the ball under the body', () => {
    const value = (ahead: number, vx: number) => {
      const { match, placed } = stage([{ side: 'home', index: 0, x: 88, y: 34 }], { mode: 'auto' });
      placed[0].vx = vx;
      give(match, placed[0], ahead);
      return shotValue(match, placed[0]);
    };
    expect(value(0.5, 0)).toBeGreaterThan(value(-0.3, 8) * 1.2);
  });

  it('leaves a dead ball alone: penalties are struck in peace', () => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 84, y: 34 }]);
    Object.assign(placed[0], { facingX: -1 });
    give(match, placed[0]);
    const open = shotPlan(match, placed[0], { power: 0.7, aimX: 1, aimY: 0 }).sigma;
    match.ambientFlags = 0x7fffffff;
    expect(shotPlan(match, placed[0], { power: 0.7, aimX: 1, aimY: 0 }).setup).toBeNull();
    expect(shotPlan(match, placed[0], { power: 0.7, aimX: 1, aimY: 0 }).sigma).toBeLessThan(open);
  });
});

describe('A skied shot', () => {
  it('leaves the foot no faster than it was struck, rises no more than a few metres and still goes over', () => {
    const { match, placed: [actor] } = stage([{ side: 'home', index: 0, x: 85, y: 34 }]);
    for (const gap of [5, 7, 12, 20]) {
      Object.assign(actor, { x: FIELD_LENGTH - gap, y: 34 });
      Object.assign(match.ball, { x: FIELD_LENGTH - gap + 0.4, y: 34, z: BALL_RADIUS });
      const ask = { power: 1, aimX: 1, aimY: 0 }, plan = shotPlan(match, actor, ask);
      const launch = (error: number) => shotLaunch(match, plan, ask, 34, error), over = launch(6), low = launch(-6);
      for (const shot of [over, low]) {
        expect(Math.hypot(shot.vx, shot.vy)).toBeLessThanOrEqual(plan.speed + 1e-9);
        expect(Math.abs(shot.vz)).toBeLessThanOrEqual(STEEPEST_SHOT);
      }
      const seconds = (gap - 0.1) / over.vx;
      expect(over.vz * seconds - 4.905 * seconds * seconds, `${gap} m`).toBeGreaterThan(2.44);
      // An ordinary one is left alone.
      expect(Math.hypot(launch(0).vx, launch(0).vy)).toBeCloseTo(plan.speed, 9);
    }
  });
});

describe('First-time finishes', () => {
  const served = (press: number, patch: Partial<MatchCommand> = {}, vx = 0) => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 90, y: 34 }, { side: 'home', index: 1, x: 88, y: 10 }]);
    placed[0].vx = vx;
    Object.assign(match.ball, { x: 89.7, y: 24, vx: 0.6, vy: 13, lastTouch: 'home', lastTouchPlayerId: placed[1].player.id });
    Object.assign(match, { lastPasser: { id: placed[1].player.id, side: 'home', at: match.elapsed }, intendedReceiverId: placed[0].player.id });
    let owned = 0;
    for (let i = 0; i < 80 && !match.activeShot && match.rule.phase === 'playing'; i++) {
      tick(match, { aimX: 1, moveX: vx ? 1 : 0, ...(i >= press - 6 && i < press ? { shoot: true, ...patch } : {}) });
      if (match.ball.ownerId === placed[0].player.id) owned++;
    }
    return { match, placed, owned };
  };

  it('hits the arriving ball without bringing it under control first', () => {
    const { match, placed, owned } = served(32);
    expect(match.activeShot?.shooterId).toBe(placed[0].player.id);
    expect(owned).toBe(0);
    expect(placed[0].action).toBe('low-shot');
    expect(match.ball.vx).toBeGreaterThan(15);
    expect(match.homeStats.passesCompleted).toBe(1);
  });

  it('forgets a press that came far too early', () => {
    const { match } = served(8);
    expect(match.activeShot).toBeNull();
  });

  it('scatters more for a fast ball, a clumsy striker and an early press', () => {
    expect(firstTimeError(20, 80)).toBeGreaterThan(firstTimeError(8, 80));
    expect(firstTimeError(16, 50)).toBeGreaterThan(firstTimeError(16, 90));
    expect(firstTimeError(12, 80, 24)).toBeGreaterThan(firstTimeError(12, 80, 10));
    expect(firstTimeError(5, 90)).toBeGreaterThan(1);
  });

  it('misses a ball that is out of reach at the moment of contact', () => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 90, y: 34 }]);
    Object.assign(match.ball, { x: 90.6, y: 34, vx: 0, vy: 0, ownerId: null });
    match.scheduleKick(placed[0], { type: 'first-time', power: 0.6, aimX: 1, aimY: 0, low: true }, 'low-shot');
    Object.assign(match.ball, { x: 93 });
    tick(match, {}, 8);
    expect(match.activeShot).toBeNull();
    expect(match.homeStats.shots).toBe(0);
  });

  it.each([['through', {}], ['lob', {}], ['pass', { modifier: true }]] as const)('plays a %s with one touch as well', (button, extra) => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 50, y: 34 }, { side: 'home', index: 1, x: 40, y: 34 }, { side: 'home', index: 2, x: 62, y: 30 }]);
    // He looks towards the pass, or it would be a hard ball to take at all.
    placed[0].facingX = -1;
    Object.assign(match.ball, { x: 43, y: 34.1, vx: 10, vy: 0, lastTouch: 'home', lastTouchPlayerId: placed[1].player.id });
    Object.assign(match, { lastPasser: { id: placed[1].player.id, side: 'home', at: match.elapsed }, intendedReceiverId: placed[0].player.id });
    match.config.playerLockId = placed[0].player.id;
    let owned = 0;
    for (let i = 0; i < 60 && match.passAttempts.home === 0; i++) {
      tick(match, { aimX: 1, aimY: -0.3, ...(i >= 34 && i < 40 ? { [button]: true, ...extra } : {}) });
      if (match.ball.ownerId === placed[0].player.id) owned++;
    }
    expect(match.passAttempts.home).toBe(1);
    expect(owned).toBe(0);
    expect(placed[0].contact?.directPass).toBe(true);
  });

  it('is a habit of the AI too, in front of goal', () => {
    let shots = 0;
    for (let seed = 0; seed < 30; seed++) {
      const { match, placed } = stage([{ side: 'home', index: 0, x: 94, y: 34 }, { side: 'home', index: 1, x: 88, y: 10 }], { mode: 'auto', seed });
      Object.assign(match.ball, { x: 93.7, y: 24, vx: 0.6, vy: 13, lastTouch: 'home', lastTouchPlayerId: placed[1].player.id });
      match.elapsed = seed * 0.37;
      Object.assign(match, { lastPasser: { id: placed[1].player.id, side: 'home', at: match.elapsed }, intendedReceiverId: placed[0].player.id });
      let owned = false;
      for (let i = 0; i < 70 && !match.activeShot; i++) { tick(match); owned ||= !!match.ball.ownerId; }
      if (match.activeShot && !owned) shots++;
    }
    expect(shots).toBeGreaterThan(4);
    expect(shots).toBeLessThan(28);
  });
});

describe('Deflections and rebounds', () => {
  /** A low shot along the pitch that passes a defender's middle at the given distance. */
  const shotPast = (offset: number, options: { seed?: number; speed?: number; y?: number; x?: number } = {}) => {
    const y = options.y ?? 34, x = options.x ?? 90;
    const { match, placed } = stage([{ side: 'home', index: 0, x: 80, y }, { side: 'away', index: 0, x, y: y + offset }], { mode: 'auto', seed: options.seed });
    // His reach is part of the geometry.
    placed[1].attrs!.defending = 70;
    Object.assign(match.ball, { x: x - 1.1, y, z: 0.3, vx: options.speed ?? 26, vy: 0, vz: 0, controlledTouch: 1, lastTouch: 'home', lastTouchPlayerId: placed[0].player.id });
    match.activeShot = { shooterId: placed[0].player.id, side: 'home', xG: 0.1, targetY: y, checkedKeeper: false, releasedTick: match.tick - 12, awaitingOnTarget: true };
    return { match, placed };
  };

  it('follows the geometry of the contact and not the dice', () => {
    const after = (offset: number, seed: number) => {
      const { match } = shotPast(offset, { seed });
      tick(match, {}, 4);
      return Math.atan2(match.ball.vy, match.ball.vx);
    };
    expect(after(0.6, 1)).toBe(after(0.6, 99));
    // Off the tip of the leg on one side it goes one way, on the other side the other way; full on it does not go through.
    expect(after(0.6, 1)).toBeLessThan(-0.2);
    expect(after(0.6, 1)).toBeGreaterThan(-1.6);
    expect(after(-0.6, 1)).toBeCloseTo(-after(0.6, 1), 6);
    const full = shotPast(0);
    tick(full.match, {}, 4);
    expect(full.match.ball.vx).toBeLessThan(0);
    expect(full.match.awayStats.blocks).toBe(1);
  });

  it('turns the ball less the thinner the contact is', () => {
    const angle = (offset: number) => { const { match } = shotPast(offset); tick(match, {}, 4); return Math.abs(Math.atan2(match.ball.vy, match.ball.vx)); };
    expect(angle(0.56)).toBeGreaterThan(angle(0.61));
    expect(angle(0.61)).toBeGreaterThan(angle(0.66));
    expect(angle(0.66)).toBeGreaterThan(0);
  });

  it('counts a shot that glances in as the goal of the shooter and announces it', () => {
    const { match, placed } = shotPast(0.63, { y: 36.6, x: 98 });
    tick(match, {}, 70);
    expect(match.homeScore).toBe(1);
    const goal = match.events.find((event) => event.type === 'goal')!;
    expect(goal.messageKey).toBe('match.goal.deflected');
    expect(goal.playerId).toBe(placed[0].player.id);
    expect(goal.params?.['by']).toBeTruthy();
    expect(match.contributions[placed[0].player.id].goals).toBe(1);
    expect(match.homeStats.shotsOnTarget).toBe(1);
    expect(match.events.some((event) => event.messageKey === 'match.deflected')).toBe(true);
  });

  it('stays an own goal when the shot was going wide', () => {
    const { match } = shotPast(0.62, { y: 38, x: 98 });
    Object.assign(match.ball, { vy: 0.4 });
    tick(match, {}, 70);
    expect(match.homeScore).toBe(1);
    expect(match.events.find((event) => event.type === 'goal')!.ownGoal).toBe(true);
  });

  it('sends the nearest attackers after the loose ball, never one who stood offside', () => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 84, y: 34 }, { side: 'home', index: 1, x: 88, y: 28 }, { side: 'home', index: 2, x: 98, y: 31 },
      { side: 'away', index: 0, x: 92, y: 45 }, { side: 'away', index: 1, x: 91, y: 20 }], { mode: 'auto' });
    give(match, placed[0]);
    match.shoot(placed[0], 0.7, 1, 0, false, true);
    expect(match.football.offsideCandidates).toEqual([placed[2].player.id]);
    match.activeShot = null;
    Object.assign(match.ball, { x: 96, y: 30, vx: -2, vy: 0, vz: 0, z: BALL_RADIUS, lastTouch: 'away', lastTouchPlayerId: 'keeper' });
    match.football.rebound = { side: 'home', untilTick: match.tick + 90 };
    for (const actor of placed) actor.decisionCooldown = 0;
    tick(match, {}, 2);
    expect(placed[1].action).toBe('press');
    expect(placed[2].action).not.toBe('press');
    const before = Math.hypot(placed[1].x - 96, placed[1].y - 30);
    tick(match, {}, 25);
    expect(Math.hypot(placed[1].x - match.ball.x, placed[1].y - match.ball.y)).toBeLessThan(before);
  });

  it('opens a rebound when the keeper pushes a shot away', () => {
    let seen = 0;
    for (let seed = 0; seed < 25 && !seen; seed++) {
      const { match, placed } = stage([{ side: 'home', index: 0, x: 86, y: 34 }], { mode: 'auto', seed });
      const keeper = match.actors.find((actor) => actor.side === 'away' && actor.player.positionGroup === 'GK')!;
      Object.assign(keeper, { active: true, x: 104, y: 34 });
      give(match, placed[0]);
      match.shoot(placed[0], 0.9, 1, 0.5, false, true);
      for (let i = 0; i < 50 && !match.football.rebound; i++) tick(match);
      if (match.football.rebound) { seen++; expect(match.football.rebound.side).toBe('home'); }
    }
    expect(seen).toBe(1);
  });
});

describe('A team-mate in the way of a shot', () => {
  const shotAt = (offside: boolean) => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 85, y: 34 }, { side: 'home', index: 1, x: 90, y: 34 }]);
    give(match, placed[0], 0.5, 0);
    match.ball.ownerId = null;
    Object.assign(match.ball, { x: 88, vx: 26, vy: 0, vz: 0.4, controlledTouch: 0.2, lastTouch: 'home', lastTouchPlayerId: placed[0].player.id });
    match.activeShot = { shooterId: placed[0].player.id, side: 'home', xG: 0.1, targetY: 34, checkedKeeper: false, releasedTick: match.tick, awaitingOnTarget: true };
    match.football.offsideCandidates = offside ? [placed[1].player.id] : [];
    tick(match, {}, 8);
    return match;
  };

  it('stops it like any body, without a block for the statistics', () => {
    const match = shotAt(false);
    expect(match.events.some((event) => event.messageKey === 'match.blockedOwn')).toBe(true);
    expect(match.stats('home').blocks ?? 0).toBe(0);
    expect(match.ball.vx).toBeLessThan(12);
  });

  it('is given offside when he stood there as it was struck', () => {
    const match = shotAt(true);
    expect(match.events.some((event) => event.messageKey === 'match.offside')).toBe(true);
    expect(match.rule).toMatchObject({ phase: 'freeKick', restartSide: 'away' });
  });
});

describe('Graded impact', () => {
  it('has three steps per kind, and only the hard ones move the camera', () => {
    expect([10, 18, 30].map((speed) => impactOf('pass', speed).step)).toEqual([1, 2, 3]);
    expect(impactShake(impactOf('pass', 30))).toBe(0);
    for (const kind of ['shot', 'block', 'save', 'post', 'goal'] as const) {
      const shakes = [5, 25, 36].map((speed) => impactShake(impactOf(kind, speed)));
      expect(shakes[2]).toBeGreaterThan(shakes[0]);
    }
    expect(impactShake(impactOf('goal', 30))).toBeGreaterThan(impactShake(impactOf('save', 30)));
  });

  it('knows which events were a hit', () => {
    expect(eventImpact({ type: 'goal' })).toBe('goal');
    expect(eventImpact({ type: 'commentary', messageKey: 'match.post' })).toBe('post');
    expect(eventImpact({ type: 'commentary', messageKey: 'match.deflected' })).toBe('block');
    expect(eventImpact({ type: 'foul', messageKey: 'match.freeKick' })).toBeNull();
  });
});

it('uses one answer for button, marker and kick', () => {
  const { match, placed } = stage([{ side: 'home', index: 0, x: 40, y: 34 }, { side: 'home', index: 1, x: 52, y: 34 }]);
  give(match, placed[0]);
  const choice = choosePass(match, placed[0], 'through', 0.6, 1, 0, false, true);
  expect(choice).toMatchObject({ cross: false, through: true, lob: true, sharp: false });
  expect(choice.target).toBe(placed[1]);
});
