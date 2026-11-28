import type { AttributeKey } from '../../models/enums';
import type { Player } from '../../models/player.model';
import { computeOverall, marketValueFor } from '../ratings';

/** Largest permitted gain up to the requested amount, with the player's potential held fixed. */
export function previewAttributeGrowth(
  player: Player,
  attribute: AttributeKey,
  requested = 1,
): number {
  const current = player.attributes[attribute];
  for (let gain = Math.min(requested, 99 - current); gain > 0; gain--) {
    const overall = computeOverall(
      { ...player.attributes, [attribute]: current + gain },
      player.positionGroup,
    );
    if (overall <= player.potential) return gain;
  }
  return 0;
}

export function refreshBaseRating(player: Player): void {
  player.overall = computeOverall(player.attributes, player.positionGroup);
  player.marketValue = marketValueFor(player.overall, player.age, player.potential, player.dna);
}

export function applyAttributeGrowth(
  player: Player,
  attribute: AttributeKey,
  requested = 1,
): number {
  const gain = previewAttributeGrowth(player, attribute, requested);
  if (!gain) return 0;
  player.attributes[attribute] += gain;
  refreshBaseRating(player);
  return gain;
}
