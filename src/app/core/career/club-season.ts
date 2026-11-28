import type { ClubMovement, ClubSeasonReport } from '../../models/career.model';
import type { GameState } from '../../models/game.model';
import type { MatchResult } from '../../models/match.model';
import type { Player } from '../../models/player.model';
import type { Team } from '../../models/team.model';
import { playerName } from '../ratings';

const MOVEMENT_LIMIT = 24;

function seasonLog(game: GameState): NonNullable<GameState['clubSeasonLog']> {
  const season = game.league.season;
  if (game.clubSeasonLog?.season !== season || game.clubSeasonLog.teamId !== game.clubId) {
    game.clubSeasonLog = { season, teamId: game.clubId, movements: [] };
  }
  return game.clubSeasonLog;
}

export function recordClubResult(game: GameState, club: Team, result: MatchResult): void {
  const participation = result.participation;
  if (!participation) return;
  const log = seasonLog(game);
  const youth = club.players.filter((player) => player.age <= 22);
  log.youthMinutes =
    (log.youthMinutes ?? 0) +
    youth.reduce((sum, player) => sum + (participation[player.id]?.minutes ?? 0), 0);
}

export function recordClubMovement(
  game: GameState,
  movement: ClubMovement,
  arrival?: Player,
): void {
  const entries = seasonLog(game).movements;
  if (entries.some((entry) => entry.id === movement.id)) return;
  entries.unshift(movement);
  if (entries.length > MOVEMENT_LIMIT) entries.length = MOVEMENT_LIMIT;
  const baseline = game.rpgBaseline;
  if (arrival && baseline?.season === game.league.season) {
    (baseline.playerRatings ??= {})[arrival.id] ??= arrival.overall;
    const focus = arrival.youthDevelopment;
    if (focus)
      (baseline.positions ??= {})[arrival.id] ??= { target: focus.position, points: focus.points };
  }
}

export function clubSeasonReport(game: GameState): ClubSeasonReport | undefined {
  const club = game.teams.find((team) => team.id === game.clubId);
  if (!club) return undefined;
  const totals = club.finance?.totals;
  const baseline = game.rpgBaseline?.season === game.league.season ? game.rpgBaseline : undefined;
  const log =
    game.clubSeasonLog?.season === game.league.season && game.clubSeasonLog.teamId === game.clubId
      ? game.clubSeasonLog
      : undefined;
  const progress = club.players
    .flatMap((player) => {
      const overallFrom = baseline?.playerRatings?.[player.id] ?? player.overall;
      const focus = player.youthDevelopment;
      const previous = baseline?.positions?.[player.id];
      const positionPoints = focus
        ? Math.max(0, focus.points - (previous?.target === focus.position ? previous.points : 0))
        : 0;
      return overallFrom !== player.overall || positionPoints > 0
        ? [
            {
              id: player.id,
              name: playerName(player),
              overallFrom,
              overallTo: player.overall,
              positionPoints,
            },
          ]
        : [];
    })
    .sort(
      (a, b) =>
        b.positionPoints - a.positionPoints ||
        b.overallTo - b.overallFrom - (a.overallTo - a.overallFrom) ||
        a.id.localeCompare(b.id),
    );
  return {
    balance: club.coins,
    operatingResult: totals
      ? totals.gate + totals.prizes + totals.tv + totals.sponsor - totals.wages - totals.upkeep
      : 0,
    averageMorale: Math.round(
      club.players.reduce((sum, player) => sum + player.morale, 0) /
        Math.max(1, club.players.length),
    ),
    youthMinutes: log?.youthMinutes === undefined ? undefined : Math.round(log.youthMinutes),
    path: game.manager.careerPath?.id,
    movements: log ? [...log.movements] : [],
    progress: progress.slice(0, 8),
  };
}
