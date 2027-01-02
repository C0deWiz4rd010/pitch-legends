import type { KeeperState, MatchCommand, PendingKick, Side } from '../../../models/match.model';
import type { ArcadeMatch } from '../../services/arcade-match';
import { HK } from '../../rpg/effects';
import { clamp } from '../../util';
import { actionIsPlaying } from '../action-timing';
import { ballAtX } from '../ball-physics';
import { airTicks, diveHighCost, divePace, keeperDive } from '../keeper-ai';
import { ActiveShot, ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, distance, len2 } from '../match-types';
import { turnFacing } from '../movement';
import { MATCH_TUNING as T } from '../tuning';
import { shotGoesIn } from '../actions/shot';
import { keeperIsLow, missedAtFeet, smotherByHand, spreadByHand, stepKeeperDuel } from './keeper-duel';

/**
 * The goalkeeper's body goes through five phases: he finds his place, sets himself when a leg swings, pushes off, has his hands at the ball
 * and gets up again. Each takes its time, and while one runs nothing else can begin: what he can save follows from where he is in it.
 */

const SHOOTING: ReadonlySet<PendingKick['type']> = new Set(['shoot', 'volley', 'side-volley', 'bicycle-kick', 'flying-header', 'first-time']);

export function keeperState(m: ArcadeMatch, keeper: ArcadeActor): KeeperState {
  return keeper.keeper ??= { phase: 'position', since: m.tick, until: 0 };
}

function enter(m: ArcadeMatch, state: KeeperState, phase: KeeperState['phase'], ticks = 0): void {
  state.phase = phase;
  state.since = m.tick;
  state.until = ticks ? m.tick + ticks : 0;
}

/** Back on his line with nothing begun: after a whistle, a kick-off or for a new scene. */
export function resetKeepers(m: ArcadeMatch): void {
  for (const actor of m.actors) {
    if (!actor.keeper) continue;
    if (actor.keeper.dive && actionIsPlaying(actor.action, actor.actionStartedTick, m.tick)) m.setAction(actor, 'keeper-ready', true);
    actor.keeper = undefined;
  }
}

/** The whistle has gone: whoever is in the air comes down and gets up in his own time, as if it had not. */
export function groundKeepers(m: ArcadeMatch): void {
  for (const { keeper: state } of m.actors) {
    if (!state) continue;
    state.release = state.duel = state.again = undefined;
    if (!state.dive && state.phase !== 'position') enter(m, state, 'position');
  }
}

/** While the game is stopped a dive runs on to its end. */
export function stepDives(m: ArcadeMatch, dt: number): void {
  for (const actor of m.actors) if (actor.active && actor.keeper?.dive) fly(m, actor, actor.keeper, dt);
}

/** Reading the game, reaching and holding: the attributes behind the three, as they play this tick (0 to 100 and a little over). */
export function keeperReaction(m: ArcadeMatch, keeper: ArcadeActor): number {
  return m.hook(keeper, HK.keeperReaction, (m.stat(keeper, 'goalkeeping') * 0.85 + m.stat(keeper, 'pace') * 0.15) / 100) * 100;
}
export function keeperHandling(m: ArcadeMatch, keeper: ArcadeActor): number {
  return m.stat(keeper, 'goalkeeping') * 0.9 + m.stat(keeper, 'physical') * 0.1;
}

/** Whether the player stands in this goal himself. */
export function keepsByHand(m: ArcadeMatch, keeper: ArcadeActor): boolean {
  return m.config.keeperControl === 'manual' && keeper.player.positionGroup === 'GK' && m.isHumanControlled(keeper) && m.inOwnPenaltyArea(keeper);
}

/** The keeper the player moves himself against a penalty of the other side. */
export function penaltyByHand(m: ArcadeMatch, shootingSide: Side): ArcadeActor | undefined {
  if (m.config.keeperControl !== 'manual' || m.config.controllerMode !== 'human' || m.config.mode === 'instant' || shootingSide === m.controlledSide) return undefined;
  const keeper = m.actors.find((actor) => actor.active && actor.side !== shootingSide && actor.player.positionGroup === 'GK');
  return !m.config.playerLockId || m.config.playerLockId === keeper?.player.id ? keeper : undefined;
}

