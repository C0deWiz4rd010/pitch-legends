import { EMPTY_MATCH_COMMAND, MatchCheckpoint, Side } from '../../models/match.model';
import type { ArcadeMatch } from '../services/arcade-match';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, PITCH, applyPitch, len2 } from './match-types';
import { clamp } from '../util';

/** One man on his spot. `hold`: he stays there, looking at the ball, until `wake` lets him go. */
export interface ScenarioSpot { index: number; x: number; y: number; hold?: true }

/** Who stands where (index in formation order per side) and how play begins. Everybody who is not listed is off the pitch. */
export interface ScenarioSetup {
  home: ScenarioSpot[];
  away: ScenarioSpot[];
  /** `flight`: already on its way, struck by nobody in particular (m/s). */
  ball: { x: number; y: number; z?: number; owner?: { side: Side; index: number }; flight?: { vx: number; vy: number; vz: number } };
  restart?: { phase: ScenarioRestart; side: Side };
}
/** Seconds until a man on hold would have an idea of his own: longer than any try, and a number a snapshot can carry. */
const ON_HOLD = 3600;
export type ScenarioRestart = 'penalty' | 'freeKick' | 'corner' | 'throwIn' | 'goalKick';

type FootballState = NonNullable<MatchCheckpoint['runtime']['football']>;

/** What the match knows beyond positions, as it is at kick-off. */
export function freshFootball(): FootballState {
  return { selectionUntilTick: 0, queuedAction: null, offsideCandidates: [], oneTwoRunnerId: null, oneTwoUntilTick: 0 };
}

/** The spot the laws ask for; a penalty is put on its spot by `setRestart` itself. */
function restartSpot(m: ArcadeMatch, restart: NonNullable<ScenarioSetup['restart']>, ball: { x: number; y: number }): [x: number, y: number] {
  const ahead = m.attackDirection(restart.side) > 0, touchline = ball.y < FIELD_WIDTH / 2 ? 0 : FIELD_WIDTH;
  switch (restart.phase) {
    case 'corner': return [ahead ? FIELD_LENGTH : 0, touchline];
    case 'throwIn': return [clamp(ball.x, 1, FIELD_LENGTH - 1), touchline];
    case 'goalKick': return [ahead ? PITCH.goalAreaDepth : FIELD_LENGTH - PITCH.goalAreaDepth, FIELD_WIDTH / 2];
    default: return [ball.x, ball.y];
  }
}

/**
 * Places the listed players, takes all others off the pitch and starts open play or a restart for the given side. Nothing of what was going on
 * before is left: the same setup begins the same way, however often it is repeated. What stays is the match around it (score, statistics,
 * clock, substitutions) and the dice, which go on.
 */
export function setupScenario(m: ArcadeMatch, setup: ScenarioSetup): void {
  m.teleportEpoch++;
  m.placedEpoch++;
  m.scenarioActive = true;
  applyPitch(m.pitch);
  forget(m);
  const listed = new Map<ArcadeActor, ScenarioSpot>();
  for (const side of ['home', 'away'] as const) {
    const team = m.actors.filter((actor) => actor.side === side);
    for (const spot of setup[side]) if (team[spot.index]) listed.set(team[spot.index], spot);
  }
  for (const actor of m.actors) {
    const spot = listed.get(actor) ?? { x: -20, y: -20, hold: undefined };
    actor.active = listed.has(actor);
    actor.x = actor.homeX = actor.intentX = spot.x;
    actor.y = actor.homeY = actor.intentY = spot.y;
    actor.facingX = m.attackDirection(actor.side);
    actor.facingY = 0;
    if (!spot.hold) continue;
    actor.decisionCooldown = ON_HOLD;
    const x = setup.ball.x - spot.x, y = setup.ball.y - spot.y, gap = len2(x, y) || 1;
    actor.facingX = x / gap;
    actor.facingY = y / gap;
  }
  // After everybody has his place: this also works out which side has a Mythic on the pitch.
  for (const actor of m.actors) m.initAttrs(actor);
  const owner = setup.ball.owner ? m.actors.filter((actor) => actor.side === setup.ball.owner!.side)[setup.ball.owner.index] : undefined;
  const flight = setup.ball.flight ?? { vx: 0, vy: 0, vz: 0 };
  Object.assign(m.ball, { x: setup.ball.x, y: setup.ball.y, z: setup.ball.z ?? 0, ...flight, spin: 0, topspin: 0, ownerId: owner?.player.id ?? null, lastTouch: owner?.side ?? 'home', lastTouchPlayerId: owner?.player.id ?? null, controlledTouch: 0 });
  if (owner && owner.side === m.controlledSide) m.selectedPlayerId = owner.player.id;
  else {
    const own = m.actors.filter((actor) => actor.active && actor.side === m.controlledSide);
    const first = own.find((actor) => actor.player.positionGroup !== 'GK') ?? own[0];
    if (first) m.selectedPlayerId = first.player.id;
  }
  m.paused = false;
  m.phase = m.halftimeReached ? 'secondHalf' : 'firstHalf';
  m.rule = m.newRule('playing', null, m.ball.x, m.ball.y);
  if (setup.restart) m.setRestart(setup.restart.phase, setup.restart.side, ...restartSpot(m, setup.restart, setup.ball));
  // Otherwise a recovery from an invalid state would bring back the attempt before this one.
  m.safeSnapshot = m.snapshot();
}

/** Lets everybody go who was placed with `hold`. */
export function wake(m: ArcadeMatch): void {
  for (const actor of m.actors) if (actor.decisionCooldown > ON_HOLD / 2) actor.decisionCooldown = 0;
}

/** Sends the waiting ball on its way, struck by nobody in particular. */
export function serve(m: ArcadeMatch, flight: { z: number; vx: number; vy: number; vz: number }): void {
  Object.assign(m.ball, flight, { spin: 0, topspin: 0 });
}

/** Clears everything a player, a kick or a duel has left behind. */
function forget(m: ArcadeMatch): void {
  const { subbedOutIds, opponentSubs, stoppage, extra } = m.football;
  m.football = { ...freshFootball(), pendingKick: null, ...(subbedOutIds && { subbedOutIds }), ...(opponentSubs && { opponentSubs }), ...(stoppage && { stoppage }), ...(extra && { extra }) };
  m.previousInput = { ...EMPTY_MATCH_COMMAND };
  m.actionHeld = { pass: 0, through: 0, lob: 0, shoot: 0 };
  m.actionPower = 0;
  m.activeShot = null;
  m.lastPasser = m.intendedReceiverId = m.pendingOffsideTargetId = null;
  m.passOriginX = undefined;
  m.lastOwnerSide = m.lastOwnerId = null;
  m.possessionGainedTick.home = m.possessionGainedTick.away = -100000;
  m.penaltyNerves = 1;
  m.ambientFlags = 0;
  m.sideFlagsTick = m.sharedFlagsTick = -1;
  for (const side of ['home', 'away'] as const) {
    m.focus[side] = m.ultimateUntil[side] = 0;
    m.ultimateUser[side] = null;
  }
  m.replayBuffer.clear();
  m.frozenReplay = [];
  for (const actor of m.actors) {
    actor.card = 'none';
    actor.vx = actor.vy = actor.lean = 0;
    actor.stamina = 100;
    actor.decisionCooldown = 0.3;
    actor.skillCooldown = actor.tackleCooldown = 0;
    actor.contact = actor.keeper = actor.flags = undefined;
    m.setAction(actor, 'formation', true);
  }
}
