import type { PositionGroup } from '../../models/enums';
import type { GameState, RecruitmentPhilosophy } from '../../models/game.model';
import type { Player } from '../../models/player.model';
import type { FacilityKey, Team } from '../../models/team.model';
import { isPlayerAvailable, returnMinutes } from '../injury-engine';
import { groupForPosition, positionFamiliarity } from '../ratings';
import { openCupTie } from './cup';

const POLICIES = {
  academy: {
    label: ['Ausbildungsverein', 'Youth-focused'],
    youth: 5,
    workload: 1.1,
    facility: 'youthAcademy',
  },
  stars: { label: ['Spitzenkader', 'Star-driven'], youth: 0, workload: 0.8, facility: 'stadium' },
  value: {
    label: ['Kostendisziplin', 'Budget-focused'],
    youth: 1,
    workload: 1,
    facility: 'stadium',
  },
  athletic: {
    label: ['Athletik und Tiefe', 'Athletic depth'],
    youth: 2,
    workload: 1.45,
    facility: 'medicalCenter',
  },
  loyalty: {
    label: ['Stammkader', 'Squad continuity'],
    youth: 1,
    workload: 0.9,
    facility: 'trainingGround',
  },
} as const satisfies Record<
  RecruitmentPhilosophy,
  {
    label: readonly [string, string];
    youth: number;
    workload: number;
    facility: FacilityKey;
  }
>;

export function clubPolicy(game: GameState, team: Team) {
  const manager = game.managers.find(
    (item) => item.id === team.managerId || item.clubId === team.id,
  );
  const philosophy = manager?.recruitmentPhilosophy ?? 'value';
  return { philosophy, ...POLICIES[philosophy] };
}

export function squadCoverage(team: Team, group: PositionGroup): number {
  const places = team.formation.slots.filter(
    (slot) => groupForPosition(slot.position) === group,
  ).length;
  const retained = team.players.filter(
    (player) => player.positionGroup === group && player.contractWeeks > 8,
  ).length;
  return retained - places;
}

/** Pick one eligible player per position. Slot geometry and instructions stay with the club. */
export function rotateAiLineup(
  game: GameState,
  team: Team,
  week: number,
  congested: boolean,
): void {
  if (team.id === game.clubId) return;
  const policy = clubPolicy(game, team);
  const available = team.players.filter(isPlayerAvailable);
  const chosen = new Set<string>();
  const season = game.league.season;
  const loadWeight = (congested ? 0.32 : 0.18) * policy.workload;
  for (const slot of team.formation.slots) {
    const group = groupForPosition(slot.position);
    let pick: Player | undefined;
    let highest = -Infinity;
    for (const player of available) {
      if (chosen.has(player.id) || (group === 'GK') !== (player.positionGroup === 'GK')) continue;
      const returning = returnMinutes(player, season, week);
      const youth =
        player.age <= 22
          ? policy.youth * Math.min(1, Math.max(0, player.potential - player.overall) / 8)
          : 0;
      const incumbent =
        slot.playerId === player.id ? (policy.philosophy === 'loyalty' ? 2 : 0.5) : 0;
      const fatigue = Math.max(0, 96 - player.fitness);
      const recentLoad = player.training?.weekLoad ?? 0;
      const score =
        player.overall * positionFamiliarity(player, slot.position) +
        player.form * 0.45 +
        player.morale / 50 +
        youth +
        incumbent -
        fatigue * loadWeight -
        recentLoad * policy.workload -
        (returning !== null ? (90 - returning) * 0.15 : 0);
      if (score > highest || (score === highest && player.id < (pick?.id ?? ''))) {
        pick = player;
        highest = score;
      }
    }
    slot.playerId = pick?.id ?? null;
    if (pick) chosen.add(pick.id);
  }
}

export function prepareAiLineups(game: GameState): void {
  const week = game.league.currentWeek;
  for (const team of game.teams) {
    if (team.id === game.clubId) continue;
    const cup = openCupTie(game.cup, team.id, week);
    const fixtures = game.league.teamIds.includes(team.id)
      ? game.league.fixtures
      : game.otherLeagues.find((league) => league.teamIds.includes(team.id))?.fixtures;
    const hasLeagueGame = fixtures?.some(
      (fixture) =>
        !fixture.played &&
        fixture.week === week &&
        (fixture.homeTeamId === team.id || fixture.awayTeamId === team.id),
    );
    rotateAiLineup(game, team, week, !!cup && !!hasLeagueGame);
  }
}
