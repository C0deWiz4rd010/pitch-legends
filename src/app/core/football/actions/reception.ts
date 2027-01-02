import { MatchCommand } from '../../../models/match.model';
import { hash32 } from '../../visual-identity';
import { playerName } from '../../ratings';
import { clamp } from '../../util';
import { ACTION_CONTACT_TICKS, isDown } from '../action-timing';
import { turnTowards } from '../movement';
import { ArcadeActor, distance, len2 } from '../match-types';
import { passLanePressure } from '../pitch-analysis';
import { HK } from '../../rpg/effects';
import { partnerBonus } from '../../rpg/partners';
import { ARCADE_MATCH_TUNING, MATCH_TUNING as T } from '../tuning';
import type { ArcadeMatch } from '../../services/arcade-match';
import { firstTimeError } from '../strike';
import { passFor } from './kick';
import { controlFoot } from './skill';
import { blocksRelease } from './release';

export function tieOrder(m: ArcadeMatch, actor: ArcadeActor): number {
  return hash32(`${m.tick}|${actor.player.id}`);
}

/**
 * A pass a man of the other side can only cut out: it still runs as it was played. Once anybody else has touched it, once it hardly rolls or is
 * seconds old it is a free ball like any other. Otherwise whoever has tried once would stand beside it and might never take it.
 */
function passInFlight(m: ArcadeMatch, speed: number): boolean {
  const pass = m.lastPasser;
  return !!pass && !pass.received && m.ball.lastTouchPlayerId === pass.id && speed >= T.reception.freeBelow && m.elapsed - pass.at <= T.reception.passSeconds;
}

function deflectedJustNow(m: ArcadeMatch, actor: ArcadeActor): boolean {
  return !!m.lastPasser && !m.lastPasser.received && m.ball.lastTouchPlayerId === actor.player.id && m.ball.controlledTouch < T.reception.recoverSeconds;
}

/** A ball at `from` that moves away from this man. */
function isPast(actor: ArcadeActor, from: { x: number; y: number }, ball: { vx: number; vy: number }): boolean {
  return (from.x - actor.x) * ball.vx + (from.y - actor.y) * ball.vy > 0;
}

