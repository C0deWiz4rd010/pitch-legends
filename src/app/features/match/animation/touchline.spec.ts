import * as THREE from 'three';
import { ArcadeMatch } from '../../../core/services/arcade-match';
import { createPracticeTeams } from '../../../core/football/practice';
import { createPlayerVisualIdentity } from '../../../core/visual-identity';
import { EMPTY_MATCH_COMMAND, MatchConfig, Side } from '../../../models/match.model';
import { createProceduralFootballer, ProceduralFootballer } from '../three-player.factory';
import { Emotion } from './clips-emotion';
import { CLASP, FOLDED, HUG, INSTRUCT, JACKS, KNEE_LIFTS, POINT, READY, SIT, SIT_CLAP, SIT_DESPAIR, STRETCHES } from './clips-touchline';
import { playEmotion } from './emotion-pose';
import { hug, HUG_APART, HUG_TURN, Person, shakeHands } from './greeting-pose';
import { bibColor, Touchline, TouchlineFrame } from './touchline';

const teams = () => createPracticeTeams();
const kit = teams().home.visuals.kits.home;
const figure = (seed: string) => createProceduralFootballer(createPlayerVisualIdentity(seed), kit, 9, false, false, true);
const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 300);
camera.position.set(0, 48, 72); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));

const models = new Map<string, ProceduralFootballer>(), open: Touchline[] = [];
// Forty figures take their time; they are built once for all tests.
beforeAll(() => { const { home, away } = teams(); for (const team of [home, away]) for (const player of team.players) models.set(player.id, figure(player.id)); }, 30000);
afterAll(() => { for (const model of models.values()) model.destroy(); });
afterEach(() => { for (const touchline of open.splice(0)) touchline.destroy(); });

/** A match with everybody's model, and the touchline fed by it the way the renderer does. */
function stage(minute = 0, seed = 7000) {
  const { home, away } = teams();
  const config: MatchConfig = {
    mode: 'play', controllerMode: 'auto', controlledTeamId: home.id, halfMinutes: 3, seed, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai',
    camera: { zoom: 1, lookAhead: 1, shake: false, reducedMotion: false },
  };
  const match = new ArcadeMatch(home, away, config);
  match.elapsed = match.totalSeconds * minute / 90;
  const touchline = new Touchline(match, (side) => figure(`coach-${side}`), (id) => models.get(id), [kit.shirt, kit.secondary], { geometry: new THREE.CircleGeometry(), material: new THREE.MeshBasicMaterial() });
  open.push(touchline);
  const frame: TouchlineFrame = { match, players: [], seconds: 0, ballX: 0, ballZ: 0, goalBy: null, goalAge: 100, replay: false, reduced: false, few: false, camera, frustum, height: 900, pixelRatio: 1, now: 0 };
  const draw = (over: Partial<TouchlineFrame> = {}) => {
    touchline.observe();
    touchline.update(Object.assign(frame, { players: match.renderState().players, seconds: 1 / 60 }, over));
  };
  return { match, models, touchline, draw, wait: (seconds: number, over: Partial<TouchlineFrame> = {}) => { for (let i = 0; i < seconds * 30; i++) draw({ seconds: 1 / 30, ...over }); } };
}
type Stage = ReturnType<typeof stage>;
const someFigures = () => [...models.values()].filter((model) => !model.goalkeeper).slice(0, 20);
/** One substitution of a player in the field; who goes and who comes. */
function change({ match }: Stage, side: Side, index = 4) {
  const on = match.actors.filter((actor) => actor.side === side)[index].player.id, bench = match.benchFor(side).filter((player) => player.positionGroup !== 'GK')[0].id;
  expect(match.substitute(side, on, bench)).toBe(true);
  return { offId: on, onId: bench };
}
const stateOf = (match: ArcadeMatch) => JSON.stringify([match.renderState(), match.rule, match.events, match.elapsed]);