/** Pushes him off. The way and the pace are settled now: in the air there is no steering. */
export function launchDive(m: ArcadeMatch, keeper: ArcadeActor, to: { x: number; y: number; z: number }, seconds: number, forward = false, share = 1): void {
  const state = keeperState(m, keeper), skill = m.stat(keeper, 'goalkeeping'), most = divePace(skill) * share;
  const dx = forward ? to.x - keeper.x : 0, dy = to.y - keeper.y, way = len2(dx, dy) || 1;
  // His hands go there, not his feet; an easy one is taken calmly.
  const arms = forward ? 0.6 : T.keeper.reach + T.keeper.stretch * 0.5, push = T.keeper.pushTicks / 60;
  const pace = clamp((way - arms) / Math.max(0.05, seconds - push / 2), most * 0.45, forward ? most * 0.8 : most);
  const air = airTicks(to.z), land = m.tick + T.keeper.pushTicks + air;
  const rise = Math.round(T.keeper.riseTicks - (m.stat(keeper, 'pace') + m.stat(keeper, 'physical')) / 2 * T.keeper.risePerSkill);
  enter(m, state, 'takeoff');
  state.until = land;
  state.dive = { tick: m.tick, land, up: land + rise, vx: dx / way * pace + (forward ? 0 : clamp(keeper.vx, -1.5, 1.5)), vy: dy / way * pace, z: to.z };
  m.setAction(keeper, 'keeper-dive', true);
  keeper.actionTarget = { x: to.x, y: to.y, z: to.z };
}

/** He has his hands at the ball: from here on he needs a moment, standing or on the ground. */
export function keeperTouched(m: ArcadeMatch, keeper: ArcadeActor, holds: boolean, actionTicks: number): void {
  const state = keeperState(m, keeper);
  // Whatever he was about to do, it is over.
  state.duel = state.again = undefined;
  enter(m, state, 'contact', T.keeper.contactTicks);
  if (state.dive) return;
  // Holding it he finishes what he is doing; after a parry he only has to find his feet.
  if (holds) state.until = m.tick + actionTicks;
}

/** What he makes of a strike the moment it leaves the foot: where it goes, and when he can push off. */
function read(m: ArcadeMatch, keeper: ArcadeActor, state: KeeperState, shot: ActiveShot): void {
  const release = shot.releasedTick ??= m.tick;
  if (state.read === release) return;
  state.read = release;
  state.called = undefined;
  const sees = shot.keeperQuality ??= m.rng.next();
  shot.keeperHands ??= m.rng.next();
  const crossing = ballAtX(m.ball, keeper.x, m.config.weather !== 'clear', T.keeper.diveHorizon);
  const side = crossing ? Math.sign(crossing.y - keeper.y) : 0;
  const set = state.phase === 'set' ? clamp((release - state.since) / T.keeper.setTicks, 0, 1) : 0;
  const delay = T.keeper.reactionBase - keeperReaction(m, keeper) * T.keeper.reactionPerSkill + (1 - set) * T.keeper.unset
    + len2(keeper.vx, keeper.vy) * T.keeper.unsetPace + Math.max(0, -keeper.vy * side) * T.keeper.wrongFoot + (0.5 - sees) * 2 * T.keeper.misread
    + (state.duel && state.duel.kind !== 'stay' ? T.oneOnOne.caught : 0);
  state.leaves = release + Math.max(4, Math.round(delay * 60));
}

/** At a penalty he has chosen the middle: he sees the ball go to a corner and leaves too late for it. */
export function waitsAtPenalty(m: ArcadeMatch, keeper: ArcadeActor, shot: ActiveShot): void {
  const state = keeperState(m, keeper);
  read(m, keeper, state, shot);
  state.leaves! += T.keeper.penaltyWaits;
}

