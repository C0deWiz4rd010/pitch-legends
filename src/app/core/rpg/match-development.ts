import type { MatchResult } from '../../models/match.model';
import type { PositionGroup } from '../../models/enums';
import type { CentreBackPath, Player } from '../../models/player.model';
import type { Team } from '../../models/team.model';
import { MAX_LEVEL } from '../progression';
import { clamp } from '../util';
import { groupForPosition } from '../ratings';
import {
  ANTICIPATION_TARGET,
  anticipationUnlocked,
  isCentreBackPosition,
} from './centre-back-development';
import { playerXpWithEffects } from './stat-block';
import { roleActionCount, roleActionXp } from './role-contributions';

export interface MatchXpBreakdown {
  minutes: number;
  role: number;
  outcome: number;
  bonus: number;
  cap: number;
  total: number;
}

export interface RoleMatchReport {
  playerId: string;
  group: PositionGroup;
  position: string;
  started: boolean;
  minutes: number;
  actions: number;
  xp: MatchXpBreakdown;
}

export interface CentreBackMatchReport {
  playerId: string;
  path: CentreBackPath;
  status: 'starter' | 'substitute' | 'unused' | 'other-position' | 'untracked';
  minutes: number | null;
  interceptions: number;
  progress: number;
  gained: number;
  unlocked: boolean;
  newlyUnlocked: boolean;
  trained: boolean;
  xp?: MatchXpBreakdown;
}

function xpBreakdown(
  player: Player,
  playedMinutes: number,
  roleXp: number,
  goalDifference: number,
): MatchXpBreakdown {
  const playedShare = clamp(playedMinutes / 90, 0, 1);
  const minutes = Math.max(1, Math.round(42 * playedShare));
  const role = Math.min(48, roleXp);
  const outcome = Math.round(
    (goalDifference > 0 ? 25 : goalDifference === 0 ? 10 : 0) * playedShare,
  );
  const base = minutes + role + outcome;
  const adjusted = playerXpWithEffects(player, base);
  const total =
    player.level >= MAX_LEVEL
      ? 0
      : player.level === MAX_LEVEL - 1
        ? Math.min(adjusted, Math.max(0, player.xpToNext - player.xp))
        : adjusted;
  return { minutes, role, outcome, bonus: adjusted - base, cap: total - adjusted, total };
}

export function settledMatchXp(xp: MatchXpBreakdown): number {
  return xp.minutes + xp.role + xp.outcome;
}

export function roleMatchReport(
  player: Player,
  result: MatchResult,
  goalDifference: number,
): RoleMatchReport | null {
  const appearance = result.participation?.[player.id];
  if (!appearance?.roleActions || appearance.minutes <= 0) return null;
  const group = groupForPosition(appearance.position);
  return {
    playerId: player.id,
    group,
    position: appearance.position,
    started: appearance.started,
    minutes: appearance.minutes,
    actions: roleActionCount(group, appearance),
    xp: xpBreakdown(player, appearance.minutes, roleActionXp(group, appearance), goalDifference),
  };
}

export function roleMatchReports(team: Team, result: MatchResult): RoleMatchReport[] {
  if (team.id !== result.homeTeamId && team.id !== result.awayTeamId) return [];
  const difference =
    (result.homeScore - result.awayScore) * (team.id === result.homeTeamId ? 1 : -1);
  return team.players.flatMap((player) => roleMatchReport(player, result, difference) ?? []);
}

/** A shared, side-effect-free calculation for the live preview and the season commit. */
export function centreBackMatchReport(
  player: Player,
  result: MatchResult,
  goalDifference: number,
): CentreBackMatchReport | null {
  const goal = player.centreBackDevelopment;
  if (!goal) return null;
  const appearance = result.participation?.[player.id];
  const unlocked = anticipationUnlocked(goal);
  const report: CentreBackMatchReport = {
    playerId: player.id,
    path: goal.path,
    status: result.participation ? 'unused' : 'untracked',
    minutes: result.participation ? (appearance?.minutes ?? 0) : null,
    interceptions: 0,
    progress: goal.interceptions,
    gained: 0,
    trained: goal.trained,
    unlocked,
    newlyUnlocked: false,
  };
  if (!appearance || appearance.minutes <= 0) return report;
  if (!isCentreBackPosition(appearance.position)) return { ...report, status: 'other-position' };

  const interceptions = appearance.interceptions;
  const progress = Math.min(ANTICIPATION_TARGET, goal.interceptions + interceptions);
  const nowUnlocked = anticipationUnlocked({ ...goal, interceptions: progress });
  return {
    ...report,
    status: appearance.started ? 'starter' : 'substitute',
    interceptions,
    progress,
    gained: progress - goal.interceptions,
    unlocked: nowUnlocked,
    newlyUnlocked: !unlocked && nowUnlocked,
    xp: xpBreakdown(player, appearance.minutes, roleActionXp('DEF', appearance), goalDifference),
  };
}

export function centreBackMatchReports(team: Team, result: MatchResult): CentreBackMatchReport[] {
  if (team.id !== result.homeTeamId && team.id !== result.awayTeamId) return [];
  const goalDifference =
    (result.homeScore - result.awayScore) * (team.id === result.homeTeamId ? 1 : -1);
  return team.players.flatMap(
    (player) => centreBackMatchReport(player, result, goalDifference) ?? [],
  );
}
