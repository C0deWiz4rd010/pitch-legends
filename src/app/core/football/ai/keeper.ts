import { MatchCommand, Side } from '../../../models/match.model';
import { playerName } from '../../ratings';
import { clamp, square } from '../../util';
import { ACTION_DURATION_TICKS } from '../action-timing';
import { ArcadeActor, ArcadeBall, FIELD_LENGTH, FIELD_WIDTH, GOAL_WIDTH, PITCH, distance, len2 } from '../match-types';
import { type KeeperIntent, keeperPositionIntent } from '../keeper-ai';
import { closestOpponentDistance } from '../pitch-analysis';
import { MATCH_TUNING as T } from '../tuning';
import { looseRebound, recordShotOnTarget, shotGoesIn } from '../actions/shot';
import { gaveItAway, releaseKind, scheduleRelease } from '../actions/release';
import { handsReach, keeperHandling, keeperTouched, launchDive, penaltyByHand, waitsAtPenalty } from './keeper-body';
import { chargeForPass } from '../actions/pass';
import type { ArcadeMatch } from '../../services/arcade-match';

/** Where the ball meets his hands. `tight` is how far out on his reach it passes him (0 at the body, 1 at the last finger). */
interface HandContact { speed: number; tight: number; height: number }

/**
 * Hands at the ball. Whether he gets there, holds it, pushes it away or only brushes it follows from where both are at this moment, how hard
 * it comes and how he stands. Two values drawn as the shot left the foot say how well he read it and how sure his hands are this time.
 */
