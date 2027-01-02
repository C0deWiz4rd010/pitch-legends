import { playerName } from '../../ratings';
import { clamp, power as raise, round, square } from '../../util';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, GOAL_HEIGHT, GOAL_WIDTH, distance, len2 } from '../match-types';
import { Cond } from '../../rpg/conditions';
import { HK } from '../../rpg/effects';
import { goalAngleQuality, shotXg } from '../xg';
import { MATCH_TUNING as T } from '../tuning';
import { BALL_RADIUS, ballAtX } from '../ball-physics';
import { actionIsPlaying, isDown } from '../action-timing';
import { type StrikeSetup, strikeSetup } from '../strike';
import type { ArcadeMatch } from '../../services/arcade-match';

/** What the shooter asks for. `accuracy` scales the error: below 1 for a timed finish, above 1 for one touch or an acrobatic strike. */
export interface ShotAsk { power: number; aimX: number; aimY: number; finesse?: boolean; low?: boolean; chip?: boolean; driven?: boolean; volley?: boolean; accuracy?: number }

/** Everything about a shot that is settled before the dice: where it is meant to go and how far it may stray. */
export interface ShotPlan {
  direction: 1 | -1;
  goalX: number;
  distance: number;
  pressure: number;
  volley: boolean;
  /** Where on the goal line it is aimed, and the standard deviation around it in metres. */
  targetY: number;
  sigma: number;
  /** Mean and deviation of the height error at the goal line. */
  lift: number;
  heightSigma: number;
  speed: number;
  curl: number;
  curlGain: number;
  topspin: number;
  setup: StrikeSetup | null;
}

/** The plan of a shot from the present stance. Pure: the shot itself and the cone on the grass are made from the same numbers. */
export function shotPlan(m: ArcadeMatch, actor: ArcadeActor, ask: ShotAsk): ShotPlan {
  const { power, aimX, aimY, finesse, low, chip, driven, accuracy = 1 } = ask;
  const direction = m.attackDirection(actor.side);
  const goalX = direction > 0 ? FIELD_LENGTH + 0.3 : -0.3;
  const goalCentre = FIELD_WIDTH / 2;
  const human = m.isHumanControlled(actor);
  const manualX = Math.abs(aimX) > 0.04 ? aimX : direction * 0.04;
  const aimedY = human && m.config.assist === 'manual' ? m.ball.y + aimY / manualX * (goalX - m.ball.x) : goalCentre + clamp(aimY, -1, 1) * (GOAL_WIDTH * 0.43);
  const distanceToGoal = len2(goalX - actor.x, goalCentre - actor.y);
  const pressure = clamp((5 - m.closestOpponent(actor)) / 5, 0, 1);
  const fatigue = actor.stamina < 30 ? (30 - actor.stamina) / 120 : 0;
  // Hitting it with full force makes it harder to place; what the body and the ball add is worked out in `strikeSetup`.
  // A dead ball is struck in peace, and an acrobatic strike has its own technique.
  const volley = !!ask.volley || m.ball.z > 0.35;
  const acrobatic = !!ask.volley && !!driven;
  const setup = acrobatic || (m.ambientFlags & Cond.setPiece) ? null : strikeSetup(actor, m.ball, goalX, aimedY);
  const placedFinish = low && distanceToGoal < 16 * FIELD_LENGTH / 105 && pressure < 0.45;
  const techniqueFactor = (driven ? 1.3 : placedFinish ? 0.76 : low ? 0.88 : 1) * (acrobatic ? 1.2 : 1) * accuracy;
  // Beyond three fifths of the power bar every strike gets wilder, and much wilder out of a run.
  const over = square(clamp((power - T.shot.fullFrom) / (1 - T.shot.fullFrom), 0, 1));
  const stance = (setup?.total ?? 1) * (chip || !setup ? 1 : 1 + over * (T.shot.fullForce + T.shot.fullForceRun * setup.run / T.strike.run));
  const baseError = m.hook(actor, HK.shotError, ((100 - m.stat(actor,'shooting')) / 100 * 2.15 + pressure * 1.35 + fatigue + Math.max(0, distanceToGoal - 20) * 0.15) * techniqueFactor);
  const assistFactor = T.shot.assistError[human ? m.config.assist : 'balanced'];
  const sigma = m.composure(actor.side) * m.penaltyNerves * m.hook(actor, HK.composure, 1)
    * (baseError + Math.max(0, distanceToGoal - 12) * 0.025) * stance * assistFactor * T.shot.dispersion;
  // A chip is lifted, not struck: slow enough to come down again behind the keeper, flatter and quicker the more force goes into it.
  const speed = m.hook(actor, HK.shotPower, chip ? T.shot.chip.base + power * T.shot.chip.charge + distanceToGoal * T.shot.chip.perMetre
    : 19 + power * 14 + m.stat(actor,'shooting') * 0.035 + (driven ? 6 : 0) + (volley ? 2 : 0));
  // Height error at the goal line: power and poor technique lift shots over the bar, and so does a poor stance.
  const heightSigma = chip ? 0 : low ? 0.2
    : (0.55 + power * 0.75 + (100 - m.stat(actor,'shooting')) / 100 * 0.9 + pressure * 0.4) * techniqueFactor * (finesse ? 0.8 : 1) * (1 + (stance - 1) * 0.5);
  // Finesse: the kicking foot decides the curl; the ball starts outside the target and bends back in.
  const curl = finesse ? m.curlSign(actor, aimedY) : 0;
  return { direction, goalX, distance: distanceToGoal, pressure, volley, targetY: aimedY, sigma, lift: heightSigma ? power * 0.35 : 0, heightSigma, speed,
    curl, curlGain: finesse ? m.hook(actor, HK.curve, 1) : 1,
    // Driven and hard shots carry topspin (they dip); chips carry backspin (they float and check up).
    topspin: chip ? -3 : driven ? 4 : power > 0.7 && !finesse ? 1.5 : 0, setup };
}