function faceBall(m: ArcadeMatch, keeper: ArcadeActor, dt: number): void {
  turnFacing(keeper, m.ball.x - keeper.x, m.ball.y - keeper.y, 10 * dt);
}

/**
 * One tick of a goalkeeper's body. True while it is taken up: by a dive, by a save, or because he stands on his toes for a shot. Otherwise he
 * walks, runs and holds the ball like before.
 */
export function stepKeeper(m: ArcadeMatch, keeper: ArcadeActor, dt: number, input: MatchCommand | null): boolean {
  const state = keeperState(m, keeper);
  if (state.dive) return fly(m, keeper, state, dt);
  if (state.phase === 'contact' || state.phase === 'recover') {
    if (m.tick < state.until) { m.moveActor(keeper, 0, 0, false, dt); return true; }
    if (state.phase === 'contact' && m.ball.ownerId !== keeper.player.id) { enter(m, state, 'recover', T.keeper.steadyTicks); m.moveActor(keeper, 0, 0, false, dt); return true; }
    enter(m, state, 'position');
    if (keeper.action.startsWith('keeper-')) m.setAction(keeper, 'keeper-ready', true);
  } else if ((keeper.action === 'keeper-dive' || keeper.action === 'keeper-catch' || keeper.action === 'keeper-parry') && actionIsPlaying(keeper.action, keeper.actionStartedTick, m.tick)) {
    // A save from an old checkpoint, which knows no phases, is played to its end.
    m.moveActor(keeper, 0, 0, false, dt);
    return true;
  }
  if (state.release) {
    const kick = m.football.pendingKick;
    if (kick?.actorId !== keeper.player.id || kick.type !== 'release') state.release = undefined;
    else {
      const to = kick.forcedId ? m.actors.find((actor) => actor.player.id === kick.forcedId) : undefined;
      m.moveActor(keeper, 0, 0, false, dt);
      turnFacing(keeper, to ? to.x - keeper.x : kick.aimX, to ? to.y - keeper.y : kick.aimY, 9 * dt);
      return true;
    }
  }
  if (m.ball.ownerId === keeper.player.id || !m.inOwnPenaltyArea(keeper)) { state.duel = undefined; if (state.phase === 'set') enter(m, state, 'position'); return false; }
  const byHand = !!input && keepsByHand(m, keeper);
  if (byHand && divesByHand(m, keeper, input!)) return state.dive ? fly(m, keeper, state, dt) : stepKeeperDuel(m, keeper, state, dt, false);
  if (byHand && input!.jockey) spreadByHand(m, keeper, state);
  // A player who only selected him and does not steer him leaves it to him.
  const alone = !input || (!byHand && len2(input.moveX, input.moveY) <= 0.1);
  if (stepKeeperDuel(m, keeper, state, dt, alone)) return true;
  const shot = m.activeShot;
  if (shot && shot.side !== keeper.side && !shot.checkedKeeper && !m.ball.ownerId) {
    read(m, keeper, state, shot);
    if (state.phase !== 'set') enter(m, state, 'set');
    // A high, slow ball needs no reading.
    if (m.tick >= Math.min(state.leaves!, state.read! + T.keeper.seesLob) && runsBack(m, keeper, dt)) return true;
    if (byHand && !state.called) {
      // Without a dive there are only his side steps, as for every other keeper.
      m.setAction(keeper, 'keeper-ready');
      m.moveActor(keeper, 0, input!.jockey ? 0 : input!.moveY, false, dt, T.keeper.shuffle / Math.max(0.1, m.maxSpeed(keeper, false)));
      faceBall(m, keeper, dt);
      return true;
    }
    // Sent by the player he goes when the ball asks for it; otherwise he first has to see where it goes.
    if (!byHand && m.tick < state.leaves!) return standsSet(m, keeper, dt, true);
    const wet = m.config.weather !== 'clear', skill = m.stat(keeper, 'goalkeeping');
    const dive = keeperDive(keeper, m.ball, skill, wet);
    if (dive) {
      const beyond = Math.abs(dive.y - keeper.y) - T.keeper.reach - divePace(skill) * dive.flight;
      if (dive.reachable || beyond < T.keeper.despair) {
        // Misread: his hands go past the ball or not quite to it, the more the further he has to go, and most of all when it swings or comes hard.
        // Sent by the player he has it read for him, and only half of that is left.
        const off = (0.5 - (shot.keeperQuality ?? 0.5)) * 2 * Math.sign(dive.y - keeper.y) * (byHand ? 0.5 : 1) * (T.keeper.misaim + Math.min(1, Math.abs(m.ball.spin)) * T.keeper.misaimBend)
          * clamp((Math.abs(dive.y - keeper.y) - T.keeper.diveFrom) / 1.7, 0, 1.3) * clamp(len2(m.ball.vx, m.ball.vy) / 24, 0.8, 1.4) * Math.max(0.3, 1 + (75 - keeperReaction(m, keeper)) * T.keeper.misaimPerSkill);
        launchDive(m, keeper, { x: dive.x, y: dive.y - off, z: dive.z }, dive.flight);
        return fly(m, keeper, state, dt);
      }
    }
    // Side steps bring him behind a shot from far away; a close one leaves no time for them.
    const crossing = ballAtX(m.ball, keeper.x, wet, T.keeper.diveHorizon), aside = crossing ? crossing.y - keeper.y : 0;
    m.setAction(keeper, 'keeper-ready');
    if (Math.abs(aside) > 0.12) {
      const top = Math.max(0.1, m.maxSpeed(keeper, false));
      m.moveActor(keeper, 0, aside, false, dt, Math.min(T.keeper.shuffle, Math.abs(aside) * 8) / top);
    } else m.moveActor(keeper, 0, 0, false, dt);
    faceBall(m, keeper, dt);
    return true;
  }
  if (byHand && input!.jockey) { if (state.phase !== 'set') enter(m, state, 'set'); return standsSet(m, keeper, dt, true); }
  const swing = m.football.pendingKick;
  const kicker = swing && SHOOTING.has(swing.type) ? m.actors.find((actor) => actor.player.id === swing.actorId) : undefined;
  // An easy opponent does not read the swing of the leg: he sets himself only once the ball is on its way.
  if (kicker && kicker.side !== keeper.side && distance(kicker, keeper) < T.keeper.setRange && m.aiLevel(keeper.side) !== 'easy') {
    if (state.phase !== 'set') enter(m, state, 'set', T.keeper.setHold);
    return byHand ? false : standsSet(m, keeper, dt, true);
  }
  // A feint costs him this moment as well.
  if (state.phase === 'set') { if (m.tick < state.until && !byHand) return standsSet(m, keeper, dt, true); enter(m, state, 'position'); }
  return false;
}

