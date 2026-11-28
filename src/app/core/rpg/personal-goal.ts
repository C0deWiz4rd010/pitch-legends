import { PersonalGoal, Player } from '../../models/player.model';
import { ROLE_GOALS, ROLE_GOAL_LABELS } from './role-contributions';
import { Rng } from '../util';

/** A fresh goal for the season, from what suits the player's position; the reward is the same 220 XP as ever. */
export function createPersonalGoal(
  player: Pick<Player, 'positionGroup' | 'overall'>,
  rng: Rng,
): PersonalGoal {
  const group = player.positionGroup;
  const options: PersonalGoal[] = [
    { type: 'appearances', target: rng.int(18, 28), progress: 0, rewardXp: 220, completed: false },
    // The rating goal counts tenths: 68 means an average of 6.8, a little above the typical 6.6.
    {
      type: 'rating',
      target: 66 + Math.min(4, Math.max(0, Math.round((player.overall - 60) / 10))) + rng.int(0, 3),
      progress: 0,
      rewardXp: 220,
      completed: false,
    },
  ];
  const roleGoal = ROLE_GOALS[group];
  options.push({
    type: roleGoal.type,
    target: rng.int(roleGoal.range[0], roleGoal.range[1]),
    progress: 0,
    rewardXp: 220,
    completed: false,
  });
  if (group === 'ATT')
    options.push({
      type: 'goals',
      target: rng.int(5, 13),
      progress: 0,
      rewardXp: 220,
      completed: false,
    });
  else if (group === 'MID')
    options.push({
      type: 'assists',
      target: rng.int(4, 11),
      progress: 0,
      rewardXp: 220,
      completed: false,
    });
  else
    options.push({
      type: 'clean-sheets',
      target: rng.int(4, 10),
      progress: 0,
      rewardXp: 220,
      completed: false,
    });
  return rng.pick(options);
}

/** Start careers with a role objective. Consumes one draw, as the original starting goal did. */
export function createStartingRoleGoal(group: Player['positionGroup'], rng: Rng): PersonalGoal {
  const { type, range } = ROLE_GOALS[group];
  return {
    type,
    target: rng.int(range[0], range[1]),
    progress: 0,
    rewardXp: 220,
    completed: false,
  };
}

const PERSONAL_GOAL_LABELS: Record<PersonalGoal['type'], [string, string]> = {
  ...ROLE_GOAL_LABELS,
  appearances: ['Einsätze', 'Appearances'],
  goals: ['Tore', 'Goals'],
  assists: ['Vorlagen', 'Assists'],
  'clean-sheets': ['Spiele zu null', 'Clean sheets'],
  rating: ['Durchschnittsnote', 'Average rating'],
};

export function personalGoalLabel(type: PersonalGoal['type'], language: 'de' | 'en'): string {
  return PERSONAL_GOAL_LABELS[type]?.[language === 'de' ? 0 : 1] ?? type;
}

export function personalGoalProgress(goal: PersonalGoal, language: 'de' | 'en'): string {
  if (goal.type !== 'rating') return `${goal.progress} / ${goal.target}`;
  const format = new Intl.NumberFormat(language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return `${format.format(goal.progress / 10)} / ${format.format(goal.target / 10)}`;
}
