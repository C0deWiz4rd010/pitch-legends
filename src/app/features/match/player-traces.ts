import { MatchWeather } from '../../models/match.model';
import { PlayerTraces } from './player-material';
import type { FootballerDetail } from './three-player.factory';

/** What the renderer remembers per player: the traces of the match. Never read by the simulation. */
export interface PlayerMarks extends PlayerTraces {
  history: PlayerTraceHistory;
  /** Seconds until his next visible breath in the cold. */
  breath: number;
  /** Tick at which the last slide was counted, so one slide stains once. */
  slideTick: number;
  /** Sum of the traces when they were last handed to the material. */
  shown: number;
}

export function newMarks(store: Map<string, PlayerMarks>, id: string, seed: number): PlayerMarks {
  const marks: PlayerMarks = { mud: 0, wet: 0, sweat: 0, seed: (seed % 997) / 997, history: new PlayerTraceHistory(), breath: 0.4 + (seed % 23) / 10, slideTick: -1, shown: 0 };
  store.set(id, marks);
  return marks;
}

/**
 * How tall a figure is on the screen, in device pixels: its true size at this distance (metres, `fov` in degrees). A camera that
 * looks down on it shortens its picture, but not the detail one can see on it. `pixelRatio` includes the render scale.
 */
export function figurePixels(height: number, distance: number, fov: number, viewportHeight: number, pixelRatio: number): number {
  return height / Math.max(0.1, distance) / (2 * Math.tan(fov * Math.PI / 360)) * viewportHeight * pixelRatio;
}

/** Device pixels at which a figure enters a level and, further down, leaves it again. */
interface DetailSteps { near: readonly [enter: number, leave: number]; medium: readonly [enter: number, leave: number] }
// The modelled figure keeps its face and hands in the middle level; the full one is for close-ups and replays.
const MODELLED_STEPS: DetailSteps = { near: [240, 205], medium: [32, 27] };
const BUILT_STEPS: DetailSteps = { near: [96, 80], medium: [32, 26] };
const RANK: Record<FootballerDetail, number> = { far: 0, medium: 1, near: 2 };
/** A level stays for at least this long (seconds), unless the size jumps by this factor: a cut of the camera is no flicker. */
const DETAIL_DWELL = 0.3, DETAIL_JUMP = 1.5;

/** The level of detail for a figure of this height; `shownFor` is how long it has been drawn in its present one, in seconds. */
export function figureDetail(previous: FootballerDetail, pixels: number, allowNear: boolean, modelled = false, shownFor = Infinity): FootballerDetail {
  const { near, medium } = modelled ? MODELLED_STEPS : BUILT_STEPS;
  const levelAt = (size: number): FootballerDetail => allowNear && size >= near[previous === 'near' ? 1 : 0] ? 'near'
    : size >= medium[previous === 'far' ? 0 : 1] ? 'medium' : 'far';
  const wanted = levelAt(pixels);
  if (wanted === previous || shownFor >= DETAIL_DWELL || previous === 'near' && !allowNear) return wanted;
  return levelAt(RANK[wanted] > RANK[previous] ? pixels / DETAIL_JUMP : pixels * DETAIL_JUMP) === previous ? previous : wanted;
}

interface DetailedFigure { readonly detail: FootballerDetail; setDetail(level: FootballerDetail): void; finishPose?: unknown }
/** When each figure last changed its level. Pitch and touchline hand the same figure to each other, so they share this. */
const detailSince = new WeakMap<DetailedFigure, number>();

/** Draws the figure in the level that fits its size; `now` is the running clock of the renderer in seconds. */
export function fitDetail(model: DetailedFigure, pixels: number, allowNear: boolean, now: number): void {
  const detail = figureDetail(model.detail, pixels, allowNear, !!model.finishPose, now - (detailSince.get(model) ?? -Infinity));
  if (detail === model.detail) return;
  model.setDetail(detail);
  detailSince.set(model, now);
}

/** Presentation-only samples kept for the same twelve seconds as the match replay. */
export class PlayerTraceHistory {
  private static readonly CAPACITY = 128;
  private readonly ticks = new Int32Array(PlayerTraceHistory.CAPACITY);
  private readonly values = new Float32Array(PlayerTraceHistory.CAPACITY * 3);
  private cursor = 0;
  private count = 0;

  record(tick: number, traces: PlayerTraces): void {
    const previous = (this.cursor + PlayerTraceHistory.CAPACITY - 1) % PlayerTraceHistory.CAPACITY;
    if (this.count && tick - this.ticks[previous] < 6) return;
    this.ticks[this.cursor] = tick;
    this.values[this.cursor * 3] = traces.mud;
    this.values[this.cursor * 3 + 1] = traces.wet;
    this.values[this.cursor * 3 + 2] = traces.sweat;
    this.cursor = (this.cursor + 1) % PlayerTraceHistory.CAPACITY;
    this.count = Math.min(this.count + 1, PlayerTraceHistory.CAPACITY);
  }

  sample(tick: number, target: PlayerTraces): PlayerTraces {
    for (let age = 1; age <= this.count; age++) {
      const slot = (this.cursor + PlayerTraceHistory.CAPACITY - age) % PlayerTraceHistory.CAPACITY;
      if (this.ticks[slot] > tick) continue;
      target.mud = this.values[slot * 3];
      target.wet = this.values[slot * 3 + 1];
      target.sweat = this.values[slot * 3 + 2];
      return target;
    }
    target.mud = target.wet = target.sweat = 0;
    return target;
  }
}

/** How wet a shirt can get in this weather, 0 to 1. */
export function soakLimit(weather: MatchWeather): number {
  return weather === 'storm' ? 1 : weather === 'rain' ? 0.85 : weather === 'snow' ? 0.3 : 0;
}

/**
 * Advances the traces of one player by `dt` seconds of match time. Every slide tackle, dive to the ground and injury adds
 * dirt (more on a wet pitch); rain soaks the shirt within about two minutes; sweat follows the stamina that is left.
 * Returns whether anything changed enough to be drawn again.
 */
export function markPlayer(marks: PlayerMarks, action: string, actionTicks: number, fitness: number, weather: MatchWeather, dt: number, actionStartedTick = 1): boolean {
  const down = action === 'slide' || action === 'fall' || action === 'injured' || action === 'keeper-dive' || action === 'keeper-smother' || action === 'bicycle-kick' || action === 'flying-header';
  if (down && actionTicks < 40 && marks.slideTick !== actionStartedTick) {
    marks.mud = Math.min(1, marks.mud + (weather === 'clear' ? 0.16 : 0.26));
    marks.slideTick = actionStartedTick;
  } else if (!down) marks.slideTick = -1;
  const limit = soakLimit(weather);
  marks.wet = Math.min(limit, marks.wet + dt * limit / 110);
  const sweat = Math.max(0, Math.min(1, (78 - fitness) / 48));
  marks.sweat += (sweat - marks.sweat) * Math.min(1, dt * 0.5);
  const sum = marks.mud + marks.wet + marks.sweat;
  if (Math.abs(sum - marks.shown) < 0.01) return false;
  marks.shown = sum;
  return true;
}

/** Whether a puff of breath leaves the player now: every two to three seconds at rest, more often when he runs. */
export function breathDue(marks: PlayerMarks, dt: number, speed: number): boolean {
  marks.breath -= dt * (1 + Math.min(1, speed / 6) * 1.4);
  if (marks.breath > 0) return false;
  marks.breath = 2 + marks.seed * 1.2;
  return true;
}
