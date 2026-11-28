import type { GameState } from '../../models/game.model';
import type { MatchResult } from '../../models/match.model';
import type { Player } from '../../models/player.model';
import type { LoanDeal, PlayingTimePromise, SquadRole } from '../../models/transfer.model';
import { isPlayerAvailable, returnMinutes } from '../injury-engine';
import { clamp } from '../util';

const WINDOW = 10;

export function playingTimePromise(clubId: string, role: SquadRole): PlayingTimePromise {
  return { clubId, role, samples: [] };
}

export function setContractPromise(
  game: GameState,
  player: Player,
  clubId: string,
  role: SquadRole,
): void {
  if (player.contractPromise?.clubId !== clubId || player.contractPromise.role !== role) {
    player.contractPromise = playingTimePromise(clubId, role);
  }
  if (clubId === game.clubId && game.dressingRoom) {
    delete game.dressingRoom.unhappyWeeks[player.id];
    game.dressingRoom.requests = game.dressingRoom.requests.filter((id) => id !== player.id);
  }
}

export function promiseAtClub(
  player: Player,
  clubId: string,
  loan?: LoanDeal,
): PlayingTimePromise | undefined {
  if (loan?.active && loan.borrowerTeamId === clubId) return loan.promise;
  return player.contractPromise?.clubId === clubId ? player.contractPromise : undefined;
}

export function timeShare(promise: PlayingTimePromise): number {
  return promise.samples.length
    ? promise.samples.reduce((sum, share) => sum + share, 0) / promise.samples.length
    : 0;
}

/** Called before this fixture's injuries, form and levels are applied. */
export function recordPlayingTime(
  player: Player,
  clubId: string,
  result: MatchResult,
  season: number,
  loan?: LoanDeal,
): void {
  if (!result.participation) return;
  const minutes = result.participation[player.id]?.minutes ?? 0;
  const promise = promiseAtClub(player, clubId, loan);
  const recommended = returnMinutes(player, season, result.week);
  if (promise && isPlayerAvailable(player) && recommended === null) {
    promise.samples.push(clamp(minutes / (result.extraTime ? 120 : 90), 0, 1));
    if (promise.samples.length > WINDOW) promise.samples.shift();
  }
  if (loan?.active && loan.borrowerTeamId === clubId && minutes > 0) {
    const progress = (loan.development ??= {
      appearances: 0,
      minutes: 0,
      initialOverall: player.overall,
      latestOverall: player.overall,
    });
    progress.appearances++;
    progress.minutes += minutes;
  }
}
