import { AttributeKey, PositionGroup } from '../models/enums';
import { Player, PlayerAttributes, PlayerDNA } from '../models/player.model';
import { Role } from '../models/tactics.model';
import { clamp } from './util';

/** Weightings that turn raw attributes into an overall rating per position group. */
export const OVERALL_WEIGHTS: Record<PositionGroup, Partial<Record<AttributeKey, number>>> = {
  GK: { goalkeeping: 0.68, physical: 0.12, passing: 0.1, pace: 0.1 },
  DEF: { defending: 0.4, physical: 0.22, pace: 0.16, passing: 0.12, stamina: 0.1 },
  MID: { passing: 0.26, dribbling: 0.18, stamina: 0.16, defending: 0.16, physical: 0.12, shooting: 0.12 },
  ATT: { shooting: 0.34, pace: 0.22, dribbling: 0.22, physical: 0.12, passing: 0.1 },
};

/** Compute overall (0-99) from attributes for a position group. */
export function computeOverall(attributes: PlayerAttributes, group: PositionGroup): number {
  const weights = OVERALL_WEIGHTS[group];
  let total = 0;
  let weightSum = 0;
  for (const key of Object.keys(weights) as AttributeKey[]) {
    const w = weights[key]!;
    total += attributes[key] * w;
    weightSum += w;
  }
  return Math.round(clamp(total / weightSum, 1, 99));
}

/**
 * Role fit (0-100): how well a player's attributes match a tactical role's
 * demands. Used to rate lineups and warn about square-peg selections.
 */
export function roleFit(attributes: PlayerAttributes, role: Role): number {
  let total = 0;
  let weightSum = 0;
  for (const key of Object.keys(role.attributeWeights) as AttributeKey[]) {
    const w = role.attributeWeights[key]!;
    total += attributes[key] * w;
    weightSum += w;
  }
  return Math.round(clamp(total / weightSum, 1, 99));
}

/** Position familiarity multiplier when a player is out of position. */
export function positionFamiliarity(player: Player, slotPosition: string): number {
  if (player.position === slotPosition) return 1;
  if (player.altPositions.includes(slotPosition as never)) return 0.92;
  if (player.youthDevelopment?.position === slotPosition) return 0.82 + 0.1 * clamp(player.youthDevelopment.points / 100, 0, 1);
  // Same broad group is passable, otherwise poor.
  const group = groupForPosition(slotPosition);
  return group === player.positionGroup ? 0.82 : 0.6;
}

export function groupForPosition(position: string): PositionGroup {
  if (position === 'GK') return 'GK';
  if (['RB', 'LB', 'CB', 'RCB', 'LCB', 'RWB', 'LWB'].includes(position)) return 'DEF';
  if (['CDM', 'CM', 'CAM', 'RM', 'LM'].includes(position)) return 'MID';
  return 'ATT';
}

export function playerName(player: Player): string {
  return `${player.firstName} ${player.lastName}`;
}

/** Rarer players and evolved signatures are worth more: up to +35 % in total. */
export function rarityValueFactor(dna?: Pick<PlayerDNA, 'rarity' | 'signatures'>): number {
  if (!dna) return 1;
  const base = { common: 1, rare: 1.05, epic: 1.12, legendary: 1.22, mythic: 1.3 }[dna.rarity] ?? 1;
  const evolved = (dna.signatures ?? []).reduce((sum, signature) => sum + (signature.level - 1) * 0.02, 0);
  return Math.min(1.35, base + evolved);
}

export function marketValueFor(overall: number, age: number, potential: number, dna?: Pick<PlayerDNA, 'rarity' | 'signatures'>): number {
  const rating = clamp((overall - 45) / 45, 0, 1);
  const base = 20_000 + Math.pow(rating, 2.25) * 1_800_000;
  const ageFactor = age <= 20 ? 1.08 : age <= 24 ? 1.12 : age <= 28 ? 1 : age <= 31 ? 0.82 : 0.58;
  const potentialFactor = 1 + clamp(potential - overall, 0, 18) * 0.025;
  return Math.max(15_000, Math.round((base * ageFactor * potentialFactor * rarityValueFactor(dna)) / 1000) * 1000);
}

/** Weekly wage target used by squad generation, agents and transfer reserve checks. */
export function weeklySalaryFor(player: Pick<Player, 'marketValue' | 'age' | 'overall'>): number {
  const ageFactor = player.age <= 21 ? 0.82 : player.age >= 31 ? 0.92 : 1;
  const statusFactor = player.overall >= 82 ? 1.12 : player.overall <= 58 ? 0.88 : 1;
  return Math.max(300, Math.round((player.marketValue * 0.006 * ageFactor * statusFactor) / 50) * 50);
}
