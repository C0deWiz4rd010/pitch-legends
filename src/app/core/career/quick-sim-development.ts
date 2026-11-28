import type { PositionGroup } from '../../models/enums';
import {
  emptyMatchRoleActions,
  MatchParticipation,
  MatchResult,
  Side,
  SignatureReport,
} from '../../models/match.model';
import type { Player } from '../../models/player.model';
import type { Team } from '../../models/team.model';
import { groupForPosition } from '../ratings';
import { estimateSignatureReports } from '../rpg/estimated-signatures';
import { Rng } from '../util';
import { hash32 } from '../visual-identity';

interface QuickAppearance {
  player: Player;
  group: PositionGroup;
  data: MatchParticipation & { roleActions: NonNullable<MatchParticipation['roleActions']> };
}

const PASS_WEIGHT = { GK: 2.8, DEF: 0.65, MID: 1.3, ATT: 1.2 };
const DEFENCE_WEIGHT = { GK: 0, DEF: 0.75, MID: 1.8, ATT: 1.9 };
const SHOT_WEIGHT = { GK: 0, DEF: 0.03, MID: 0.16, ATT: 3 };

/** Estimates individual events on a separate stream from scores, cards and awards. */
export function addQuickDevelopment(
  result: MatchResult,
  home: Team,
  away: Team,
  lineups: Record<Side, Player[]>,
): void {
  const participation: NonNullable<MatchResult['participation']> = {};
  const signatures: SignatureReport[] = [];
  const duration = result.extraTime ? 120 : 90;
  for (const side of ['home', 'away'] as const) {
    const team = side === 'home' ? home : away;
    const stats = side === 'home' ? result.homeStats : result.awayStats;
    const opponent = side === 'home' ? result.awayStats : result.homeStats;
    const goalsFor = side === 'home' ? result.homeScore : result.awayScore;
    const goalsAgainst = side === 'home' ? result.awayScore : result.homeScore;
    const rng = new Rng(hash32(`${result.fixtureId ?? result.id}|${side}|role-contributions`));
    const players = lineups[side].map((player): QuickAppearance => {
      const position =
        team.formation.slots.find((slot) => slot.playerId === player.id)?.position ??
        player.position;
      const dismissal = result.events.find(
        (event) => event.side === side && event.type === 'red' && event.playerId === player.id,
      );
      const data = {
        position,
        started: true,
        minutes: dismissal?.minute ?? duration,
        interceptions: 0,
        roleActions: emptyMatchRoleActions(),
      };
      participation[player.id] = data;
      return { player, group: groupForPosition(position), data };
    });
    const share = (entry: QuickAppearance) => entry.data.minutes / duration;
    const defence = (entry: QuickAppearance) =>
      share(entry) * DEFENCE_WEIGHT[entry.group] * entry.player.attributes.defending;
    const pace = duration / 90;
    stats.interceptions = distribute(
      rng,
      Math.round(rng.int(12, 20) * pace),
      players,
      defence,
      (entry) => entry.data.interceptions++,
    );
    stats.tacklesWon = distribute(
      rng,
      Math.round(rng.int(0, 2) * pace),
      players,
      defence,
      (entry) => entry.data.roleActions.tacklesWon++,
    );
    stats.passesAttempted = players.length ? Math.round(rng.int(75, 110) * pace) : 0;
    stats.passesCompleted = Math.round((stats.passesAttempted * stats.passAccuracy) / 100);
    distribute(
      rng,
      Math.round(stats.passesCompleted * rng.float(0.23, 0.36)),
      players,
      (entry) => share(entry) * PASS_WEIGHT[entry.group] * entry.player.attributes.passing,
      (entry) => entry.data.roleActions.progressivePasses++,
    );
    stats.saves = distribute(
      rng,
      Math.max(0, opponent.shotsOnTarget - goalsAgainst),
      players,
      (entry) => (entry.group === 'GK' ? share(entry) : 0),
      (entry) => entry.data.roleActions.saves++,
    );

    let scoringShots = 0;
    for (const entry of players) {
      entry.data.roleActions.qualityShots = result.contributions[entry.player.id]?.goals ?? 0;
      scoringShots += entry.data.roleActions.qualityShots;
    }
    const qualityShots = Math.min(
      stats.shots,
      Math.max(scoringShots, Math.round(stats.shots * rng.float(0.32, 0.5))),
    );
    distribute(
      rng,
      qualityShots - scoringShots,
      players,
      (entry) => share(entry) * SHOT_WEIGHT[entry.group] * entry.player.attributes.shooting,
      (entry) => entry.data.roleActions.qualityShots++,
    );

    const conceded = result.events.filter((event) => event.type === 'goal' && event.side !== side);
    for (const { player, group, data } of players) {
      data.roleActions.goalsConceded =
        data.minutes === duration
          ? goalsAgainst
          : conceded.filter((goal) => goal.minute <= data.minutes).length;
      signatures.push(
        ...estimateSignatureReports(
          {
            player,
            group,
            appearance: data,
            side,
            shotsAgainst: Math.round((opponent.shots * data.minutes) / duration),
            passesReceived: Math.round(
              (stats.passesCompleted * data.minutes) / duration / players.length,
            ),
            goalDifference: goalsFor - goalsAgainst,
            goals: result.contributions[player.id]?.goals ?? 0,
          },
          rng,
        ),
      );
    }
  }
  result.participation = participation;
  result.participationEstimated = true;
  if (signatures.length) result.signatures = signatures;
}

function distribute(
  rng: Rng,
  count: number,
  players: QuickAppearance[],
  weight: (entry: QuickAppearance) => number,
  add: (entry: QuickAppearance) => void,
): number {
  const eligible = players
    .map((entry) => ({ entry, weight: weight(entry) }))
    .filter((entry) => entry.weight > 0);
  const total = eligible.reduce((sum, entry) => sum + entry.weight, 0);
  if (!total || count <= 0) return 0;
  for (let event = 0; event < count; event++) {
    let draw = rng.float(0, total);
    const selected =
      eligible.find((candidate) => (draw -= candidate.weight) < 0) ?? eligible[eligible.length - 1];
    add(selected.entry);
  }
  return count;
}
