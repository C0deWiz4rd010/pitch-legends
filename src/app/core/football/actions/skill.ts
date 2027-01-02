import { clamp } from '../../util';
import { ArcadeActor, distance, len2 } from '../match-types';
import { canUse } from '../../rpg/stat-block';
import type { ArcadeMatch } from '../../services/arcade-match';
import { MATCH_TUNING as T } from '../tuning';
import { aiTakeOn } from '../ai/attack';
import { foolKeeper, keeperAgainst } from '../ai/keeper-duel';

export type Trick = 'body-feint' | 'ball-roll' | 'drag-back' | 'knock-on' | 'step-over' | 'roulette' | 'nutmeg' | 'flick-up';

/** What the defender is doing as the move starts: that decides which move beats him. */
export type Stance = 'rushing' | 'set' | 'waiting' | 'committed' | 'turned';

/**
 * How well a move fits a defender's stance: every trick has something it beats and something that beats it. Rushing in is punished
 * by moving the ball away, standing square by going past or through, a leg already on its way by lifting the ball over it. Waiting
 * (jockeying) is the answer to every feint, but open to the ball through the legs.
 */
const FIT: Record<Trick, Record<Stance, number>> = {
  'body-feint': { rushing: 0.08, set: 0.1, waiting: -0.2, committed: 0.05, turned: 0.1 },
  'step-over': { rushing: 0.18, set: 0.04, waiting: -0.16, committed: -0.05, turned: 0.05 },
  'ball-roll': { rushing: 0.04, set: 0.08, waiting: -0.1, committed: 0.2, turned: 0.1 },
  'drag-back': { rushing: 0.22, set: -0.12, waiting: -0.15, committed: 0.22, turned: 0 },
  'knock-on': { rushing: 0.16, set: 0.06, waiting: -0.06, committed: 0.1, turned: 0.05 },
  roulette: { rushing: 0.14, set: 0.02, waiting: -0.16, committed: 0.16, turned: 0 },
  nutmeg: { rushing: -0.22, set: 0.14, waiting: 0.16, committed: -0.15, turned: -0.2 },
  'flick-up': { rushing: 0.02, set: -0.14, waiting: -0.18, committed: 0.26, turned: 0 },
};

export function stanceOf(m: ArcadeMatch, defender: ArcadeActor, carrier: ArcadeActor): Stance {
  if (defender.action === 'slide' || defender.action === 'standing-tackle' || m.football.pendingTackles?.some((tackle) => tackle.actorId === defender.player.id)) return 'committed';
  const dx = carrier.x - defender.x, dy = carrier.y - defender.y, gap = len2(dx, dy) || 1;
  if ((defender.facingX * dx + defender.facingY * dy) / gap < -0.2) return 'turned';
  if (defender.action === 'jockey') return 'waiting';
  return (defender.vx * dx + defender.vy * dy) / gap > 2.4 ? 'rushing' : 'set';
}

/** The move for a stick direction relative to the body: the plain set, or with the modifier held the special one. */
export function trickFor(actor: ArcadeActor, dx: number, dy: number, special: boolean): Trick {
  const magnitude = len2(dx, dy);
  if (magnitude <= 0.25) return special ? 'step-over' : 'body-feint';
  const forward = (dx * actor.facingX + dy * actor.facingY) / magnitude;
  const side = (actor.facingX * dy - actor.facingY * dx) / magnitude;
  if (Math.abs(side) > 0.6) return special ? 'roulette' : 'ball-roll';
  if (forward < -0.5) return special ? 'flick-up' : 'drag-back';
  return special ? 'nutmeg' : 'knock-on';
}

/**
 * How a move does against one defender. No dice: dribbling against defending, the stance the move has to fit, his distance, and
 * what he has learned from seeing the same move before. From `T.trick.beats` on he is beaten.
 */
export function trickScore(m: ArcadeMatch, move: Trick, actor: ArcadeActor, defender: ArcadeActor): number {
  const quality = m.stat(actor, 'dribbling') / 100 * (actor.stamina > 20 ? 1 : 0.7);
  const gap = distance(defender, actor);
  let score = 0.62 + quality * 0.38 - m.stat(defender, 'defending') / 100 * 0.4 + FIT[move][stanceOf(m, defender, actor)];
  // The step-over talent: a rehearsed move that wrong-foots a little more often.
  if (canUse(m.statsOf(actor), 'step-over')) score += move === 'step-over' ? 0.12 : 0.04;
  if (move === 'knock-on') score += (m.stat(actor, 'pace') - m.stat(defender, 'pace')) / 220;
  // Turning around a man works at his chest, through his legs only right in front of him; a feint needs him to see it.
  if (move === 'roulette') score += gap < 1.6 ? 0.08 : -(gap - 1.6) * 0.12;
  if (move === 'nutmeg') {
    const ahead = ((defender.x - actor.x) * actor.facingX + (defender.y - actor.y) * actor.facingY) / (gap || 1);
    score -= (ahead < 0.88 ? 0.25 : 0) + Math.max(0, gap - 1.8) * 0.25;
  }
  const seen = m.football.tricksSeen?.[defender.player.id]?.[move] ?? 0;
  return score - Math.min(T.trick.learnedMost, seen * T.trick.learned);
}

