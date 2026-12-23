import * as THREE from 'three';
import { ArcadeMatch } from '../../../core/services/arcade-match';
import { createPracticeTeams } from '../../../core/football/practice';
import { createPlayerVisualIdentity } from '../../../core/visual-identity';
import { EMPTY_MATCH_COMMAND, MatchConfig, MatchSnapshot, PlayerRuntimeSnapshot } from '../../../models/match.model';
import { celebrationVariant, createAppearanceRecipe, createProceduralFootballer, poseFootballer, ProceduralFootballer } from '../three-player.factory';
import { CelebrationStage } from './celebration-stage';
import { CELEBRATION_CLIPS, emotionTime, MOOD_CLIPS, MoodKind } from './clips-emotion';
import { moodWeight } from './emotion-pose';
import { MatchMoods } from './match-moods';
import { PoseMood } from './pose-context';

const { home, away } = createPracticeTeams();
const kit = home.visuals.kits.home;
const figure = (seed = 'emotion', left = false) => createProceduralFootballer(createPlayerVisualIdentity(seed), kit, 9, false, left, true);
const standing = (over: Partial<PlayerRuntimeSnapshot> = {}): PlayerRuntimeSnapshot => ({
  id: 'p', side: 'home', x: 50, y: 34, homeX: 0, homeY: 0, vx: 0, vy: 0, facingX: 0, facingY: 1, fitness: 90, active: true, card: 'none', action: 'idle', actionStartedTick: 0,
  decisionCooldown: 0, skillCooldown: 0, tackleCooldown: 0, intentX: 0, intentY: 0, animationDistance: 0, ...over,
});
const all = (model: ProceduralFootballer) => Object.values(model.joints);
const lowestJoint = (model: ProceduralFootballer) => {
  model.mesh.updateMatrixWorld(true);
  return Math.min(...all(model).map((joint) => joint.getWorldPosition(new THREE.Vector3()).y));
};
const MOODS = Object.keys(MOOD_CLIPS) as MoodKind[];

const config: MatchConfig = {
  mode: 'play', controllerMode: 'auto', controlledTeamId: home.id, halfMinutes: 3, seed: 7000, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai',
  camera: { zoom: 1, lookAhead: 1, shake: false, reducedMotion: false },
};
let scored: { match: ArcadeMatch; goal: MatchSnapshot; scorerId: string } | undefined;
/** The first goal of a match of the computer against itself. */
function aGoal() {
  if (scored) return scored;
  for (let seed = 7000; seed < 7010; seed++) {
    const teams = createPracticeTeams(), match = new ArcadeMatch(teams.home, teams.away, { ...config, seed, controlledTeamId: teams.home.id });
    for (let i = 0; i < 14000 && match.phase !== 'halftime'; i++) {
      match.step(1 / 60, EMPTY_MATCH_COMMAND);
      const event = match.phase === 'goalReplay' ? match.events.find(({ type }) => type === 'goal') : undefined;
      if (event?.playerId) return scored = { match, goal: match.replaySnapshots().at(-1)!, scorerId: event.playerId };
    }
  }
  throw new Error('No goal');
}
/** Everything the simulation goes on from; the ids of matches and events are drawn anew each time. */
const stateOf = (match: ArcadeMatch) => JSON.stringify([match.renderState(), match.rule, match.events.length]);
const copy = (goal: MatchSnapshot): MatchSnapshot => ({ ...goal, players: goal.players.map((player) => ({ ...player })) });

/** Degrees a joint may turn in one tick: the quickest punch makes 26. */
const MOST = 28;

