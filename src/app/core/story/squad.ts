import { NEWCOMER_JOBS, NEWCOMER_REASONS, PEOPLE, PersonSpec, personSpec } from '../../data/story-mode/people';
import { HOME_SCHOOL } from '../../data/story-mode/written-schools';
import type { Pair } from '../../data/story-mode/school-words';
import { createFormation } from '../../data/formations';
import { generatePlayer } from '../../data/generators';
import { isFemaleName } from '../../data/world-generator';
import { signaturesFor } from '../../data/signatures';
import type { AttributeKey, Position, PositionGroup } from '../../models/enums';
import type { Player } from '../../models/player.model';
import { PLAYER_HAIR_STYLES } from '../../models/visual.model';
import { createPlayerLook, setPlayerAppearance } from '../player-appearance';
import { computeOverall } from '../ratings';
import { dnaForRarity } from '../rpg/player-dna';
import { smallSidedFormation } from '../football/small-sided';
import { Rng, clamp } from '../util';
import { hash32 } from '../visual-identity';

const LEADS: Record<PositionGroup, AttributeKey[]> = { GK: ['goalkeeping', 'physical', 'passing'], DEF: ['defending', 'physical', 'pace', 'stamina'], MID: ['passing', 'stamina', 'dribbling', 'defending'], ATT: ['shooting', 'pace', 'dribbling', 'physical'] };

/** Moves the attributes that count for his job until the overall value is the wanted one. */
export function bringTo(player: Player, overall: number): void {
  const keys = LEADS[player.positionGroup];
  for (let guard = 0; guard < 240; guard++) {
    const now = computeOverall(player.attributes, player.positionGroup);
    if (now === overall) break;
    const key = keys[guard % keys.length];
    player.attributes[key] = clamp(player.attributes[key] + (now < overall ? 1 : -1), 20, 99);
  }
  player.overall = computeOverall(player.attributes, player.positionGroup);
}

/** One of the written men as a player of the game. */
export function playerOf(spec: PersonSpec, seed: number, overall = spec.start): Player {
  const rng = new Rng(hash32(`${seed}|person|${spec.id}`)), player = generatePlayer(rng, spec.position, [...spec.alts], overall, spec.shirt);
  Object.assign(player, { id: `story-${spec.id}`, firstName: spec.firstName, lastName: spec.lastName, age: spec.age, nationality: spec.from, archetype: spec.archetype, personality: spec.personality, potential: spec.best, traitIds: [...(spec.traits ?? [])], talentRanks: {}, morale: 65, fitness: 100, form: 0, skillPoints: 0 });
  player.dna = dnaForRarity(player, 'rare');
  const signature = signaturesFor(spec.archetype).find((def) => def.id === spec.signature);
  if (signature) player.dna.signatures = [{ id: signature.id, name: signature.variants[0], power: 1, level: 1, path: null }] as NonNullable<Player['dna']>['signatures'];
  player.dna.quirks = spec.quirks.map((id) => ({ id, revealed: true }));
  bringTo(player, overall);
  const look = createPlayerLook(player.visuals), want = spec.look;
  setPlayerAppearance(player, {
    ...look, face: { ...look.face, skin: want.skin, shape: want.shape, nose: want.nose, eyes: want.eyes, brows: want.brows }, hair: { style: PLAYER_HAIR_STYLES.indexOf(want.hair), color: want.colour, beard: want.beard },
    body: { frame: want.frame, heightCm: want.tall }, gear: { ...look.gear, headwear: 'none', facewear: 'none', ...want.gear },
  });
  return player;
}

export const firstSquad = (seed: number): Player[] => PEOPLE.filter((person) => (person.joins ?? 1) === 1).map((person) => playerOf(person, seed));

/** The story id of a player: a person, or his own id. */
export const storyId = (player: Pick<Player, 'id'>): string => player.id.replace(/^story-/, '');
export const byId = (players: readonly Player[], id: string): Player | undefined => players.find((player) => storyId(player) === id);
export const isWritten = (id: string): boolean => !!personSpec(id);

const SPOTS: readonly [Position, Position[]][] = [['RB', ['RWB', 'RCB']], ['LB', ['LWB', 'LCB']], ['LCB', ['RCB', 'CDM']], ['CDM', ['CM']], ['CM', ['CAM', 'CDM']], ['CAM', ['CM', 'CF']], ['LW', ['LM', 'ST']], ['RW', ['RM', 'ST']], ['ST', ['CF', 'LW']], ['GK', []]];

