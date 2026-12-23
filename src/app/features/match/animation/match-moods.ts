import type { ArcadeMatch } from '../../../core/services/arcade-match';
import { FIELD_LENGTH, FIELD_WIDTH } from '../../../core/football/match-types';
import type { MatchEvent, PlayerRuntimeSnapshot, RuleState, Side } from '../../../models/match.model';
import { hash } from './celebration-stage';
import type { MoodKind } from './clips-emotion';
import type { PoseMood } from './pose-context';

/**
 * What the players think of what has just happened: read from the match while it is drawn, never written to it. Every mood is
 * kept with the ticks it lasts, so a replay of those ticks shows it again.
 */

interface Entry { kind: MoodKind; from: number; to: number; /** Ends with the stoppage. */ rest: boolean; placed: boolean; x: number; y: number }
interface Log { entries: Entry[]; next: number }
/** What the renderer draws: a live state or a replayed snapshot. */
interface Shown { tick: number; players: readonly PlayerRuntimeSnapshot[]; ball: { ownerId: string | null; x: number; y: number } }

const KEPT = 6;
/** Below this much stamina he bends over as soon as the ball is out: who has run the most gets there in the last quarter. */
const TIRED = 72;
/** Metres of a pass worth a hand from those who see it. */
const FINE_PASS = 24;
const SADNESS: readonly MoodKind[] = ['hands-on-hips', 'head-down', 'hands-on-head', 'head-down', 'hands-on-hips'];

export class MatchMoods {
  private readonly logs = new Map<string, Log>();
  private readonly mood: PoseMood = { kind: '', since: 0, x: undefined, y: undefined };
  private events = -1;
  private tick = -1;
  private rule: RuleState | null = null;
  private stopped = false;
  private shot: { id: string; side: Side; tick: number } | null = null;
  private foul: { id: string; card: boolean; offside: boolean } | null = null;
  private conceded: Side | null = null;
  private owner: string | null = null;
  private ownerX = 0;
  private ownerY = 0;

  reset(): void {
    for (const log of this.logs.values()) for (const entry of log.entries) entry.to = -Infinity;
    this.events = this.tick = -1; this.rule = null; this.stopped = false;
    this.shot = this.foul = null; this.conceded = null; this.owner = null;
  }

  /** Once for every live picture; costs next to nothing while nothing happens. */
  observe(match: ArcadeMatch, state: Shown): void {
    // Another match, a restored one, or a first look into a running one: what happened before is unknown.
    if (match.tick < this.tick || match.events.length < this.events) this.reset();
    this.tick = match.tick;
    if (this.events < 0) this.events = match.events.length;
    for (; this.events < match.events.length; this.events++) this.note(match.events[this.events], match);
    const open = match.rule.phase === 'playing' || match.rule.phase === 'advantage';
    if (open) {
      if (this.stopped) this.resume(match.tick);
      this.watchPasses(match, state);
      return;
    }
    // The players are on their places one tick after the whistle.
    if (match.rule === this.rule || match.rule.elapsed <= 0) return;
    this.rule = match.rule; this.stopped = true; this.owner = null;
    this.halt(match, state);
  }

  /** What this player feels at this tick; one object for all, valid until the next call. `mirror` as for the space of the poses. */
  of(id: string, tick: number, mirror: 1 | -1): PoseMood | undefined {
    const log = this.logs.get(id);
    if (!log) return undefined;
    let found: Entry | undefined;
    for (const entry of log.entries) if (tick >= entry.from && tick < entry.to && (!found || entry.from > found.from)) found = entry;
    if (!found) return undefined;
    this.mood.kind = found.kind; this.mood.since = found.from;
    this.mood.x = found.placed ? found.x * mirror : undefined; this.mood.y = found.placed ? found.y : undefined;
    return this.mood;
  }

  private add(id: string, kind: MoodKind, from: number, ticks: number, rest = false, place?: { x: number; y: number }): void {
    let log = this.logs.get(id);
    if (!log) this.logs.set(id, log = { entries: Array.from({ length: KEPT }, () => ({ kind, from: 0, to: -Infinity, rest, placed: false, x: 0, y: 0 })), next: 0 });
    const entry = log.entries[log.next];
    log.next = (log.next + 1) % KEPT;
    entry.kind = kind; entry.from = from; entry.to = from + ticks; entry.rest = rest;
    entry.placed = !!place; entry.x = place?.x ?? 0; entry.y = place?.y ?? 0;
  }

  private note(event: MatchEvent, match: ArcadeMatch): void {
    const { type, playerId, side } = event, tick = match.tick;
    if (type === 'shot' && playerId && side) this.shot = { id: playerId, side, tick };
    else if ((type === 'save' || event.messageKey === 'match.post') && this.shot && tick - this.shot.tick < 150) {
      // Play goes on, so this only shows if he stands there and stares.
      this.add(this.shot.id, 'regret', tick + 8, 110);
    } else if (type === 'goal' && side) { this.conceded = side === 'home' ? 'away' : 'home'; this.shot = null; }
    else if ((type === 'foul' || type === 'yellow' || type === 'red') && playerId) this.foul = { id: playerId, card: type !== 'foul' || !!this.foul?.card, offside: event.messageKey === 'match.offside' };
  }

