import { isDown } from '../action-timing';
import { ShapeContext, tacticalIntent } from '../tactical-intent';
import type { Side } from '../../../models/match.model';
import { clamp } from '../../util';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, PITCH, distance, len2 } from '../match-types';
import { closestOpponentDistance, passLanePressure } from '../pitch-analysis';
import { keeperClaimTarget, keeperDistribute, keeperPlace, keeperPlayAtFeet } from './keeper';
import { actionValue, dribbleSuccess, expectedThreat, passCompletion } from '../xt';
import { MATCH_TUNING as T } from '../tuning';
import { chargeForPass, passKind } from '../actions/pass';
import { reboundChasers } from '../actions/shot';
import { answerKeeper, planShot, styleOfPlayer, takesKeeperOn, wantsOneTwo } from './attack';
import { flankLean } from './flank';
import { sentTo } from './settled';
import { strengthsOf } from './strengths';
import { styleOf } from './style';
import type { ArcadeMatch } from '../../services/arcade-match';

export function chooseAiIntent(m: ArcadeMatch, actor: ArcadeActor): void {
  const owner = m.owner();
  const team = m.teamOf(actor.side);
  const direction = m.attackDirection(actor.side);
  m.setAction(actor, 'formation');
  if (owner?.player.id === actor.player.id) {
    // A kick is already in its wind-up: nothing more to decide until the ball is struck.
    if (m.football.pendingKick?.actorId === actor.player.id) return;
    m.setAction(actor, 'carry');
    const goalDistance = direction > 0 ? FIELD_LENGTH - actor.x : actor.x;
    const pressureDistance = m.closestOpponent(actor);
    const pressured = pressureDistance < 4;
    if (answerKeeper(m, actor, goalDistance)) return;
    if (takesKeeperOn(m, actor, goalDistance)) { actor.intentX = direction > 0 ? FIELD_LENGTH : 0; actor.intentY = FIELD_WIDTH / 2; return; }
    // Shooting range and lane were tuned on 105 × 68 m and shrink with the five-a-side cage (factor 1 on the full pitch).
    const shootingLane = Math.abs(actor.y - FIELD_WIDTH / 2) < 18 * FIELD_WIDTH / 68;
    const strengths = strengthsOf(actor.player, team), plan = styleOf(team), breaking = shapeContext(m, actor.side).breaking ?? 0;
    const duel = strengths.dribbler ? loneDefender(m, actor, direction) : undefined, alone = onHisOwn(m, actor);
    const openLane = [-0.65, 0, 0.65].map(lateral => {
      const target = { x: clamp(actor.x + direction * 8,1,FIELD_LENGTH - 1), y:clamp(actor.y + lateral * 8,2,FIELD_WIDTH - 2) };
      const clearance = Math.min(...m.actors.filter(other=>other.active && other.side!==actor.side).map(other=>distance(other,target)));
      // A dribbler does not go where nobody is, he goes at the man who has no help.
      const towards = duel ? ((target.x - actor.x) * (duel.x - actor.x) + (target.y - actor.y) * (duel.y - actor.y)) / (distance(target, actor) * distance(duel, actor) || 1) : 0;
      // Without a team-mate the emptiest part of the pitch is no use to him: he would wait in the corner for a pass nobody can take. Room enough
      // is enough, and then he goes for goal.
      const lane = alone ? Math.min(clearance, T.ai.alone.room) - len2(target.x - (direction > 0 ? FIELD_LENGTH : 0), target.y - FIELD_WIDTH / 2) * T.ai.alone.toGoal
        : clearance - Math.abs(target.y-FIELD_WIDTH/2)*0.09;
      return { ...target, score: lane + (towards > 0.9 ? strengths.dribbler * T.star.duelLane : 0) };
    }).sort((a,b)=>b.score-a.score)[0];
    actor.intentX = openLane.x;
    actor.intentY = openLane.y;
    const shotRange = 39 * FIELD_LENGTH / 105, scale = FIELD_LENGTH / 105;
    const shotValue = goalDistance < shotRange && shootingLane ? m.shotValue(actor) : 0;
    const level = m.aiLevel(actor.side);
    // Phase H balance: a little more willing to shoot (about 11 shots per team instead of 9), see the wider shot dispersion.
    const style = styleOfPlayer(m, actor);
    // A driven striker pulls the trigger earlier, a team player waits for the better chance.
    const distanceCost = clamp((goalDistance / FIELD_LENGTH * 105 - 20) * 0.0028, 0, 0.042);
    const shotThreshold = (level === 'easy' ? .13 : level === 'hard' ? .09 : .098) + style.shotBias + distanceCost + (PITCH.id === 'small' ? T.cage.waits : 0);
    const captain = team.tactics.captainId === actor.player.id;
    if (actor.player.positionGroup === 'GK') {
      if (m.football.keeperHold?.id === actor.player.id) keeperDistribute(m, actor, direction, pressureDistance);
      else keeperPlayAtFeet(m, actor, direction);
    } else if (goalDistance < shotRange && shootingLane && shotValue >= shotThreshold && !m.betterPlacedTeammate(actor, shotValue, style.unselfish)) {
      const shot = planShot(m, actor, goalDistance);
      const finesse = shot.kind === 'finesse', low = shot.kind === 'placed', chip = shot.kind === 'chip', driven = shot.kind === 'power' && m.stat(actor, 'shooting') > 66;
      m.scheduleKick(actor, { type: 'shoot', power: shot.power, aimX: direction, aimY: shot.aimY, finesse, low, chip, driven },
        chip ? 'chip-shot' : finesse ? 'finesse-shot' : low ? 'low-shot' : 'shot');
    } else if (m.tryAiSkill(actor, pressureDistance)) {
      // Took the defender on.
    } else {
      // Options are weighed by expected threat: what a pass or a dribble gains, how likely it works, what a lost ball costs.
      const option = m.bestPassOption(actor, direction);
      const here = expectedThreat(actor.x, actor.y, direction);
      const dribble = actionValue(dribbleSuccess(m.stat(actor,'dribbling'), pressureDistance), expectedThreat(openLane.x, openLane.y, direction) - here, here);
      // Patient teams pass later, fast ones earlier; a captain and a playmaker keep the ball moving, a dribbler rather keeps it.
      const bias = .003 + (team.tactics.tempo === 'slow' ? .003 : team.tactics.tempo === 'fast' ? -.003 : 0) - (captain ? .001 : 0)
        - strengths.playmaker * T.star.letsGo + strengths.dribbler * T.star.keepsIt;
      const passes = !!option && option.value > dribble + bias;
      const crossFrom = (26 + plan.wing * T.style.wingCross) * FIELD_LENGTH / 105, wide = Math.abs(actor.y-FIELD_WIDTH/2) > Math.min(16, FIELD_WIDTH/4);
      const shoots = shotValue >= shotThreshold && goalDistance < shotRange;
      const early = plan.wing > 0 && wide && goalDistance < crossFrom && m.rng.bool(plan.wing * T.style.wingEarly);
      if (pressured || passes || early || shoots) {
        const cutback = option && goalDistance < 16 * FIELD_LENGTH / 105
          && (actor.x - option.target.x) * direction > 1 && Math.abs(option.target.y - FIELD_WIDTH / 2) < FIELD_WIDTH * 0.19;
        const cross = !cutback && goalDistance < crossFrom && wide;
        if (cross) {
          const driven = m.rng.bool(.3);
          if (m.crossRunner(actor, 0, 0)) {
            m.scheduleKick(actor, { type: 'cross', through: driven, power: .7, aimX: 0, aimY: 0 }, driven ? 'pass' : 'lob');
            return;
          }
        }
        // Early only for the cross: nobody to find in the area, so he goes on with the ball.
        if (!pressured && !passes && !shoots) return;
        if (option) {
          const target = option.target;
          const gap = distance(actor, target);
          const forward = (target.x - actor.x) * direction;
          // A ball behind the line for a runner is a through ball; far targets are played long.
          const intoRun = (team.tactics.counterAttack ? .25 * (1 - plan.counter) : 0) + breaking * T.style.breakThrough;
          const through = (forward > 16 * scale && len2(target.vx, target.vy) > 4) || (intoRun > 0 && forward > 8 * scale && m.rng.bool(intoRun));
          const long = gap > 30 || (team.tactics.buildUp === 'long-ball' && forward > 15);
          m.scheduleKick(actor, { type: 'pass', through, lob: long, power: chargeForPass(passKind(through, long, false), gap), aimX: target.x - actor.x, aimY: target.y - actor.y, forcedId: target.player.id },
            long && !through ? 'lob' : through ? 'through-pass' : 'pass');
          // Give-and-go: a short forward pass to a marked team-mate in the opposition half, with room ahead to run into.
          if (!through && !long && forward > 2 * scale && gap < 22 * scale && goalDistance < FIELD_LENGTH * 0.62 && (!m.football.oneTwoReturn || m.football.oneTwoReturn.untilTick < m.tick) && wantsOneTwo(m, actor, target, closestOpponentDistance(target, m.actors))) {
            m.football.oneTwoRunnerId = actor.player.id;
            m.football.oneTwoUntilTick = m.tick + 150;
            m.football.oneTwoReturn = { receiverId: target.player.id, runnerId: actor.player.id, untilTick: m.tick + 150 };
          }
        } else if (!alone) {
          const through = team.tactics.counterAttack && m.rng.bool(.25);
          const long = team.tactics.buildUp === 'long-ball' && m.rng.bool(.3);
          const aimY = m.rng.float(-.4,.4);
          m.scheduleKick(actor, { type: 'pass', through, lob: long, power: long?.76:team.tactics.passing==='short'?.38:.60, aimX: direction, aimY },
            long && !through ? 'lob' : through ? 'through-pass' : 'pass');
        }
      }
    }
    return;
  }

  if (actor.player.positionGroup === 'GK') {
    // Without the ball there is nothing left to hold (a whistle or a lost ball ends it).
    if (m.football.keeperHold?.id === actor.player.id) m.football.keeperHold = null;
    const claim = keeperClaimTarget(m, actor, direction);
    const intent = claim ? { action: 'keeper-rush' as const, ...claim } : keeperPlace(m, actor);
    m.setAction(actor, intent.action);
    actor.intentX = intent.x;
    actor.intentY = intent.y;
    return;
  }

  // The keeper has the ball in his hands: whoever followed the shot in gets out of his way.
  if (owner && owner.side !== actor.side && m.football.keeperHold?.id === owner.player.id && distance(actor, owner) < T.rebound.keeperRoom) {
    const gap = distance(actor, owner) || 1;
    actor.intentX = clamp(actor.x + (actor.x - owner.x) / gap * 4 - direction * 4, 1, FIELD_LENGTH - 1);
    actor.intentY = clamp(actor.y + (actor.y - owner.y) / gap * 4, 1, FIELD_WIDTH - 1);
    return;
  }
  const loose = owner ? null : followUp(m, actor, direction);
  if (loose) {
    m.setAction(actor, 'press');
    actor.intentX = loose.x;
    actor.intentY = loose.y;
    return;
  }
  if (!owner && m.football.rebound && m.tick <= m.football.rebound.untilTick && m.football.offsideCandidates.includes(actor.player.id)) {
    // He stood offside when the shot was taken: he keeps away from the ball.
    actor.intentX = clamp(actor.x - direction * 3, 1, FIELD_LENGTH - 1);
    actor.intentY = actor.y;
    return;
  }
  if (!owner && actor.player.id === m.intendedReceiverId) {
    const horizon = clamp(distance(actor,m.ball)/m.maxSpeed(actor,false),0,.35);
    actor.intentX = clamp(m.ball.x + m.ball.vx*horizon,1,FIELD_LENGTH-1);
    actor.intentY = clamp(m.ball.y + m.ball.vy*horizon,1,FIELD_WIDTH-1);
    m.setAction(actor,'receive');
    return;
  }
  const request = m.football.runRequest;
  if (request && request.id === actor.player.id) {
    if (m.tick >= request.untilTick || (owner && owner.side !== actor.side)) m.football.runRequest = null;
    else {
      // A requested run: along the last defender's line, as deep as it goes without being offside, towards the half-space.
      let first = -Infinity, second = -Infinity;
      for (const other of m.actors) {
        if (!other.active || other.side === actor.side) continue;
        const depth = direction > 0 ? other.x : FIELD_LENGTH - other.x;
        if (depth > first) { second = first; first = depth; } else if (depth > second) second = depth;
      }
      const own = direction > 0 ? actor.x : FIELD_LENGTH - actor.x;
      const targetDepth = Math.min(second > 0 ? second - 0.6 : FIELD_LENGTH - 3, own + 24, FIELD_LENGTH - 3);
      actor.intentX = clamp(direction > 0 ? targetDepth : FIELD_LENGTH - targetDepth, 1, FIELD_LENGTH - 1);
      actor.intentY = clamp(actor.y + (FIELD_WIDTH / 2 - actor.y) * 0.3, 3, FIELD_WIDTH - 3);
      m.setAction(actor, 'formation');
      return;
    }
  }
  const intent = tacticalIntent(actor, owner, m.ball, m.actors, team, direction, m.tick, m.aiLevel(actor.side), shapeContext(m, actor.side));
  m.setAction(actor, intent.action);
  actor.intentX = intent.x;
  actor.intentY = intent.y;
  if (m.football.oneTwoRunnerId === actor.player.id && m.tick < m.football.oneTwoUntilTick) {
    actor.intentX = clamp(actor.x + direction * 12, 1, FIELD_LENGTH - 1);
    actor.intentY = clamp(actor.y + (actor.y < FIELD_WIDTH / 2 ? -1 : 1) * 3, 2, FIELD_WIDTH - 2);
  }
}