/**
 * Direction relative to the carrier picks the move: none = body feint, sideways = ball roll, back = drag back, forward = knock-on;
 * with the modifier step-over, roulette, flick over the defender and nutmeg. Timing and the defender's stance decide the outcome:
 * too close (under 1.05 m) loses the ball unless the move is made for it, further away than 3.6 m is a free move.
 */
export function performSkill(m: ArcadeMatch, actor: ArcadeActor, dx: number, dy: number, special = false): void {
  if (actor.skillCooldown > 0 || m.ball.ownerId !== actor.player.id) return;
  actor.skillCooldown = 0.75;
  const opponentGap = m.closestOpponent(actor);
  const move = trickFor(actor, dx, dy, special);
  // Judged before anything moves: a leg already on its way is what several moves are made for.
  const engaged = opponentGap <= 3.6 ? m.actors.filter((other) => other.active && other.side !== actor.side && other.player.positionGroup !== 'GK' && distance(other, actor) <= 3.6)
    .map((opponent) => ({ opponent, gap: distance(opponent, actor), score: trickScore(m, move, actor, opponent) })) : [];
  // Moving the ball inside the wind-up of a tackle beats that tackle; without one, a defender this close simply takes it.
  const evaded = evadeTackles(m, move === 'step-over' || move === 'body-feint');
  const keeper = keeperAgainst(m, actor);
  if (keeper) foolKeeper(m, keeper, actor, move);
  if (!evaded && opponentGap < 1.05 && move !== 'roulette' && move !== 'nutmeg') { failSkill(m, actor, 4); return; }

  const magnitude = len2(dx, dy);
  const side = magnitude > 0.25 ? (actor.facingX * dy - actor.facingY * dx) / magnitude : 0;
  const sideX = -actor.facingY * Math.sign(side || 1), sideY = actor.facingX * Math.sign(side || 1);
  // A skill changes momentum; displacement still goes through the fixed-step integrator.
  if (move === 'ball-roll' || move === 'drag-back') {
    const skillX = move === 'ball-roll' ? sideX : -actor.facingX, skillY = move === 'ball-roll' ? sideY : -actor.facingY;
    actor.vx = actor.vx * 0.45 + skillX * 2.7;
    actor.vy = actor.vy * 0.45 + skillY * 2.7;
    m.ball.vx = actor.vx + skillX * 1.3;
    m.ball.vy = actor.vy + skillY * 1.3;
  } else if (move === 'knock-on') {
    const burst = 5.5 + m.stat(actor, 'pace') / 40;
    m.ball.vx = actor.vx + actor.facingX * burst;
    m.ball.vy = actor.vy + actor.facingY * burst;
  } else if (move === 'roulette') {
    // Round the man with the back to him: forwards and to the chosen side, the ball under the sole.
    actor.vx = actor.vx * 0.55 + sideX * 2.3 + actor.facingX * 1.4;
    actor.vy = actor.vy * 0.55 + sideY * 2.3 + actor.facingY * 1.4;
    m.ball.vx = actor.vx + sideX * 0.6;
    m.ball.vy = actor.vy + sideY * 0.6;
  } else if (move === 'body-feint' || move === 'step-over') {
    const keep = move === 'step-over' ? 0.8 : 0.6;
    actor.vx *= keep; actor.vy *= keep;
  }
  m.ball.controlledTouch = 0;
  m.setAction(actor, move, true);
  // Seen from outside: the side he goes to.
  if (move === 'roulette' || move === 'step-over') actor.actionTarget = { x: actor.x + sideX, y: actor.y + sideY, z: 0 };
  if (engaged.length) actor.stamina = clamp(actor.stamina - 0.5, 0, 100);

  const quality = m.stat(actor, 'dribbling') / 100 * (actor.stamina > 20 ? 1 : 0.7);
  const through = move === 'nutmeg' || move === 'flick-up';
  let beaten = false;
  let read: ArcadeActor | undefined;
  for (const { opponent, gap, score } of engaged) {
    const seen = ((m.football.tricksSeen ??= {})[opponent.player.id] ??= {});
    seen[move] = (seen[move] ?? 0) + 1;
    // He has already gone in: his weight is on the wrong foot, there is nothing left to read.
    const late = m.football.pendingTackles?.some((tackle) => tackle.evaded && tackle.actorId === opponent.player.id);
    if (!late && score < T.trick.beats) {
      if (gap <= 1.8) read = opponent;
      continue;
    }
    beaten = true;
    opponent.tackleCooldown = Math.max(opponent.tackleCooldown, 0.2 + quality * 0.35);
    if (late) continue;
    opponent.vx *= 0.5; opponent.vy *= 0.5;
    if (!m.isHumanControlled(opponent)) opponent.decisionCooldown += 0.15 + quality * 0.25;
  }
  // The defender next to the carrier read the move: the touch goes wrong.
  if (read) { failSkill(m, actor, 3); return; }
  if (through) playPast(m, actor, move, engaged.filter((entry) => entry.gap < 2.6 && entry.score >= T.trick.beats).map((entry) => entry.opponent));
  if (beaten && m.anySignatureEvents) m.fireSignature('skillWon', actor, null);
}

