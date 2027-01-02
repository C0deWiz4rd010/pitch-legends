import { TutorialController, lessonById, lessonTeams } from '../../core/football/tutorial';
import { createPracticeTeams } from '../../core/football/practice';
import { ArcadeMatch } from '../../core/services/arcade-match';
import { BroadcastCamera, CAMERA_PRESETS, CameraOptions, CameraScene, aimCamera, aimLead, figureShare, heightToHold, inPicture, shiftToHold, uncover } from './broadcast-camera';
import { clearHeight } from './hud-layout';
import { cameraScene } from './camera-scene';

const PC = 1600 / 900, PHONE = 844 / 390, UPRIGHT = 390 / 844, GOAL = 52.5;
const options = (patch: Partial<CameraOptions> = {}): CameraOptions => ({ preset: CAMERA_PRESETS.arcade, zoom: 1, aspect: PC, clear: { top: 0.87, bottom: 0.93, right: 0.75 }, onMan: false, reduced: false, ahead: 1, ...patch });
const scene = (patch: Partial<CameraScene> = {}): CameraScene => ({
  stage: 'play', waiting: false, ball: { x: 0.6, z: 0, y: 0.1, vx: 0, vz: 0 }, man: { x: 0, z: 0, vx: 0, vz: 0 }, owner: 'man', half: { x: GOAL, z: 34 }, goal: { half: 3.66, height: 2.44 },
  keeper: { x: 51, z: 0 }, shooting: false, alone: false, landing: null, receiver: null, passing: false, marks: [], scale: 1, replay: false, drift: 0, ...patch,
});
const at = (x: number, z: number): Partial<CameraScene> => ({ ball: { x: x + 0.6, z, y: 0.1, vx: 0, vz: 0 }, man: { x, z, vx: 0, vz: 0 } });
const lens = (o: CameraOptions) => ({ ...o.preset, aspect: o.aspect });
const sees = (point: { x: number; z: number; y?: number }, pose: { x: number; z: number; height: number }, o: CameraOptions, edge = 1) => { const spot = inPicture(point, pose, lens(o)); return Math.abs(spot.x) <= edge && Math.abs(spot.y) <= edge; };