/** Attackers follow a shot in for the second ball; once a save, the woodwork or a block leaves it loose, the nearest men hunt it. */
function followUp(m: ArcadeMatch, actor: ArcadeActor, direction: 1 | -1): { x: number; y: number } | null {
  const rebound = m.football.rebound;
  if (rebound && m.tick <= rebound.untilTick) {
    if (distance(actor, m.ball) > 22 || !reboundChasers(m, actor.side).includes(actor)) return null;
    const lead = clamp(distance(actor, m.ball) / 9, 0, 0.5);
    return { x: clamp(m.ball.x + m.ball.vx * lead, 1, FIELD_LENGTH - 1), y: clamp(m.ball.y + m.ball.vy * lead, 1, FIELD_WIDTH - 1) };
  }
  const shot = m.activeShot;
  if (!shot || shot.side !== actor.side || shot.shooterId === actor.player.id || actor.player.positionGroup === 'DEF' || m.football.offsideCandidates.includes(actor.player.id)) return null;
  const goalX = direction > 0 ? FIELD_LENGTH : 0, scale = FIELD_LENGTH / 105;
  if (Math.abs(goalX - actor.x) > 26 * scale || Math.abs(goalX - actor.x) < 7 * scale) return null;
  return { x: goalX - direction * 7 * scale, y: clamp(actor.y, FIELD_WIDTH / 2 - 7 * scale, FIELD_WIDTH / 2 + 7 * scale) };
}

