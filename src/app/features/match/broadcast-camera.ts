import type { MatchCameraPreset } from '../../models/match.model';

/**
 * The camera of a running match, without three.js: which point of the pitch it looks at, how much of the pitch it shows, and how it
 * gets there. All points are in metres from the centre spot, `x` along the attack of the player, `z` towards the camera, `y` up.
 */

export interface CameraPreset {
  /** Degrees above the pitch. */
  pitch: number;
  fov: number;
  /** Metres from the lower to the upper edge, square to the view, at the point the camera looks at. Figures look the same size in every window. */
  height: number;
  /** How far the camera walks along with the play across the pitch: 1 all the way, less where it turns on the spot. */
  follow: number;
}

/** Camera angle, lens and framing per view. */
export const CAMERA_PRESETS: Record<MatchCameraPreset, CameraPreset> = {
  arcade: { pitch: 30, fov: 40, height: 15.9, follow: 1 },
  tv: { pitch: 25, fov: 32, height: 24, follow: 0.3 },
  tactic: { pitch: 60, fov: 46, height: 38, follow: 1 },
  /** Close behind the player you control: low, tight, and the ball only a little in the picture. */
  player: { pitch: 36, fov: 44, height: 12, follow: 1 },
};

export interface CameraPoint { x: number; z: number; y?: number }
export interface CameraPose { x: number; z: number; height: number }

/** What has to be known of a lens to say where a point ends up in the picture. */
export interface CameraLens { pitch: number; fov: number; follow: number; aspect: number }

const RAD = Math.PI / 180;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** How far the camera stands from the point it looks at. */
export const cameraDistance = (height: number, fov: number): number => height / (2 * Math.tan(fov / 2 * RAD));

/** Below this width (m) a tall, narrow window shows more height instead; the steps of the zoom move this width as well. */
const NARROW = 16.5;
export const heightFor = (height: number, aspect: number, zoom = 1): number => Math.max(height, NARROW / zoom / aspect);

/** Where the camera stands and where it looks for a pose: the renderer and the sums below have to agree on it. */
export function cameraPlacement(pose: CameraPose, lens: CameraLens, out = { x: 0, y: 0, z: 0, lookZ: 0 }): { x: number; y: number; z: number; lookZ: number } {
  const distance = cameraDistance(pose.height, lens.fov), stand = pose.z * lens.follow;
  out.x = pose.x; out.y = distance * Math.sin(lens.pitch * RAD); out.z = stand + distance * Math.cos(lens.pitch * RAD); out.lookZ = mix(stand, pose.z, 0.7);
  return out;
}

const place = { x: 0, y: 0, z: 0, lookZ: 0 };
/** Where a point lies in the picture: -1 to 1 from left to right and from the lower to the upper edge. */
export function inPicture(point: CameraPoint, pose: CameraPose, lens: CameraLens): { x: number; y: number } {
  cameraPlacement(pose, lens, place);
  const reach = Math.hypot(place.y, place.z - place.lookZ), sin = place.y / reach, cos = (place.z - place.lookZ) / reach;
  const ry = (point.y ?? 0) - place.y, rz = point.z - place.z, depth = -ry * sin - rz * cos, half = Math.tan(lens.fov / 2 * RAD);
  if (depth <= 0.1) return { x: 9, y: -9 };
  return { x: (point.x - place.x) / (depth * half * lens.aspect), y: (ry * cos - rz * sin) / (depth * half) };
}

/** How much of the picture's height a grown man takes up who stands at a point. */
export function figureShare(point: CameraPoint, pose: CameraPose, lens: CameraLens, size = 1.82): number {
  return (inPicture({ ...point, y: size }, pose, lens).y - inPicture({ ...point, y: 0 }, pose, lens).y) / 2;
}

/** A frame inside the picture: how far from its middle a point may be. */
export interface Frame { side: number; bottom: number; top: number }

/** A covered corner, in the measures of `inPicture`. */
export interface Cover { left: number; right: number; bottom: number; top: number }

/** Moves the picture just so far that none of the points lies in a covered corner, by the shorter way towards the middle. */
export function uncover(pose: CameraPose, points: readonly CameraPoint[], lens: CameraLens, covers: readonly Cover[] = []): CameraPose {
  let out = pose;
  for (const point of points) for (const { left, right, bottom, top } of covers) {
    const spot = inPicture(point, out, lens);
    if (spot.x <= left || spot.x >= right || spot.y <= bottom || spot.y >= top) continue;
    const across = ((left + right > 0 ? left : right) - spot.x) / (inPicture(point, { ...out, x: out.x + 1 }, lens).x - spot.x);
    const deep = ((bottom + top > 0 ? bottom : top) - spot.y) / (inPicture(point, { ...out, z: out.z + 1 }, lens).y - spot.y);
    out = Math.abs(across) <= Math.abs(deep) ? { ...out, x: out.x + across } : { ...out, z: out.z + deep };
  }
  return out;
}

