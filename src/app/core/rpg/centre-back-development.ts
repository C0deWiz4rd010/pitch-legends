import { CentreBackDevelopment, CentreBackPath, Player } from '../../models/player.model';
import { Team } from '../../models/team.model';
import { isPlayerAvailable } from '../injury-engine';
import { Cond } from './conditions';
import { EffectSpec } from './effects';
import { acuteChronicRatio, loadZone } from './training-rules';

export const ANTICIPATION_TARGET = 5;
export const ANTICIPATION_DRILL = 'tackling';

export const CENTRE_BACK_PATHS = [
  {
    id: 'stopper',
    name: ['Vorstopper', 'Stopper'],
    description: [
      'Rückt aus der Kette und sucht den Zweikampf.',
      'Steps out of the line to challenge the ball carrier.',
    ],
    effectLabel: [
      'Tackle-Chance +5 % gegen den Ball in der eigenen Hälfte',
      'Tackle chance +5% out of possession in your own half',
    ],
    effect: {
      hook: 'tackleWin',
      op: 'mul',
      value: 1.05,
      when: Cond.outOfPossession,
      unless: Cond.inOppHalf,
    },
  },
  {
    id: 'bpd',
    name: ['Aufbauspieler', 'Ball-playing defender'],
    description: [
      'Sichert den ersten Pass, wenn der Gegner presst.',
      'Plays the first pass out of defence under pressure.',
    ],
    effectLabel: [
      'Passfehler −6 % unter Druck in der eigenen Hälfte',
      'Pass error −6% under pressure in your own half',
    ],
    effect: {
      hook: 'passError',
      op: 'mul',
      value: 0.94,
      when: Cond.underPressure,
      unless: Cond.inOppHalf,
    },
  },
] as const satisfies readonly {
  id: CentreBackPath;
  name: readonly [string, string];
  description: readonly [string, string];
  effectLabel: readonly [string, string];
  effect: EffectSpec;
}[];

export function isCentreBackPosition(position: string): boolean {
  return position === 'CB' || position === 'LCB' || position === 'RCB';
}

export function canTrainAnticipation(player: Player): boolean {
  return isCentreBackPosition(player.position) || player.altPositions.some(isCentreBackPosition);
}

export function anticipationUnlocked(goal?: CentreBackDevelopment): boolean {
  return !!goal?.trained && goal.interceptions >= ANTICIPATION_TARGET;
}

export function chooseCentreBackPath(player: Player, path: CentreBackPath): void {
  if (!canTrainAnticipation(player) || anticipationUnlocked(player.centreBackDevelopment)) return;
  player.centreBackDevelopment = {
    trained: false,
    interceptions: 0,
    ...player.centreBackDevelopment,
    path,
  };
}

export function centreBackPath(path: CentreBackPath) {
  return path === 'stopper' ? CENTRE_BACK_PATHS[0] : CENTRE_BACK_PATHS[1];
}

export function centreBackFocus(players: readonly Player[]): Player | undefined {
  const candidates = players
    .filter(canTrainAnticipation)
    .sort((first, second) => first.age - second.age || second.potential - first.potential);
  return (
    candidates.find(
      (player) =>
        player.centreBackDevelopment && !anticipationUnlocked(player.centreBackDevelopment),
    ) ??
    candidates.find(
      (player) =>
        !player.centreBackDevelopment && isCentreBackPosition(player.position) && player.age <= 23,
    ) ??
    candidates.find((player) => !player.centreBackDevelopment)
  );
}

export function centreBackMatchSetup(team: Team, player: Player) {
  const slot = team.formation.slots.find((candidate) => candidate.playerId === player.id);
  const available = isPlayerAvailable(player);
  return {
    slot,
    available,
    load: loadZone(acuteChronicRatio(player)),
    highLineRisk:
      team.tactics.defensiveLine === 'high' && (player.attributes.pace < 65 || player.fitness < 70),
    active:
      available &&
      !!slot &&
      isCentreBackPosition(slot.position) &&
      anticipationUnlocked(player.centreBackDevelopment),
  };
}