/** The one opponent a dribbler goes at: ahead of him, near enough to get there, and nobody close enough to help him. */
function loneDefender(m: ArcadeMatch, actor: ArcadeActor, direction: 1 | -1): ArcadeActor | undefined {
  const scale = FIELD_LENGTH / 105;
  let nearest: ArcadeActor | undefined, gap = 14 * scale;
  for (const other of m.actors) {
    if (!other.active || other.side === actor.side || other.player.positionGroup === 'GK' || (other.x - actor.x) * direction <= 0) continue;
    const away = distance(other, actor);
    if (away < gap) { gap = away; nearest = other; }
  }
  if (!nearest) return undefined;
  for (const other of m.actors) if (other.active && other !== nearest && other.side !== actor.side && other.player.positionGroup !== 'GK' && distance(other, nearest) < 7 * scale) return undefined;
  return nearest;
}

/** The match situation a side's shape depends on: score, time, a recent loss of the ball, a man down. */
const SHAPE_CACHE = new WeakMap<ArcadeMatch, { tick: number; home: ShapeContext | null; away: ShapeContext | null }>();

/** Once per tick and side: every AI decision of that tick shares it. */
function shapeContext(m: ArcadeMatch, side: Side): ShapeContext {
  let cache = SHAPE_CACHE.get(m);
  if (!cache || cache.tick !== m.tick) SHAPE_CACHE.set(m, cache = { tick: m.tick, home: null, away: null });
  return cache[side] ??= computeShapeContext(m, side);
}