/** As fast as a struck ball goes up (m/s), a good seven metres high, or down into the ground. */
export const STEEPEST_SHOT = 12;

/** How steep it has to go up to come down just under the middle of the goal's height; the air slows it and its backspin carries it a little. */
function chipLift(length: number, speed: number): number {
  const time = length / speed * (1 + 0.06 * length / speed);
  return clamp((9.81 - 0.036 * speed) / 2 * time + GOAL_HEIGHT * T.shot.chip.under / time, 3, 11);
}

/** The ball leaving the foot for one spot on the goal line, from where it really lies. */
export function shotLaunch(m: ArcadeMatch, plan: ShotPlan, ask: ShotAsk, targetY: number, heightError: number): { vx: number; vy: number; vz: number; spin: number } {
  const { goalX, direction, speed, curl, curlGain } = plan;
  const dx = goalX - m.ball.x;
  const curlDeflection = curl ? 0.024 * 5 * curlGain * square(dx) / Math.max(20, 19 + ask.power * 14) * 0.85 : 0;
  const dy = targetY - curl * direction * curlDeflection - m.ball.y;
  const length = len2(dx, dy) || 1, hang = length / speed * 4.905;
  const vz = ask.chip ? chipLift(length, speed) : ask.low ? 0.7 : ask.driven ? clamp(hang * 0.6 + 0.3, 0.8, 4) : ask.finesse ? clamp(hang + 0.8, 1.8, 6.5) : clamp(hang + (ask.power - 0.5), 1.2, 7);
  // From close to the goal a ball that is meant to miss by metres goes up steeply. It keeps that direction, so it still goes over, but a skied ball has lost its pace.
  const rise = vz + heightError / Math.max(0.2, length / speed), left = Math.min(1, STEEPEST_SHOT / Math.max(rise, 1));
  return { vx: dx / length * speed * left, vy: dy / length * speed * left, vz: Math.max(-STEEPEST_SHOT, rise * left), spin: curl * 5 * curlGain };
}