const DROP_TICKS = Array.from({ length: 30 }, (_, index) => 6 * (index + 1));

/**
 * Lifted over him: he runs back to the place where he can have it, or onto his line when it only comes down there. Whoever has gone down already
 * never gets this far, that is what a chip is for; one on his feet in time takes it out of the air.
 */
function runsBack(m: ArcadeMatch, keeper: ArcadeActor, dt: number): boolean {
  const ball = m.ball, over = ballAtX(ball, keeper.x, m.config.weather !== 'clear', 3);
  if (!over || over.z <= T.keeper.handHeight || over.time < 0.05 || !shotGoesIn(m, m.opposite(keeper.side))) return false;
  const direction = m.attackDirection(keeper.side), goalX = direction > 0 ? 0 : FIELD_LENGTH;
  const line = goalX + direction * 0.3, comes = m.predictBall(DROP_TICKS).find((point) => (point.x - keeper.x) * direction < 0 && point.z < T.keeper.handHeight - 0.25);
  const x = comes ? direction * Math.max(direction * comes.x, direction * line) : line, dx = x - keeper.x, dy = (comes?.y ?? over.y) - keeper.y, way = len2(dx, dy);
  m.setAction(keeper, 'keeper-ready');
  m.moveActor(keeper, way > 0.1 ? dx : 0, way > 0.1 ? dy : 0, false, dt, Math.min(T.keeper.runsBack + m.stat(keeper, 'pace') * T.keeper.runsBackPerPace, way * 6) / Math.max(0.1, m.maxSpeed(keeper, false)));
  faceBall(m, keeper, dt);
  return true;
}