describe('Life at the touchline', () => {
  it('seats the real substitutes, draws nobody twice and leaves the match alone', () => {
    const set = stage(), before = stateOf(set.match);
    set.wait(3);
    expect(stateOf(set.match)).toBe(before);
    const playing = new Set(set.match.actors.map((actor) => actor.player.id)), people = set.touchline.report();
    expect(people.length).toBeGreaterThan(4);
    for (const person of people) {
      expect(playing.has(person.id)).toBe(false);
      expect(set.match.benchFor(person.side).some((player) => player.id === person.id)).toBe(true);
      expect(person.seated).toBe(true);
      expect(Math.sign(person.x)).toBe(person.side === 'home' ? -1 : 1);
      expect(set.models.get(person.id)!.mesh.visible).toBe(true);
    }
    // No two on one seat.
    expect(new Set(people.map(({ x }) => x.toFixed(2))).size).toBe(people.length);
  });

  it('sends a few to warm up in a bib after a while, outside the pitch, and back before the break', () => {
    const early = stage(5);
    early.wait(1);
    expect(early.touchline.report().some((person) => person.warming)).toBe(false);
    const set = stage(20);
    set.draw();
    for (const side of ['home', 'away'] as const) {
      const busy = set.touchline.report().filter((person) => person.side === side && person.warming);
      expect(busy.length).toBeGreaterThan(0);
      expect(busy.length).toBeLessThanOrEqual(3);
      // The match has long been running: they are there at once.
      for (const person of busy) expect(Math.abs(person.x)).toBeGreaterThan(20);
    }
    for (let second = 0; second < 40; second++) {
      set.wait(1);
      for (const person of set.touchline.report()) if (person.warming) { expect(person.z).toBeLessThan(-34.9); expect(person.z).toBeGreaterThan(-37.2); expect(Math.abs(person.x)).toBeLessThan(36); }
    }
    set.match.elapsed = set.match.totalSeconds * 43 / 90;
    set.wait(16);
    expect(set.touchline.report().every((person) => person.seated && !person.warming)).toBe(true);
    // Nobody warms up for those who want less movement.
    const calm = stage(20);
    calm.draw({ reduced: true });
    expect(calm.touchline.report().some((person) => person.warming)).toBe(false);
  });

  it('shows a substitution while play is stopped and gives the pitch back afterwards', () => {
    const set = stage(20);
    set.wait(0.5);
    set.match.rule.phase = 'throwIn';
    const { offId, onId } = change(set, 'home'), second = change(set, 'home', 6), before = stateOf(set.match);
    expect(set.touchline.startShow(false)).toBe(true);
    let seconds = 0, together = false;
    while (set.touchline.showing && seconds < 12) {
      // Both of a pair are drawn at the line and neither of them on the pitch.
      for (const id of [offId, onId, second.offId, second.onId]) expect(set.touchline.claims(id)).toBe(true);
      const [off, on] = [offId, onId].map((id) => set.touchline.report().find((person) => person.id === id)!);
      if (Math.hypot(off.x - on.x, off.z - on.z) < 0.9) together = true;
      // In each other's arms they are closer than for a handshake, but not in one another.
      expect(Math.hypot(off.x - on.x, off.z - on.z)).toBeGreaterThan(0.36);
      set.draw(); seconds += 1 / 60;
    }
    expect(together).toBe(true);
    expect(seconds).toBeGreaterThan(2.5);
    expect(seconds).toBeLessThan(6);
    expect(stateOf(set.match)).toBe(before);
    const people = set.touchline.report();
    expect(people.some((person) => person.id === onId)).toBe(false);
    expect(set.models.get(onId)!.mesh.castShadow).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(set.models.get(onId)!.mesh, 'updateMatrixWorld')).toBe(false);
    set.wait(14);
    expect(set.touchline.report().find((person) => person.id === offId)?.seated).toBe(true);
  });

  it('looks at the line once per stoppage, however many change', () => {
    for (const few of [false, true]) for (const count of [4, 5]) {
      const set = stage(20), { match, touchline } = set;
      set.wait(0.5, { few });
      match.rule.phase = 'throwIn';
      const changes = Array.from({ length: count }, (_, index) => change(set, 'home', index + 2));
      expect(touchline.startShow(few)).toBe(true);
      set.wait(1, { few });
      expect(changes.filter(({ offId }) => touchline.claims(offId)).length).toBe(few ? 2 : 3);
      // Those there is no room for in the picture sit on the bench already.
      const seated = touchline.report().filter((person) => person.seated).map((person) => person.id);
      for (const { offId } of changes.slice(few ? 2 : 3)) expect(seated).toContain(offId);
      touchline.endShow();
      for (let i = 0; i < 30; i++) { expect(touchline.startShow(few)).toBe(false); set.draw({ few }); }
      // Another one during the same stoppage walks off without a look at him.
      if (count === 4) {
        const { offId } = change(set, 'home', 8);
        expect(touchline.startShow(few)).toBe(false);
        set.draw({ few });
        expect(touchline.report().find((person) => person.id === offId)?.seated).toBe(false);
      }
      set.wait(16, { few });
      const home = touchline.report().filter((person) => person.side === 'home' && !person.warming);
      expect(home.every((person) => person.seated)).toBe(true);
      // Play goes on, and at the next stoppage there is one again.
      match.rule.phase = 'playing';
      set.draw({ few });
      match.rule.phase = 'freeKick';
      change(set, 'away');
      expect(touchline.startShow(few)).toBe(true);
    }
  });

  it('keeps those who warm up and those who leave apart', () => {
    for (const seed of [99, 12, 7000]) {
      const set = stage(20, seed), { match, touchline } = set;
      let nearest = Infinity, warming = 0;
      const watch = (seconds: number) => { for (let i = 0; i < seconds * 30; i++) {
        set.draw({ seconds: 1 / 30 });
        const people = touchline.report().filter((person) => !person.seated && person.speed + Number(person.warming) > 0);
        warming = Math.max(warming, people.filter((person) => person.warming).length);
        for (const a of people) for (const b of people) if (a !== b) nearest = Math.min(nearest, Math.hypot(a.x - b.x, a.z - b.z));
      } };
      match.rule.phase = 'playing';
      watch(8);
      for (const side of ['home', 'away'] as const) {
        const next = touchline.report().find((person) => person.side === side && person.warming), on = match.actors.filter((actor) => actor.side === side);
        if (next) expect(match.substitute(side, on[5].player.id, next.id)).toBe(true);
      }
      watch(30);
      // Two of them at once in open play.
      change(set, 'home', 6); change(set, 'home', 7);
      watch(20);
      match.elapsed = match.totalSeconds * 42 / 90;
      watch(20);
      expect(touchline.report().every((person) => person.seated)).toBe(true);
      expect(nearest, `seed ${seed}`).toBeGreaterThan(0.5);
    }
  });

  it('puts the bib on outside the dugout and takes it off before he is back', () => {
    const set = stage(5), worn = new Map<string, number>();
    for (const [id, model] of set.models) vi.spyOn(model, 'setBib').mockImplementation((color, share = 1) => { worn.set(id, color ? share : 0); });
    set.wait(1);
    set.match.elapsed = set.match.totalSeconds * 20 / 90;
    const step = (seconds: number) => { let most = 0, jump = 0; for (let i = 0; i < seconds * 30; i++) {
      const before = new Map(worn);
      set.draw({ seconds: 1 / 30 });
      for (const person of set.touchline.report()) { const share = worn.get(person.id) ?? 0; most = Math.max(most, share); jump = Math.max(jump, Math.abs(share - (before.get(person.id) ?? 0))); if (person.seated) expect(share).toBe(0); }
    } expect(jump).toBeLessThan(0.1); return most; };
    expect(step(14)).toBe(1);
    set.match.elapsed = set.match.totalSeconds * 43 / 90;
    step(20);
    expect([...worn.values()].every((share) => share === 0)).toBe(true);
    vi.restoreAllMocks();
  });

  it('knows from the report that he was hurt, when injury and change fall into one picture', () => {
    const set = stage(20);
    set.wait(0.5);
    set.match.rule.phase = 'freeKick';
    const hurt = set.match.actors.filter((actor) => actor.side === 'away')[4].player.id;
    set.match.events.push({ minute: 20, type: 'injury', side: 'away', playerId: hurt } as (typeof set.match.events)[number]);
    change(set, 'away', 4);
    expect(set.touchline.startShow(false)).toBe(true);
    set.wait(0.5);
    const { off } = (set.touchline as unknown as { meetings: { off: { id: string; limp: number } }[] }).meetings[0];
    expect([off.id, off.limp]).toEqual([hurt, 1]);
  });

  it('lays the hands on the other one, whatever the heights', () => {
    const bySize = [...someFigures()].sort((a, b) => a.recipe.height - b.recipe.height), pairs = [[bySize[0], bySize.at(-1)!], [bySize.at(-1)!, bySize[0]], [bySize[10], bySize[11]]];
    const at = new THREE.Vector3(), local = new THREE.Vector3(), fingers = new THREE.Vector3();
    for (const [a, b] of pairs) for (const together of [true, false]) {
      const apart = together ? HUG_APART : 0.78, aside = together ? HUG_TURN : 0;
      const self: Person = { x: 0, z: 0, yaw: aside, model: a }, partner: Person = { x: 0, z: apart, yaw: Math.PI + aside, model: b };
      for (const person of [self, partner]) {
        for (const joint of Object.values(person.model.joints)) joint.quaternion.identity();
        playEmotion(person.model, together ? HUG : CLASP, 30, 1, 1, false, false);
        person.model.mesh.position.set(person.x, 0, person.z); person.model.mesh.rotation.y = person.yaw;
      }
      if (together) hug(self, partner, 1, 0); else shakeHands(self, partner, 1, 1, 0);
      a.mesh.updateMatrixWorld(true); b.mesh.updateMatrixWorld(true);
      for (const side of ['right', 'left'] as const) {
        const hand = a.joints[`${side}Hand`];
        fingers.set(0, -0.09, 0).applyMatrix4(hand.matrixWorld); hand.getWorldPosition(at);
        if (together) {
          // Wrist and palm lie behind him, close to the shirt, below the neck.
          b.joints.chest.worldToLocal(local.copy(fingers));
          expect(local.z).toBeLessThan(-0.06); expect(local.z).toBeGreaterThan(-0.24);
          expect(Math.abs(local.x)).toBeLessThan(0.2); expect(local.y).toBeLessThan(0.22); expect(local.y).toBeGreaterThan(-0.3);
        } else if (side === 'left') {
          b.joints.rightArm.worldToLocal(local.copy(fingers));
          expect(Math.hypot(local.x, local.z)).toBeLessThan(0.15); expect(local.y).toBeLessThan(0.02); expect(local.y).toBeGreaterThan(-0.26);
        }
      }
    }
  });

  it('can be skipped at any moment', () => {
    for (const wait of [0.2, 1.8, 3]) {
      const set = stage(20);
      set.wait(0.2);
      set.match.rule.phase = 'freeKick';
      const { offId, onId } = change(set, 'away');
      expect(set.touchline.startShow(false)).toBe(true);
      set.wait(wait);
      set.touchline.endShow();
      expect(set.touchline.showing).toBe(false);
      expect(set.touchline.claims(onId)).toBe(false);
      set.wait(14);
      expect(set.touchline.report().find((person) => person.id === offId)?.seated, `after ${wait} s`).toBe(true);
    }
  });

  it('does not hold up open play: he walks off at the line, the other one plays already', () => {
    const set = stage(20);
    set.wait(0.5);
    set.match.rule.phase = 'playing';
    const { offId, onId } = change(set, 'home');
    expect(set.touchline.startShow(false)).toBe(false);
    set.draw();
    expect(set.touchline.claims(onId)).toBe(false);
    const off = set.touchline.report().find((person) => person.id === offId)!;
    expect(off.z).toBeLessThan(-34);
    expect(set.touchline.report().some((person) => person.id === onId)).toBe(false);
    set.wait(16);
    expect(set.touchline.report().find((person) => person.id === offId)?.seated).toBe(true);
  });

  it('puts everybody in his place after a new half or a restored match, without a show', () => {
    const set = stage(30);
    set.wait(0.5);
    const { offId, onId } = change(set, 'home');
    set.match.halftimeReached = true;
    set.match.rule.phase = 'kickoff';
    expect(set.touchline.startShow(false)).toBe(false);
    set.draw();
    const people = set.touchline.report();
    expect(people.every((person) => person.seated && person.speed === 0)).toBe(true);
    expect(people.some((person) => person.id === offId)).toBe(true);
    expect(people.some((person) => person.id === onId)).toBe(false);
  });

  it('lets the player of an older replay leave the bench for as long as it runs', () => {
    const set = stage();
    set.wait(0.2);
    const seated = set.touchline.report()[0], live = set.match.renderState().players;
    const past = live.map((player, index) => index === 5 ? { ...player, id: seated.id } : player);
    for (let i = 0; i < 20; i++) { set.draw({ players: past, replay: true }); expect(set.touchline.report().some((person) => person.id === seated.id)).toBe(false); }
    set.draw({ replay: false });
    expect(set.touchline.report().some((person) => person.id === seated.id && person.seated)).toBe(true);
  });

  it('gives a drink only to a player nobody needs', () => {
    const set = stage(20), { match } = set;
    match.rule.phase = 'throwIn';
    match.ball.x = 90; match.ball.y = 60; match.ball.ownerId = null;
    const idle = match.actors.filter((actor) => actor.side === 'home')[4];
    for (const actor of match.actors) { actor.vx = actor.vy = 0; actor.action = 'idle'; actor.y = 50; }
    idle.y = 4;
    match.selectedPlayerId = match.actors[7].player.id;
    set.wait(2);
    expect(set.touchline.moodOf(idle.player.id, match.tick)?.kind).toBe('drink');
    expect(match.actors.filter((actor) => set.touchline.moodOf(actor.player.id, match.tick)).length).toBe(1);
    match.rule.phase = 'playing';
    set.draw();
    expect(set.touchline.moodOf(idle.player.id, match.tick)).toBeUndefined();
  });

  it('survives an empty bench', () => {
    const set = stage(20);
    set.match.home.players = set.match.home.players.filter((player) => set.match.actors.some((actor) => actor.player.id === player.id));
    set.wait(1);
    expect(set.touchline.report().every((person) => person.side === 'away')).toBe(true);
    // Turned off in the middle of a show, the match must go on.
    set.match.rule.phase = 'throwIn';
    change(set, 'away');
    expect(set.touchline.startShow(false)).toBe(true);
    set.touchline.setVisible(false);
    expect(set.touchline.showing).toBe(false);
    expect(set.touchline.report().length).toBe(0);
    set.touchline.setVisible(true);
    set.draw();
    expect(set.touchline.report().length).toBeGreaterThan(0);
  });

  it('picks a bib unlike both shirts', () => {
    expect(bibColor(['#ef7d2d', '#ffffff'])).not.toBe('#ef7d2d');
    expect(bibColor(['#ef7d2d', '#ffffff'])).not.toBe('#dfe3e6');
    expect(bibColor(['#101010', '#8fd14a'])).not.toBe('#3d434a');
  });

  it('never jerks a limb or sinks into the ground', () => {
    const clips: Record<string, Emotion> = { SIT, SIT_CLAP, SIT_DESPAIR, FOLDED, POINT, INSTRUCT, KNEE_LIFTS, JACKS, READY, CLASP, HUG };
    STRETCHES.forEach((clip, index) => clips[`STRETCH ${index}`] = clip);
    const model = figure('clips'), joints = Object.values(model.joints), before = joints.map(() => new THREE.Quaternion()), at = new THREE.Vector3();
    for (const [name, clip] of Object.entries(clips)) for (const mirror of [false, true]) {
      let fastest = 0, low = 1;
      for (let tick = 0; tick <= clip.clip.length + 30; tick++) {
        for (const joint of joints) joint.quaternion.identity();
        model.joints.hips.position.set(0, model.hipHeight, 0);
        playEmotion(model, clip, tick, 1, 1, false, mirror);
        model.mesh.updateMatrixWorld(true);
        joints.forEach((joint, i) => { if (tick) fastest = Math.max(fastest, THREE.MathUtils.radToDeg(joint.quaternion.angleTo(before[i]))); before[i].copy(joint.quaternion); low = Math.min(low, joint.getWorldPosition(at).y); });
      }
      expect(fastest, `${name} ${mirror}`).toBeLessThan(28);
      expect(low, `${name} ${mirror}`).toBeGreaterThan(0.025);
    }
  });
});
