import type { Player } from '../../models/player.model';
import type { AttributeKey } from '../../models/enums';
import type { SignatureRuntime } from '../rpg/signatures';
import type { StatBlock } from '../rpg/stat-block';
import type { KeeperState, PlayerActionState, PlayerRuntimeSnapshot, Side } from '../../models/match.model';

/** Pitch dimensions in metres. Everything on the pitch is derived from these values. */
export interface PitchGeometry {
  id: 'full' | 'small';
  length: number;
  width: number;
  goalWidth: number;
  goalHeight: number;
  penaltyDepth: number;
  penaltyHalfWidth: number;
  goalAreaDepth: number;
  penaltySpot: number;
  /** Distance opponents keep at restarts. */
  restartDistance: number;
}

export const FULL_PITCH: PitchGeometry = {
  id: 'full', length: 105, width: 68, goalWidth: 7.32, goalHeight: 2.44,
  penaltyDepth: 16.5, penaltyHalfWidth: 20.16, goalAreaDepth: 5.5, penaltySpot: 11, restartDistance: 9.15,
};

/** Five-a-side cage: small goals, boards instead of touchlines. */
export const SMALL_PITCH: PitchGeometry = {
  id: 'small', length: 46, width: 28, goalWidth: 4, goalHeight: 2,
  penaltyDepth: 6, penaltyHalfWidth: 7, goalAreaDepth: 2.5, penaltySpot: 6, restartDistance: 5,
};

// Live bindings: importers always read the dimensions of the match being stepped or drawn.
export let FIELD_LENGTH = FULL_PITCH.length;
export let FIELD_WIDTH = FULL_PITCH.width;
export let GOAL_WIDTH = FULL_PITCH.goalWidth;
export let GOAL_HEIGHT = FULL_PITCH.goalHeight;
export let PITCH: PitchGeometry = FULL_PITCH;

/**
 * Switches the active pitch. Each match applies its own pitch before it steps or renders, so a
 * small-sided match and a headless league simulation can never leak dimensions into each other.
 */
export function applyPitch(pitch: PitchGeometry): void {
  if (PITCH === pitch) return;
  PITCH = pitch;
  FIELD_LENGTH = pitch.length;
  FIELD_WIDTH = pitch.width;
  GOAL_WIDTH = pitch.goalWidth;
  GOAL_HEIGHT = pitch.goalHeight;
}
export const MATCH_TICK = 1 / 60;

export interface ArcadeActor {
  contact?: PlayerRuntimeSnapshot['contact'];
  actionTarget?: PlayerRuntimeSnapshot['actionTarget'];
  player: Player;
  side: Side;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  stamina: number;
  facingX: number;
  facingY: number;
  active: boolean;
  card: 'none' | 'yellow' | 'red';
  action: PlayerActionState;
  actionStartedTick: number;
  decisionCooldown: number;
  skillCooldown: number;
  tackleCooldown: number;
  intentX: number;
  intentY: number;
  animationDistance: number;
  /** How far the body leans into an opponent beside it, -1 (to his left) to 1 (to his right); only during a shoulder duel. */
  lean: number;
  /** Goalkeepers only: what the body is doing (see `ai/keeper-body.ts`). */
  keeper?: KeeperState;
  /** Formation slot this player fills (drives positional familiarity). */
  slotPosition?: string;
  /** Effect-pipeline numbers; rebuilt whenever a different player takes the actor. */
  stats?: StatBlock;
  /** Cond flags for the current tick. */
  flags?: number;
  /** The eight attributes as they play this tick (the block's base object when nothing is situational). */
  attrs?: Record<AttributeKey, number>;
  /** Writable storage behind `attrs` for players with situational modifiers. */
  attrBuffer?: Record<AttributeKey, number>;
  /** Cached additive and multiplicative part of the modified derived hooks (see refreshHooks). */
  hookAdd?: Float64Array;
  hookMul?: Float64Array;
  /** Signature state of this match; absent for players without one. */
  sig?: SignatureRuntime[];
}

export interface ArcadeBall {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  topspin: number;
  ownerId: string | null;
  lastTouch: Side;
  lastTouchPlayerId: string | null;
  controlledTouch: number;
}

export interface ActiveShot {
  shooterId: string;
  side: Side;
  xG: number;
  targetY: number;
  checkedKeeper: boolean;
  releasedTick?: number;
  awaitingOnTarget?: true;
  /** How well the keeper reads this shot and how sure his hands are (0-1, 0.5 is as usual), drawn once as it leaves the foot. */
  keeperQuality?: number;
  keeperHands?: number;
  /** The last body that changed its course, and whether it was on target before that. */
  deflectedBy?: string;
  wasOnTarget?: boolean;
}

/** Vector length. `Math.hypot` guards against overflow the match never needs and is several times slower. */
export function len2(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

export function len3(x: number, y: number, z: number): number {
  return Math.sqrt(x * x + y * y + z * z);
}

export function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function oppositeSide(side: Side): Side {
  return side === 'home' ? 'away' : 'home';
}
