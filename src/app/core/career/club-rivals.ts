import type { GameState } from '../../models/game.model';
import type { ClubRivalry, WorldCity, WorldState } from '../../models/world.model';
import { hash32 } from '../visual-identity';
import { HEAT_START, intensityFor } from './rivalry';

/** What one more rival counts against a club that has some already, in the units of the map; otherwise the town in the middle would be everybody's rival. */
const CROWDED = 60;

/**
 * A rival for every club that has none. It is the nearest one of the same division, otherwise the two would hardly ever meet; among equally near
 * ones the world's own seed decides, never the stream of a match. `ownId` always gets one in the division he plays in, even if an old rival waits
 * in the other. The function gives only what is missing, so an old save keeps its rivalries and their heat.
 */
export function missingRivalries(world: Pick<WorldState, 'seed' | 'cities' | 'rivalries'>, divisions: readonly (readonly string[])[], ownId?: string): ClubRivalry[] {
  const rivals = new Map<string, string[]>(), fresh: ClubRivalry[] = [], of = (id: string): string[] => rivals.get(id) ?? [];
  const join = (a: string, b: string): void => { rivals.set(a, [...of(a), b]); rivals.set(b, [...of(b), a]); };
  for (const { teamAId, teamBId } of world.rivalries) join(teamAId, teamBId);
  const find = (city: WorldCity): void => {
    const division = divisions.find((ids) => ids.includes(city.teamId)), others = world.cities.filter((other) => other.teamId !== city.teamId && !of(city.teamId).includes(other.teamId)), near = others.filter((other) => division?.includes(other.teamId));
    const score = (other: WorldCity): number => apart(city, other) + of(other.teamId).length * CROWDED + (other.regionId === city.regionId ? 0 : 8) + (hash32(`${world.seed}|rival|${city.teamId}|${other.teamId}`) % 100) / 100;
    const rival = (near.length ? near : others).sort((a, b) => score(a) - score(b))[0];
    if (!rival) return;
    const reason = rival.regionId === city.regionId ? 'derby' : 'historic';
    fresh.push({ teamAId: city.teamId, teamBId: rival.teamId, reason, intensity: intensityFor(HEAT_START[reason]), found: true });
    join(city.teamId, rival.teamId);
  };
  // A fixed order, so the same world always gives the same pairs.
  for (const city of [...world.cities].sort((a, b) => a.teamId.localeCompare(b.teamId))) if (!of(city.teamId).length) find(city);
  const own = world.cities.find((city) => city.teamId === ownId), home = divisions.find((ids) => ids.includes(ownId ?? ''));
  if (own && home && !of(own.teamId).some((id) => home.includes(id))) find(own);
  return fresh;
}

/** Adds the missing rivalries to the world and enters every rivalry with both clubs. A second run finds nothing left to do. */
export function ensureRivalries(game: Pick<GameState, 'world' | 'teams' | 'league' | 'otherLeagues' | 'clubId'>): void {
  game.world.rivalries.push(...missingRivalries(game.world, [game.league, ...(game.otherLeagues ?? [])].map((league) => league.teamIds), game.clubId));
  const teams = new Map(game.teams.map((team) => [team.id, team]));
  for (const { teamAId, teamBId } of game.world.rivalries) for (const [id, rival] of [[teamAId, teamBId], [teamBId, teamAId]]) {
    const team = teams.get(id);
    if (team && teams.has(rival) && !team.rivalTeamIds.includes(rival)) team.rivalTeamIds.push(rival);
  }
}

const apart = (a: WorldCity, b: WorldCity): number => Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