export function handlePostsAndKeeper(m: ArcadeMatch): void {
  const ball = m.ball;
  if (ball.ownerId || ball.z > T.keeper.claimHeight) return;
  // Hands only with the ball inside the own penalty area; coming for a cross he gets higher.
  let keeper: ArcadeActor | undefined, reach = 0;
  for (const actor of m.actors) {
    if (!actor.active || actor.player.positionGroup !== 'GK' || ball.z > (actor.action === 'keeper-rush' ? T.keeper.claimHeight : T.keeper.handHeight)
      || Math.abs(actor.x - ball.x) > 2.6 || Math.abs(actor.y - ball.y) > 2.6 || !m.inOwnPenaltyArea(actor) || !m.ballInPenaltyAreaOf(actor.side)) continue;
    reach = handsReach(m, actor, ball.z, ball.x - actor.x, ball.y - actor.y);
    if (distance(actor, ball) < reach) { keeper = actor; break; }
  }
  if (!keeper || (ball.lastTouchPlayerId === keeper.player.id && ball.controlledTouch < 0.35) || gaveItAway(m, keeper)) return;
  // Back-pass rule: a deliberate pass from a team-mate may not be handled.
  if (!m.activeShot && m.lastPasser?.side === keeper.side && m.lastPasser.id === ball.lastTouchPlayerId
    && m.lastPasser.id !== keeper.player.id) return;
  const shot = m.activeShot;
  if (shot?.checkedKeeper) return;
  const contact = handContact(ball, keeper, reach);
  if (!contact || !m.legalRestartTouch(keeper)) return;
  const { speed, tight, height } = contact, wet = m.config.weather !== 'clear', handling = keeperHandling(m, keeper);
  if (shot) shot.checkedKeeper = true;
  // One on one: the shooter is close and the ball low, so the keeper smothers it at the feet; a crowded box asks for a punch.
  const shooter = shot ? m.actors.find((candidate) => candidate.player.id === shot.shooterId) : undefined;
  const oneOnOne = !!shot && shot.side !== keeper.side && !!shooter && distance(shooter, keeper) < 7.5 && height < 0.7;
  const crowd = !shot && height > 1.3 && m.actors.filter((other) => other.active && other.side !== keeper.side && distance(other, keeper) < 4.2).length >= 2;
  const sure = shot ? shot.keeperHands ??= m.rng.next() : crowd || wet ? m.rng.next() : 0.5;
  const dive = keeper.keeper?.dive;
  const holds = T.keeper.holdPace + handling * T.keeper.holdPerSkill - square(tight) * T.keeper.stretchCost - (dive ? T.keeper.diveCost : 0)
    - Math.max(0, height - 1.4) * T.keeper.highCost - (wet ? T.keeper.wetCost : 0) - (crowd ? T.keeper.crowdCost : 0) + (oneOnOne ? T.keeper.smother : 0)
    + (sure - 0.5) * 2 * T.keeper.handsSpread;
  const slips = wet && !crowd && speed > 8 && sure < T.keeper.slip * speed / 25 * (1.7 - handling / 100);
  const caught = !slips && tight < firmHands(speed) && speed <= holds;
  const touch = { x: ball.x, y: ball.y, z: ball.z };
  const saves = !!shot && shot.side !== keeper.side && recordShotOnTarget(m, true);
  const past = caught ? false : slips ? spill(m, keeper, contact, sure) : crowd ? (punch(m, keeper), false) : push(m, keeper, contact, handling);
  if (saves && !past) {
    m.stats(keeper.side).saves++;
    m.recordRoleAction(keeper, 'saves');
    m.addFocus(keeper.side, 4);
    m.ratings[keeper.player.id] = clamp((m.ratings[keeper.player.id] ?? 6.5) + 0.18 + shot!.xG * 0.25, 1, 10);
    m.events.push({ minute: m.footballMinute, type: 'save', side: keeper.side, playerId: keeper.player.id, params: { keeper: playerName(keeper.player) } });
  }
  if (slips) m.events.push({ minute: m.footballMinute, type: 'commentary', side: keeper.side, playerId: keeper.player.id, messageKey: past ? 'match.slipThrough' : 'match.spill', params: { player: playerName(keeper.player) } });
  keeper.contact = { tick: m.tick, ...touch, kind: 'hand', foot: 'right' };
  // A ball he could only brush stays the shooter's when it goes in.
  if (!past) {
    ball.lastTouch = keeper.side;
    ball.lastTouchPlayerId = keeper.player.id;
  }
  ball.controlledTouch = 0;
  ball.spin = ball.topspin = 0;
  if (caught) {
    ball.ownerId = keeper.player.id;
    ball.vx = ball.vy = ball.vz = 0;
    m.setAction(keeper, oneOnOne && !dive ? 'keeper-smother' : 'keeper-catch', true);
    keeper.decisionCooldown = 0.45;
    m.football.keeperHold = { id: keeper.player.id, sinceTick: m.tick };
  } else if (crowd) m.setAction(keeper, 'keeper-punch');
  else if (!dive) m.setAction(keeper, oneOnOne ? 'keeper-smother' : 'keeper-parry', true);
  keeperTouched(m, keeper, caught, caught ? ACTION_DURATION_TICKS[keeper.action] ?? 0 : 0);
  if (!dive) keeper.actionTarget = touch;
  if (!past) m.activeShot = null;
  m.intendedReceiverId = null;
  if (caught) m.football.offsideCandidates = [];
  else if (shot && !past && !crowd) looseRebound(m, shot.side);
}

/** How the ball passes him, seen from his own moving body; null when it is already on its way past. */
function handContact(ball: ArcadeBall, keeper: ArcadeActor, reach: number): HandContact | null {
  const dx = ball.x - keeper.x, dy = ball.y - keeper.y, gap = len2(dx, dy), vx = ball.vx - keeper.vx, vy = ball.vy - keeper.vy, pace = len2(vx, vy);
  const speed = len2(ball.vx, ball.vy);
  if (pace > 3 && gap > T.keeper.body && dx * vx + dy * vy >= 0) return null;
  return { speed, tight: clamp((pace > 1 ? Math.min(gap, Math.abs(dx * vy - dy * vx) / pace) : gap) / reach, 0, 1), height: ball.z };
}

/** Up to this share of his reach his whole hand is behind the ball; a hard one turns the hand of an outstretched arm away. */
function firmHands(speed: number): number { return T.keeper.fingertips - Math.max(0, speed - T.keeper.hardPace) * T.keeper.hardTips; }