function computeShapeContext(m: ArcadeMatch, side: Side): ShapeContext {
  const other: Side = side === 'home' ? 'away' : 'home', forward = m.attackDirection(side);
  let own = 0, theirs = 0, back = 0;
  for (const actor of m.actors) {
    if (!actor.active || actor.player.positionGroup === 'GK') continue;
    if (actor.side === side) own++; else { theirs++; if ((actor.x - m.ball.x) * forward > 0) back++; }
  }
  const { counter } = styleOf(m.teamOf(side));
  return {
    scoreDiff: m.lead(side),
    minute: m.footballMinute,
    lostTicks: m.lastOwnerSide === other ? m.tick - m.possessionGainedTick[other] : 100000,
    shortHanded: own < theirs,
    sent: sentTo(m, side),
    // A goal kick is no counter-attack: there have to be opponents who are still up the pitch.
    breaking: counter && m.lastOwnerSide === side && m.tick - m.possessionGainedTick[side] < T.style.breakTicks && back <= T.style.breakMen ? counter : 0,
    flank: flankLean(m, side),
    appeals: m.teamOf(side).tactics.offsideTrap && !m.ball.ownerId && m.lastPasser?.side === other && m.elapsed - m.lastPasser.at < T.trap.appeal && m.ball.vx * forward < -6
      && !withoutOffside(m) && behindLine(m, side),
  };
}