describe('Celebrations', () => {
  it('keeps the numbers of the Legends Path and spreads twelve over the seeds', () => {
    const model = figure();
    model.cheer = 3;
    expect(celebrationVariant(model)).toBe(3);
    model.cheer = undefined;
    const seen = new Set<number>(), { seed } = model.recipe;
    for (let i = 0; i < 120; i++) seen.add(celebrationVariant({ recipe: createAppearanceRecipe(createPlayerVisualIdentity(`spread-${i}`)) } as ProceduralFootballer));
    expect(celebrationVariant(model)).toBe(seed % 12);
    model.destroy();
    expect(CELEBRATION_CLIPS.length).toBe(12);
    expect(seen.size).toBe(12);
  });

  it('never freezes, jumps or sinks into the turf', () => {
    for (let cheer = 0; cheer < 12; cheer++) {
      const model = figure(), state = standing({ action: 'celebrate' }), before = all(model).map(() => new THREE.Quaternion());
      model.cheer = cheer;
      let largest = 0, low = 1, moved = 0;
      poseFootballer(model, standing(), 0, 0);
      all(model).forEach((joint, i) => before[i].copy(joint.quaternion));
      for (let tick = 1; tick <= 320; tick++) {
        poseFootballer(model, state, tick, tick / 60);
        all(model).forEach((joint, i) => {
          const angle = before[i].angleTo(joint.quaternion) * 180 / Math.PI;
          largest = Math.max(largest, angle);
          // The hold: from the third second on.
          if (tick > 180) moved += angle;
          before[i].copy(joint.quaternion);
        });
        low = Math.min(low, lowestJoint(model));
      }
      expect(largest, `celebration ${cheer}`).toBeLessThan(MOST);
      expect(moved, `celebration ${cheer}`).toBeGreaterThan(60);
      expect(low, `celebration ${cheer}`).toBeGreaterThan(0.025);
      model.destroy();
    }
  });

  it('joins the end of every hold to its beginning', () => {
    for (const emotion of [...CELEBRATION_CLIPS, ...Object.values(MOOD_CLIPS)]) {
      expect(emotionTime(emotion, emotion.clip.length)).toBe(emotion.enter);
      for (const reach of emotion.reaches) {
        const at = (time: number) => { let i = 0; while (i + 2 < reach.hold.length && time >= reach.hold[i + 2]) i += 2; return reach.hold[i + 1]; };
        if (reach.hold.at(-2)! > emotion.enter) expect(at(emotion.enter)).toBe(reach.hold.at(-1));
      }
    }
  });

  it('is the mirror image for a left-footed player, but keeps the badge over the heart', () => {
    for (const [cheer, flips] of [[3, true], [7, true], [8, false]] as const) {
      const right = figure('twin'), left = figure('twin', true), state = standing({ action: 'celebrate' });
      right.cheer = left.cheer = cheer;
      poseFootballer(right, state, 70, 1, true); poseFootballer(left, state, 70, 1, true);
      right.mesh.updateMatrixWorld(true); left.mesh.updateMatrixWorld(true);
      const a = right.joints.rightHand.getWorldPosition(new THREE.Vector3()), b = left.joints[flips ? 'leftHand' : 'rightHand'].getWorldPosition(new THREE.Vector3());
      expect(b.x).toBeCloseTo(flips ? -a.x : a.x, 2); expect(b.y).toBeCloseTo(a.y, 2); expect(b.z).toBeCloseTo(a.z, 2);
      right.destroy(); left.destroy();
    }
  });

  it('stands still but says what it means with reduced motion', () => {
    const model = figure(), state = standing({ action: 'celebrate' });
    model.cheer = 0;
    poseFootballer(model, state, 10, 1, true);
    const pose = all(model).map((joint) => joint.quaternion.clone());
    poseFootballer(model, state, 60, 1.8, true);
    all(model).forEach((joint, i) => expect(joint.quaternion.angleTo(pose[i])).toBeLessThan(0.01));
    model.mesh.updateMatrixWorld(true);
    expect(model.joints.leftHand.getWorldPosition(new THREE.Vector3()).y).toBeGreaterThan(model.recipe.height);
    model.destroy();
  });
});

