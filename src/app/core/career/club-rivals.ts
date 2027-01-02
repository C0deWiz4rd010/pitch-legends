import type { ClubRivalry, WorldCity, WorldState } from '../../models/world.model';
import { hash32 } from '../visual-identity';
import { HEAT_START, intensityFor } from './rivalry';

/**
 * A rival for every club that has none. It is the nearest one in kilometres; among equally near ones the world's own seed decides, never the
 * stream of a match. The function gives only what is missing, so an old save keeps its rivalries and their heat.
 */
export function missingRivalries(world: Pick<WorldState, 'seed' | 'cities' | 'rivalries'>): ClubRivalry[] {
  const has = new Set(world.rivalries.flatMap((rivalry) => [rivalry.teamAId, rivalry.teamBId])), fresh: ClubRivalry[] = [];
  // The loneliest choose first, otherwise two neighbours could take each other and leave the third alone for no reason.
  for (const city of [...world.cities].sort((a, b) => a.teamId.localeCompare(b.teamId))) {
    if (has.has(city.teamId)) continue;
    const others = world.cities.filter((other) => other.teamId !== city.teamId), score = (other: WorldCity): number => apart(city, other) + (has.has(other.teamId) ? 12 : 0) + (other.regionId === city.regionId ? 0 : 8) + (hash32(`${world.seed}|rival|${city.teamId}|${other.teamId}`) % 100) / 100;
    const rival = others.sort((a, b) => score(a) - score(b))[0];
    if (!rival) continue;
    const reason = rival.regionId === city.regionId ? 'derby' : 'historic';
    fresh.push({ teamAId: city.teamId, teamBId: rival.teamId, reason, intensity: intensityFor(HEAT_START[reason]) });
    has.add(city.teamId).add(rival.teamId);
  }
  return fresh;
}

const apart = (a: WorldCity, b: WorldCity): number => Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