/**
 * Pushed away. The hands stand at the ball like a wall that gives: the harder it comes, the further it goes, and the further out on his reach
 * they are, the more it is only turned aside. A good keeper lays it to the side, a poor one back in front of the goal. True when it still goes in.
 */
function push(m: ArcadeMatch, keeper: ArcadeActor, { speed, tight, height }: HandContact, handling: number): boolean {
  const ball = m.ball, away = m.attackDirection(keeper.side), beside = ball.y - keeper.y, k = T.keeper;
  // Straight at him it goes to the side the ball came from the middle of the goal.
  const hunter = nearestHunter(m, keeper), near = hunter ? clamp(1 - (distance(hunter, ball) - 1) / k.parryHunter, 0, 1) : 0;
  const side = Math.sign(Math.abs(beside) > 0.15 ? beside : near && Math.abs(hunter!.y - ball.y) > 0.3 ? ball.y - hunter!.y : ball.y - FIELD_WIDTH / 2) || 1;
  const { vx, vy, vz } = ball;
  const firm = firmHands(speed);
  if (tight >= firm) {
    // Fingertips only take it off its way: round the post, over the bar, or not enough.
    const turned = (0.7 + handling / 250) * (1 - (tight - firm) / (1 - firm) * 0.45);
    ball.vx = vx * k.tipKeep;
    ball.vy = vy * k.tipKeep + side * k.tipPush * turned;
    ball.vz = height > 1.6 ? Math.max(vz, k.tipLift * turned) : Math.max(vz, 0.8);
    return goesIn(m, keeper.side);
  }
  if (height > 1.75) {
    // A high one goes over the bar while he can still get it there.
    ball.vx = vx * 0.45; ball.vy = vy * 0.4 + side; ball.vz = k.tipLift;
    if (!goesIn(m, keeper.side)) return false;
  }
  // Somebody right in front of him who waits for it: then away to the side and with more behind it, as far as his hands allow.
  const angle = clamp(k.parryAngle + k.parrySkill * handling / 100 + k.parryStretch * tight + near * k.parryAside * handling / 100, 0, 84) * Math.PI / 180;
  const pace = k.parryPace + speed * k.parryShare + near * k.parryHurry * handling / 100;
  ball.vx = away * Math.cos(angle) * pace;
  ball.vy = side * Math.sin(angle) * pace;
  ball.vz = height > 1 ? 1.2 : 1 + speed * 0.05;
  return false;
}

/** The opponent who would be first at a ball that drops in front of him. */
function nearestHunter(m: ArcadeMatch, keeper: ArcadeActor): ArcadeActor | undefined {
  let best: ArcadeActor | undefined, nearest = T.keeper.parryHunter + 1;
  for (const other of m.actors) {
    if (!other.active || other.side === keeper.side) continue;
    const gap = distance(other, m.ball);
    if (gap < nearest) { nearest = gap; best = other; }
  }
  return best;
}

function goesIn(m: ArcadeMatch, side: Side): boolean { return shotGoesIn(m, m.opposite(side)); }

/** Punched clear: high, long and to the side, away from the danger zone. */
function punch(m: ArcadeMatch, keeper: ArcadeActor): void {
  const ball = m.ball;
  ball.vx = m.attackDirection(keeper.side) * (8 + m.stat(keeper, 'goalkeeping') * 0.04);
  ball.vy = (Math.sign(ball.y - FIELD_WIDTH / 2) || 1) * 3;
  ball.vz = 5.5;
}

/** Wet leather: it drops in front of him, or, hard and right at him, slides through his hands. True when it is still on its way into the goal. */
function spill(m: ArcadeMatch, keeper: ArcadeActor, { speed, tight }: HandContact, sure: number): boolean {
  const ball = m.ball, through = speed > 17 && tight < 0.6 && sure < T.keeper.slip * 0.6;
  ball.vz = through ? Math.min(ball.vz, 0.5) : 1.4;
  if (through) { ball.vx *= 0.5; ball.vy *= 0.5; return goesIn(m, keeper.side); }
  ball.vx = m.attackDirection(keeper.side) * (1.5 + speed * 0.1);
  ball.vy = ball.vy * 0.1 + (Math.sign(ball.y - keeper.y) || 1) * 0.8;
  return false;
}