/** On his toes: he stops as fast as he can and keeps his eyes on the ball. */
function standsSet(m: ArcadeMatch, keeper: ArcadeActor, dt: number, still: boolean): boolean {
  if (!still) return false;
  m.setAction(keeper, 'keeper-ready');
  m.moveActor(keeper, 0, 0, false, dt);
  faceBall(m, keeper, dt);
  return true;
}

/**
 * The player's own dive: the slide button and the stick, up or down the screen for a side, anything else for a leap at the ball. Before the
 * strike it is a guess and he goes at once, all the way. With a shot in the air the player gives the side and the moment, and the body goes to
 * where the ball comes; to the wrong side it is still a guess. True when he has pushed off.
 */
function divesByHand(m: ArcadeMatch, keeper: ArcadeActor, input: MatchCommand): boolean {
  if (!input.shoot || m.previousInput.shoot) return false;
  const side = Math.abs(input.moveY) > 0.35 ? Math.sign(input.moveY) : 0;
  // Until a penalty is struck he has to stay on his line.
  if (!side && m.rule.phase === 'penalty') return false;
  const shot = m.activeShot, crossing = shot ? ballAtX(m.ball, keeper.x, m.config.weather !== 'clear', T.keeper.diveHorizon) : null;
  const state = keeperState(m, keeper);
  if (side && crossing && shot!.side !== keeper.side && !shot!.checkedKeeper && !m.ball.ownerId) {
    const aside = crossing.y - keeper.y;
    if (aside * side > 0 || Math.abs(aside) < T.keeper.body) {
      read(m, keeper, state, shot!);
      state.called = side as 1 | -1;
      return false;
    }
  }
  const height = clamp(crossing?.z ?? 0.7, 0.2, 2);
  // From his toes he pushes off harder than out of a run.
  const share = state.phase === 'set' && len2(keeper.vx, keeper.vy) < 1 ? 1 : T.keeper.unsetDive;
  if (side) launchDive(m, keeper, { x: keeper.x, y: keeper.y + side * T.keeper.guessWay, z: height }, 0.4, false, share);
  else if (!smotherByHand(m, keeper, state)) launchDive(m, keeper, { x: m.ball.x, y: m.ball.y, z: 0.25 }, 0.4, true, share);
  return true;
}

function fly(m: ArcadeMatch, keeper: ArcadeActor, state: KeeperState, dt: number): boolean {
  const dive = state.dive!, age = m.tick - dive.tick;
  if (m.tick >= dive.up) {
    state.dive = undefined;
    enter(m, state, 'position');
    m.setAction(keeper, 'keeper-ready', true);
    keeper.vx = keeper.vy = 0;
    return false;
  }
  if (m.tick < dive.land) {
    // The leg pushes for a few ticks; after that nothing changes his way until he is down.
    const push = Math.min(1, (age + 1) / T.keeper.pushTicks);
    keeper.vx = dive.vx * push; keeper.vy = dive.vy * push;
    const x = clamp(keeper.x + keeper.vx * dt, 0.1, FIELD_LENGTH - 0.1), y = clamp(keeper.y + keeper.vy * dt, 0.8, FIELD_WIDTH - 0.8);
    keeper.animationDistance += len2(x - keeper.x, y - keeper.y);
    keeper.x = x; keeper.y = y;
  } else m.moveActor(keeper, 0, 0, false, dt);
  if (state.phase === 'takeoff' && dive.feet && m.tick === dive.land) missedAtFeet(m, keeper, dive.feet);
  if (state.phase === 'contact' && m.tick >= state.until && m.tick >= dive.land || state.phase === 'takeoff' && m.tick >= dive.land) {
    enter(m, state, 'recover');
    state.until = dive.up;
  }
  return true;
}