/** The looking points from which every one of `points` is inside the frame; `null` along an axis if there is none. */
function room(points: readonly CameraPoint[], height: number, lens: CameraLens, frame: Frame, z: number): { x: [number, number] | null; z: [number, number] | null } {
  // A camera that turns on the spot has a slightly other angle everywhere; the one it has now is near enough for the next step.
  cameraPlacement({ x: 0, z, height }, lens, place);
  const distance = Math.hypot(place.y, place.z - place.lookZ), sin = place.y / distance, cos = (place.z - place.lookZ) / distance;
  const half = Math.tan(lens.fov / 2 * RAD), turn = mix(lens.follow, 1, 0.7);
  let near = -Infinity, far = Infinity;
  for (const point of points) {
    const y = point.y ?? 0, edge = (share: number) => (y * cos - share * half * (distance - y * sin)) / (sin - share * half * cos);
    near = Math.max(near, point.z - edge(-frame.bottom));
    far = Math.min(far, point.z - edge(frame.top));
  }
  const look = near <= far ? clamp(z * turn, near, far) : (near + far) / 2;
  let left = -Infinity, right = Infinity;
  for (const point of points) {
    const reach = Math.max(0, distance - (point.y ?? 0) * sin - (point.z - look) * cos) * half * lens.aspect * frame.side;
    left = Math.max(left, point.x - reach);
    right = Math.min(right, point.x + reach);
  }
  return { x: left <= right ? [left, right] : null, z: near <= far ? [near / turn, far / turn] : null };
}

/** The smallest picture from the height of `pose` up to `most` that holds all points from about there, and `most` if even that is too small. */
export function heightToHold(points: readonly CameraPoint[], { z: depth, height }: CameraPose, most: number, lens: CameraLens, frame: Frame): number {
  const holds = (value: number) => { const { x, z } = room(points, value, lens, frame, depth); return !!x && !!z; };
  if (most <= height || holds(height)) return height;
  if (!holds(most)) return most;
  let low = height, high = most;
  for (let step = 0; step < 9; step++) { const middle = (low + high) / 2; if (holds(middle)) high = middle; else low = middle; }
  return high;
}

/** Moves the looking point just so far that all points are in the frame. Where they do not fit, the first point counts. */
export function shiftToHold(pose: CameraPose, points: readonly CameraPoint[], lens: CameraLens, frame: Frame): CameraPose {
  if (!points.length) return pose;
  const all = room(points, pose.height, lens, frame, pose.z), one = all.x && all.z ? all : room(points.slice(0, 1), pose.height, lens, frame, pose.z);
  const x = all.x ?? one.x, z = all.z ?? one.z;
  return { x: x ? clamp(pose.x, x[0], x[1]) : pose.x, z: z ? clamp(pose.z, z[0], z[1]) : pose.z, height: pose.height };
}

export type CameraStage = 'play' | 'kickoff' | 'corner' | 'freeKick' | 'penalty' | 'interval';

/** Everything the camera looks at in one moment. */
export interface CameraScene {
  stage: CameraStage;
  /** Play has stopped and somebody is about to restart it. */
  waiting: boolean;
  ball: { x: number; z: number; y: number; vx: number; vz: number };
  man: { x: number; z: number; vx: number; vz: number };
  /** Who has the ball: the steered man, his side, the other side or nobody. */
  owner: 'man' | 'ours' | 'theirs' | null;
  /** Half the length and half the width of the pitch. */
  half: { x: number; z: number };
  goal: { half: number; height: number };
  /** Their keeper. */
  keeper: CameraPoint | null;
  /** The player loads a shot within range of their goal, or one of his is on its way there. */
  shooting: boolean;
  /** Nobody but the keeper between the man with the ball and their goal. */
  alone: boolean;
  /** Where a ball in the air comes down, and the man a loaded pass would reach. */
  landing: CameraPoint | null;
  receiver: CameraPoint | null;
  /** That pass is being loaded; without it `receiver` is the one a tap would reach. */
  passing: boolean;
  /** What a drill still asks for, the next thing first. */
  marks: readonly CameraPoint[];
  /** 1 on a full pitch, less in the cage. */
  scale: number;
  replay: boolean;
  /** Sways the long view at half time, -1 to 1. */
  drift: number;
}