/** The keeper commits to a side (or stays central) as the penalty is struck. */
export function keeperGuessesPenalty(m: ArcadeMatch, shootingSide: Side): void {
  const keeper = m.actors.find(actor => actor.active && actor.side !== shootingSide && actor.player.positionGroup === 'GK');
  // He may be on his way already: whoever keeps goal by hand has chosen the moment too.
  if (!keeper || keeper.keeper?.dive || penaltyByHand(m, shootingSide)) return;
  // The defending player picks the corner with the stick (up or down the screen); with a neutral stick he guesses for himself like every other.
  const stick = m.config.controllerMode === 'human' && keeper.side === m.controlledSide ? m.previousInput.moveY : 0;
  let side = 0;
  if (Math.abs(stick) >= 0.35) side = Math.sign(stick);
  else {
    const roll = m.rng.next();
    if (roll >= T.keeper.penaltyStay) side = roll < (1 + T.keeper.penaltyStay) / 2 ? -1 : 1;
  }
  if (!side && m.activeShot) waitsAtPenalty(m, keeper, m.activeShot);
  // Going with the strike instead of reading it, he does not always get his whole weight behind it.
  if (side) launchDive(m, keeper, { x: keeper.x, y: FIELD_WIDTH / 2 + side * T.keeper.penaltyCorner * GOAL_WIDTH / 7.32, z: 0.7 }, 0.42, false, m.rng.float(T.keeper.penaltyPush, 1));
}

const CLAIM_TICKS = [6, 12, 18, 24, 30, 36, 42, 48, 54, 60] as const;

/**
 * Coming for a cross: the first point of the ball's flight inside the claiming zone that he reaches with his hands before
 * the ball does and before any opponent. Without such a point he stays on his line.
 */
export function keeperClaimTarget(m: ArcadeMatch, keeper: ArcadeActor, direction: 1 | -1): { x: number; y: number } | null {
  const ball = m.ball;
  if (ball.ownerId || m.activeShot || (ball.z < 1.2 && ball.vz < 2)) return null;
  const goalX = direction > 0 ? 0 : FIELD_LENGTH;
  if (Math.abs(ball.x - goalX) > 42) return null;
  const centre = FIELD_WIDTH / 2;
  const path = m.predictBall(CLAIM_TICKS);
  for (let index = 0; index < path.length; index++) {
    const point = path[index];
    if (point.z > T.keeper.claimHeight - 0.1 || point.z < 0.4) continue;
    if (Math.abs(point.x - goalX) > PITCH.penaltyDepth * 0.72 || Math.abs(point.y - centre) > PITCH.penaltyHalfWidth * 0.7) continue;
    const seconds = CLAIM_TICKS[index] / 60;
    const own = len2(point.x - keeper.x, point.y - keeper.y);
    if ((own - 0.6) / 6.2 > seconds) continue;
    for (const other of m.actors) {
      // An attacker who is there first heads it: the keeper stays at home.
      if (other.active && other.side !== keeper.side && len2(point.x - other.x, point.y - other.y) < own - 1) return null;
    }
    return { x: point.x, y: point.y };
  }
  return null;
}

/** Where he belongs for the ball as it is now. */
export function keeperPlace(m: ArcadeMatch, keeper: ArcadeActor): KeeperIntent {
  const direction = m.attackDirection(keeper.side), owner = m.owner();
  const alone = keeperIsAlone(m, keeper, owner, direction), place = keeperPositionIntent(keeper, m.ball, !!owner, direction, alone, m.config.weather !== 'clear', owner ? -owner.vx * direction : 0);
  // A man who runs across in front of him he goes along with, instead of always being a step behind: the way between ball and goal moves as the ball does, and less close to the goal.
  if (alone) {
    const goalX = direction > 0 ? 0 : FIELD_LENGTH;
    place.y += owner!.vy * T.keeper.goesAlong * Math.min(1, Math.abs(place.x - goalX) / Math.max(1, Math.abs(m.ball.x - goalX)));
  }
  return place;
}

