import { isCrossedRestart } from '../src/app/core/football/set-pieces';
import type { PitchGeometry } from '../src/app/core/football/match-types';
import type { ArcadeMatch } from '../src/app/core/services/arcade-match';
import type { MatchCommand, Side } from '../src/app/models/match.model';

/**
 * How goals come about. Every shot and every goal has exactly one kind, the first that fits in this order:
 *   penalty    straight from the spot; what follows a save is a rebound
 *   corner     the attack after a corner, until the ball is cleared, lost or out (so goals per corner are these goals over the corners taken)
 *   freeKick   the same after a free kick that was shot or crossed
 *   rebound    the second ball after a save, a block or the woodwork
 *   cross      a header, or a shot within a second of taking a cross
 *   cutBack    a shot within a second of taking a low ball that came back from beside the goal
 *   longShot   from outside the penalty area
 *   oneOnOne   only the keeper left: the situation in which he comes out of his goal (the rule of keeperIsAlone in ai/keeper.ts)
 *   rest       everything else: a shot with defenders in front of him, and own goals without a shot
 */
export const GOAL_KINDS = ['oneOnOne', 'cross', 'longShot', 'cutBack', 'corner', 'freeKick', 'penalty', 'rebound', 'rest'] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];

type DeadBall = 'penalty' | 'corner' | 'freeKick';
/** A spot seen from the goal that is attacked (m): how far in front of its line, and how far from its middle to either side. */
interface Spot { depth: number; aside: number }

/** What is known about an attempt as it is struck, or about the last touch of a man who carries the ball in. */
export interface Attempt extends Spot {
  from?: DeadBall;
  rebound?: boolean;
  header?: boolean;
  alone?: boolean;
  /** The pass of a team-mate he struck it from, if that was no more than a second ago. `high` if it rose above the knee on its way. */
  pass?: Spot & { cross: boolean; high: boolean };
}

/** The line between what counts as back and what is only square (m). */
const BACK = 2;

export function goalKind(attempt: Attempt, pitch: PitchGeometry): GoalKind {
  const { from, pass, depth, aside } = attempt, scale = pitch.length / 105;
  if (from) return from;
  if (attempt.rebound) return 'rebound';
  if (attempt.header) return 'cross';
  // Beside the goal: nearer to its line than the penalty area reaches and outside the goal area.
  if (pass && !pass.high && pass.depth < pitch.penaltyDepth && pass.aside > pitch.goalWidth / 2 + pitch.goalAreaDepth && depth - pass.depth > BACK * scale && aside < pass.aside) return 'cutBack';
  if (pass?.cross) return 'cross';
  if (depth > pitch.penaltyDepth || aside > pitch.penaltyHalfWidth) return 'longShot';
  return attempt.alone ? 'oneOnOne' : 'rest';
}

interface Note { side: Side; kind: GoalKind; /** Only the keeper was left, from wherever he shot. */ alone: boolean }
export interface Goal extends Note { /** Nobody shot: he ran into the goal with it. */ carried: boolean; ownGoal: boolean }
export type KindCount = Record<GoalKind, { shots: number; goals: number }>;

/** A second from taking the pass to the shot (ticks). */
const SOON = 60;
/** How long a shot or a man who carried the ball explains a goal (ticks). */
const EXPLAINS = 180;
/** An attack after a dead ball is over after this time at the latest (ticks), when the other side has had the ball this long, or this far away from the goal (share of the pitch). */
const ATTACK = 15 * 60, LOST = 30, AWAY = 0.4;

/** Watches a match without touching it: step the match through `step` and read `goals`, `shots` and the dead balls afterwards. */
export class GoalWatch {
  readonly goals: Goal[] = [];
  readonly shots: Note[] = [];
  /** Corners, penalties and free kicks at goal or into the area that were taken. */
  readonly taken: Record<DeadBall, number> = { corner: 0, freeKick: 0, penalty: 0 };
  /** How the one on ones with a keeper ended: 'smother won', 'spread poked' and so on. */
  readonly duels: Record<string, number> = {};
  private attack: { from: DeadBall; side: Side; since: number; lost: number } | null = null;
  private pass: (Spot & { cross: boolean; high: boolean; side: Side; by: string }) | null = null;
  /** The shot that is on its way, and the man who last had the ball near the goal. */
  private live: (Note & { tick: number }) | null = null;
  private carrier: (Note & { tick: number }) | null = null;
  private owner: { id: string; since: number } | null = null;

  constructor(private readonly m: ArcadeMatch) {}