export interface CameraOptions {
  preset: CameraPreset;
  zoom: number;
  aspect: number;
  /** How far from the middle something is still seen, 0 to 1: score and panels lie over the rest, to the lower right map or thumb buttons. */
  clear: { top: number; bottom: number; right: number };
  /** Corners of the picture with something in them: the stick, the thumb buttons, the map, the card of the man. */
  covers?: readonly Cover[];
  /** The view that hangs on the man and not on the ball. */
  onMan: boolean;
  reduced: boolean;
  /** How far to look ahead, 0 to 1. */
  ahead: number;
}

/** What may never leave the picture, and the frame in which it is wanted: the gap between the two is where the camera stays calm. */
const HARD: Frame = { side: 0.93, bottom: 0.84, top: 0.86 }, WANTED: Frame = { side: 0.78, bottom: 0.64, top: 0.62 };
const SHOT: Frame = { side: 0.85, bottom: 0.76, top: 0.84 }, WHOLE: Frame = { side: 1, bottom: 1, top: 1 };
const within = (frame: Frame, clear: CameraOptions['clear']): Frame => ({ side: frame.side, top: Math.min(frame.top, clear.top), bottom: Math.min(frame.bottom, clear.bottom) });

/** How much wider the picture may get for the man a tap would reach: enough to see most of them, too little to notice. */
const WIDER = 1.12;
/** And while a pass is loaded, or for where a high ball comes down. */
const FOR_A_PASS = 1.45;

export interface CameraAim {
  pose: CameraPose;
  /** What the picture must hold, the most important first, and how wide it may get for that. */
  hold: CameraPoint[];
  most: number;
  /** No closing in for now: a shot or a pass is being loaded, or the ball is in the air. */
  steady: boolean;
  /** It matters now that the goal comes into the picture. */
  quick: boolean;
}

/** Keeps the looking point so far inside the lines that little but pitch is seen: below it about half the height of the picture, above it far more. */
function overPitch(pose: CameraPose, { half, scale }: CameraScene, aspect: number): CameraPose {
  const x = Math.max(3, half.x + 5.5 * scale - pose.height * aspect * 0.41), near = half.z + (scale < 1 ? -1.5 : 3) - pose.height * 0.6, far = -half.z + pose.height * 0.8;
  return { x: clamp(pose.x, -x, x), z: near > far ? clamp(pose.z, far, near) : (near + far) / 2, height: pose.height };
}