/** The ball goes through the legs or over the head of the men in front, and he runs round them to fetch it. */
function playPast(m: ArcadeMatch, actor: ArcadeActor, move: Trick, victims: ArcadeActor[]): void {
  const until = (m.football.beatenUntil ??= {});
  for (const victim of victims) until[victim.player.id] = m.tick + T.trick.beatenTicks;
  const gap = victims.length ? Math.min(...victims.map((victim) => distance(victim, actor))) : 1.2;
  const run = Math.max(0, actor.vx * actor.facingX + actor.vy * actor.facingY);
  if (move === 'nutmeg') {
    const speed = 5.2 + gap * 0.8 + run * 0.35;
    m.releaseBall(actor, actor.facingX * speed, actor.facingY * speed, 0, 0, 0, 0);
  } else {
    // High enough for a tall man, and down again two metres behind him.
    const speed = Math.min(3.9, (gap + 2.4) / 1.15);
    m.releaseBall(actor, actor.facingX * speed, actor.facingY * speed, 6, 0, 0, 0);
  }
  // He knows where it goes and is off after it.
  m.intendedReceiverId = actor.player.id;
  m.setAction(actor, move, true);
}

function failSkill(m: ArcadeMatch, actor: ArcadeActor, speed: number): void {
  m.releaseBall(actor, actor.facingX * speed + m.rng.float(-2, 2), actor.facingY * speed + m.rng.float(-2, 2), 0.45, 0, 0, 0);
  m.setAction(actor, 'skill-failed');
}

/**
 * A skill or feint of the carrier while a foot is on its way to the ball: that tackle goes into thin air. A feint that leaves the ball
 * where it is only fools a standing leg, not a man sliding in. True if a tackle was evaded.
 */
export function evadeTackles(m: ArcadeMatch, ballStays = false): boolean {
  let any = false;
  for (const tackle of m.football.pendingTackles ?? []) if (!tackle.evaded && !(ballStays && tackle.sliding)) any = tackle.evaded = true;
  return any;
}

/** Good dribblers take a defender on when one closes down from the front. */
export function tryAiSkill(m: ArcadeMatch, actor: ArcadeActor, pressureDistance: number): boolean {
  const move = aiTakeOn(m, actor, pressureDistance);
  if (!move) return false;
  m.performSkill(actor, move.dx, move.dy, move.special);
  return true;
}

/** Dribbling alternates feet like running does: the strong foot takes two touches in three, a two-footed player alternates. */
export function dribbleFoot(m: ArcadeMatch, actor: ArcadeActor): 'left' | 'right' {
  const touch = Math.floor(m.tick / 11) % 3;
  if (actor.player.foot === 'Both') return touch % 2 ? 'left' : 'right';
  const strong = actor.player.foot === 'Left' ? 'left' : 'right';
  return touch === 2 ? (strong === 'left' ? 'right' : 'left') : strong;
}

/** The near foot takes a ball to either side; a central ball uses the normal foot preference. */
export function controlFoot(m: ArcadeMatch, actor: ArcadeActor): 'left' | 'right' {
  const side = actor.facingX * (m.ball.y - actor.y) - actor.facingY * (m.ball.x - actor.x);
  return Math.abs(side) > 0.14 ? side > 0 ? 'right' : 'left' : dribbleFoot(m, actor);
}