export function shoot(m: ArcadeMatch, actor: ArcadeActor, power: number, aimX: number, aimY: number, finesse: boolean, low: boolean, chip = false, driven = false, forceVolley = false, accuracy = 1): void {
  if (m.ball.ownerId !== actor.player.id) return;
  const ask: ShotAsk = { power, aimX, aimY, finesse, low, chip, driven, volley: forceVolley, accuracy };
  const plan = shotPlan(m, actor, ask);
  const { goalX, pressure, distance: distanceToGoal } = plan;
  // A real standard deviation; the general generator's bounded averaging helper otherwise put virtually every attempt on target.
  const targetY = plan.targetY + m.rng.normal(0, 1) * plan.sigma;
  const heightError = plan.heightSigma ? m.rng.normal(plan.lift, plan.heightSigma) : 0;
  const lateral = actor.y - FIELD_WIDTH / 2;
  const xG = shotXg(distanceToGoal, lateral, m.stat(actor,'shooting'), pressure, false, FIELD_WIDTH, goalAngleQuality(Math.abs(goalX - actor.x), lateral, GOAL_WIDTH));
  const stats = m.stats(actor.side);
  stats.shots++;
  stats.xG = round(stats.xG + xG, 2);
  const { vx, vy, vz, spin } = shotLaunch(m, plan, ask, targetY, heightError);
  m.activeShot = { shooterId: actor.player.id, side: actor.side, xG, targetY, checkedKeeper: false,
    releasedTick: m.tick, awaitingOnTarget: true };
  const kind = plan.volley ? 'volley' : chip ? 'chip' : driven ? 'power' : finesse ? 'finesse' : low ? 'placed' : 'normal';
  m.registerShotForSignatures(actor, xG, kind, distanceToGoal);
  m.intendedReceiverId = null;
  markOffside(m, actor);
  m.releaseBall(actor, vx, vy, vz, spin, plan.topspin, 12);
  m.setAction(actor, chip ? 'chip-shot' : finesse ? 'finesse-shot' : low ? 'low-shot' : 'shot');
  m.jumpWall(actor);
  m.events.push({ minute: m.footballMinute, type: 'shot', side: actor.side, playerId: actor.player.id, params: { player: playerName(actor.player), xG, distance: round(distanceToGoal,1) } });
}

/** Who stood offside when the shot was taken may not profit from a rebound. */
export function markOffside(m: ArcadeMatch, actor: ArcadeActor): void {
  m.football.offsideCandidates = m.actors.filter((mate) => mate.active && mate.side === actor.side && mate !== actor && m.isOffside(mate, actor)).map((mate) => mate.player.id);
}

/** The ball is loose near the goal after a save, the woodwork or a block: the nearest players of both sides react at once. */
export function looseRebound(m: ArcadeMatch, side: ArcadeActor['side']): void {
  m.football.rebound = { side, untilTick: m.tick + T.rebound.ticks };
  for (const wake of [side, m.opposite(side)]) {
    if (m.aiLevel(wake) === 'easy') continue;
    for (const actor of reboundChasers(m, wake)) if (!m.isHumanControlled(actor)) actor.decisionCooldown = Math.min(actor.decisionCooldown, 0.05);
  }
}

/** The players of a side who go for the loose ball: the nearest ones who are allowed to play it. */
export function reboundChasers(m: ArcadeMatch, side: ArcadeActor['side']): ArcadeActor[] {
  return m.actors.filter((actor) => actor.active && actor.side === side && actor.player.positionGroup !== 'GK' && distance(actor, m.ball) < 22
    && !m.football.offsideCandidates.includes(actor.player.id))
    .sort((a, b) => distance(a, m.ball) - distance(b, m.ball)).slice(0, T.rebound.chasers);
}

/** Where the ball would cross the goal line the side attacks, if it does within three seconds. */
function goalCrossing(m: ArcadeMatch, side: ArcadeActor['side']): { y: number; z: number } | null {
  return ballAtX(m.ball, m.attackDirection(side) > 0 ? FIELD_LENGTH + BALL_RADIUS : -BALL_RADIUS, m.config.weather !== 'clear', 3);
}

function insideGoal(crossing: { y: number; z: number } | null, margin = 0): boolean {
  return !!crossing && Math.abs(crossing.y - FIELD_WIDTH / 2) <= GOAL_WIDTH / 2 - BALL_RADIUS + margin && crossing.z <= GOAL_HEIGHT - BALL_RADIUS + margin;
}

/** Whether the ball, left alone, ends in the goal `side` attacks. */
export function shotGoesIn(m: ArcadeMatch, side: ArcadeActor['side']): boolean { return insideGoal(goalCrossing(m, side)); }

/** Count a confirmed goal or a keeper contact that prevents the free ball from crossing inside the goal. */
export function recordShotOnTarget(m: ArcadeMatch, keeperContact: boolean): boolean {
  const shot = m.activeShot;
  if (!shot) return false;
  if (!shot.awaitingOnTarget) return true;
  if (keeperContact && !insideGoal(goalCrossing(m, shot.side))) return false;
  m.stats(shot.side).shotsOnTarget++;
  delete shot.awaitingOnTarget;
  return true;
}

/** What a cone of this width is worth to the shooter, against an everyday strike. */
export function stanceValue(total: number): number {
  return clamp(raise(T.strike.usual / total, 0.6), 0.6, 1.08);
}

