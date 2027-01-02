import { generateTeam } from '../../data/generators';
import { AttributeKey } from '../../models/enums';
import { Rng } from '../util';
import { Team } from '../../models/team.model';

/** Standalone matches never create, overwrite or mutate a career. */
export function createPracticeTeams(seed = 20260905): { home: Team; away: Team } {
  const rng = new Rng(seed);
  const home = generateTeam(rng, { name: 'Harbour Athletic', short: 'HBR', primary: '#31baa5', secondary: '#143746' }, 73, true);
  const away = generateTeam(rng, { name: 'Sunset Rovers', short: 'SUN', primary: '#f1aa57', secondary: '#6c3048' }, 72, false);
  home.visuals.stadium.atmosphere = 'day';
  home.facilities.stadium = 3;
  // Their own orange in every match: nobody who starts with these two sides may have to guess who is who.
  away.visuals.kits.away = { ...away.visuals.kits.home };
  for (const team of [home, away]) for (const player of team.players) {
    player.fitness = 100;
    player.injuryWeeks = 0;
  }
  return { home, away };
}

/**
 * Makes the man in one place of the formation exactly this good at one thing. Traits, talents, form and signatures would lift the same 77 to
 * anything between 80 and 99, so he gives them up; name, looks and rarity stay. For freshly made practice teams only.
 */
export function fixStrength(team: Team, slot: number, attribute: AttributeKey, value: number): void {
  const player = team.players.find((candidate) => candidate.id === team.formation.slots[slot]?.playerId);
  if (!player) return;
  Object.assign(player, { traitIds: [], talentRanks: {}, training: undefined, equipment: undefined, morale: 65, form: 0 });
  if (player.dna) player.dna = { ...player.dna, signatures: [], quirks: [] };
  player.attributes = { ...player.attributes, [attribute]: value };
}
