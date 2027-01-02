import type { MatchSnapshot, PlayerRuntimeSnapshot } from '../../../models/match.model';
import { ACTION_DURATION_TICKS, actionIsPlaying } from '../../../core/football/action-timing';
import { FIELD_LENGTH, FIELD_WIDTH } from '../../../core/football/match-types';
import type { MoodKind } from './clips-emotion';
import type { PoseMood } from './pose-context';

/**
 * Who runs where in the seconds between a goal and its replay. The simulation stands still then; everything here is drawn only
 * and follows from the frame of the goal and the time since, so the same goal always looks the same.
 */

/** Pace of the scorer in ticks and m/s: up to `pace` by 18, on until `until`, at a stand by `stop`. The clips count on these. */
interface Run { pace: number; until: number; stop: number }
const TO_A_STAND: Run = { pace: 5.8, until: 34, stop: 58 };
const SLIDING: Run = { pace: 6.6, until: 40, stop: 98 };
const FLYING: Run = { pace: 5.4, until: 96, stop: 122 };
const START = 1.5, GATHER = 18;

/** Celebrations that end on the turf, and the ticks in which they scrape it. */
export function slidesOnTurf(variant: number, ticks: number): boolean { return (variant === 1 && ticks > 40 || variant === 10 && ticks > 49) && ticks < SLIDING.stop; }

function runOf(variant: number): Run { return variant === 1 || variant === 10 ? SLIDING : variant === 2 ? FLYING : TO_A_STAND; }
function pace(run: Run, ticks: number): number {
  if (ticks <= GATHER) return START + (run.pace - START) * Math.max(0, ticks) / GATHER;
  return ticks <= run.until ? run.pace : Math.max(0, run.pace * (run.stop - ticks) / (run.stop - run.until));
}
/** Metres covered by then, exactly the integral of `pace`. */
function covered(run: Run, ticks: number): number {
  const first = Math.min(ticks, GATHER), last = Math.min(Math.max(ticks, run.until), run.stop);
  return ((START + pace(run, first)) / 2 * first + run.pace * Math.max(0, Math.min(ticks, run.until) - GATHER) + (run.pace + pace(run, last)) / 2 * (last - run.until)) / 60;
}

/** Places around the scorer: angle from his direction to either side, distance, and what is done there. */
const SLOTS: readonly { angle: number; away: number; mood: MoodKind }[] = [
  { angle: 2.45, away: 0.74, mood: 'embrace' }, { angle: -2.45, away: 0.74, mood: 'embrace' },
  { angle: 1.75, away: 1.5, mood: 'applaud' }, { angle: -1.75, away: 1.5, mood: 'cheer' },
  { angle: 2.95, away: 1.75, mood: 'cheer' }, { angle: -2.3, away: 2.1, mood: 'cheer' },
];
const SADNESS: readonly MoodKind[] = ['hands-on-head', 'head-down', 'hands-on-hips', 'head-down', 'hands-on-head', 'hands-on-hips'];
const TOP = 7, GAS = 8, BRAKES = 7;
/** So close (m) two of them only get on purpose, in an embrace; and how much wider or later a man may run to keep that distance. */
const ELBOW_ROOM = 0.6, DETOURS = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1], WAITS = [0, 12, 24];