export function tryBallControl(m: ArcadeMatch, input: MatchCommand, groundPassFrom?: { x: number; y: number }): void {
  if (m.ball.z > 1.4) { m.tryHeader(); return; }
  const speed = len2(m.ball.vx, m.ball.vy);
  let candidate: ArcadeActor | undefined;
  let candidateScore = Number.POSITIVE_INFINITY;
  let candidateIntercepts = false;
  let contactX = m.ball.x, contactY = m.ball.y;
  const stepX = groundPassFrom ? m.ball.x - groundPassFrom.x : 0;
  const stepY = groundPassFrom ? m.ball.y - groundPassFrom.y : 0;
  const stepLengthSquared = stepX * stepX + stepY * stepY;
  const striker = m.football.pendingKick?.actorId, inFlight = passInFlight(m, speed);
  for (const actor of m.actors) {
    if (!actor.active || isDown(actor, m.tick) || (m.football.beatenUntil?.[actor.player.id] ?? 0) > m.tick || (m.ball.controlledTouch < 0.14 && actor.player.id === m.ball.lastTouchPlayerId)) continue;
    // A player who has committed to a strike at this ball (volley, side volley, scissor kick, diving header) hits it; he does not kill it first.
    if (striker === actor.player.id) continue;
    if (blocksRelease(m, actor)) continue;
    // A keeper meets a shot with his hands or his body (`handlePostsAndKeeper`), and on the ground he plays nothing with his feet.
    if (actor.player.positionGroup === 'GK' && (actor.keeper?.dive || (m.activeShot && m.activeShot.side !== actor.side))) continue;
    if (Math.abs(actor.x - m.ball.x) > 1.05 + Math.abs(stepX) || Math.abs(actor.y - m.ball.y) > 1.05 + Math.abs(stepY)) continue;
    const intended = actor.player.id === m.intendedReceiverId;
    const interceptsFlight = inFlight && !intended && actor.side !== m.lastPasser!.side;
    // One try at a pass on its way; whoever only got a toe to it has to find his feet before he may have the free ball.
    if (m.football.interceptTried?.includes(actor.player.id) && (interceptsFlight || deflectedJustNow(m, actor))) continue;
    // In the cage somebody stands beside every pass. Once the ball is past a man he does not cut it out any more, he has to run after it.
    if (interceptsFlight && m.config.smallSided && isPast(actor, groundPassFrom ?? m.ball, m.ball)) continue;
    // A stretching defender covers less ground when the ball comes from behind or arrives at pace.
    const controlRadius = interceptsFlight ? interceptionReach(m, actor, speed)
      : m.ball.z > 0.75 ? 0.7 : intended ? 1.05 : 0.95;
    // Chest and thigh control up to 1.4 m; very hard balls at that height cannot be killed.
    if (m.ball.z > 0.75 && speed > 17) continue;
    let x = m.ball.x, y = m.ball.y;
    let controlDistance = distance(actor, m.ball);
    if (controlDistance >= controlRadius && groundPassFrom && stepLengthSquared > 0) {
      // A pass can graze the control circle between two ticks even when both sampled positions are outside.
      const at = clamp(((actor.x - groundPassFrom.x) * stepX + (actor.y - groundPassFrom.y) * stepY) / stepLengthSquared, 0, 1);
      x = groundPassFrom.x + at * stepX;
      y = groundPassFrom.y + at * stepY;
      controlDistance = len2(actor.x - x, actor.y - y);
    }
    if (controlDistance >= controlRadius) continue;
    const score = controlDistance - (intended ? ARCADE_MATCH_TUNING.intendedReceiverControlBias : 0);
    // Equal distances are settled by a fixed pseudo-random order, not by the order of the player list.
    if (score < candidateScore - 1e-9 || (candidate && Math.abs(score - candidateScore) <= 1e-9 && m.tieOrder(actor) < m.tieOrder(candidate))) {
      candidate = actor;
      candidateScore = score;
      candidateIntercepts = interceptsFlight;
      contactX = x; contactY = y;
    }
  }
  if (!candidate) return;
  if (!m.legalRestartTouch(candidate)) return;
  if (candidateIntercepts) (m.football.interceptTried ??= []).push(candidate.player.id);
  if (m.pendingOffsideTargetId === candidate.player.id || m.football.offsideCandidates.includes(candidate.player.id)) {
    m.stats(candidate.side).offsides++;
    m.events.push({ minute: m.footballMinute, type: 'foul', side: candidate.side, playerId: candidate.player.id, messageKey: 'match.offside', params: { player: playerName(candidate.player) } });
    m.pendingOffsideTargetId = null;
    m.setRestart('freeKick', m.opposite(candidate.side), candidate.x, candidate.y, true);
    return;
  }
  // A hard shot is not brought under control on its way: it meets his body or his leg (`blockShot`), or it goes past him.
  if (m.activeShot && m.activeShot.side !== candidate.side && candidate.player.positionGroup !== 'GK' && speed > T.reception.blockSpeed) return;
  m.ball.x = contactX;
  m.ball.y = contactY;
  const aerialPenalty = m.ball.z > 0.75 ? 10 + speed * 0.5 : 0;
  const fromPartner = m.lastPasser && !m.lastPasser.received && m.lastPasser.side === candidate.side ? m.actors.find((other) => other.player.id === m.lastPasser!.id) : undefined;
  const partnerTouch = fromPartner ? partnerBonus(m.partnerStrength(fromPartner, candidate)).firstTouchAdd : 0;
  const controlled = m.isHumanControlled(candidate);
  const pressure = clamp((4 - m.closestOpponent(candidate)) / 3, 0, 1);
  const incomingFacing = speed > 1 ? -(m.ball.vx * candidate.facingX + m.ball.vy * candidate.facingY) / speed : 0;
  const body = incomingFacing * (incomingFacing >= 0 ? T.reception.facing : T.reception.turned);
  const firstTouch = m.hook(candidate, HK.firstTouch, m.stat(candidate,'dribbling') + candidate.stamina * 0.25 - speed * 1.4 - aerialPenalty + partnerTouch + body - pressure * T.reception.pressed);
  const weatherPenalty = m.config.weather === 'rain' ? 8 : m.config.weather === 'storm' ? 11 : m.config.weather === 'snow' ? 9 : 0;
  // The same for all 22, an opponent close by and a body turned the wrong way included. The help only adds to it, and only for the man the player steers.
  // A pass played by hand names nobody: it is meant for whoever of his side gets to it.
  const expected = m.intendedReceiverId ? candidate.player.id === m.intendedReceiverId : inFlight && candidate.side === m.lastPasser!.side;
  const ease = T.reception.ease + (expected ? T.reception.expected : 0) + (controlled ? T.reception.help[m.config.assist] : 0);
  // Nobody loses a ball that hardly rolls.
  const gentle = Math.max(0, T.reception.gentleSpeed - speed) * T.reception.gentleBonus;
  const homeTouch = candidate.side === 'home' ? ARCADE_MATCH_TUNING.homeComposure * T.reception.homeTouch : 0;
  // One continuous quality instead of hit or miss: pace, height, angle, pressure and technique decide how far the ball gets away.
  const quality = clamp((firstTouch + ease + homeTouch + gentle - weatherPenalty) / 100 + m.rng.normal(0, T.reception.spread), 0, 1);
  const slack = clamp((T.reception.cleanAt - quality) / (T.reception.cleanAt - T.reception.looseBelow), 0, 1);
  if (quality >= T.reception.looseBelow) {
    const queued = m.football.queuedAction;
    const canUseQueue = queued && queued.expiresTick >= m.tick && candidate.side === m.controlledSide
      && (!queued.receiverId || candidate.player.id === queued.receiverId)
      && (m.config.autoSwitch !== 'manual' || candidate.player.id === m.selectedPlayerId);
    const aimLength = canUseQueue && queued.kind !== 'shoot' ? len2(queued.aimX, queued.aimY) : 0;
    const redirect = canUseQueue && aimLength > 0 && speed > 0 ? (m.ball.vx * queued.aimX + m.ball.vy * queued.aimY) / (speed * aimLength) : 0;
    const oneTouch = controlled && canUseQueue && queued.kind !== 'shoot' && m.ball.z <= T.reception.directHeight
      && firstTouch - weatherPenalty >= 37 && speed <= 19 - (1 - redirect) * 2.5 - pressure * 3 && !m.football.pendingKick;
    const foot = controlled ? controlFoot(m, candidate) : 'right';
    m.ball.ownerId = candidate.player.id;
    if (controlled && !oneTouch) cushion(m, candidate, input, foot, speed, slack, pressure, !!canUseQueue);
    else if (!controlled) {
      // What the foot does not take out of the ball carries it on, and the next touch comes later.
      const carry = slack * T.reception.runaway / 0.35 / Math.max(1, speed);
      const back = Math.min(0, m.ball.vx * candidate.facingX + m.ball.vy * candidate.facingY) * 2;
      m.ball.vx = candidate.vx + (m.ball.vx - candidate.facingX * back) * carry;
      m.ball.vy = candidate.vy + (m.ball.vy - candidate.facingY * back) * carry;
      m.ball.vz = -0.5;
      m.ball.controlledTouch = 0.18 * (1 - slack);
    }
    m.ball.lastTouch = candidate.side;
    m.ball.lastTouchPlayerId = candidate.player.id;
    if (m.lastPasser && !m.lastPasser.received && m.elapsed - m.lastPasser.at <= T.reception.passSeconds) {
      if (candidate.side === m.lastPasser.side && candidate.player.id !== m.lastPasser.id) {
        m.lastPasser.received = true;
        m.passCompletions[candidate.side]++;
        m.stats(candidate.side).passesCompleted++;
        m.recordProgressivePass(candidate);
        m.addFocus(candidate.side, 0.5);
        m.ratings[m.lastPasser.id] = clamp((m.ratings[m.lastPasser.id] ?? 6.5) + 0.025, 1, 10);
      } else if (candidate.side !== m.lastPasser.side) {
        m.adjustRating(m.lastPasser.id, -0.04);
        m.lastPasser = null;
        m.stats(candidate.side).interceptions++;
        m.recordInterception(candidate);
        m.addFocus(candidate.side, 3);
      }
    }
    m.pendingOffsideTargetId = null;
    m.football.offsideCandidates = [];
    m.intendedReceiverId = null;
    m.activeShot = null;
    if (!m.isHumanControlled(candidate)) {
      const settle = slack * 0.22 + 0.08 + (100 - m.stat(candidate,'dribbling')) * 0.0012;
      candidate.decisionCooldown = Math.max(candidate.decisionCooldown, settle);
    }
    if (candidate.side === m.controlledSide && m.config.controllerMode==='human') candidate.decisionCooldown=Math.max(candidate.decisionCooldown,.30);
    if (queued?.receiverId || canUseQueue) m.football.queuedAction = null;
    if (oneTouch) {
      // The first contact is the kick. Start the existing pass pose at its contact phase.
      const { kick, state } = passFor(m, candidate, queued);
      m.setAction(candidate, state, true);
      candidate.actionStartedTick -= ACTION_CONTACT_TICKS[state] ?? 0;
      const accuracy = firstTimeError(speed, m.stat(candidate, 'passing'), queued.madeTick === undefined ? undefined : m.tick - queued.madeTick);
      m.performKick(candidate, { ...kick, accuracy, actorId: candidate.player.id, startTick: m.tick, contactTick: m.tick });
      if (candidate.contact) { candidate.contact.foot = foot; candidate.contact.directPass = true; }
    } else if (canUseQueue) {
      if (controlled && queued.kind === 'pass' && !queued.sharp && m.ball.z > T.reception.directHeight) {
        m.football.queuedAction = { ...queued, receiverId: candidate.player.id, expiresTick: m.tick + T.reception.cushionBufferTicks };
      } else m.executeFootballAction(candidate, queued);
    }
    const giveAndGo = m.football.oneTwoReturn;
    if (giveAndGo && giveAndGo.receiverId === candidate.player.id && !m.isHumanControlled(candidate)) {
      // The AI give-and-go: the receiver plays the ball straight back into the run of the passer.
      m.football.oneTwoReturn = null;
      const runner = m.tick <= giveAndGo.untilTick ? m.actors.find((other) => other.active && other.side === candidate.side && other.player.id === giveAndGo.runnerId) : undefined;
      if (runner && !m.football.pendingKick && m.passLanePressure(candidate, runner) === 0) {
        m.scheduleKick(candidate, { type: 'pass', through: true, power: 0.55, aimX: runner.x - candidate.x, aimY: runner.y - candidate.y, forcedId: runner.player.id }, 'through-pass');
      }
    }
  } else {
    m.football.queuedAction = null;
    m.ball.lastTouchPlayerId = candidate.player.id;
    m.ball.lastTouch = candidate.side;
    m.ball.controlledTouch = 0;
    // The worse the touch, the more of its pace the ball keeps and the further it springs to the side.
    const miss = clamp((T.reception.looseBelow - quality) / T.reception.looseBelow, 0, 1);
    const heavyKick = m.rng.float(-1, 1) * (1.6 + miss * 3.4), kept = 0.34 + miss * 0.45;
    const heavySpeed = len2(m.ball.vx, m.ball.vy);
    const sideX = heavySpeed > 0.1 ? -m.ball.vy / heavySpeed : 0, sideY = heavySpeed > 0.1 ? m.ball.vx / heavySpeed : 1;
    m.ball.vx = m.ball.vx * kept + sideX * heavyKick;
    m.ball.vy = m.ball.vy * kept + sideY * heavyKick;
    m.setAction(candidate, 'heavy-touch');
  }
}