/** Alone against the carrier: nobody of his own between the ball and the goal. */
export function keeperIsAlone(m: ArcadeMatch, keeper: ArcadeActor, owner: ArcadeActor | undefined, direction: 1 | -1): boolean {
  if (!owner || owner.side === keeper.side) return false;
  const depth = direction > 0 ? owner.x : FIELD_LENGTH - owner.x;
  if (depth > 26 * FIELD_LENGTH / 105) return false;
  for (const mate of m.actors) {
    if (!mate.active || mate.side !== keeper.side || mate === keeper) continue;
    const mateDepth = direction > 0 ? mate.x : FIELD_LENGTH - mate.x;
    if (mateDepth < depth + 1 && Math.abs(mate.y - owner.y) < 6) return false;
  }
  return true;
}

/**
 * Distribution with the ball in his hands. He waits a moment for the picture: a direct side sends the long kick to a free
 * runner up the pitch, everybody else throws to a free team-mate nearby; only when nothing opens up does he kick long.
 */
export function keeperDistribute(m: ArcadeMatch, keeper: ArcadeActor, direction: 1 | -1, pressureDistance: number): void {
  // The ball is on its way out already.
  if (m.football.pendingKick?.actorId === keeper.player.id) return;
  let hold = m.football.keeperHold;
  if (!hold || hold.id !== keeper.player.id) hold = m.football.keeperHold = { id: keeper.player.id, sinceTick: m.tick };
  // Distances were tuned on the full pitch and shrink with the five-a-side cage.
  const scale = FIELD_LENGTH / 105;
  const held = (m.tick - hold.sinceTick) / 60;
  // With the ball in his hands he is protected, so only an opponent right on top of him hurries the release.
  const pressured = pressureDistance < 3 * scale;
  keeper.intentX = keeper.x;
  keeper.intentY = keeper.y;
  if (held < (pressured ? 0.3 : T.keeper.holdMin)) { m.setAction(keeper, 'keeper-ready'); return; }
  const team = m.teamOf(keeper.side);
  const longBall = team.tactics.buildUp === 'long-ball';
  // The furthest free team-mate who is onside: the outlet of a counter, or the target of a clearance.
  let runner: ArcadeActor | undefined, furthest: ArcadeActor | undefined, runnerGain = 0, furthestGain = 0;
  for (const mate of m.actors) {
    if (!mate.active || mate.side !== keeper.side || mate === keeper) continue;
    const gain = (mate.x - keeper.x) * direction;
    if (gain > furthestGain) { furthestGain = gain; furthest = mate; }
    if (gain > 30 * scale && gain > runnerGain && closestOpponentDistance(mate, m.actors) > 6 * scale && !m.isOffside(mate, keeper)) { runnerGain = gain; runner = mate; }
  }
  const short = longBall ? null : m.bestPassOption(keeper, direction);
  const safeShort = short && distance(keeper, short.target) < 30 && closestOpponentDistance(short.target, m.actors) > 5 * scale ? short.target : undefined;
  const expired = held >= T.keeper.holdMax;
  // The long ball is a choice of the side (long-ball build-up, counter-attacks), otherwise the last resort.
  const direct = longBall || team.tactics.counterAttack;
  if (runner && direct) release(m, keeper, runner);
  else if (longBall && furthest) release(m, keeper, furthest);
  else if (safeShort ?? ((pressured || expired) && short)) release(m, keeper, safeShort ?? short!.target);
  else if (pressured || expired) {
    const target = runner ?? furthest;
    if (target) release(m, keeper, target);
    else scheduleRelease(m, keeper, 'lob', 0.8, direction, 0, 'punt');
  }
}

