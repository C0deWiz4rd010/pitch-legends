import { rolesForPosition } from '../../data/roles';
import { ATTRIBUTE_KEYS, AttributeKey } from '../../models/enums';
import type { Player, PlayerAttributes } from '../../models/player.model';
import type { ScoutingReport } from '../../models/transfer.model';
import { roleFit, weeklySalaryFor } from '../ratings';
import { clamp } from '../util';

export interface ScoutRange {
  low: number;
  high: number;
}

function bucket(value: number, step: number, maximum = 99, minimum = 1): ScoutRange {
  const low = Math.floor(value / step) * step;
  return { low: clamp(low, minimum, maximum), high: clamp(low + step - 1, minimum, maximum) };
}

export function scoutRangeLabel(range: ScoutRange): string {
  return range.low === range.high ? String(range.low) : `${range.low}–${range.high}`;
}

export function scoutRangeCentre(range: ScoutRange): number {
  return (range.low + range.high) / 2;
}

const ROLE_ATTRIBUTES: Record<Player['positionGroup'], readonly AttributeKey[]> = {
  GK: ['goalkeeping', 'passing', 'physical'],
  DEF: ['defending', 'physical', 'pace'],
  MID: ['passing', 'dribbling', 'stamina'],
  ATT: ['shooting', 'pace', 'dribbling'],
};

/** The same observed information for market rows, comparisons and the detailed dossier. */
export function scoutingView(player: Player, report: ScoutingReport | null, rank: number) {
  const exact = report?.exact ?? false;
  const confidence = report?.confidence ?? null;
  const width = report
    ? Math.max(3, Math.ceil((100 - report.confidence) / 4))
    : Math.max(6, 12 - rank);
  const observed = (value: number): ScoutRange =>
    exact ? { low: value, high: value } : bucket(value, width);
  const overall =
    exact || !report
      ? observed(player.overall)
      : { low: report.overallMin, high: report.overallMax };
  const potential = report
    ? exact
      ? observed(player.potential)
      : { low: report.potentialMin, high: report.potentialMax }
    : null;
  const attributes = Object.fromEntries(
    ATTRIBUTE_KEYS.map((key) => [key, observed(player.attributes[key])]),
  ) as Record<AttributeKey, ScoutRange>;
  const radar = Object.fromEntries(
    ATTRIBUTE_KEYS.map((key) => [key, scoutRangeCentre(attributes[key])]),
  ) as PlayerAttributes;
  const keyAttributes = ROLE_ATTRIBUTES[player.positionGroup]
    .map((key) => ({ key, range: attributes[key], value: radar[key] }))
    .sort((a, b) => b.value - a.value);
  const role = report
    ? (rolesForPosition(player.position)
        .map((candidate) => ({ name: candidate.shortName, fit: roleFit(radar, candidate) }))
        .sort((a, b) => b.fit - a.fit)[0] ?? null)
    : null;
  const salary = weeklySalaryFor(player);
  const wage = bucket(salary, exact ? 100 : report ? 250 : 500, Number.POSITIVE_INFINITY, 0);
  return { overall, potential, attributes, radar, keyAttributes, role, wage, exact, confidence };
}

export type ScoutingView = ReturnType<typeof scoutingView>;
