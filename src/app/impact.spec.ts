import { TestBed } from '@angular/core/testing';
import { EMPTY_MATCH_COMMAND } from './models/match.model';
import { BodyKind, impactOf, impactShake, impactStop, missCloseness } from './core/football/impact';
import { createPracticeTeams } from './core/football/practice';
import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { AudioService } from './core/services/audio.service';
import { CrowdLevel } from './core/services/crowd-level';
import { GameStateService } from './core/services/game-state.service';
import { CameraKick } from './features/match/camera-kick';
import { CrowdMood } from './features/match/crowd-mood';
import { HIT_STOP_COOLDOWN, HitStop } from './features/match/impact-time';
import { ImpactWatch, LANDING_TICKS } from './features/match/impact-watch';

const BODIES: BodyKind[] = ['tackle', 'slide', 'shoulder', 'fall'];

/** Two men alone on the pitch, the ball with the second one. */
function duel() {
  const { home, away } = createPracticeTeams(), match = new ArcadeMatch(home, away, { controlledTeamId: home.id, controllerMode: 'auto', seed: 7 } as never);
  match.rule.phase = 'playing';
  const [runner, carrier] = (['home', 'away'] as const).map((side) => match.actors.find((actor) => actor.side === side && actor.player.positionGroup === 'MID')!);
  for (const actor of match.actors) actor.active = actor === runner || actor === carrier;
  Object.assign(runner, { x: 50, y: 34, vx: 0, vy: 0, facingX: 1, facingY: 0 });
  Object.assign(carrier, { x: 51, y: 34, vx: 0, vy: 0, facingX: -1, facingY: 0 });
  Object.assign(match.ball, { x: 51, y: 34.3, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: carrier.player.id });
  return { match, runner, carrier, watch: new ImpactWatch() };
}
type Scene = ReturnType<typeof duel>;
/** One tick in which the match does only what `happens` says. */
function tick({ match, watch }: Scene, happens: () => void): void {
  watch.before(match);
  match.tick++;
  happens();
  watch.after(match);
}

describe('Hits between bodies', () => {
  it('are graded by force: the harder, the longer the stop and the stronger the jolt', () => {
    for (const kind of BODIES) {
      const graded = [1, 7.5, 12].map((speed) => impactOf(kind, speed));
      expect(graded[0].step).toBe(1);
      expect(graded[2].step).toBe(3);
      for (const measure of [impactStop, impactShake]) expect(measure(graded[2])).toBeGreaterThan(measure(graded[0]));
      for (const impact of graded) expect(impactStop(impact) === 0 || (impactStop(impact) >= 0.03 && impactStop(impact) <= 0.06)).toBe(true);
    }
    for (const kind of ['tackle', 'slide', 'shoulder', 'block'] as const) expect(impactStop(impactOf(kind, 0))).toBe(0);
    for (const kind of ['pass', 'shot', 'save', 'goal'] as const) expect(impactStop(impactOf(kind, 40))).toBe(0);
  });

  it('read a tackle off its outcome and the speed at which the two met', () => {
    const scene = duel(), { match, runner, carrier, watch } = scene;
    const tackled = (outcome: 'won' | 'missed' | 'foul', speed: number) => {
      runner.vx = speed;
      tick(scene, () => { match.football.lastTackle = { tick: match.tick, actorId: runner.player.id, outcome }; });
      return watch.hits;
    };
    expect(tackled('missed', 8)).toHaveLength(0);
    const [soft] = tackled('won', 1);
    expect(soft).toMatchObject({ kind: 'tackle', step: 1, actorId: runner.player.id, victimId: carrier.player.id, landing: false });
    expect(soft.dirX).toBeCloseTo(1);
    expect(tackled('won', 7)[0].step).toBe(3);
    runner.action = 'slide';
    expect(tackled('foul', 3)[0]).toMatchObject({ kind: 'slide', step: 2 });
  });

  it('tell a shoulder from a fall, and hear the body land a moment later', () => {
    const scene = duel(), { match, runner, carrier, watch } = scene;
    const knocked = (action: 'stumble' | 'fall', speed: number) => tick(scene, () => {
      match.collisions.contacts.splice(0, Infinity, { a: runner, b: carrier, speed });
      match.setAction(carrier, action, true);
    });
    knocked('stumble', 7.5);
    expect(watch.hits).toEqual([expect.objectContaining({ kind: 'shoulder', step: 2, actorId: runner.player.id, victimId: carrier.player.id })]);
    knocked('fall', 9);
    expect(watch.hits).toEqual([expect.objectContaining({ kind: 'fall', step: 3, landing: false })]);
    match.collisions.contacts.length = 0;
    const landed: number[] = [];
    for (let age = 1; age < 30; age++) { tick(scene, () => undefined); if (watch.hits.some((hit) => hit.landing && hit.victimId === carrier.player.id)) landed.push(age); }
    expect(landed).toEqual([LANDING_TICKS]);
  });

  it('say nothing when somebody trips without a hit, or after a jump in time', () => {
    const scene = duel(), { match, carrier, watch } = scene;
    tick(scene, () => match.setAction(carrier, 'stumble', true));
    expect(watch.hits).toHaveLength(0);
    watch.before(match);
    match.tick += 5;
    match.football.lastTackle = { tick: match.tick, actorId: carrier.player.id, outcome: 'won' };
    watch.after(match);
    expect(watch.hits).toHaveLength(0);
  });

  it('never touch the match', () => {
    const play = (watched: boolean) => {
      const { home, away } = createPracticeTeams(), match = new ArcadeMatch(home, away, { controlledTeamId: home.id, controllerMode: 'auto', seed: 99 } as never), watch = new ImpactWatch(), mood = new CrowdMood();
      let hits = 0;
      for (let step = 0; step < 4500; step++) {
        if (watched) watch.before(match);
        match.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
        if (watched) { watch.after(match); mood.level(match); hits += watch.hits.length; }
      }
      return { hash: match.stateHash(), hits };
    };
    const plain = play(false), watched = play(true);
    expect(watched.hits).toBeGreaterThan(0);
    expect(watched.hash).toBe(plain.hash);
  });
});