/** The picture a scene asks for, as if the camera could be there at once. */
export function aimCamera(scene: CameraScene, options: CameraOptions, lead = aimLead(scene, options)): CameraAim {
  const { ball, man, half, scale } = scene, { preset, aspect, onMan, reduced } = options, lens = { ...preset, aspect };
  const tall = (height: number) => heightFor(height, aspect, options.zoom), open = tall(preset.height * (scale < 1 ? 0.92 : 1) / options.zoom);
  const hard = within(HARD, options.clear), shot = within(SHOT, options.clear), wanted = within(WANTED, options.clear), goalX = half.x + 0.3 * scale, mouth = (x: number): CameraPoint[] => [{ x, z: -scene.goal.half }, { x, z: scene.goal.half }, { x, z: -scene.goal.half, y: scene.goal.height }];
  const body: CameraPoint = { x: man.x, z: man.z, y: 0.9 }, balls: CameraPoint = { x: ball.x, z: ball.z, y: Math.min(ball.y, 6) };
  // Whoever takes a restart is shown with the name over his head: on the far side it would be behind the score.
  const taker = scene.waiting ? [body, balls, { ...body, y: 2.3 }] : [body, balls];
  if (scene.stage === 'interval') return { pose: { x: reduced ? 0 : scene.drift * 10 * scale, z: 0, height: tall(39 * scale) }, hold: [], most: 99, steady: false, quick: false };
  if (scene.stage === 'kickoff') return { pose: { x: man.x * 0.15, z: man.z * 0.15, height: Math.max(open, tall(18 * scale)) }, hold: [body, balls], most: open * 1.8, steady: true, quick: false };
  const end = (Math.sign(ball.x) || 1) * goalX, far = Math.hypot(half.x - ball.x, ball.z);
  if (scene.stage !== 'play') {
    // A set piece in front of the goal is one picture from the ball to the net; whoever takes it is in it, and so is the keeper.
    const points = [...taker, ...mouth(end)];
    if (scene.stage === 'corner') points.push({ x: end - Math.sign(end) * 11.5 * scale, z: 0 });
    points.push(...scene.marks.slice(0, 1));
    const least = tall(preset.height * (scene.stage === 'penalty' ? 0.86 : scene.stage === 'corner' ? 1.05 : 0.95) / options.zoom);
    const middle = { x: mix(ball.x, end, 0.45), z: mix(ball.z, 0, 0.4), height: Math.min(least, open * 1.1) };
    middle.height = heightToHold(points, middle, open * 2.2, lens, shot);
    // At a corner the men are on the pitch side of the goal line, and behind it there is only the stand; the taker stays out from under the map.
    if (scene.stage === 'corner') middle.x = end - Math.sign(end) * Math.min(16 * scale, middle.height * aspect * 0.34 * options.clear.right);
    return { pose: shiftToHold(middle, points, lens, shot), hold: taker, most: open * 2.2, steady: true, quick: false };
  }
  if (scene.replay) {
    const points = [balls, ...(Math.abs(half.x - Math.abs(ball.x)) < 24 * scale ? mouth(end) : [])], middle = { x: ball.x, z: ball.z, height: open * 0.9 };
    middle.height = heightToHold(points, middle, open * 1.5, lens, shot);
    return { pose: shiftToHold(middle, points, lens, shot), hold: [balls], most: open * 1.5, steady: false, quick: false };
  }
  const share = onMan ? 0.18 : 0.55;
  const middle = { x: mix(man.x, ball.x, share) + lead.x, z: mix(man.z, ball.z, share) + lead.z + 0.05 * open, height: open };
  // Close to their goal the picture closes in, unless the player wants it to keep still.
  const ours = scene.owner === 'man' || scene.owner === 'ours', near = ours && !reduced ? clamp((27 * scale - far) / (9 * scale), 0, 1) : 0;
  middle.height = Math.max(tall(0), open * mix(1, 0.84, near));
  const { landing } = scene, cross = !!landing && Math.hypot(half.x - landing.x, landing.z) < 18 * scale;
  // A cross coming down in front of their goal belongs to nobody yet, but the next touch is a header at it.
  const wishes: CameraPoint[][] = [], finish = scene.shooting || cross || (scene.alone && far < 32 * scale) || (ours && far < 23 * scale);
  if (finish) { const points = mouth(goalX); if (scene.keeper && !onMan) points.push({ ...scene.keeper, y: 0.9 }); wishes.push(points); }
  if (landing) wishes.push([landing]);
  // What a drill asks for comes before the man a tap would reach, but a loaded pass before both.
  const { marks } = scene, pass = scene.receiver && [{ ...scene.receiver, y: 0.9 }];
  if (pass && scene.passing) wishes.push(pass);
  for (const mark of marks.slice(0, 3)) wishes.push([mark]);
  if (pass && !scene.passing) wishes.push(pass);
  const must = taker, most = open * (onMan ? 1.9 : 2.1);
  let pose = { ...overPitch(middle, scene, aspect), height: heightToHold(must, middle, most, lens, wanted) }, held = must;
  for (const wish of wishes) {
    // A wish may widen the picture, but only so far; a goal in front of a loaded shot is worth more of it than a man to pass to.
    const points = [...held, ...wish], limit = wish === wishes[0] && finish ? open * (scene.shooting ? 1.75 : 1.35) : open * (wish === pass && !scene.passing ? WIDER : marks.includes(wish[0]) ? 1.3 : FOR_A_PASS), frame = shot;
    const height = heightToHold(points, pose, Math.max(pose.height, limit), lens, frame);
    const { x, z } = room(points, height, lens, frame, pose.z);
    if (x && z) { held = points; pose = { ...pose, height }; } else if (wish === wishes[0] && finish) pose = shiftToHold({ ...pose, height: Math.max(pose.height, height) }, [balls, ...wish], lens, WHOLE);
  }
  pose = shiftToHold(pose, held, lens, held === must ? wanted : shot);
  if (held === must) pose = shiftToHold(overPitch(pose, scene, aspect), must, lens, hard);
  // The next target of a drill stays out from under the thumbs as well, and the man himself has the last word.
  pose = uncover(pose, held.includes(marks[0]) ? [marks[0], ...must] : must, lens, options.covers);
  return { pose, hold: must, most, steady: scene.shooting || scene.passing || (!scene.owner && ball.y > 1.2), quick: finish };
}

/**
 * How far the camera looks ahead: towards the goal the side with the ball attacks, and along the way the ball and the man take. A pass
 * of his own side takes the picture with it, so that whoever gets the ball sees at once whom he can play it to.
 */