describe('Broadcast camera', () => {
  it('shows figures at a tenth of the picture in open play and an eighth in the box, on a PC and on a phone', () => {
    for (const aspect of [PC, PHONE]) {
      const o = options({ aspect }), open = scene(at(0, 0)), box = scene(at(40, 2));
      const share = (s: CameraScene) => figureShare(s.man, aimCamera(s, o).pose, lens(o));
      expect(share(open)).toBeGreaterThan(0.095); expect(share(open)).toBeLessThan(0.11);
      expect(share(box)).toBeGreaterThan(0.115); expect(share(box)).toBeLessThan(0.135);
      const wide = aimCamera(open, { ...o, zoom: 0.75 }), tight = aimCamera(open, { ...o, zoom: 1.2 });
      expect(figureShare(open.man, wide.pose, lens(o))).toBeGreaterThan(0.07);
      expect(figureShare(open.man, wide.pose, lens(o))).toBeLessThan(0.085);
      expect(figureShare(open.man, tight.pose, lens(o))).toBeGreaterThan(0.115);
    }
  });

  it('shows a narrow upright window enough to both sides', () => {
    const o = options({ aspect: UPRIGHT }), { pose } = aimCamera(scene(), o);
    expect(sees({ x: pose.x + 7.5, z: pose.z }, pose, o)).toBe(true);
    const height = (zoom: number) => aimCamera(scene(), { ...o, zoom }).pose.height;
    expect(height(1.2)).toBeLessThan(height(1)); expect(height(1)).toBeLessThan(height(0.75));
  });

  it('has goal, keeper, ball and man in the picture for a shot from anywhere within range, with every view', () => {
    for (const preset of Object.values(CAMERA_PRESETS)) for (const aspect of [PC, PHONE]) for (const away of [8, 16, 24, 32]) for (const z of [0, -14, 12]) {
      const s = scene({ ...at(GOAL - away, z), shooting: true }), o = options({ preset, aspect, onMan: preset === CAMERA_PRESETS.player }), { pose } = aimCamera(s, o);
      if (o.onMan && away > 24) continue;
      for (const point of [s.ball, { ...s.man, y: 1 }, { x: GOAL, z: -3.66 }, { x: GOAL, z: 3.66, y: 2.44 }, { ...s.keeper!, y: 1 }]) expect(sees(point, pose, o), `${preset.pitch} ${aspect.toFixed(1)} ${away} ${z}`).toBe(true);
    }
  });

  it('shows the goal before the header, while the cross still belongs to nobody', () => {
    for (const aspect of [PC, PHONE]) {
      const o = options({ aspect }), s = scene({ ball: { x: 46, z: 18, y: 4, vx: -2, vz: -14 }, man: { x: 43, z: 1, vx: 0, vz: 0 }, owner: null, landing: { x: 44, z: 0 } }), { pose } = aimCamera(s, o);
      for (const point of [s.ball, { ...s.man, y: 1 }, { x: GOAL, z: 3.66 }, { x: GOAL, z: -3.66, y: 2.44 }]) expect(sees(point, pose, o)).toBe(true);
    }
  });

  it('frames set pieces from the ball to the goal, the far and the near corner too', () => {
    for (const aspect of [PC, PHONE]) for (const z of [-33.6, 33.6]) {
      const s = scene({ stage: 'corner', ball: { x: 52, z, y: 0.1, vx: 0, vz: 0 }, man: { x: 52.4, z: z + Math.sign(z) * 0.6, vx: 0, vz: 0 }, owner: null, marks: [{ x: 43, z: z > 0 ? 4.5 : -4.5 }] }), o = options({ aspect }), { pose } = aimCamera(s, o);
      for (const point of [s.ball, { ...s.man, y: 1 }, { x: GOAL, z: 3.66 }, { x: GOAL, z: -3.66 }, { x: 41.5, z: 0 }, s.marks[0]]) expect(sees(point, pose, o)).toBe(true);
    }
    const spot = scene({ stage: 'penalty', ...at(41.5, 0) }), { pose } = aimCamera(spot, options());
    expect(figureShare(spot.man, pose, lens(options()))).toBeGreaterThan(0.11);
  });

  it('shows the taker of a corner from head to foot, with his name below the score', () => {
    for (const [width, height, touch] of [[1280, 720, false], [844, 390, true], [667, 375, true]] as const) for (const x of [52, -52]) for (const z of [-33.6, 33.6]) {
      const clear = { ...clearHeight(height, { touch, scale: 1, waiting: true, drill: false }), right: touch ? 0.42 : 0.75 }, o = options({ aspect: width / height, clear });
      const s = scene({ stage: 'corner', waiting: true, ball: { x, z, y: 0.1, vx: 0, vz: 0 }, man: { x: x * 1.01, z: z * 1.02, vx: 0, vz: 0 }, owner: null }), { pose } = aimCamera(s, o);
      // The name hangs 0.42 m over his head and takes 20 pixels; the score ends at 52 or 58.
      const name = (1 - inPicture({ ...s.man, y: 2.24 }, pose, lens(o)).y) / 2 * height - 20, feet = inPicture(s.man, pose, lens(o));
      expect(name, `${width} ${x} ${z}`).toBeGreaterThan(touch ? 52 : 58);
      expect(Math.abs(feet.x)).toBeLessThan(1); expect(feet.y).toBeGreaterThan(-1);
    }
  });

  it('moves the picture when a thumb button or the map lies over the ball, and only then', () => {
    const o = options(), covers = [{ left: 0.5, right: 1, bottom: -1, top: -0.3 }, { left: -1, right: -0.6, bottom: 0.5, top: 1 }], pose = { x: 0, z: 0, height: 16 };
    expect(uncover(pose, [{ x: 0, z: 0 }], lens(o), covers)).toEqual(pose);
    for (const [x, z] of [[9, 6], [11, 5], [-14, -13]]) {
      const before = inPicture({ x, z }, pose, lens(o)), moved = uncover(pose, [{ x, z }], lens(o), covers), { x: u, y: v } = inPicture({ x, z }, moved, lens(o));
      expect(covers.some((area) => before.x > area.left && before.x < area.right && before.y > area.bottom && before.y < area.top)).toBe(true);
      expect(covers.some((area) => u > area.left + 0.02 && u < area.right - 0.02 && v > area.bottom + 0.02 && v < area.top - 0.02)).toBe(false);
      expect(Math.abs(u)).toBeLessThan(0.93);
    }
  });

  it('opens the picture for the man a tap would reach, and further while the pass is loaded', () => {
    const o = options(), calm = aimCamera(scene(), o).pose, near = { x: 13, z: -6 };
    const tap = aimCamera(scene({ receiver: near }), o).pose, loaded = aimCamera(scene({ receiver: { x: 24, z: -3 }, passing: true }), o).pose;
    expect(sees(near, tap, o)).toBe(true);
    expect(tap.height).toBeLessThanOrEqual(calm.height * 1.121);
    expect(sees({ x: 24, z: -3 }, loaded, o)).toBe(true);
    expect(loaded.height).toBeLessThanOrEqual(calm.height * 1.451);
  });

  it('leaves the stands out where there is nothing to see', () => {
    const o = options(), near = aimCamera(scene(at(0, 33)), o).pose, far = aimCamera(scene(at(0, -33)), o).pose;
    expect(near.z).toBeLessThan(33); expect(far.z).toBeGreaterThan(-28);
    expect(sees({ x: 0, z: 33, y: 1 }, near, o)).toBe(true); expect(sees({ x: 0, z: -33, y: 1 }, far, o)).toBe(true);
  });

  it('looks ahead to where the side with the ball attacks, half as far with less motion', () => {
    const ours = aimLead(scene(), options()).x, theirs = aimLead(scene({ owner: 'theirs' }), options()).x;
    expect(ours).toBeGreaterThan(2); expect(theirs).toBeLessThan(0);
    expect(aimLead(scene(), options({ reduced: true })).x).toBeCloseTo(ours / 2, 6);
    expect(aimLead(scene(), options({ ahead: 0 })).x).toBeCloseTo(0, 6);
    const still = aimCamera(scene(at(38, 0)), options({ reduced: true }), { x: 0, z: 0 }).pose.height;
    expect(still).toBeGreaterThanOrEqual(aimCamera(scene(at(0, 0)), options({ reduced: true }), { x: 0, z: 0 }).pose.height - 1e-6);
  });

  it('solves the frame exactly: what it holds is inside, and it goes no further than needed', () => {
    const o = lens(options()), frame = { side: 0.9, bottom: 0.8, top: 0.8 }, points = [{ x: -9, z: 5, y: 1 }, { x: 12, z: -8 }];
    const from = { x: 30, z: 30, height: 8 }, pose = shiftToHold({ ...from, height: heightToHold(points, from, 60, o, frame) }, points, o, frame);
    for (const point of points) { const spot = inPicture(point, pose, o); expect(Math.abs(spot.x)).toBeLessThanOrEqual(0.9001); expect(Math.abs(spot.y)).toBeLessThanOrEqual(0.8001); }
    const inside = { x: 1, z: 0, height: 40 };
    expect(shiftToHold(inside, points, o, frame)).toEqual(inside);
  });

  it('stands still for small steps, glides after long ways and keeps a hard shot in the picture', () => {
    const o = options(), camera = new BroadcastCamera();
    const first = { ...camera.update(scene(), o, 1 / 60) };
    for (let tick = 0; tick < 60; tick++) camera.update(scene(at(Math.sin(tick / 8) * 0.3, 0)), o, 1 / 60);
    expect(Math.abs(camera.pose.x - first.x)).toBeLessThan(0.2);
    let before = { ...camera.pose }, speed = 0;
    for (let tick = 0; tick < 90; tick++) {
      const ball = { x: 0.6 + tick * 29 / 60, z: -tick * 6 / 60, y: 0.3, vx: 29, vz: -6 };
      const pose = camera.update(scene({ ball, owner: null, man: { x: 0, z: 0, vx: 0, vz: 0 } }), o, 1 / 60);
      expect(sees(ball, pose, o)).toBe(true);
      const now = Math.hypot(pose.x - before.x, pose.z - before.z) * 60;
      expect(now).toBeLessThan(75); speed = Math.max(speed, now); before = { ...pose };
    }
    expect(speed).toBeGreaterThan(5);
  });

  it('does not close in while the ball is in the air', () => {
    const o = options(), camera = new BroadcastCamera();
    camera.update(scene({ ...at(0, 0), ball: { x: 24, z: 0, y: 4, vx: 10, vz: 0 }, owner: null }), o, 1 / 60);
    const wide = camera.pose.height;
    camera.update(scene({ ...at(23, 0), ball: { x: 24, z: 0, y: 4, vx: 0, vz: 0 }, owner: null }), o, 1 / 60);
    expect(camera.pose.height).toBe(wide);
    for (let tick = 0; tick < 240; tick++) camera.update(scene(at(23, 0)), o, 1 / 60);
    expect(camera.pose.height).toBeLessThan(wide);
  });

  it('cuts to a new try at once', () => {
    const o = options(), camera = new BroadcastCamera(), there = scene(at(30, 20));
    camera.update(scene(at(-30, -20)), o, 1 / 60);
    expect(camera.farFrom(there, o)).toBe(true);
    camera.cut();
    expect(camera.update(there, o, 1 / 60)).toEqual(aimCamera(there, o).pose);
  });
});

