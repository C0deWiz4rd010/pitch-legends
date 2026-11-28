import { cupRoundForWeek, openCupTie } from '../career/cup';
import type { GameState, TrainingSessionPlan } from '../../models/game.model';
import type { PositionGroup } from '../../models/enums';
import type { Player } from '../../models/player.model';
import { isPlayerAvailable, returnMinutes } from '../injury-engine';
import { acuteChronicRatio } from './training-rules';

export type TrainingTemplate = 'development' | 'preparation' | 'recovery';
export type TrainingAdvice = 'congestion' | 'recovery' | 'pressing' | 'development' | 'preparation';

const DRILLS: Record<PositionGroup, string> = {
  GK: 'handling',
  DEF: 'tackling',
  MID: 'vision',
  ATT: 'finishing',
};

export function draftTrainingTemplate(
  game: GameState,
  template: TrainingTemplate,
  draft: readonly TrainingSessionPlan[],
  valid: (plans: readonly TrainingSessionPlan[]) => boolean,
): { advice: TrainingAdvice; plans: TrainingSessionPlan[] } {
  const club = game.teams.find((team) => team.id === game.clubId);
  if (!club) return { advice: template, plans: [] };
  const { season, currentWeek: week } = game.league;
  const leagueGame = game.league.fixtures.find(
    (fixture) =>
      !fixture.played &&
      fixture.week === week &&
      [fixture.homeTeamId, fixture.awayTeamId].includes(club.id),
  );
  const cup = openCupTie(game.cup, club.id, week);
  const fixture = cup ?? leagueGame;
  const opponent = game.teams.find(
    (team) =>
      team.id !== club.id && fixture && [fixture.homeTeamId, fixture.awayTeamId].includes(team.id),
  );
  const round = cupRoundForWeek(game.cup, week);
  const cupThisWeek =
    round &&
    game.cup?.ties.some(
      (tie) => tie.round === round.round && [tie.homeTeamId, tie.awayTeamId].includes(club.id),
    );
  const congestion = !!cupThisWeek && !!leagueGame;
  const pressing =
    opponent?.tactics.pressing === 'high' || opponent?.tactics.pressing === 'gegenpress';
  const ready = club.players.filter(isPlayerAvailable);
  const careful = (player: Player) =>
    returnMinutes(player, season, week) !== null ||
    player.fitness < 72 ||
    acuteChronicRatio(player) > 1.3;
  const needsRecovery = club.players
    .filter((player) => player.fitness < 94 || careful(player))
    .sort((a, b) => Number(careful(b)) - Number(careful(a)) || a.fitness - b.fitness);
  const trained = new Set(
    [...game.trainingWeek.completedSessions.map((entry) => entry.plan), ...draft]
      .filter((plan) => plan.drillId !== 'recovery')
      .flatMap((plan) => plan.targetIds),
  );
  const recovered = new Set(
    [...game.trainingWeek.completedSessions.map((entry) => entry.plan), ...draft]
      .filter((plan) => plan.drillId === 'recovery')
      .flatMap((plan) => plan.targetIds),
  );
  const priority = [...ready].sort((a, b) =>
    template === 'development'
      ? Number(!!b.youthDevelopment) - Number(!!a.youthDevelopment) ||
        a.age - b.age ||
        b.potential - a.potential
      : Number(club.formation.slots.some((slot) => slot.playerId === b.id)) -
          Number(club.formation.slots.some((slot) => slot.playerId === a.id)) ||
        b.overall - a.overall,
  );
  const occupied = new Set([
    ...game.trainingWeek.completedSessions.map((entry) => entry.plan.slot),
    ...draft.map((plan) => plan.slot),
  ]);
  const plans: TrainingSessionPlan[] = [];
  const advice: TrainingAdvice =
    congestion && template !== 'recovery'
      ? 'congestion'
      : template === 'preparation' && pressing
        ? 'pressing'
        : template;
  for (const slot of [0, 1, 2] as const) {
    if (
      occupied.has(slot) ||
      game.trainingWeek.slotsUsed + draft.length + plans.length >= game.trainingWeek.maxSlots
    )
      continue;
    const recovery = needsRecovery.find((player) => !recovered.has(player.id));
    const develop = priority.find((player) => !trained.has(player.id) && !careful(player));
    const useRecovery =
      template === 'recovery' ||
      (!!recovery && (!develop || congestion || (careful(recovery) && plans.length === 0)));
    const first = useRecovery ? recovery : develop;
    if (!first) continue;
    const pool = useRecovery
      ? needsRecovery.filter((player) => !recovered.has(player.id))
      : priority.filter((player) => !trained.has(player.id) && !careful(player));
    const related = pool
      .filter((player) => player.positionGroup === first.positionGroup)
      .slice(0, 4);
    const targets = related.length >= 3 ? related : [first];
    const drillId = useRecovery
      ? 'recovery'
      : template === 'preparation' && pressing && first.positionGroup !== 'GK'
        ? 'control'
        : DRILLS[first.positionGroup];
    const plan: TrainingSessionPlan = {
      id: `training-${season}-${week}-${slot}`,
      slot,
      drillId,
      scope: targets.length >= 3 ? 'unit' : 'individual',
      intensity: useRecovery || congestion || first.fitness < 82 ? 'light' : 'normal',
      targetIds: targets.map((player) => player.id),
    };
    if (!valid([...draft, ...plans, plan])) continue;
    plans.push(plan);
    for (const player of targets) (useRecovery ? recovered : trained).add(player.id);
  }
  return { advice, plans };
}