describe('Hit stop', () => {
  const run = (stop: HitStop, seconds: number, frame: number) => { let moved = 0; for (let at = 0; at < seconds - 1e-9; at += frame) moved += stop.take(frame); return moved; };

  it('takes exactly its length out of the time, at any frame rate', () => {
    for (const frame of [1 / 30, 1 / 60, 1 / 144]) {
      const stop = new HitStop();
      expect(stop.hit(0.05)).toBe(true);
      expect(run(stop, 1, frame)).toBeCloseTo(Math.ceil(1 / frame - 1e-6) * frame - 0.05, 5);
    }
  });

  it('comes again only after the cooldown, and a soft hit does not use it up', () => {
    const stop = new HitStop();
    expect(stop.hit(0)).toBe(false);
    expect(stop.hit(0.03)).toBe(true);
    run(stop, 0.5, 1 / 60);
    expect(stop.hit(0.06)).toBe(false);
    run(stop, HIT_STOP_COOLDOWN, 1 / 60);
    expect(stop.hit(0.06)).toBe(true);
    stop.reset();
    expect(stop.take(0.02)).toBe(0.02);
  });
});

describe('Camera kick', () => {
  it('jumps with the hit, swings back and stands still again, without turning the picture', () => {
    const kick = new CameraKick(), position = { x: 0, z: 0 }, look = { x: 5, z: 5 };
    kick.hit(impactOf('slide', 9), 1, 0);
    kick.apply(position, look, 1 / 60);
    expect(position.x).toBeGreaterThan(0.1);
    expect(look.x - 5).toBeCloseTo(position.x);
    expect(position.z).toBe(0);
    for (let frame = 0; frame < 40; frame++) { position.x = 0; kick.apply(position, look, 1 / 60); }
    expect(position.x).toBe(0);
  });
});

describe('Near miss', () => {
  const closeness = (aside: number, height: number) => missCloseness(aside, height, 7.32, 2.44);

  it('measures the way past the outside of the frame', () => {
    expect(closeness(3, 1)).toBe(0);
    expect(closeness(3.9, 1)).toBeGreaterThan(closeness(4.5, 1));
    expect(closeness(0, 2.7)).toBeGreaterThan(0.6);
    expect(closeness(6, 1)).toBe(0);
    expect(closeness(0, 5)).toBe(0);
  });

  const shot = (y: number, mine = true, z = 0.8) => {
    const scene = duel(), { match, runner, watch } = scene;
    for (const actor of match.actors) actor.active = actor === runner;
    const forward = match.attackDirection('home') > 0;
    Object.assign(match.ball, { x: forward ? 103.5 : 1.5, y, z, vx: forward ? 26 : -26, vy: 0, vz: 0, spin: 0, topspin: 0, ownerId: null, lastTouch: 'home', lastTouchPlayerId: runner.player.id });
    if (mine) match.activeShot = { shooterId: runner.player.id, side: 'home', xG: 0.2, targetY: y, checkedKeeper: true };
    const seen: number[] = [];
    for (let step = 0; step < 12; step++) { watch.before(match); match.step(MATCH_TICK, EMPTY_MATCH_COMMAND); watch.after(match); if (watch.nearMiss) seen.push(watch.nearMiss.closeness); }
    return seen;
  };

  it('is heard once for a shot just wide, and not for a wild one, a goal or a cross', () => {
    const wide = shot(34 + 3.66 + 0.45);
    expect(wide).toHaveLength(1);
    expect(wide[0]).toBeGreaterThan(0.4);
    expect(shot(34 + 3.66 + 4)).toHaveLength(0);
    expect(shot(34)).toHaveLength(0);
    expect(shot(34 + 3.66 + 0.45, false)).toHaveLength(0);
  });
});

