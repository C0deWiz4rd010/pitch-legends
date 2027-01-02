import { ACTION_CONTACT_TICKS, isDown } from '../../core/football/action-timing';
import { BALL_RADIUS, SpinningBall, ballAtX } from '../../core/football/ball-physics';
import { BodyKind, Impact, impactOf, missCloseness } from '../../core/football/impact';
import { ArcadeActor, MATCH_TICK, len2 } from '../../core/football/match-types';
import type { ArcadeMatch } from '../../core/services/arcade-match';
import type { Side } from '../../models/match.model';

/** Two bodies that met in this tick, or one that came down on the turf. */
export interface BodyImpact extends Impact {
  kind: BodyKind;
  /** Who went in, and who was hit; a man who lands on the turf was hit by nobody. */
  actorId: string | null;
  victimId: string | null;
  x: number;
  y: number;
  /** Unit direction of the hit, in the space of the match. */
  dirX: number;
  dirY: number;
  /** The body meets the turf a moment after the hit that brought it down: a thud and dust, but the picture runs on. */
  landing: boolean;
  /** Metres to the ball. Far away from it a hit is heard softly and stops nothing. */
  ballDistance: number;
}

/** A shot that went just past the frame. `closeness` 0 to 1. */
export interface NearMiss { side: Side; closeness: number }

/** Ticks from the start of a fall until the body lies on the turf (see the clips in animation/clips-contact.ts). */
export const LANDING_TICKS = 14;
/** What the outcome of a tackle adds to the speed at which the two met: both feet on the ball jar more than a foot that only pokes it away. */
const OUTCOME = { won: 1, poked: 0.85, blocked: 1.25, foul: 1.2, missed: 0 } as const;
/** A ball that hit the frame first has had its gasp. */
const POST_TICKS = 90;
const STRIDE = 4;

/**
 * Watches the match from outside: what it looked like before a tick and after it tells who ran into whom and how hard. The match has no
 * notion of this and never hears of it, so replays, the headless engine and the golden matches stay as they are.
 */
export class ImpactWatch {
  /** Refilled by every `after`; the entries are new objects, hits are rare. */
  readonly hits: BodyImpact[] = [];
  nearMiss: NearMiss | null = null;