describe('Moods', () => {
  it('come and go without a jolt and stay above the turf', () => {
    for (const kind of MOODS) {
      const model = figure(), state = standing(), mood: PoseMood = { kind, since: 40, x: 51, y: 34.5 };
      const before = all(model).map(() => new THREE.Quaternion());
      let largest = 0, low = 1;
      for (let tick = 0; tick <= 260; tick++) {
        poseFootballer(model, state, tick, tick / 60, false, 0, undefined, 0, tick >= 40 && tick < 210 ? mood : undefined);
        if (tick) largest = Math.max(largest, ...all(model).map((joint, i) => before[i].angleTo(joint.quaternion) * 180 / Math.PI));
        all(model).forEach((joint, i) => before[i].copy(joint.quaternion));
        low = Math.min(low, lowestJoint(model));
        if (tick === 120) expect(moodWeight(model), kind).toBe(1);
      }
      expect(moodWeight(model)).toBe(0);
      expect(largest, kind).toBeLessThan(MOST);
      expect(low, kind).toBeGreaterThan(0.025);
      model.destroy();
    }
  });

  it('never interfere with a player who runs or plays the ball', () => {
    for (const state of [standing({ action: 'sprint', vy: 7 }), standing({ action: 'pass', actionStartedTick: 30 }), standing({ action: 'carry', vy: 1 })]) {
      const moody = figure(), calm = figure(), mood: PoseMood = { kind: 'hands-on-head', since: 0 };
      for (let tick = 30; tick < 44; tick++) {
        poseFootballer(moody, state, tick, tick / 60, false, 0, undefined, 0, mood);
        poseFootballer(calm, state, tick, tick / 60);
      }
      all(moody).forEach((joint, i) => expect(joint.quaternion.angleTo(all(calm)[i].quaternion)).toBeLessThan(1e-3));
      moody.destroy(); calm.destroy();
    }
  });

  it('are read from the match without touching it, and are the same in a replay', () => {
    const moods = new MatchMoods();
    const teams = createPracticeTeams(), play = new ArcadeMatch(teams.home, teams.away, { ...config, controlledTeamId: teams.home.id });
    const seen: { id: string; tick: number; kind: string }[] = [];
    for (let i = 0; i < 9000; i++) {
      if (play.phase === 'goalReplay') play.endReplay();
      play.step(1 / 60, EMPTY_MATCH_COMMAND);
      const state = play.renderState();
      moods.observe(play, state);
      if (i > 8640) for (const { id } of state.players) { const mood = moods.of(id, state.tick, 1); if (mood) seen.push({ id, tick: state.tick, kind: mood.kind }); }
    }
    for (const { id, tick, kind } of seen) expect(moods.of(id, tick, 1)?.kind).toBe(kind);
    // A second look at the same match comes to the same result, and the match has not noticed any of it.
    const twin = createPracticeTeams(), again = new ArcadeMatch(twin.home, twin.away, { ...config, controlledTeamId: twin.home.id });
    for (let i = 0; i < 9000; i++) { if (again.phase === 'goalReplay') again.endReplay(); again.step(1 / 60, EMPTY_MATCH_COMMAND); }
    expect(stateOf(play)).toBe(stateOf(again));
  });

  it('show the grief of the side that conceded until play is on again', () => {
    const { match, scorerId } = aGoal(), moods = new MatchMoods();
    const events = match.events.splice(match.events.findIndex(({ type }) => type === 'goal'));
    moods.observe(match, match.renderState());
    match.events.push(...events);
    moods.observe(match, match.renderState());
    match.endReplay();
    match.step(1 / 60, EMPTY_MATCH_COMMAND);
    const state = match.renderState(), side = state.players.find(({ id }) => id === scorerId)!.side;
    moods.observe(match, state);
    const sad = state.players.filter((player) => player.active && player.side !== side && ['hands-on-head', 'hands-on-hips', 'head-down'].includes(moods.of(player.id, state.tick, 1)?.kind ?? ''));
    expect(sad.length).toBeGreaterThan(6);
    for (let i = 0; i < 60; i++) { match.step(1 / 60, EMPTY_MATCH_COMMAND); moods.observe(match, match.renderState()); }
    expect(match.rule.phase).toBe('playing');
    for (const player of sad) expect(moods.of(player.id, match.tick, 1)).toBeUndefined();
    scored = undefined;
  });
});

describe('Celebration on the pitch', () => {
  it('moves everybody smoothly, brings team-mates to the scorer and shows the same every time', () => {
    const { goal, scorerId } = aGoal();
    for (const variant of [0, 1, 2, 10]) {
      const stage = new CelebrationStage(), out = copy(goal), last = goal.players.map(({ x, y }) => ({ x, y })), scorer = goal.players.findIndex(({ id }) => id === scorerId);
      let nearest = Infinity;
      for (let i = 0; i <= 200; i++) {
        stage.stage(goal, out, scorerId, i / 60, variant);
        out.players.forEach((player, index) => {
          const step = Math.hypot(player.x - last[index].x, player.y - last[index].y);
          expect(step).toBeLessThan(0.2);
          // The legs are driven by the velocity: it has to be the way he really goes.
          if (i > 1 && index === scorer) expect(Math.abs(step * 60 - Math.hypot(player.vx, player.vy))).toBeLessThan(0.7);
          last[index] = { x: player.x, y: player.y };
          if (index !== scorer && player.active && player.side === out.players[scorer].side) nearest = Math.min(nearest, Math.hypot(player.x - out.players[scorer].x, player.y - out.players[scorer].y));
        });
      }
      expect(nearest).toBeGreaterThan(0.45); expect(nearest).toBeLessThan(6);
      expect(out.players[scorer].action).toBe('celebrate');
      const again = copy(goal);
      new CelebrationStage().stage(goal, again, scorerId, 200 / 60, variant);
      again.players.forEach((player, index) => { expect(player.x).toBeCloseTo(out.players[index].x, 9); expect(player.facingX).toBeCloseTo(out.players[index].facingX, 9); });
    }
  });
});