/** Somebody new: a man of age with a job and a reason to be here, for the part of the team that is thinnest. */
export function newcomer(rng: Rng, players: readonly Player[], strength: number, takenNames: ReadonlySet<string>): { player: Player; job: Pair; reason: Pair } {
  const need = (spot: readonly [Position, Position[]]): number => players.filter((p) => p.position === spot[0] || p.altPositions.includes(spot[0])).length + rng.next() * 1.4, [position, alts] = [...SPOTS].map((spot) => ({ spot, load: need(spot) })).sort((a, b) => a.load - b.load)[0].spot;
  const shirts = new Set(players.map((p) => p.kitNumber));
  let shirt = 13;
  while (shirts.has(shirt)) shirt++;
  let player = generatePlayer(rng, position, alts, strength, shirt);
  for (let guard = 0; guard < 40 && (isFemaleName(player.firstName, 'Germany') || isFemaleName(player.firstName, 'England') || takenNames.has(player.lastName) || takenNames.has(player.firstName)); guard++) player = generatePlayer(rng, position, alts, strength, shirt);
  player.age = rng.int(18, 39);
  player.potential = clamp(player.overall + (player.age < 23 ? rng.int(12, 22) : player.age < 30 ? rng.int(8, 15) : rng.int(3, 8)), player.overall, 86);
  Object.assign(player, { morale: 65, fitness: 100, form: 0 });
  return { player, job: rng.pick(NEWCOMER_JOBS), reason: rng.pick(NEWCOMER_REASONS) };
}

/** How well a man fills a place on the sheet. */
function fits(player: Player, position: Position, group: PositionGroup): number {
  return player.overall * (0.72 + (player.fitness / 100) * 0.28) + (player.position === position ? 9 : player.altPositions.includes(position) ? 6 : player.positionGroup === group ? 1 : player.positionGroup === 'GK' || group === 'GK' ? -60 : -9);
}

export interface Slot { position: Position; group: PositionGroup; x: number; y: number }
export const SMALL_SLOTS: readonly Slot[] = smallSidedFormation().slots.map((slot, i) => ({ position: slot.position, group: (['GK', 'DEF', 'DEF', 'MID', 'ATT'] as const)[i], x: slot.x, y: slot.y }));
export const groupOf = (position: Position): PositionGroup => (position === 'GK' ? 'GK' : ['RB', 'RCB', 'CB', 'LCB', 'LB', 'RWB', 'LWB'].includes(position) ? 'DEF' : ['CDM', 'CM', 'CAM', 'RM', 'LM'].includes(position) ? 'MID' : 'ATT');
export function fullSlots(formation: string): Slot[] { return createFormation(formation).slots.map((slot) => ({ position: slot.position, group: groupOf(slot.position), x: slot.x, y: slot.y })); }

/** Fills a line-up: chosen men keep their places, the rest goes to whoever fits best. */
export function fillLineup(players: readonly Player[], slots: readonly Slot[], chosen: readonly (string | null)[], barred: ReadonlySet<string> = new Set()): string[] {
  const fit = new Map(players.filter((p) => !barred.has(storyId(p))).map((p) => [storyId(p), p])), used = new Set<string>(), out: (string | null)[] = slots.map((_, i) => { const id = chosen[i]; if (!id || !fit.has(id) || used.has(id)) return null; used.add(id); return id; });
  const open = slots.map((slot, i) => ({ slot, i })).filter(({ i }) => !out[i]).sort((a, b) => Number(b.slot.group === 'GK') - Number(a.slot.group === 'GK'));
  for (const { slot, i } of open) {
    const best = [...fit.entries()].filter(([id]) => !used.has(id)).sort((a, b) => fits(b[1], slot.position, slot.group) - fits(a[1], slot.position, slot.group))[0];
    if (best) { used.add(best[0]); out[i] = best[0]; }
  }
  return out.filter((id): id is string => !!id);
}

export const shortName = (player: Pick<Player, 'firstName'>): string => player.firstName;
export const ourId = (id: string): string => (isWritten(id) ? `story-${id}` : id);
export const HOME = HOME_SCHOOL;