/** A goal kick of a side that plays long balls: far up the pitch to the freest man there. The others play it short. */
export function longGoalKick(m: ArcadeMatch, taker: ArcadeActor, direction: 1 | -1): ArcadeActor | undefined {
  const scale = FIELD_LENGTH / 105;
  if (m.teamOf(taker.side).tactics.buildUp !== 'long-ball') return undefined;
  let target: ArcadeActor | undefined, best = 0;
  for (const mate of m.actors) {
    const gain = (mate.x - taker.x) * direction;
    if (!mate.active || mate.side !== taker.side || gain < 22 * scale || gain > 58 * scale) continue;
    const room = closestOpponentDistance(mate, m.actors);
    if (room > best) { best = room; target = mate; }
  }
  return target;
}

/**
 * Whether a keeper under control still acts by himself: for a shot always, and otherwise until the player steers him. A press meant for a
 * defender must not leave him standing. Somebody who plays the keeper all match may let him stand.
 */
export function keeperActsAlone(m: ArcadeMatch, keeper: ArcadeActor, input: MatchCommand): boolean {
  if (m.activeShot && m.activeShot.side !== keeper.side) return true;
  return !m.config.playerLockId && m.ball.ownerId !== keeper.player.id && !input.jockey && len2(input.moveX, input.moveY) <= 0.1;
}

/** The player's keeper with the ball in his hands: he cannot leave his area with it, and it goes out in time as with every other keeper. */
export function holdControlled(m: ArcadeMatch, keeper: ArcadeActor): void {
  const hold = m.football.keeperHold!;
  if (m.ball.ownerId !== keeper.player.id) { m.football.keeperHold = null; return; }
  const direction = m.attackDirection(keeper.side), edge = PITCH.penaltyDepth - T.keeper.holdEdge, half = PITCH.penaltyHalfWidth - T.keeper.holdEdge;
  const x = direction > 0 ? Math.min(keeper.x, edge) : Math.max(keeper.x, FIELD_LENGTH - edge);
  const y = clamp(keeper.y, FIELD_WIDTH / 2 - half, FIELD_WIDTH / 2 + half);
  if (x !== keeper.x) { keeper.x = x; keeper.vx = 0; }
  if (y !== keeper.y) { keeper.y = y; keeper.vy = 0; }
  // Whoever is charging a kick just then may finish it, but not wait for ever.
  const late = (m.tick - hold.sinceTick) / 60 - T.keeper.holdMax;
  if (late >= (m.actionPower > 0 ? 1 : 0) && m.football.pendingKick?.actorId !== keeper.player.id) keeperDistribute(m, keeper, direction, closestOpponentDistance(keeper, m.actors));
}

/** A deliberate back-pass stays at the keeper's feet. Take a safe short outlet or clear into space. */
export function keeperPlayAtFeet(m: ArcadeMatch, keeper: ArcadeActor, direction: 1 | -1): void {
  keeper.intentX = keeper.x;
  keeper.intentY = keeper.y;
  const option = m.bestPassOption(keeper, direction);
  const target = option?.target;
  if (target && closestOpponentDistance(target, m.actors) > 3 && !m.isOffside(target, keeper)) {
    m.scheduleKick(keeper, { type: 'pass', through: false, lob: false, power: chargeForPass('ground', distance(keeper, target)),
      aimX: target.x - keeper.x, aimY: target.y - keeper.y, forcedId: target.player.id }, 'pass');
  } else {
    const wing = keeper.y < FIELD_WIDTH / 2 ? -0.55 : 0.55;
    m.scheduleKick(keeper, { type: 'pass', through: false, lob: true, power: 0.85, aimX: direction, aimY: wing }, 'lob');
  }
}

/** Out of his hands to this man, the way that suits the distance and whoever stands in between. */
function release(m: ArcadeMatch, keeper: ArcadeActor, target: ArcadeActor): void {
  const kind = releaseKind(m, keeper, target, distance(keeper, target));
  scheduleRelease(m, keeper, kind === 'punt' ? 'lob' : 'pass', 0.65, target.x - keeper.x, target.y - keeper.y, kind, target.player.id);
}