function interceptionReach(m: ArcadeMatch, actor: ArcadeActor, speed: number): number {
  const ball = m.ball;
  const facingBall = speed > 0.1 ? -(actor.facingX * ball.vx + actor.facingY * ball.vy) / speed : 0;
  const reach = clamp(0.78 + facingBall * 0.14 + (m.stat(actor, 'defending') - 70) * 0.004 + (actor.action === 'jockey' ? T.jockey.lane : 0)
    - Math.max(0, speed - 10) * 0.012, 0.48, 1.05);
  return reach * (ball.z > 0.75 ? 0.72 : 1);
}

function cushion(m: ArcadeMatch, actor: ArcadeActor, input: MatchCommand, foot: 'left' | 'right', speed: number, slack: number, pressure: number, queued: boolean): void {
  const ball = m.ball;
  const stick = len2(input.moveX, input.moveY);
  const running = len2(actor.vx, actor.vy);
  const nx = stick > 0.3 ? input.moveX * m.currentAttackDirection / stick : running > 0.6 ? actor.vx / running : actor.facingX;
  const ny = stick > 0.3 ? input.moveY / stick : running > 0.6 ? actor.vy / running : actor.facingY;
  const kind = ball.z >= 0.98 ? 'chest' : ball.z > 0.62 ? 'thigh' : 'foot';
  const along = ball.vx * nx + ball.vy * ny;
  const runOn = kind === 'foot' && input.sprint && stick > 0.3 && !queued && speed > 4 && along > speed * 0.35 && pressure < 0.6;
  const lead = (runOn ? 0.95 : 0.36 + Math.min(running, 6) * 0.045) + slack * T.reception.runaway * (kind === 'foot' ? 0.9 : 0.4);
  const settle = kind === 'foot' ? 0.21 : 0.32;
  const dx = actor.x + nx * lead - ball.x, dy = actor.y + ny * lead - ball.y;
  const limit = Math.min(1, (kind === 'foot' ? 4.4 : 2.9) * settle / (len2(dx, dy) || 1));
  // A touch that is not clean gets away: ahead of him, and on along the ball's own way.
  const keep = slack * (runOn ? 0.16 : 0.12);
  // Met from the front it springs back off the foot, met on the run it goes through.
  const back = Math.min(0, along) * 2;
  ball.vx = actor.vx + dx * limit / settle + (ball.vx - nx * back) * keep;
  ball.vy = actor.vy + dy * limit / settle + (ball.vy - ny * back) * keep;
  ball.vz = kind === 'chest' ? -2.4 : kind === 'thigh' ? -1.8 : -0.35;
  // He has to run after it before he can touch it again.
  ball.controlledTouch = -slack * 0.16;
  if (stick > 0.3) {
    const turned = turnTowards(actor.facingX, actor.facingY, nx, ny, 1.1);
    actor.facingX = turned.x;
    actor.facingY = turned.y;
  }
  m.setAction(actor, 'receive', true);
  actor.contact = { tick: m.tick, x: ball.x, y: ball.y, z: ball.z, kind, foot, dribble: true };
}
