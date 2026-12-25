import type { Player, PlayerAttributes } from '../../../models/player.model';
import type { Team } from '../../../models/team.model';
import { clamp } from '../../util';
import { MATCH_TUNING as T } from '../tuning';

/**
 * What a player is good at compared with his other attributes and with the men around him, each from 0 to 1. It only shifts what he and his
 * team-mates look for; how well it works still comes from the attributes alone.
 */
export interface Strengths {
  dribbler: number;
  runner: number;
  playmaker: number;
  finisher: number;
  target: number;
  /** How far he stands out from his team: the others look for him a little more often. */
  star: number;
}

export const NO_STRENGTHS: Strengths = { dribbler: 0, runner: 0, playmaker: 0, finisher: 0, target: 0, star: 0 };

const WITH_THE_BALL = ['pace', 'shooting', 'passing', 'dribbling', 'physical'] as const;
type Means = Record<typeof WITH_THE_BALL[number] | 'overall', number>;
const TEAMS = new WeakMap<Team, Means>(), PLAYERS = new WeakMap<Player, Strengths>();

function meansOf(team: Team): Means {
  let means = TEAMS.get(team);
  if (means) return means;
  const outfield = team.players.filter((player) => player.positionGroup !== 'GK'), of = (value: (player: Player) => number) => outfield.reduce((sum, player) => sum + value(player), 0) / (outfield.length || 1);
  means = { overall: of((player) => player.overall) } as Means;
  for (const key of WITH_THE_BALL) means[key] = of((player) => player.attributes[key]);
  TEAMS.set(team, means);
  return means;
}

export function strengthsIn(attributes: PlayerAttributes, overall: number, means: Means): Strengths {
  const own = WITH_THE_BALL.reduce((sum, key) => sum + attributes[key], 0) / WITH_THE_BALL.length;
  const strong = (key: typeof WITH_THE_BALL[number]) => clamp((((attributes[key] - own) + (attributes[key] - means[key])) / 2 - T.star.from) / (T.star.full - T.star.from), 0, 1);
  return {
    dribbler: strong('dribbling'), runner: strong('pace'), playmaker: strong('passing'), finisher: strong('shooting'), target: strong('physical'),
    star: clamp((overall - means.overall - T.star.standsOutFrom) / T.star.standsOutBy, 0, 1),
  };
}

/** Once per player and match: the squad of a match is a copy of its own, and nobody's attributes change in it. */
export function strengthsOf(player: Player, team: Team): Strengths {
  let strengths = PLAYERS.get(player);
  if (!strengths) PLAYERS.set(player, strengths = player.positionGroup === 'GK' ? NO_STRENGTHS : strengthsIn(player.attributes, player.overall, meansOf(team)));
  return strengths;
}