const smooth = (value: number, from: number, to: number) => { const t = Math.min(1, Math.max(0, (value - from) / (to - from))); return t * t * (3 - 2 * t); };
const turned = (from: number, to: number, share: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;
function face(player: PlayerRuntimeSnapshot, angle: number): void { player.facingX = Math.cos(angle); player.facingY = Math.sin(angle); }

interface Role { kind: 'scorer' | 'mate' | 'team' | 'beaten'; seed: number; mood: MoodKind; delay: number; x: number; y: number; /** Metres his way swings out to its left, round the scorer. */ round: number }

export class CelebrationStage {
  private base: MatchSnapshot | null = null;
  private scorerId = '';
  private variant = -1;
  private readonly roles: Role[] = [];
  private readonly moods: PoseMood[] = [];
  private heading = 0;
  private share = 1;
  private endX = 0;
  private endY = 0;

  /** Mood of the player at this place of the snapshot; valid until the next call of `stage`. */
  moodAt(index: number): PoseMood | undefined { return this.moods[index]?.kind ? this.moods[index] : undefined; }

  /** Writes places, directions and actions of everybody into `out`, a copy of `base` that may be overwritten. */
  stage(base: MatchSnapshot, out: MatchSnapshot, scorerId: string, elapsed: number, variant: number): void {
    if (base !== this.base || scorerId !== this.scorerId || variant !== this.variant) this.cast(base, scorerId, variant);
    if (!this.roles.length) return;
    const ticks = Math.max(0, elapsed * 60), tick = base.tick + ticks, mirror = base.attackDirection;
    out.tick = tick;
    for (let index = 0; index < base.players.length; index++) {
      const from = base.players[index], to = Object.assign(out.players[index], from), role = this.roles[index], mood = this.moods[index];
      mood.kind = ''; mood.x = mood.y = undefined;
      if (!from.active) continue;
      if (role.kind === 'scorer') this.runOff(from, to, ticks, variant, mirror);
      else if (role.kind === 'mate') this.runIn(from, to, role, mood, ticks, mirror);
      else this.stay(from, to, role, mood, ticks, tick);
      if (role.kind === 'scorer') { to.action = 'celebrate'; to.actionStartedTick = base.tick; }
    }
  }

  private cast(base: MatchSnapshot, scorerId: string, variant: number): void {
    this.base = base; this.scorerId = scorerId; this.variant = variant;
    this.roles.length = 0;
    const scorer = base.players.find((player) => player.id === scorerId);
    if (!scorer) return;
    // Off towards the nearer corner of the goal he has just hit.
    const cornerX = scorer.x > FIELD_LENGTH / 2 ? FIELD_LENGTH - 2 : 2, cornerY = scorer.y > FIELD_WIDTH / 2 ? FIELD_WIDTH - 2 : 2;
    const room = Math.hypot(cornerX - scorer.x, cornerY - scorer.y), run = runOf(variant), way = covered(run, run.stop);
    this.heading = Math.atan2(cornerY - scorer.y, cornerX - scorer.x);
    this.share = Math.min(1, Math.max(0.2, room - 0.5) / way);
    this.endX = scorer.x + Math.cos(this.heading) * way * this.share; this.endY = scorer.y + Math.sin(this.heading) * way * this.share;
    for (let index = 0; index < base.players.length; index++) {
      const player = base.players[index], seed = hash(base.tick, index), own = player.side === scorer.side;
      this.moods[index] ??= { kind: '', since: 0 };
      this.roles.push({
        kind: player === scorer ? 'scorer' : own ? 'team' : 'beaten', seed, delay: own ? 2 + seed % 14 : 10 + seed % 34, x: 0, y: 0, round: 0,
        mood: own ? seed % 3 ? 'cheer' : 'applaud' : player.action.startsWith('keeper-') ? 'kneel' : SADNESS[seed % SADNESS.length],
      });
    }
    // The nearest six run to him. Each takes the free place he reaches without running through the scorer.
    const near = base.players.map((player, index) => ({ index, away: Math.hypot(player.x - this.endX, player.y - this.endY) }))
      .filter(({ index }) => this.roles[index].kind === 'team' && base.players[index].active && !base.players[index].action.startsWith('keeper-'))
      .sort((a, b) => a.away - b.away).slice(0, SLOTS.length);
    const lying = variant === 1 || variant === 10, free = SLOTS.map((slot) => ({
      mood: lying && slot.mood === 'embrace' ? 'cheer' as const : slot.mood,
      x: this.endX + Math.cos(this.heading + slot.angle) * (slot.away + (lying ? 0.55 : 0)), y: this.endY + Math.sin(this.heading + slot.angle) * (slot.away + (lying ? 0.55 : 0)),
    }));
    for (const { index } of near) {
      const player = base.players[index];
      // The first ones there throw themselves at him, even if that is a step further.
      const cost = (slot: { x: number; y: number; mood: MoodKind }) => Math.hypot(slot.x - player.x, slot.y - player.y) - (slot.mood === 'embrace' ? 1.5 : 0);
      const best = free.reduce((chosen, slot, i) => cost(slot) < cost(free[chosen]) - 0.3 ? i : chosen, 0), [slot] = free.splice(best, 1);
      // Coming from the front he runs round the scorer, not through him.
      const dx = slot.x - player.x, dy = slot.y - player.y, length = Math.max(0.01, Math.hypot(dx, dy)), ex = this.endX - player.x, ey = this.endY - player.y;
      const share = (ex * dx + ey * dy) / (length * length), beside = (dx * ey - dy * ex) / length;
      const round = share > 0.02 && share < 0.98 && Math.abs(beside) < 1.1 ? (beside > 0 ? -1 : 1) * Math.min(2.4, (1.1 - Math.abs(beside)) / Math.sin(share * Math.PI)) : 0;
      Object.assign(this.roles[index], { kind: 'mate', mood: slot.mood, x: slot.x, y: slot.y, round });
      this.sidestep(base, player, scorer, this.roles[index], length);
    }
  }

  /** The scorer is on the move himself: the first way round him on which the two do not meet, or the one that leaves most room. */
  private sidestep(base: MatchSnapshot, from: PlayerRuntimeSnapshot, scorer: PlayerRuntimeSnapshot, role: Role, whole: number): void {
    const { round, delay } = role, him = { ...scorer }, me = { ...from }, mood: PoseMood = { kind: '', since: 0 };
    let best = -1, chosen = { round, delay };
    for (const wait of WAITS) for (const detour of DETOURS) {
      // A short way with a wide bend would be run faster than anybody runs.
      if (detour && Math.abs(round + detour) > whole * 0.4) continue;
      role.round = round + detour; role.delay = delay + wait;
      let room = Infinity;
      for (let ticks = 0; ticks <= 160 && room > best; ticks += 2) {
        this.runOff(scorer, him, ticks, this.variant, base.attackDirection);
        this.runIn(from, me, role, mood, ticks, base.attackDirection);
        room = Math.min(room, Math.hypot(me.x - him.x, me.y - him.y));
      }
      if (room > best) { best = room; chosen = { round: role.round, delay: role.delay }; }
      if (best >= ELBOW_ROOM) { Object.assign(role, chosen); return; }
    }
    Object.assign(role, chosen);
  }

  private runOff(from: PlayerRuntimeSnapshot, to: PlayerRuntimeSnapshot, ticks: number, variant: number, mirror: 1 | -1): void {
    const run = runOf(variant), way = covered(run, ticks) * this.share, speed = pace(run, ticks) * this.share;
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading), look = turned(Math.atan2(from.facingY, from.facingX), this.heading, smooth(ticks, 0, 20));
    to.x = from.x + cos * way; to.y = from.y + sin * way; to.vx = cos * speed; to.vy = sin * speed;
    to.animationDistance = (from.animationDistance ?? 0) + way;
    face(to, look);
    if (variant !== 2 || ticks < 22) return;
    // The aeroplane flies the curves it leans into; its banking clip has the same period.
    const turn = Math.PI * 2 / 84, fade = smooth(speed, 0, 3) * smooth(ticks, 22, 40), swing = 0.24 * fade * mirror;
    const left = Math.sin((ticks - 22) * turn) * swing, drift = Math.cos((ticks - 22) * turn) * turn * 60 * swing;
    to.x += sin * left; to.y -= cos * left; to.vx += sin * drift; to.vy -= cos * drift;
    face(to, turned(look, Math.atan2(to.vy, to.vx), smooth(speed, 0.5, 2.5)));
  }

  private runIn(from: PlayerRuntimeSnapshot, to: PlayerRuntimeSnapshot, role: Role, mood: PoseMood, ticks: number, mirror: 1 | -1): void {
    const dx = role.x - from.x, dy = role.y - from.y, whole = Math.max(0.01, Math.hypot(dx, dy)), seconds = Math.max(0, ticks - role.delay) / 60;
    // Up to top speed and down again so that he comes to a stand on his place.
    const top = Math.min(TOP + role.seed % 5 * 0.15, Math.sqrt(2 * whole * GAS * BRAKES / (GAS + BRAKES)));
    const up = top / GAS, brakeAt = up + (whole - top * top / 2 * (1 / GAS + 1 / BRAKES)) / top, end = brakeAt + top / BRAKES;
    const speed = seconds < up ? GAS * seconds : seconds < brakeAt ? top : Math.max(0, top - BRAKES * (seconds - brakeAt));
    const way = seconds < up ? GAS * seconds * seconds / 2 : seconds < brakeAt ? top * (seconds - up / 2) : whole - speed * speed / (2 * BRAKES);
    const ux = dx / whole, uy = dy / whole, left = whole - way, arc = way / whole * Math.PI;
    const aside = Math.sin(arc) * role.round, slope = Math.cos(arc) * role.round * Math.PI / whole, steep = Math.hypot(1, slope);
    const cos = (ux - uy * slope) / steep, sin = (uy + ux * slope) / steep;
    to.x = from.x + ux * way - uy * aside; to.y = from.y + uy * way + ux * aside; to.vx = cos * speed; to.vy = sin * speed;
    to.animationDistance = (from.animationDistance ?? 0) + way;
    const start = turned(Math.atan2(from.facingY, from.facingX), Math.atan2(sin, cos), smooth(ticks, role.delay - 2, role.delay + 14));
    // The last steps he turns to the man of the moment.
    face(to, turned(start, Math.atan2(this.endY - to.y, this.endX - to.x), smooth(left, 1.3, 0.1)));
    to.action = speed > 5 ? 'sprint' : speed > 0.5 ? 'jog' : 'idle';
    to.actionStartedTick = 0;
    const base = this.base!.tick, there = left < 0.35;
    mood.kind = there ? role.mood : 'join';
    mood.since = Math.round(base + role.delay + (there ? end * 60 - 12 : 0));
    if (there) { mood.x = this.endX * mirror; mood.y = this.endY; }
  }

  /** Everybody else runs out his last steps, finishes what he was doing and then shows what he thinks of it. */
  private stay(from: PlayerRuntimeSnapshot, to: PlayerRuntimeSnapshot, role: Role, mood: PoseMood, ticks: number, tick: number): void {
    const decay = Math.exp(-ticks / 20), way = (1 - decay) / 3, speed = Math.hypot(from.vx, from.vy);
    to.x = from.x + from.vx * way; to.y = from.y + from.vy * way; to.vx = from.vx * decay; to.vy = from.vy * decay;
    to.animationDistance = (from.animationDistance ?? 0) + speed * way;
    if (actionIsPlaying(from.action, from.actionStartedTick, tick)) return;
    to.action = speed * decay > 0.5 ? 'jog' : 'idle';
    if (role.kind === 'team') face(to, turned(Math.atan2(from.facingY, from.facingX), Math.atan2(this.endY - to.y, this.endX - to.x), smooth(ticks, 6, 46)));
    const since = Math.max(this.base!.tick + role.delay, from.actionStartedTick + (ACTION_DURATION_TICKS[from.action] ?? 0));
    if (tick < since) return;
    mood.kind = role.mood; mood.since = since;
  }
}

/** The same draw for the same goal and player, in every showing of it. */
export function hash(tick: number, index: number): number {
  let value = Math.imul((Math.floor(tick) + 1) ^ Math.imul(index + 1, 0x9e3779b1), 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return (value ^ (value >>> 16)) >>> 0;
}