/** Expected value of shooting now: chance quality, blocked lanes and a keeper caught off the line. */
export function shotValue(m: ArcadeMatch, actor: ArcadeActor): number {
  const direction = m.attackDirection(actor.side);
  const goalX = direction > 0 ? FIELD_LENGTH : 0;
  const goalDistance = Math.abs(goalX - actor.x);
  const pressure = clamp((5 - m.closestOpponent(actor)) / 5, 0, 1);
  const lateral = actor.y - FIELD_WIDTH / 2;
  const xG = shotXg(goalDistance, lateral, m.stat(actor,'shooting'), pressure, false, FIELD_WIDTH, goalAngleQuality(goalDistance, lateral, GOAL_WIDTH));
  const blockers = shotLaneBlockers(m, actor, goalX, FIELD_WIDTH / 2);
  const keeper = m.actors.find(other => other.active && other.side !== actor.side && other.player.positionGroup === 'GK');
  const offLine = keeper ? clamp(Math.abs(keeper.y - (FIELD_WIDTH / 2 + (actor.y - FIELD_WIDTH / 2) * 0.12)) / 3, 0, 1) : 1;
  // The man on the ball also knows how he is set for the strike; a poor stance is worth another touch.
  const stance = m.ball.ownerId === actor.player.id ? stanceValue(strikeSetup(actor, m.ball, goalX, FIELD_WIDTH / 2).total) : 1;
  return xG * raise(0.5, blockers) * (1 + offLine * 0.35) * stance;
}

export function shotLaneBlockers(m: ArcadeMatch, actor: ArcadeActor, goalX: number, targetY: number): number {
  const dx = goalX - actor.x, dy = targetY - actor.y;
  const length2 = dx * dx + dy * dy || 1;
  let blockers = 0;
  for (const other of m.actors) {
    if (!other.active || other === actor || other.player.positionGroup === 'GK') continue;
    const t = ((other.x - actor.x) * dx + (other.y - actor.y) * dy) / length2;
    if (t <= 0 || t >= 1) continue;
    // An opponent puts a leg in, a team-mate is only in the way when he stands right in the line.
    if (len2(other.x - (actor.x + dx * t), other.y - (actor.y + dy * t)) < (other.side === actor.side ? 0.5 : 1.3)) blockers++;
  }
  return blockers;
}

/** +1 curls to the left of the travel direction (right foot), -1 to the right (left foot). */
export function curlSign(m: ArcadeMatch, actor: ArcadeActor, targetY: number): number {
  if (actor.player.foot === 'Right') return 1;
  if (actor.player.foot === 'Left') return -1;
  // Two-footed players bend the ball back towards the goal centre.
  return Math.sign((targetY - actor.y) * m.attackDirection(actor.side)) || 1;
}

const NO_LEG = { x: 0, y: 0 };

/** How far from the middle of a player the ball meets him, by its height: legs, trunk, head. */
function bodyRadius(z: number): number {
  return (z < 0.9 ? 0.34 : z < 1.55 ? 0.3 : 0.17) + BALL_RADIUS;
}

/** The leg a defender puts in the way of a low shot: along the ground in a slide, otherwise a lunge towards the line of the ball, once he has seen it coming. */
function blockingLeg(m: ArcadeMatch, actor: ArcadeActor, speed: number): { x: number; y: number } {
  const ball = m.ball;
  if (ball.z > 0.7 || isDown(actor, m.tick)) return { x: 0, y: 0 };
  if (actor.action === 'slide' && actionIsPlaying('slide', actor.actionStartedTick, m.tick)) return { x: actor.facingX * 0.9, y: actor.facingY * 0.9 };
  if (m.tick - (m.activeShot!.releasedTick ?? 0) < T.deflection.seeTicks) return { x: 0, y: 0 };
  // Square to the line of the ball, as far as he gets; the further he has to stretch, the more only the tip of the foot meets it.
  const off = ((ball.x - actor.x) * -ball.vy + (ball.y - actor.y) * ball.vx) / speed;
  const furthest = T.deflection.lunge * (0.6 + m.stat(actor, 'defending') / 200), wanted = Math.min(Math.abs(off), furthest);
  const lunge = Math.sign(off) * (wanted - T.deflection.toe * square(wanted / furthest));
  return { x: -ball.vy / speed * lunge, y: ball.vx / speed * lunge };
}

/**
 * A body in the way of a shot (a wall too, up to about 1.9 m), a team-mate's as well. The course after it follows from where the ball meets
 * him: full on it drops dead or comes back, off the edge of a leg it runs on in a new direction. No dice. A ball that still goes for the goal
 * stays a shot. Only defenders put a leg in on purpose.
 */