export function aimLead(scene: CameraScene, { preset, aspect, reduced, onMan, zoom, ahead }: CameraOptions): { x: number; z: number } {
  const wide = heightFor(preset.height / zoom, aspect, zoom) * aspect, side = scene.owner === 'theirs' ? -0.07 : scene.owner ? 0.26 : scene.ball.vx > 5 ? 0.22 : 0.03, calm = ahead * (reduced ? 0.5 : 1);
  const x = side * wide + (scene.man.vx * 0.45 + scene.ball.vx * 0.7) * (onMan ? 0.6 : 1), z = (scene.man.vz * 0.35 + scene.ball.vz * 0.06);
  return { x: clamp(x, -wide * 0.4, wide * 0.4) * calm, z: clamp(z, -4, 4) * calm };
}

/** A damped spring without overshoot: starts softly, arrives softly. */
function glide(value: number, goal: number, speed: number, time: number, dt: number): [number, number] {
  const omega = 2 / time, x = omega * dt, decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), change = value - goal, step = (speed + omega * change) * dt;
  return [goal + (change + step) * decay, (speed - omega * step) * decay];
}

/** As fast as the picture may be pulled along by what it has to hold (m/s): a hard shot is slower, a switch to a man far away is not. */
const PULL = 36;

/** The camera itself: it follows the aim softly and never lets go of the man and the ball. */
export class BroadcastCamera {
  readonly pose: CameraPose = { x: 0, z: 0, height: 20 };
  private vx = 0;
  private vz = 0;
  private lead = { x: 0, z: 0 };
  private ready = false;

  /** The next picture is a new one: no pan from wherever the last one was. */
  cut(): void { this.ready = false; }
  get waiting(): boolean { return !this.ready; }

  /** Whether the play has jumped so far that a pan would only smear. */
  farFrom(scene: CameraScene, options: CameraOptions): boolean {
    const spot = inPicture({ x: scene.ball.x, z: scene.ball.z }, this.pose, { ...options.preset, aspect: options.aspect });
    return Math.abs(spot.x) > 1.05 || Math.abs(spot.y) > 1.05;
  }

  update(scene: CameraScene, options: CameraOptions, seconds: number): CameraPose {
    const dt = clamp(seconds, 0, 0.05), pose = this.pose, lens = { ...options.preset, aspect: options.aspect }, wish = aimLead(scene, options);
    if (!this.ready) {
      const aim = aimCamera(scene, options, this.lead = wish);
      Object.assign(pose, aim.pose); this.vx = this.vz = 0; this.ready = true;
      return pose;
    }
    // Looking ahead takes a moment: a ball that changes hands twice in a second does not throw the picture about.
    const ease = 1 - Math.exp(-dt / 0.45);
    this.lead.x += (wish.x - this.lead.x) * ease; this.lead.z += (wish.z - this.lead.z) * ease;
    const aim = aimCamera(scene, options, this.lead), widen = aim.pose.height > pose.height;
    if (widen || !aim.steady) pose.height += (aim.pose.height - pose.height) * (1 - Math.exp(-dt / (widen ? scene.passing ? 0.15 : aim.quick ? 0.2 : 0.35 : aim.quick ? 0.6 : 1.2)));
    // Small steps and dribbles happen inside a still picture; the more of the pitch it shows, the more of them.
    const still = aim.quick || scene.stage !== 'play' ? 0 : pose.height * 0.1, off = Math.hypot(aim.pose.x - pose.x, aim.pose.z - pose.z), keep = off > still ? 1 - still / off : 0;
    const time = scene.stage === 'play' ? scene.shooting ? 0.27 : scene.passing ? 0.35 : aim.quick ? 0.34 : 0.75 : 0.75;
    [pose.x, this.vx] = glide(pose.x, pose.x + (aim.pose.x - pose.x) * keep, this.vx, time, dt);
    [pose.z, this.vz] = glide(pose.z, pose.z + (aim.pose.z - pose.z) * keep, this.vz, time, dt);
    if (aim.hold.length) {
      const hard = within(HARD, options.clear);
      const height = heightToHold(aim.hold, pose, aim.most, lens, hard);
      if (height > pose.height) pose.height = Math.min(height, pose.height + 26 * dt);
      const held = uncover(shiftToHold(pose, aim.hold, lens, hard), aim.hold, lens, options.covers), dx = held.x - pose.x, dz = held.z - pose.z, way = Math.hypot(dx, dz), part = way > 0 ? Math.min(PULL * dt, way * dt / (dt + 0.04)) / way : 0;
      pose.x += dx * part; pose.z += dz * part;
    }
    return pose;
  }
}
