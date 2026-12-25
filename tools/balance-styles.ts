import { ArcadeMatch } from '../src/app/core/services/arcade-match';
import { MATCH_TICK } from '../src/app/core/football/match-types';
import { EMPTY_MATCH_COMMAND, MatchConfig, Side } from '../src/app/models/match.model';
import { Team } from '../src/app/models/team.model';

/**
 * What a way of playing looks like from outside, read off a running match without touching it: `ArcadeMatch` only gets stepped, so the match
 * is the one `result()` would have played. Sums, so that blocks of matches can be added up.
 */
export type StyleSums = Record<
  'matches' | 'goals' | 'conceded' | 'points' | 'shots' | 'possession' | 'passes' | 'completed' | 'passMetres' | 'aimedPasses' | 'crosses' | 'spells'
  | 'left' | 'centre' | 'right' | 'attacks' | 'wideAttacks' | 'wins' | 'winDepth' | 'highWins' | 'fouls', number>;

const SIDES = ['home', 'away'] as const;
const empty = (): StyleSums => ({ matches: 0, goals: 0, conceded: 0, points: 0, shots: 0, possession: 0, passes: 0, completed: 0, passMetres: 0, aimedPasses: 0, crosses: 0,
  spells: 0, left: 0, centre: 0, right: 0, attacks: 0, wideAttacks: 0, wins: 0, winDepth: 0, highWins: 0, fouls: 0 });

export function measureStyle(home: Team, away: Team, config: MatchConfig): Record<Side, StyleSums> {
  const m = new ArcadeMatch(home, away, config), { length, width, penaltyHalfWidth } = m.pitch;
  const sums: Record<Side, StyleSums> = { home: empty(), away: empty() };
  let last: Side | null = null, stopped = true, entered = false;
  for (let guard = 0; !m.finished && guard < 150_000; guard++) {
    if (m.phase === 'halftime') m.resumeSecondHalf();
    if (m.phase === 'goalReplay') m.endReplay();
    const attempts = { ...m.passAttempts }, ballX = m.ball.x, ballY = m.ball.y, crossing = m.football.pendingKick?.type === 'cross';
    m.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    for (const side of SIDES) {
      if (m.passAttempts[side] === attempts[side]) continue;
      if (crossing) sums[side].crosses++;
      // How far away the man is a pass is meant for, at the moment it is struck.
      const target = m.actors.find((actor) => actor.player.id === m.intendedReceiverId);
      if (target?.side !== side) continue;
      sums[side].aimedPasses++;
      sums[side].passMetres += Math.hypot(target.x - ballX, target.y - ballY);
    }
    if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') { stopped = true; continue; }
    const owner = m.owner();
    if (!owner) continue;
    const own = sums[owner.side], forward = m.attackDirection(owner.side) > 0;
    // Everything is seen in the direction of attack: left is the left of the man with the ball.
    const depth = forward ? m.ball.x : length - m.ball.x, across = forward ? m.ball.y : width - m.ball.y;
    if (owner.side !== last) {
      own.spells++;
      // Won in open play, by an outfield player: where on the pitch, from the own goal on.
      if (last && !stopped && owner.player.positionGroup !== 'GK') { own.wins++; own.winDepth += depth; if (depth > length / 2) own.highWins++; }
    }
    if (owner.side !== last || stopped) entered = false;
    last = owner.side; stopped = false;
    if (depth > length / 2) own[across < width / 3 ? 'left' : across > width * 2 / 3 ? 'right' : 'centre']++;
    if (!entered && depth > length * 2 / 3) {
      entered = true;
      own.attacks++;
      if (Math.abs(across - width / 2) > penaltyHalfWidth) own.wideAttacks++;
    }
  }
  const result = m.result();
  for (const side of SIDES) {
    const own = sums[side], stats = side === 'home' ? result.homeStats : result.awayStats;
    const goals = side === 'home' ? result.homeScore : result.awayScore, against = side === 'home' ? result.awayScore : result.homeScore;
    Object.assign(own, { matches: 1, goals, conceded: against, points: goals > against ? 3 : goals === against ? 1 : 0, shots: stats.shots, possession: stats.possession,
      passes: stats.passesAttempted, completed: stats.passesCompleted, fouls: stats.fouls });
  }
  return sums;
}

/** One readable line of averages. */
export function styleReport(sums: StyleSums) {
  const round = (value: number) => Math.round(value * 100) / 100, share = (part: number, whole: number) => round(part / Math.max(1, whole) * 100);
  const each = (value: number) => round(value / Math.max(1, sums.matches)), ball = sums.left + sums.centre + sums.right;
  return {
    goals: each(sums.goals), conceded: each(sums.conceded), points: each(sums.points), shots: each(sums.shots),
    possession: each(sums.possession), passAccuracy: share(sums.completed, sums.passes), passMetres: round(sums.passMetres / Math.max(1, sums.aimedPasses)),
    passesPerPossession: round(sums.passes / Math.max(1, sums.spells)), crosses: each(sums.crosses),
    leftCentreRight: [share(sums.left, ball), share(sums.centre, ball), share(sums.right, ball)], attacks: each(sums.attacks), wideAttacks: share(sums.wideAttacks, sums.attacks),
    ballWins: each(sums.wins), ballWinDepth: round(sums.winDepth / Math.max(1, sums.wins)), highBallWins: share(sums.highWins, sums.wins), fouls: each(sums.fouls),
  };
}