/** Nobody can be offside straight from a goal kick, a throw-in or a corner. */
function withoutOffside(m: ArcadeMatch): boolean {
  const phase = m.football.restartRelease?.phase;
  return phase === 'goalKick' || phase === 'throwIn' || phase === 'corner';
}

/** The ball is on its way to a man on the back line of this side or just short of it, and there is room behind it. */
function behindLine(m: ArcadeMatch, side: Side): boolean {
  const target = m.actors.find((actor) => actor.player.id === m.intendedReceiverId);
  if (!target || target.side === side || target.player.positionGroup === 'DEF') return false;
  const direction = m.attackDirection(target.side);
  let first = -Infinity, second = -Infinity;
  for (const other of m.actors) {
    if (!other.active || other.side === target.side) continue;
    const depth = direction > 0 ? other.x : FIELD_LENGTH - other.x;
    if (depth > first) { second = first; first = depth; } else if (depth > second) second = depth;
  }
  return second - (direction > 0 ? target.x : FIELD_LENGTH - target.x) < T.trap.near && second < FIELD_LENGTH - T.trap.space;
}

/** The only one of his side out on the pitch, as in a drill: a ball kicked ahead would go to nobody, so he keeps it. */
function onHisOwn(m: ArcadeMatch, actor: ArcadeActor): boolean {
  return !m.actors.some((mate) => mate.active && mate.side === actor.side && mate !== actor && mate.player.positionGroup !== 'GK');
}

