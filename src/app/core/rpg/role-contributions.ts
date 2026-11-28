import type { PositionGroup } from '../../models/enums';
import type { MatchParticipation } from '../../models/match.model';
import type { RoleGoalType } from '../../models/player.model';

export const ROLE_GOALS = {
  GK: { type: 'saves', range: [35, 55] },
  DEF: { type: 'defensive-actions', range: [16, 26] },
  MID: { type: 'progressive-passes', range: [28, 42] },
  ATT: { type: 'quality-shots', range: [18, 28] },
} as const satisfies Record<
  PositionGroup,
  { type: RoleGoalType; range: readonly [number, number] }
>;

export const ROLE_GOAL_LABELS: Record<RoleGoalType, [string, string]> = {
  saves: ['Paraden', 'Saves'],
  'defensive-actions': [
    'Abgefangene Pässe und gewonnene Tacklings',
    'Interceptions and tackles won',
  ],
  'progressive-passes': ['Angekommene progressive Pässe', 'Completed progressive passes'],
  'quality-shots': ['Hochwertige Abschlüsse (ab 0,12 xG)', 'Quality shots (at least 0.12 xG)'],
};

export function roleActionCount(group: PositionGroup, appearance: MatchParticipation): number {
  const actions = appearance.roleActions;
  switch (group) {
    case 'GK':
      return actions?.saves ?? 0;
    case 'DEF':
      return appearance.interceptions + (actions?.tacklesWon ?? 0);
    case 'MID':
      return actions?.progressivePasses ?? 0;
    case 'ATT':
      return actions?.qualityShots ?? 0;
  }
}

export function roleActionXp(group: PositionGroup, appearance: MatchParticipation): number {
  switch (group) {
    case 'GK':
      return roleActionCount(group, appearance) * 6;
    case 'DEF':
      return appearance.interceptions * 12 + (appearance.roleActions?.tacklesWon ?? 0) * 6;
    case 'MID':
      return roleActionCount(group, appearance) * 7;
    case 'ATT':
      return roleActionCount(group, appearance) * 16;
  }
}
