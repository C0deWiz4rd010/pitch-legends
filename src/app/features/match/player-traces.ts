import { MatchWeather } from '../../models/match.model';
import { PlayerTraces } from './player-material';
import type { FootballerDetail } from './three-player.factory';

/** What the renderer remembers per player: the traces of the match and how he is drawn. Never read by the simulation. */
export interface PlayerMarks extends PlayerTraces {
  /** Drawn as the simplified figure for the distance. */
  detail: FootballerDetail;
  history: PlayerTraceHistory;
  /** Seconds until his next visible breath in the cold. */
  breath: number;
  /** Tick at which the last slide was counted, so one slide stains once. */
  slideTick: number;
  /** Sum of the traces when they were last handed to the material. */
  shown: number;
}

export function newMarks(store: Map<string, PlayerMarks>, id: string, seed: number): PlayerMarks {
  const marks: PlayerMarks = { mud: 0, wet: 0, sweat: 0, seed: (seed % 997) / 997, detail: 'medium', history: new PlayerTraceHistory(), breath: 0.4 + (seed % 23) / 10, slideTick: -1, shown: 0 };
  store.set(id, marks);
  return marks;
}

/** Enter a higher detail level above its threshold and leave it below a separate lower threshold. */
export function figureDetail(previous: FootballerDetail, pixels: number, allowNear: boolean, modelled = false): FootballerDetail {
  // The modelled figure keeps its face and hands in the middle level; the full one is for close-ups and replays.
  if (modelled) {
    if (allowNear && pixels >= (previous === 'near' ? 150 : 175)) return 'near';
    return pixels >= (previous === 'far' ? 44 : 38) ? 'medium' : 'far';
  }
  if (allowNear && pixels >= (previous === 'near' ? 60 : 72)) return 'near';
  return pixels >= (previous === 'far' ? 30 : 24) ? 'medium' : 'far';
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
