import { PLAYER_HAIR_STYLES } from '../../models/visual.model';
import type { Team } from '../../models/team.model';

/** Cloth, not neon: what a college would really buy. The first that stands off far enough from the shirt is taken. */
const TRIMS = ['#16262b', '#f3ead2', '#e3b23c', '#8f2733', '#24595e'] as const;
const KEEPERS = ['#e3b23c', '#3f6fa0', '#7d6aa8', '#d97b3d', '#8a949a', '#25424d'] as const;

const parts = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const apart = (a: string, b: string): number => parts(a).reduce((sum, value, i) => sum + Math.abs(value - parts(b)[i]), 0);
const clear = (of: readonly string[], from: readonly string[], enough: number): string => of.find((one) => from.every((other) => apart(one, other) >= enough)) ?? [...of].sort((a, b) => Math.min(...from.map((x) => apart(b, x))) - Math.min(...from.map((x) => apart(a, x))))[0];

/** Chance still hands these out; on the small portraits they read as a woman's hair. */
const OTHER_HAIR = ['waves', 'low-bun'].map((style) => PLAYER_HAIR_STYLES.indexOf(style as (typeof PLAYER_HAIR_STYLES)[number])), SHORT = ['crop', 'side-part', 'textured-crop', 'undercut'].map((style) => PLAYER_HAIR_STYLES.indexOf(style as (typeof PLAYER_HAIR_STYLES)[number]));

/** Crest and shirts of a college. The patterns stay as they were drawn; only the loud third colour goes. */
export function dress(team: Team): Team {
  const { crest, kits } = team.visuals, trim = clear(TRIMS, [crest.primary, crest.secondary], 170), keeper = clear(KEEPERS, [kits.home.shirt, kits.home.secondary, kits.away.shirt], 150);
  crest.accent = trim;
  kits.home.trim = trim;
  kits.away.trim = clear(TRIMS, [kits.away.shirt, kits.away.secondary], 170);
  kits.goalkeeper.shirt = keeper;
  kits.goalkeeper.trim = clear(TRIMS, [keeper, kits.goalkeeper.secondary], 150);
  for (const [i, player] of team.players.entries()) if (OTHER_HAIR.includes(player.visuals.hairStyle)) player.visuals.hairStyle = SHORT[i % SHORT.length];
  return team;
}