  private halt(match: ArcadeMatch, { players }: Shown): void {
    const { rule, tick } = match, { shot, foul, conceded } = this;
    this.shot = this.foul = null; this.conceded = null;
    const near = (player: PlayerRuntimeSnapshot, x: number, y: number) => Math.hypot(player.x - x, player.y - y);
    // Whoever takes the kick has other things on his mind, and so have the keepers.
    const free = players.filter((player) => player.active && near(player, rule.spotX, rule.spotY) > 1.8 && !player.action.startsWith('keeper-'));
    const busy = new Set<string>();
    const feel = (player: PlayerRuntimeSnapshot | undefined, kind: MoodKind, from: number, ticks: number, place?: { x: number; y: number }) => {
      if (!player || busy.has(player.id)) return;
      busy.add(player.id); this.add(player.id, kind, from, ticks, true, place);
    };
    if (rule.phase === 'kickoff' && conceded) {
      // They have walked back to the centre like this: it began before the picture came back.
      free.forEach((player, index) => {
        const draw = hash(tick, index);
        if (player.side === conceded) feel(player, SADNESS[draw % SADNESS.length], tick - 40 - draw % 60, 420 + draw % 200);
        else if (draw % 3 === 0) feel(player, 'applaud', tick - 40, 130 + draw % 80);
      });
    }
    if (foul) {
      const offender = free.find((player) => player.id === foul.id), referee = refereeSpot(rule.spotX, rule.spotY);
      feel(offender, 'protest', tick, foul.card ? 260 : 170, referee);
      if (foul.card) {
        const at = players.find((player) => player.id === foul.id);
        if (at) free.filter((player) => player.side === at.side && near(player, at.x, at.y) < 16).sort((a, b) => near(a, at.x, at.y) - near(b, at.x, at.y)).slice(0, 2)
          .forEach((player, index) => feel(player, index ? 'hands-on-head' : 'protest', tick + 14 + index * 12, 190, index ? undefined : referee));
      }
    }
    if (shot && tick - shot.tick < 300 && (rule.phase === 'goalKick' || rule.phase === 'corner')) {
      const shooter = free.find((player) => player.id === shot.id);
      feel(shooter, 'regret', tick, 230);
      if (shooter) feel(free.filter((player) => player.side === shot.side && !busy.has(player.id)).sort((a, b) => near(a, shooter.x, shooter.y) - near(b, shooter.x, shooter.y))[0], 'applaud', tick + 16, 120, shooter);
    }
    // A restart of the computer's comes too soon for a breather.
    if (rule.restartSide === match.controlledSide && match.config.controllerMode === 'human') {
      free.forEach((player, index) => { if (player.fitness < TIRED) feel(player, 'tired', tick + hash(tick, index) % 40, Infinity); });
    }
  }

  private resume(tick: number): void {
    this.stopped = false; this.rule = null;
    for (const log of this.logs.values()) for (const entry of log.entries) if (entry.rest && entry.to > tick) entry.to = tick;
  }

  /** A long ball that arrives: whoever stands nearby claps or puts up his thumb. */
  private watchPasses(match: ArcadeMatch, { players, ball }: Shown): void {
    if (ball.ownerId === this.owner && ball.ownerId) { this.ownerX = ball.x; this.ownerY = ball.y; return; }
    if (!ball.ownerId) return;
    const before = this.owner, x = this.ownerX, y = this.ownerY;
    this.owner = ball.ownerId; this.ownerX = ball.x; this.ownerY = ball.y;
    if (!before || Math.hypot(ball.x - x, ball.y - y) < FINE_PASS) return;
    const passer = players.find((player) => player.id === before), receiver = players.find((player) => player.id === ball.ownerId);
    if (!passer || !receiver || passer.side !== receiver.side) return;
    let fan: PlayerRuntimeSnapshot | undefined, closest = 30;
    for (const player of players) {
      if (!player.active || player.side !== passer.side || player === passer || player === receiver || player.id === match.selectedPlayerId || player.action.startsWith('keeper-') || Math.hypot(player.vx, player.vy) > 1.2) continue;
      const away = Math.hypot(player.x - passer.x, player.y - passer.y);
      if (away < closest) { closest = away; fan = player; }
    }
    if (fan) this.add(fan.id, hash(match.tick, 0) % 2 ? 'thumb' : 'applaud', match.tick + 6, 84, false, passer);
  }
}

/** Where the referee ends up for a ball that lies here: the rule of RefereeRig, without waiting for him to get there. */
function refereeSpot(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.min(FIELD_LENGTH - 1, Math.max(1, x + (x > FIELD_LENGTH / 2 ? -9 : 9))),
    y: Math.min(FIELD_WIDTH - 1, Math.max(1, y + (y > FIELD_WIDTH / 2 ? -7 : 7))),
  };
}