/** Height of a ball he has caught in a dive: where he went for it, then pressed to the chest on the ground, and up with him when he stands up. */
export function heldInDive(dive: NonNullable<KeeperState['dive']>, tick: number): number {
  if (tick < dive.land) return Math.max(T.keeper.lyingHold, dive.z);
  const up = clamp((tick - dive.land) / Math.max(1, dive.up - dive.land), 0, 1);
  return T.keeper.lyingHold + (1.1 - T.keeper.lyingHold) * clamp(up * 2 - 1, 0, 1);
}

/** How far from the middle of his body his hands get to a ball at this place right now: all of it is where he is in which phase. */
export function handsReach(m: ArcadeMatch, keeper: ArcadeActor, z: number, dx: number, dy: number): number {
  const state = keeper.keeper, k = T.keeper, full = keeperSpan(m, keeper);
  // Overhead the arms point up and reach less to the side.
  const high = Math.max(0, z - 1.7), standing = Math.sqrt(Math.max(0.09, full * full - high * high));
  const dive = state?.dive;
  if (dive) {
    const age = m.tick - dive.tick;
    if (dive.feet && m.tick < dive.land + 5) {
      // Flat on his way to somebody's feet: in front of him he has everything, beside him little, above him nothing. The arms come out as he goes,
      // for a ball at the feet sooner than for a shot past him.
      if (z > T.oneOnOne.over) return 0;
      const o = T.oneOnOne, along = (dx * dive.vx + dy * dive.vy) / (len2(dive.vx, dive.vy) || 1) / (len2(dx, dy) || 1);
      return m.ball.ownerId ? k.body + (full - k.body) * clamp(0.1 + along * 0.95, 0, 1) * clamp(age / o.armsAtFeet, 0, 1)
        : o.slim + (full - o.slim) * clamp(along * 1.2 - 0.2, 0, 1) * clamp(age / o.armsTicks, 0, 1);
    }
    if (m.tick < dive.land + 5) {
      const way = len2(dive.vx, dive.vy) || 1, along = (dx * dive.vx + dy * dive.vy) / way / (len2(dx, dy) || 1);
      // Stretched out to one side there is nothing left for the other, and little for a ball far above or below him.
      const side = clamp(0.5 + along * 0.9, 0, 1), miss = Math.max(0, Math.abs(z - dive.z) - 0.55) + diveHighCost(z);
      return Math.max(k.body, k.body + (full + k.stretch * clamp(age / 6, 0, 1) - k.body) * side - miss * 0.7);
    }
    const up = clamp((m.tick - dive.land) / Math.max(1, dive.up - dive.land), 0, 1);
    if (up < 0.6) return z < k.groundHeight ? k.groundReach : z < 1 ? k.body * 0.7 : 0;
    return z < k.groundHeight + up ? k.groundReach + (standing - k.groundReach) * (up - 0.6) : 0;
  }
  const low = keeperIsLow(m, state);
  if (low === 'wide') return z < T.oneOnOne.wideHeight ? full * T.oneOnOne.wide : 0;
  if (low && z > T.oneOnOne.over) return z < k.handHeight ? k.body * 0.6 : 0;
  const release = m.activeShot?.releasedTick;
  if (release === undefined) return standing;
  // A shot from close by meets the body before the arms are out.
  const arms = clamp((m.tick - release - k.armsFrom) / k.armsTicks, 0, 1);
  return Math.min(standing, k.body + (standing - k.body) * arms);
}

/** The span of his arms to one side, standing. */
export function keeperSpan(m: ArcadeMatch, keeper: ArcadeActor): number {
  return m.hook(keeper, HK.keeperReach, T.keeper.reach + m.stat(keeper, 'goalkeeping') * T.keeper.reachPerSkill);
}