describe('What the camera sees of a match', () => {
  const view = { replay: false, time: 0, showReceiver: true, markers: [] };

  it('mirrors the pitch for the side that attacks to the left', () => {
    const { home, away } = createPracticeTeams(), match = new ArcadeMatch(home, away, away.id), state = match.renderState(), seen = cameraScene(match, state, view);
    const man = state.players.find((player) => player.id === state.controlledPlayerId)!;
    expect(seen.man.x).toBeCloseTo((man.x - 52.5) * state.attackDirection, 6);
    expect(seen.keeper).toBeNull();
    expect(seen.stage).toBe('kickoff');
  });

  it('has the circle, the goal and the taker of the corner lesson in the picture from the first moment', () => {
    const lesson = lessonById('setpiece')!, { home, away } = lessonTeams(lesson), match = new ArcadeMatch(home, away, home.id), drill = new TutorialController(lesson, match), o = options();
    drill.start();
    const marks = drill.markers().filter((marker) => !marker.done), seen = cameraScene(match, match.renderState(), { ...view, markers: drill.markers() });
    expect(seen.stage).toBe('corner'); expect(seen.marks).toHaveLength(marks.length);
    const { pose } = aimCamera(seen, o);
    for (const point of [seen.marks[0], seen.ball, { ...seen.man, y: 1 }, { x: GOAL, z: 0 }]) expect(sees(point, pose, o)).toBe(true);
  });
});