  private readonly earlier = new Float64Array(44 * STRIDE);
  private readonly ball: SpinningBall = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, topspin: 0 };
  private ownerId: string | null = null;
  private duelActor: string | null = null;
  private duelCarrier: string | null = null;
  private shotSide: Side | null = null;
  private tick = -1;
  private postTick = -Infinity;
  private eventCount = 0;

  /** Call right before the match steps. */
  before(match: ArcadeMatch): void {
    const { actors, ball } = match, data = this.earlier;
    for (let index = 0; index < actors.length; index++) {
      const actor = actors[index], at = index * STRIDE;
      data[at] = actor.x; data[at + 1] = actor.y; data[at + 2] = actor.vx; data[at + 3] = actor.vy;
    }
    const own = this.ball;
    own.x = ball.x; own.y = ball.y; own.z = ball.z; own.vx = ball.vx; own.vy = ball.vy; own.vz = ball.vz; own.spin = ball.spin; own.topspin = ball.topspin;
    this.ownerId = ball.ownerId;
    this.duelActor = match.football.shoulderDuel?.actorId ?? null;
    this.duelCarrier = match.football.shoulderDuel?.carrierId ?? null;
    this.shotSide = match.activeShot?.side ?? null;
    this.tick = match.tick;
    this.eventCount = match.events.length;
  }

  /** Call right after it; fills `hits` and `nearMiss`. */
  after(match: ArcadeMatch): void {
    this.hits.length = 0;
    this.nearMiss = null;
    if (match.tick !== this.tick + 1) return;
    this.watchTackle(match);
    this.watchBodies(match);
    this.watchDuel(match);
    this.watchMiss(match);
  }

  private watchTackle(match: ArcadeMatch): void {
    const tackle = match.football.lastTackle;
    if (!tackle || tackle.tick !== match.tick || tackle.outcome === 'missed') return;
    const at = match.actors.findIndex((actor) => actor.player.id === tackle.actorId);
    if (at < 0) return;
    const victim = this.ownerId === tackle.actorId ? -1 : match.actors.findIndex((actor) => actor.player.id === this.ownerId);
    // A ball that ran loose is only kicked away: there is nobody to run into.
    const speed = victim < 0 ? this.pace(at) * 0.5 : this.closing(at, victim) * OUTCOME[tackle.outcome];
    // The action began exactly so long ago; on a foul the players may already have been moved for the restart.
    const sliding = match.actors[at].action === 'slide' || match.tick - match.actors[at].actionStartedTick === ACTION_CONTACT_TICKS.slide;
    this.add(match, sliding ? 'slide' : 'tackle', speed, at, victim);
  }

  /** Whoever staggers or goes down since this tick was hit: by the tackle above, in the shoulder duel, or by running into somebody. */
  private watchBodies(match: ArcadeMatch): void {
    const { actors, tick } = match;
    for (let index = 0; index < actors.length; index++) {
      const actor = actors[index];
      if (!actor.active) continue;
      if (actor.action === 'fall' && tick - actor.actionStartedTick === LANDING_TICKS && isDown(actor, tick)) {
        this.add(match, 'fall', 4 + this.pace(index), -1, index, true);
        continue;
      }
      if (actor.actionStartedTick !== tick || (actor.action !== 'stumble' && actor.action !== 'fall' && actor.action !== 'injured')) continue;
      const down = actor.action !== 'stumble', known = this.hits.find((hit) => hit.victimId === actor.player.id && !hit.landing);
      if (known) { if (down) { known.step = 3; known.strength = 1; } continue; }
      const id = actor.player.id, duel = id === this.duelActor || id === this.duelCarrier;
      const { other, speed } = duel ? this.duelPartner(match, index) : this.runInto(match, actor);
      if (other >= 0) this.add(match, down ? 'fall' : 'shoulder', speed, other, index);
    }
  }

  /** The ball changes hands at the end of a shoulder duel without anybody losing his feet. */
  private watchDuel(match: ArcadeMatch): void {
    if (!this.duelActor || match.football.shoulderDuel || this.hits.length || match.ball.ownerId !== this.duelActor) return;
    const at = match.actors.findIndex((actor) => actor.player.id === this.duelActor), carrier = match.actors.findIndex((actor) => actor.player.id === this.duelCarrier);
    if (at >= 0 && carrier >= 0) this.add(match, 'shoulder', 0, at, carrier);
  }

  private duelPartner(match: ArcadeMatch, index: number): { other: number; speed: number } {
    const id = match.actors[index].player.id === this.duelActor ? this.duelCarrier : this.duelActor;
    // Side by side they hardly close in on each other; what throws him off is the shove at the pace they run at.
    return { other: match.actors.findIndex((actor) => actor.player.id === id), speed: this.pace(index) };
  }

  private runInto(match: ArcadeMatch, actor: ArcadeActor): { other: number; speed: number } {
    let other: ArcadeActor | undefined, speed = 0;
    for (const contact of match.collisions.contacts) {
      if ((contact.a !== actor && contact.b !== actor) || contact.speed < speed) continue;
      speed = contact.speed; other = contact.a === actor ? contact.b : contact.a;
    }
    return { other: other ? match.actors.indexOf(other) : -1, speed };
  }

  /** Where a shot crossed the goal line, taken from its own flight: the ball is already put down for the restart when the tick is over. */
  private watchMiss(match: ArcadeMatch): void {
    for (let index = this.eventCount; index < match.events.length; index++) if (match.events[index].messageKey === 'match.post') this.postTick = match.tick;
    const { ball, shotSide } = this, { length, width, goalWidth, goalHeight } = match.pitch;
    if (!shotSide || match.tick - this.postTick < POST_TICKS && match.tick >= this.postTick) return;
    const direction = match.attackDirection(shotSide), out = match.config.smallSided ? -BALL_RADIUS : BALL_RADIUS;
    if (ball.vx * direction <= 0) return;
    const crossing = ballAtX(ball, direction > 0 ? length + out : -out, match.config.weather !== 'clear', MATCH_TICK);
    if (!crossing || match.phase === 'goalReplay') return;
    const closeness = missCloseness(crossing.y - width / 2, crossing.z, goalWidth, goalHeight);
    if (closeness > 0) this.nearMiss = { side: shotSide, closeness };
  }

  private add(match: ArcadeMatch, kind: BodyKind, speed: number, actor: number, victim: number, landing = false): void {
    const data = this.earlier, from = (actor >= 0 ? actor : victim) * STRIDE, to = victim * STRIDE;
    let x = data[from], y = data[from + 1], dirX = data[from + 2], dirY = data[from + 3];
    if (actor >= 0 && victim >= 0) {
      dirX = data[to] - x; dirY = data[to + 1] - y;
      x = (x + data[to]) / 2; y = (y + data[to + 1]) / 2;
    }
    const length = len2(dirX, dirY) || 1;
    this.hits.push({
      ...impactOf(kind, speed), kind, x, y, dirX: dirX / length, dirY: dirY / length, landing, ballDistance: len2(x - this.ball.x, y - this.ball.y),
      actorId: actor >= 0 ? match.actors[actor].player.id : null, victimId: victim >= 0 ? match.actors[victim].player.id : null,
    });
  }

  private pace(index: number): number {
    return len2(this.earlier[index * STRIDE + 2], this.earlier[index * STRIDE + 3]);
  }

  private closing(a: number, b: number): number {
    const data = this.earlier;
    return len2(data[a * STRIDE + 2] - data[b * STRIDE + 2], data[a * STRIDE + 3] - data[b * STRIDE + 3]);
  }
}