describe('The crowd', () => {
  it('rises above the murmur, holds, and only then settles slowly', () => {
    const crowd = new CrowdLevel();
    crowd.follow(0.3);
    crowd.swell(0.9, 1, 10);
    // The play goes on and the page sets the murmur on every frame.
    for (let now = 10; now < 10.9; now += 1 / 60) { crowd.follow(0.2 + (now % 0.1)); expect(crowd.plan(now).level).toBe(0.9); }
    expect(crowd.plan(10.5).then).toMatchObject({ at: 11, ease: CrowdLevel.FALL });
    const after = crowd.plan(11.2);
    expect(after.level).toBeLessThan(0.4);
    expect(after.ease).toBe(CrowdLevel.FALL);
    expect(crowd.plan(30).ease).toBe(CrowdLevel.FOLLOW);
  });

  it('lets a louder moment take over, never a quieter one', () => {
    const crowd = new CrowdLevel();
    crowd.swell(0.6, 1, 0);
    crowd.swell(0.95, 2, 0.5);
    crowd.swell(0.5, 1, 1);
    expect(crowd.plan(1.1).level).toBe(0.95);
    expect(crowd.plan(2.4).level).toBe(0.95);
    expect(crowd.plan(2.6).level).toBeLessThan(0.5);
  });

  it('remembers the pressure of the last attacks and forgets it again', () => {
    const { match } = duel(), mood = new CrowdMood();
    match.ball.x = 52.5;
    const calm = mood.level(match);
    for (let chance = 0; chance < 3; chance++) mood.note({ minute: 1, type: 'shot', side: 'home', playerId: null, params: { xG: 0.3 } });
    mood.note({ minute: 1, type: 'corner', side: 'home', playerId: null });
    const pressed = mood.level(match);
    expect(pressed).toBeGreaterThan(calm + 0.2);
    expect(pressed).toBeLessThan(0.86);
    match.tick += 60 * 90;
    expect(mood.level(match)).toBeLessThan(calm + 0.02);
  });
});

describe('Sound of a hit', () => {
  const started = { oscillators: 0, noises: 0 };
  class Context {
    currentTime = 5; sampleRate = 100; state = 'running'; destination = {};
    private param() { return { value: 0, setValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }; }
    private node() { const node = { connect: (next: unknown) => next, disconnect: vi.fn(), start: vi.fn(), stop: vi.fn() }; return node; }
    createOscillator() { started.oscillators++; return { ...this.node(), frequency: this.param() }; }
    createGain() { return { ...this.node(), gain: this.param() }; }
    createBiquadFilter() { return { ...this.node(), frequency: this.param(), Q: this.param() }; }
    createBufferSource() { started.noises++; return this.node(); }
    createBuffer(_: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
  }
  const audio = () => {
    vi.stubGlobal('AudioContext', Context);
    TestBed.configureTestingModule({ providers: [{ provide: GameStateService, useValue: { game: () => null } }] });
    started.oscillators = started.noises = 0;
    return TestBed.inject(AudioService);
  };
  beforeEach(() => localStorage.clear());
  afterEach(() => { vi.unstubAllGlobals(); TestBed.resetTestingModule(); localStorage.clear(); });

  it('goes with the volume of the effects, the groan with that of the crowd', () => {
    const service = audio();
    for (const kind of [...BODIES, 'landing', 'block'] as const) service.thud(kind, 1);
    expect(started).toEqual({ oscillators: 6, noises: 6 });
    service.setVolume('sfxVolume', 0);
    service.thud('fall', 1);
    expect(started.oscillators).toBe(6);
    service.crowdGroan(0.8);
    expect(started.oscillators).toBeGreaterThan(6);
    service.setVolume('crowdVolume', 0);
    const before = { ...started };
    service.crowdGroan(0.8);
    service.thud('slide', 1);
    expect(started).toEqual(before);
  });

  it('is silent with the sound switched off', () => {
    const service = audio();
    service.toggleSound();
    service.thud('tackle', 1);
    service.crowdGroan(1);
    expect(started).toEqual({ oscillators: 0, noises: 0 });
  });
});