export function blockShot(m: ArcadeMatch): boolean {
  const shot = m.activeShot!, ball = m.ball;
  if (ball.z > 1.9 || (!shot.deflectedBy && ball.controlledTouch < T.deflection.clearSeconds)) return false;
  for (const actor of m.actors) {
    if (!actor.active || actor.player.id === shot.shooterId || actor.player.positionGroup === 'GK' || actor.player.id === shot.deflectedBy) continue;
    if (Math.abs(actor.x - ball.x) > 1.5 || Math.abs(actor.y - ball.y) > 1.5) continue;
    const speed = len2(ball.vx, ball.vy);
    if (speed < 0.1) continue;
    const mate = actor.side === shot.side;
    const { x: legX, y: legY } = mate ? NO_LEG : blockingLeg(m, actor, speed);
    const reach = legX * legX + legY * legY;
    // The point of the leg nearest to the ball; without a leg in the way it is the middle of the body.
    const along = reach > 0 ? clamp(((ball.x - actor.x) * legX + (ball.y - actor.y) * legY) / reach, 0, 1) : 0;
    const radius = along * along * reach > 0.04 ? T.deflection.legRadius + BALL_RADIUS : bodyRadius(ball.z);
    let nx = ball.x - actor.x - legX * along, ny = ball.y - actor.y - legY * along;
    const gap = len2(nx, ny);
    if (gap > radius) continue;
    if (gap > 0.01) { nx /= gap; ny /= gap; } else { nx = -ball.vx / speed; ny = -ball.vy / speed; }
    const into = -(ball.vx * nx + ball.vy * ny);
    // Already past him.
    if (into <= 0) continue;
    if (mate && m.football.offsideCandidates.includes(actor.player.id)) {
      m.activeShot = null;
      m.stats(actor.side).offsides++;
      m.events.push({ minute: m.footballMinute, type: 'foul', side: actor.side, playerId: actor.player.id, messageKey: 'match.offside', params: { player: playerName(actor.player) } });
      m.setRestart('freeKick', m.opposite(actor.side), actor.x, actor.y, true);
      return true;
    }
    const before = insideGoal(goalCrossing(m, shot.side));
    // Full on a leg stands like a post; the thinner the contact, the more it is pushed aside and lets the ball run on.
    const t = T.deflection, thin = 1 - square(into / speed);
    const back = into * (ball.z < 0.9 ? t.bounceLeg * (1 - thin) - t.give * thin : ball.z < 1.55 ? t.bounceBody : t.bounceHead);
    ball.vx = (ball.vx + nx * into) * t.slide + nx * back;
    ball.vy = (ball.vy + ny * into) * t.slide + ny * back;
    ball.vz = Math.abs(ball.vz) * 0.4 + (ball.z < 0.9 ? into * t.lift : ball.z < 1.55 ? 0.4 : 1.5);
    ball.spin = ball.topspin = 0;
    ball.lastTouch = actor.side;
    ball.lastTouchPlayerId = actor.player.id;
    ball.controlledTouch = 0;
    const side = actor.facingX * ny - actor.facingY * nx;
    actor.contact = { tick: m.tick, x: ball.x, y: ball.y, z: ball.z, kind: ball.z > 1.4 ? 'head' : 'foot', foot: side < 0 ? 'left' : 'right' };
    const after = len2(ball.vx, ball.vy) >= t.liveSpeed ? goalCrossing(m, shot.side) : null;
    if (insideGoal(after, 1.5)) {
      // Still going for the goal: the keeper has to read it anew.
      shot.wasOnTarget ??= before;
      shot.deflectedBy = actor.player.id;
      shot.targetY = after!.y;
      shot.releasedTick = m.tick;
      m.events.push({ minute: m.footballMinute, type: 'commentary', side: actor.side, playerId: actor.player.id, messageKey: 'match.deflected', params: { player: playerName(actor.player) } });
      return true;
    }
    if (!mate) {
      m.stats(actor.side).blocks = (m.stats(actor.side).blocks ?? 0) + 1;
      m.ratings[actor.player.id] = clamp((m.ratings[actor.player.id] ?? 6.5) + 0.08, 1, 10);
    }
    m.events.push({ minute: m.footballMinute, type: 'commentary', side: actor.side, playerId: actor.player.id, messageKey: mate ? 'match.blockedOwn' : 'match.blocked', params: { player: playerName(actor.player) } });
    m.activeShot = null;
    looseRebound(m, shot.side);
    return true;
  }
  return false;
}
