import type { Position, PositionGroup } from '../../models/enums';
import type { Player } from '../../models/player.model';
import { isPlayerAvailable } from '../injury-engine';
import { groupForPosition } from '../ratings';

export const POSITION_MASTERY = 100;
const POSITIONS: Record<PositionGroup, readonly Position[]> = {
  GK: ['GK'],
  DEF: ['RB', 'RCB', 'CB', 'LCB', 'LB', 'RWB', 'LWB'],
  MID: ['CDM', 'CM', 'CAM', 'RM', 'LM'],
  ATT: ['RW', 'LW', 'CF', 'ST'],
};

export function youthPositions(player: Player): readonly Position[] {
  return POSITIONS[player.positionGroup];
}

export function youthMentors(player: Player, squad: readonly Player[]): Player[] {
  return squad.filter(
    (mentor) =>
      mentor.id !== player.id && mentor.age >= 27 && mentor.positionGroup === player.positionGroup,
  );
}

export function setYouthFocus(
  player: Player,
  position: Position,
  mentorId: string | undefined,
  squad: readonly Player[],
): boolean {
  if (player.age > 23 || !youthPositions(player).includes(position)) return false;
  if (mentorId && !youthMentors(player, squad).some((mentor) => mentor.id === mentorId))
    return false;
  player.youthDevelopment = {
    position,
    mentorId,
    points: player.youthDevelopment?.position === position ? player.youthDevelopment.points : 0,
  };
  return true;
}

export function hasYouthMentor(player: Player, squad: readonly Player[]): boolean {
  const mentorId = player.youthDevelopment?.mentorId;
  return (
    !!mentorId &&
    youthMentors(player, squad).some(
      (mentor) => mentor.id === mentorId && isPlayerAvailable(mentor),
    )
  );
}

export function addPositionExperience(player: Player, position: string, points: number): number {
  const plan = player.youthDevelopment;
  if (
    !plan ||
    position !== plan.position ||
    groupForPosition(position) !== player.positionGroup ||
    points <= 0
  )
    return 0;
  const before = plan.points;
  plan.points = Math.min(POSITION_MASTERY, before + Math.round(points));
  if (
    plan.points === POSITION_MASTERY &&
    plan.position !== player.position &&
    !player.altPositions.includes(plan.position)
  ) {
    player.altPositions.push(plan.position);
  }
  return plan.points - before;
}