  step(dt: number, command: MatchCommand): void {
    const { m } = this, rule = { ...m.rule }, ball = { x: m.ball.x, y: m.ball.y, z: m.ball.z }, logged = m.shotLog.length, events = m.events.length;
    const attempts = { ...m.passAttempts }, score = { home: m.homeScore, away: m.awayScore }, crossing = m.football.pendingKick?.type === 'cross';
    const rebound = m.football.rebound && m.tick <= m.football.rebound.untilTick ? m.football.rebound.side : null;
    // A goal puts everybody back into his own half within the same step.
    const places = m.actors.map(({ x, y }) => ({ x, y }));
    m.step(dt, command);
    const duel = m.football.lastKeeperDuel;
    if (duel?.tick === m.tick) this.duels[`${duel.kind} ${duel.outcome}`] = (this.duels[`${duel.kind} ${duel.outcome}`] ?? 0) + 1;

    for (const side of ['home', 'away'] as const) if (m.passAttempts[side] !== attempts[side]) {
      this.pass = { ...this.seen(side, ball), cross: crossing, high: false, side, by: m.lastPasser?.id ?? '' };
      this.carrier = null;
    }
    if (this.pass && m.ball.z > 0.6 && !m.ball.ownerId) this.pass.high = true;
    const from = rule.phase, side = rule.restartSide;
    if (side && m.rule.phase === 'playing' && (from === 'corner' || from === 'freeKick' || from === 'penalty')) {
      const spot = this.seen(side, ball);
      if (from !== 'freeKick' || m.shotLog.length > logged || isCrossedRestart(rule, spot.depth, spot.aside)) {
        this.taken[from]++;
        this.attack = { from, side, since: m.tick, lost: 0 };
      }
    }
    for (const shot of m.shotLog.slice(logged)) {
      const at: Spot = { depth: m.pitch.length - shot.x, aside: Math.abs(shot.y - m.pitch.width / 2) };
      const alone = this.alone(shot.side, at, m.attackDirection(shot.side) > 0 ? shot.y : m.pitch.width - shot.y, places);
      const kind = goalKind({ ...at, ...this.feed(shot.side, shot.playerId), rebound: rebound === shot.side, header: shot.kind === 'header', alone }, m.pitch);
      this.shots.push({ side: shot.side, kind, alone });
      this.live = { side: shot.side, kind, alone, tick: m.tick };
      if (this.attack?.from === 'penalty') this.attack = null;
    }
    for (const side of ['home', 'away'] as const) if (m[`${side}Score`] > score[side]) {
      const fits = (note: typeof this.live) => note?.side === side && m.tick - note.tick <= EXPLAINS ? note : undefined;
      const shot = fits(this.live), carried = shot ? undefined : fits(this.carrier), ownGoal = m.events.slice(events).some((event) => event.ownGoal);
      const kind = shot?.kind ?? carried?.kind ?? (this.attack?.side === side ? this.attack.from : 'rest');
      this.goals.push({ side, kind, alone: !!(shot ?? carried)?.alone, carried: !!carried, ownGoal });
    }
    this.follow(places);
  }

  /** Who has the ball now, and what of the past still counts. */
  private follow(places: readonly { x: number; y: number }[]): void {
    const { m } = this, owner = m.owner();
    if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') { this.attack = this.pass = this.live = this.carrier = this.owner = null; return; }
    if (this.attack) {
      if (owner && owner.side !== this.attack.side) this.attack.lost = owner.player.positionGroup === 'GK' ? LOST : this.attack.lost + 1;
      if (this.attack.lost >= LOST || m.tick - this.attack.since > ATTACK || this.seen(this.attack.side, m.ball).depth > m.pitch.length * AWAY) this.attack = null;
    }
    if (!owner) return;
    this.live = null;
    if (this.owner?.id !== owner.player.id) this.owner = { id: owner.player.id, since: m.tick };
    if (this.pass && this.pass.side !== owner.side) this.pass = null;
    const at = this.seen(owner.side, owner), alone = this.alone(owner.side, at, owner.y, places);
    this.carrier = at.depth < m.pitch.penaltyDepth ? { side: owner.side, kind: goalKind({ ...at, ...this.feed(owner.side, owner.player.id), alone }, m.pitch), alone, tick: m.tick } : null;
  }

  private feed(side: Side, id: string): Pick<Attempt, 'from' | 'pass'> {
    const { pass, attack, owner, m } = this, first = owner?.id !== id || m.tick - owner.since <= SOON;
    return { from: attack?.side === side ? attack.from : undefined, pass: pass && pass.side === side && pass.by !== id && first ? pass : undefined };
  }

  private seen(side: Side, { x, y }: { x: number; y: number }): Spot {
    const { length, width } = this.m.pitch;
    return { depth: this.m.attackDirection(side) > 0 ? length - x : x, aside: Math.abs(y - width / 2) };
  }

  /** As in keeperIsAlone, but with the places before the step: after a goal everybody is back in his own half already. */
  private alone(side: Side, { depth }: Spot, y: number, places: readonly { x: number; y: number }[]): boolean {
    const { m } = this;
    return depth <= 26 * m.pitch.length / 105 && !m.actors.some((actor, index) => actor.active && actor.side !== side && actor.player.positionGroup !== 'GK'
      && this.seen(side, places[index]).depth < depth + 1 && Math.abs(places[index].y - y) < 6);
  }
}

export function countKinds(watches: readonly Pick<GoalWatch, 'shots' | 'goals'>[]): KindCount {
  const count = Object.fromEntries(GOAL_KINDS.map((kind) => [kind, { shots: 0, goals: 0 }])) as KindCount;
  for (const { shots, goals } of watches) {
    for (const { kind } of shots) count[kind].shots++;
    for (const { kind } of goals) count[kind].goals++;
  }
  return count;
}
