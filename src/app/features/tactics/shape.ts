import { groupForPosition } from '../../core/ratings';
import { rolesForPosition } from '../../data/roles';
import { Position, PositionGroup } from '../../models/enums';
import { Team } from '../../models/team.model';
import { FormationSlot, defaultInstruction } from '../../models/tactics.model';

/** What is in the hand: the man from a place on the pitch, or one from the bench. */
export type Held = { slot: string } | { player: string };

export interface Zone { from: number; to: number; left: number; right: number }
const DEPTH: Record<PositionGroup, readonly [number, number]> = { GK: [0.02, 0.16], DEF: [0.14, 0.36], MID: [0.34, 0.68], ATT: [0.62, 0.94] };
const SIDE = [0.08, 0.92] as const, STEP = 0.02;

/** Where a place may be moved to: every line of the team keeps to its own part of the pitch. */
export function zoneOf(slot: FormationSlot): Zone {
  const [from, to] = DEPTH[groupForPosition(slot.position)];
  return { from, to, left: SIDE[0], right: SIDE[1] };
}

const slotIn = (club: Team, id: string) => club.formation.slots.find((slot) => slot.id === id);
const snap = (value: number) => +(Math.round(value / STEP) * STEP).toFixed(2);
const within = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** Moves a place. On the other side of the pitch a left-back becomes a right-back, and a role that does not exist there gives way. */
export function moveSlot(club: Team, id: string, x: number, y: number): void {
  const slot = slotIn(club, id);
  if (!slot) return;
  const zone = zoneOf(slot);
  slot.x = within(snap(x), zone.from, zone.to);
  slot.y = within(snap(y), zone.left, zone.right);
  const mirrored = mirrorPosition(slot.position, slot.y);
  if (mirrored === slot.position) return;
  slot.position = mirrored;
  const roles = rolesForPosition(mirrored);
  if (roles.some((role) => role.id === slot.roleId)) return;
  slot.roleId = roles[0].id;
  slot.instruction = defaultInstruction(roles[0].defaultDuty);
}

/** Puts somebody on a place. Whoever stood there takes the place the other one came from, or goes to the bench. */
export function putOn(club: Team, held: Held, id: string): void {
  const target = slotIn(club, id), source = 'slot' in held ? slotIn(club, held.slot) : club.formation.slots.find((slot) => slot.playerId === held.player);
  if (!target || source === target) return;
  const player = 'player' in held ? held.player : source?.playerId ?? null;
  if (source) source.playerId = target.playerId;
  target.playerId = player;
}

export function takeOff(club: Team, id: string): void {
  const slot = slotIn(club, id);
  if (slot) slot.playerId = null;
}

function mirrorPosition(position: Position, y: number): Position {
  const leftToRight: Partial<Record<Position, Position>> = { LB: 'RB', LWB: 'RWB', LCB: 'RCB', LM: 'RM', LW: 'RW' };
  const rightToLeft: Partial<Record<Position, Position>> = { RB: 'LB', RWB: 'LWB', RCB: 'LCB', RM: 'LM', RW: 'LW' };
  return y > 0.5 ? leftToRight[position] ?? position : rightToLeft[position] ?? position;
}