/** The team-mate whose pass gains most threat once the chance of losing the ball is counted, or null when nobody is a sound option. */
export function bestPassOption(m: ArcadeMatch, actor: ArcadeActor, direction: 1 | -1): { target: ArcadeActor; value: number } | null {
  const here = expectedThreat(actor.x, actor.y, direction);
  const ownDepth = direction > 0 ? actor.x : FIELD_LENGTH - actor.x, scale = FIELD_LENGTH / 105;
  const canRecycle = actor.player.positionGroup !== 'GK' && ownDepth < FIELD_LENGTH * 0.39 && m.closestOpponent(actor) < 4;
  const sight = T.ai.sight[m.aiLevel(actor.side)];
  const team = m.teamOf(actor.side), plan = styleOf(team), far = 36 + strengthsOf(actor.player, team).playmaker * T.star.sees;
  const breaking = plan.counter ? shapeContext(m, actor.side).breaking ?? 0 : 0;
  // In front of goal a side that keeps the ball looks for the chance like everybody else.
  const calm = clamp((FIELD_LENGTH * T.style.calmTo - ownDepth) / (FIELD_LENGTH * 0.15), 0, 1);
  let best: { target: ArcadeActor; value: number } | null = null;
  let backPass: { target: ArcadeActor; value: number } | null = null;
  for (const mate of m.actors) {
    if (!mate.active || mate.side !== actor.side || mate === actor || isDown(mate, m.tick)) continue;
    const keeper = mate.player.positionGroup === 'GK';
    if (keeper && (!canRecycle || (actor.x - mate.x) * direction < 3)) continue;
    const gap = distance(actor, mate);
    if (gap < 4 * scale || gap > far) continue;
    if (sight.lookSeconds > 0 && !hasSeen(m, actor, mate, sight.lookSeconds)) continue;
    const lane = m.passLanePressure(actor, mate);
    if (lane >= sight.laneLimit) continue;
    // The receiver is judged where he will be a moment later.
    const there = expectedThreat(clamp(mate.x + mate.vx * 0.6, 1, FIELD_LENGTH - 1), clamp(mate.y + mate.vy * 0.6, 1, FIELD_WIDTH - 1), direction);
    const receiverSpace = closestOpponentDistance(mate, m.actors);
    const completion = passCompletion(lane * sight.laneWeight, gap, receiverSpace);
    // A target who looks offside is still found now and then (attackers hover on the line), at a price.
    let value = actionValue(completion, (there - here) * (there > here ? sight.hope : 1), here) - (m.isOffside(mate, actor) ? T.ai.offsidePassCost : 0);
    // What this side likes to play, and the man they all look for. Nothing of it applies to two balanced sides but the last.
    const forward = (mate.x - actor.x) * direction;
    if (plan.length < 0) value += plan.length * calm * Math.max(0, gap - T.style.freeLength) * T.style.perMetre;
    else if (plan.length > 0) value += plan.length * clamp(forward, 0, 30) * T.style.perMetreForward;
    if (plan.patience && forward < 2 && receiverSpace > T.style.recycleRoom) value += plan.patience * calm * T.style.recycle;
    if (breaking) value += breaking * clamp(forward, 0, 30) * T.style.breakPerMetre;
    if (plan.wing && Math.abs(mate.y - FIELD_WIDTH / 2) > FIELD_WIDTH * 0.27 && ownDepth + forward > FIELD_LENGTH * 0.5) value += plan.wing * T.style.wingPass;
    value += strengthsOf(mate.player, team).star * T.star.wanted;
    if (keeper) {
      if (receiverSpace >= 6) backPass = { target: mate, value };
    } else if (!best || value > best.value) best = { target: mate, value };
  }
  return !best || (backPass && backPass.value > best.value + 0.006) ? backPass : best;
}

/** He sees who stands before him at once and has to look round for the others: how long that takes from the moment the ball is his depends on how far he has to turn. */
function hasSeen(m: ArcadeMatch, actor: ArcadeActor, mate: ArcadeActor, lookSeconds: number): boolean {
  const settled = m.football.settled;
  if (settled?.id !== actor.player.id) return true;
  const ahead = ((mate.x - actor.x) * actor.facingX + (mate.y - actor.y) * actor.facingY) / (distance(mate, actor) || 1);
  return (m.tick - (settled.gotTick ?? settled.sinceTick)) / 60 >= lookSeconds * clamp((0.7 - ahead) / 1.7, 0, 1);
}

/** A clearly better chance for a free team-mate turns a speculative shot into a cut-back. */
export function betterPlacedTeammate(m: ArcadeMatch, actor: ArcadeActor, ownValue: number, margin = 0.08): boolean {
  for (const mate of m.actors) {
    if (!mate.active || mate.side !== actor.side || mate === actor || mate.player.positionGroup === 'GK') continue;
    if (distance(mate, actor) > 22 || m.passLanePressure(actor, mate) > 0 || m.isOffside(mate, actor)) continue;
    if (m.shotValue(mate) > ownValue + margin) return true;
  }
  return false;
}
