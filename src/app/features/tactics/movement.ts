import { ArcadeActor, ArcadeBall, FIELD_LENGTH, FIELD_WIDTH, FULL_PITCH, PITCH, applyPitch } from '../../core/football/match-types';
import { tacticalIntent } from '../../core/football/tactical-intent';
import { FORMATION_TEMPLATES } from '../../data/formations';
import { groupForPosition } from '../../core/ratings';
import { Player } from '../../models/player.model';
import { Team } from '../../models/team.model';

export type Phase = 'order' | 'ball' | 'against';
export interface Spot { x: number; y: number }
/** Where everybody goes, as shares of the pitch like the places themselves: x from the own goal, y from the left touchline. */
export interface Movement {
  /** By the id of the place. */
  goes: Record<string, Spot>;
  ball: Spot;
  /** The place of the man who has the ball. */
  carrier: string | null;
  foes: Spot[];
  /** Who goes for the ball. */
  hunters: string[];
  /** Mean depth of the back line, and the two men furthest outside. */
  line: number | null;
  wide: readonly [number, number] | null;
}

const ROUNDS = 4, MIDDLE = 0.5;
const actorOf = (player: Pick<Player, 'id' | 'positionGroup'>, side: 'home' | 'away', x: number, y: number) => ({
  player: player as Player, side, x, y, homeX: x, homeY: y, vx: 0, vy: 0, facingX: side === 'home' ? 1 : -1, facingY: 0, stamina: 100, active: true, card: 'none', action: 'formation',
}) as ArcadeActor;

/**
 * Asks the match itself where everybody runs, with the ball in the middle of the pitch, against a side in a plain 4-4-2. So the chalk never
 * promises something the men then do not do.
 */
export function movementOf(team: Team, phase: Phase): Movement {
  const before = PITCH;
  // A match that waits behind this page may be one in the cage.
  applyPitch(FULL_PITCH);
  try { return settle(team, phase); } finally { applyPitch(before); }
}

function settle(team: Team, phase: Phase): Movement {
  // Copies, because the match remembers the strengths of a man by his object.
  const club: Team = { ...team, players: team.players.map((player) => ({ ...player })) };
  const men = club.formation.slots.flatMap((slot) => {
    const player = club.players.find((one) => one.id === slot.playerId);
    return player ? [{ slot, actor: actorOf(player, 'home', slot.x * FIELD_LENGTH, slot.y * FIELD_WIDTH) }] : [];
  });
  const foes = FORMATION_TEMPLATES.find((one) => one.id === '4-4-2')!.slots.map((slot, index) => actorOf({ id: `foe-${index}`, positionGroup: groupForPosition(slot.position) }, 'away', (1 - slot.x) * FIELD_LENGTH, (1 - slot.y) * FIELD_WIDTH));
  const own = phase !== 'against', nearest = <T extends { actor: ArcadeActor }>(list: T[]) => list.filter((one) => one.actor.player.positionGroup !== 'GK')
    .sort((a, b) => Math.hypot(a.actor.x - FIELD_LENGTH * MIDDLE, a.actor.y - FIELD_WIDTH * MIDDLE) - Math.hypot(b.actor.x - FIELD_LENGTH * MIDDLE, b.actor.y - FIELD_WIDTH * MIDDLE))[0];
  const ours = nearest(men), owner = own ? ours?.actor : nearest(foes.map((actor) => ({ actor }))).actor;
  const ball = { x: FIELD_LENGTH * MIDDLE, y: owner?.y ?? FIELD_WIDTH / 2, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, topspin: 0, ownerId: owner?.player.id ?? null, lastTouch: own ? 'home' : 'away', lastTouchPlayerId: owner?.player.id ?? null, controlledTouch: 1 } as ArcadeBall;
  const hunters: string[] = [];
  if (phase !== 'order' && owner) {
    owner.x = ball.x;
    const actors = [...men.map((one) => one.actor), ...foes];
    // Everybody answers to where the others stand, so they are asked again until it has settled.
    for (let round = 0; round < ROUNDS; round++) {
      const answers = men.map(({ actor }) => (actor === owner || actor.player.positionGroup === 'GK' ? null : tacticalIntent(actor, owner, ball, actors, club, 1)));
      hunters.length = 0;
      answers.forEach((answer, index) => {
        if (!answer) return;
        men[index].actor.x = answer.x; men[index].actor.y = answer.y;
        if (answer.action === 'press' || answer.action === 'support-press') hunters.push(men[index].slot.id);
      });
    }
  }
  const field = men.filter((one) => one.actor.player.positionGroup !== 'GK'), back = field.filter((one) => groupForPosition(one.slot.position) === 'DEF' && !hunters.includes(one.slot.id)), sides = field.map((one) => one.actor.y / FIELD_WIDTH);
  return {
    goes: Object.fromEntries(men.map(({ slot, actor }) => [slot.id, { x: actor.x / FIELD_LENGTH, y: actor.y / FIELD_WIDTH }])),
    ball: { x: ball.x / FIELD_LENGTH, y: ball.y / FIELD_WIDTH }, carrier: own ? ours?.slot.id ?? null : null, hunters,
    foes: phase === 'against' ? foes.map((foe) => ({ x: foe.x / FIELD_LENGTH, y: foe.y / FIELD_WIDTH })) : [],
    line: back.length ? back.reduce((sum, one) => sum + one.actor.x, 0) / back.length / FIELD_LENGTH : null,
    wide: sides.length > 1 ? [Math.min(...sides), Math.max(...sides)] : null,
  };
}
