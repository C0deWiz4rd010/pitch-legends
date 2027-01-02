import { clamp } from '../../util';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, GOAL_WIDTH, distance, len2 } from '../match-types';
import type { Player, PlayerPersonality } from '../../../models/player.model';
import type { ArcadeMatch } from '../../services/arcade-match';
import { shotLaneBlockers } from '../actions/shot';
import { chargeForPass } from '../actions/pass';
import { type Trick, trickScore } from '../actions/skill';
import { MATCH_TUNING as T } from '../tuning';
import { keeperIsAlone } from './keeper';
import { keeperAgainst, squareMate } from './keeper-duel';
import { NO_STRENGTHS, Strengths, strengthsOf } from './strengths';

/** How a player's character colours his attacking decisions. Neutral is 0 everywhere. */
export interface AttackStyle {
  /** Added to the shot threshold: below 0 shoots earlier, above 0 waits for a better chance. */
  shotBias: number;
  /** How much better a team-mate's chance must be before he lays it off instead of shooting. */
  unselfish: number;
  /** Multiplies the wish to take a defender on or try something cheeky. */
  flair: number;
  /** Multiplies the wish to play a give-and-go. */
  combine: number;
}

const STYLES: Record<PlayerPersonality, AttackStyle> = {
  professional: { shotBias: 0, unselfish: 0.08, flair: 0.8, combine: 1 },
  driven: { shotBias: -0.014, unselfish: 0.13, flair: 1, combine: 0.7 },
  flair: { shotBias: -0.004, unselfish: 0.09, flair: 1.7, combine: 0.9 },
  'team-player': { shotBias: 0.012, unselfish: 0.05, flair: 0.7, combine: 1.6 },
  volatile: { shotBias: -0.008, unselfish: 0.1, flair: 1.3, combine: 0.8 },
};

/** Character, and on top of it what he is good at: a finisher shoots sooner, a dribbler looks for his man. */
export function attackStyle(actor: ArcadeActor, strengths: Strengths = NO_STRENGTHS): AttackStyle {
  const style = STYLES[actor.player.personality] ?? STYLES.professional;
  if (!strengths.finisher && !strengths.dribbler) return style;
  return { ...style, shotBias: style.shotBias - strengths.finisher * T.star.shootsSooner, flair: style.flair * (1 + strengths.dribbler * T.star.flair) };
}

const PLAYER_STYLES = new WeakMap<Player, AttackStyle>();

/** The same for a player in a match, worked out once. */
export function styleOfPlayer(m: ArcadeMatch, actor: ArcadeActor): AttackStyle {
  let style = PLAYER_STYLES.get(actor.player);
  if (!style) PLAYER_STYLES.set(actor.player, style = attackStyle(actor, strengthsOf(actor.player, m.teamOf(actor.side))));
  return style;
}

export interface ShotPlan {
  /** Aim across the goal, -1 to 1 (the shot's own scale: ±1 is just inside a post). */
  aimY: number;
  power: number;
  kind: 'placed' | 'finesse' | 'chip' | 'power' | 'normal';
}

/**
 * How the AI takes its chance, from what it sees: where the keeper stands from the shooter's angle decides the corner
 * (the bigger gap between him and a post), how far he has come out allows a chip, a one-on-one is passed into the corner
 * low, a good striker curls it from the edge of the box and anything from distance is hit hard.
 */
export function planShot(m: ArcadeMatch, actor: ArcadeActor, goalDistance: number): ShotPlan {
  const direction = m.attackDirection(actor.side);
  const goalX = direction > 0 ? FIELD_LENGTH : 0, scale = FIELD_LENGTH / 105;
  const centre = FIELD_WIDTH / 2, half = GOAL_WIDTH / 2;
  const shooting = m.stat(actor, 'shooting');
  const keeper = m.actors.find((other) => other.active && other.side !== actor.side && other.player.positionGroup === 'GK');
  // The keeper as the shooter sees him: projected onto the goal line from the ball.
  let seenY = centre, keeperOut = 0;
  if (keeper) {
    keeperOut = Math.abs(goalX - keeper.x) / scale;
    const along = (keeper.x - actor.x) * direction;
    seenY = along > 0.5 ? actor.y + (keeper.y - actor.y) * (goalX - actor.x) / (keeper.x - actor.x) : keeper.y;
  }
  const reach = 0.9 + (keeper ? m.stat(keeper, 'goalkeeping') / 100 * 0.6 : 0);
  // Gaps between the keeper's reach and each post; the shot goes for the bigger one, a little inside the post.
  const low = centre - half, high = centre + half;
  const gapLow = clamp(seenY - reach - low, 0, GOAL_WIDTH), gapHigh = clamp(high - (seenY + reach), 0, GOAL_WIDTH);
  const nearLow = low + Math.min(gapLow, 2.2) * 0.42;
  const nearHigh = high - Math.min(gapHigh, 2.2) * 0.42;
  const lowScore = gapLow - shotLaneBlockers(m, actor, goalX, nearLow) * 1.35;
  const highScore = gapHigh - shotLaneBlockers(m, actor, goalX, nearHigh) * 1.35;
  // Whoever does not look up goes for the wrong corner now and then; everybody hits the one he goes for equally well.
  const seen = T.ai.seesCorner[m.aiLevel(actor.side)], looks = seen >= 1 || m.rng.bool(seen);
  const target = highScore >= lowScore === looks ? nearHigh : nearLow;
  const aimY = clamp((target - centre) / (GOAL_WIDTH * 0.43) + m.rng.float(-T.ai.aimNoise, T.ai.aimNoise), -1, 1);
  const style = styleOfPlayer(m, actor);
  const blockersClose = m.closestOpponent(actor) < 3;
  // In metres of a full pitch, so that a strike fits its distance in the cage too.
  goalDistance /= scale;
  if (keeperOut > 6 && goalDistance > keeperOut + 5 && goalDistance < 30 && shooting > 62 * (2 - style.flair) / 1.2) return { aimY: aimY * 0.6, power: 0.5, kind: 'chip' };
  if (goalDistance < 15 && !blockersClose) return { aimY, power: m.rng.float(0.55, 0.72), kind: 'placed' };
  if (goalDistance > 16 && goalDistance < 28 && shooting > 70) return { aimY, power: m.rng.float(0.58, 0.76), kind: 'finesse' };
  if (goalDistance > 24) return { aimY: aimY * 0.85, power: m.rng.float(0.82, 0.95), kind: 'power' };
  return { aimY, power: m.rng.float(0.55, 0.88), kind: 'normal' };
}

/**
 * On the run through on goal with nobody at his heels: whoever is better with the ball than with the strike, or cheeky, does not shoot from afar but runs at
 * the keeper until he has to show something. The others take the early shot. True as long as he goes on.
 */
export function takesKeeperOn(m: ArcadeMatch, actor: ArcadeActor, goalDistance: number): boolean {
  const k = T.oneOnOne.takeOn, keeper = m.actors.find((other) => other.active && other.side !== actor.side && other.player.positionGroup === 'GK');
  if (!keeper || len2(actor.vx, actor.vy) < k.running || goalDistance > k.from * FIELD_LENGTH / 105 || distance(keeper, actor) < k.until || !keeperIsAlone(m, keeper, actor, m.attackDirection(keeper.side))) return false;
  if (m.actors.some((other) => other.active && other.side !== actor.side && other !== keeper && distance(other, actor) < k.heels)) return false;
  return (m.stat(actor, 'dribbling') - m.stat(actor, 'shooting')) * k.perPoint + styleOfPlayer(m, actor).flair >= k.likes;
}

/**
 * The keeper shows what he will do: lift it over him as he goes down, lay it off to a free man, pull it past him or go round. Whether the carrier sees
 * it in time and finds an answer depends on the level and on him; otherwise he does what he would have done. True when he has done something about it.
 */
export function answerKeeper(m: ArcadeMatch, actor: ArcadeActor, goalDistance: number): boolean {
  const keeper = keeperAgainst(m, actor), duel = keeper?.keeper?.duel;
  if (!keeper || !duel || duel.kind === 'stay') return false;
  const mind = T.oneOnOne.answer[m.aiLevel(actor.side)], dribbling = m.stat(actor, 'dribbling'), shooting = m.stat(actor, 'shooting');
  if (!m.rng.bool(clamp(mind.finds + (Math.max(dribbling, shooting) - 72) * 0.008, 0.05, 0.95))) return false;
  const direction = m.attackDirection(actor.side), style = styleOfPlayer(m, actor), gap = distance(keeper, actor), mate = squareMate(m, actor);
  if (mate && m.rng.bool(clamp(0.55 + style.unselfish * -2 + 0.2, 0.2, 0.8))) {
    m.scheduleKick(actor, { type: 'pass', through: false, lob: false, power: chargeForPass('ground', distance(actor, mate)), aimX: mate.x - actor.x, aimY: mate.y - actor.y, forcedId: mate.player.id }, 'pass');
    return true;
  }
  const middle = Math.sign(FIELD_WIDTH / 2 - actor.y) || 1, side = Math.abs(actor.y - keeper.y) > 0.6 ? Math.sign(actor.y - keeper.y) : middle;
  const chips = duel.kind === 'smother' && gap > 1.8 && goalDistance > 5 ? shooting / 100 * style.flair : 0, cuts = actor.skillCooldown <= 0 && gap > 1.05 ? dribbling / 100 : 0;
  const rounds = m.stat(actor, 'pace') / 100 * 0.7, roll = m.rng.next() * (chips + cuts + rounds);
  if (roll < chips) m.scheduleKick(actor, { type: 'shoot', power: m.rng.float(0.15, 0.35), aimX: direction, aimY: m.rng.float(-0.5, 0.5), finesse: false, low: false, chip: true, driven: false }, 'chip-shot');
  else if (roll < chips + cuts) m.performSkill(actor, 0, side);
  else { actor.intentX = keeper.x + direction; actor.intentY = keeper.y + side * 3; }
  return true;
}

/**
 * Taking a defender on, read from the picture instead of a dice roll: one opponent in front within reach, nobody else
 * close, and room behind him. The move fits the duel: a quicker player knocks it past him, otherwise a roll to the side
 * with more space or a feint to wrong-foot him. Returns the stick direction for the move, or null.
 */
export function aiTakeOn(m: ArcadeMatch, actor: ArcadeActor, pressureDistance: number): { dx: number; dy: number; special?: boolean } | null {
  const dribbling = m.stat(actor, 'dribbling');
  if (actor.skillCooldown > 0 || dribbling < 60 || pressureDistance < 1.2 || pressureDistance > 3.4) return null;
  let opponent: ArcadeActor | undefined, second = Infinity;
  for (const other of m.actors) {
    if (!other.active || other.side === actor.side || other.player.positionGroup === 'GK') continue;
    const gap = distance(other, actor);
    if (!opponent || gap < distance(opponent, actor)) { if (opponent) second = Math.min(second, distance(opponent, actor)); opponent = other; }
    else second = Math.min(second, gap);
  }
  // The room a duel needs shrinks with the pitch.
  const scale = FIELD_LENGTH / 105;
  if (!opponent || second < 4.2 * scale) return null;
  const ahead = (opponent.x - actor.x) * actor.facingX + (opponent.y - actor.y) * actor.facingY;
  if (ahead <= 0) return null;
  // Room behind him in the direction of play.
  const direction = m.attackDirection(actor.side);
  const behindX = opponent.x + direction * 7 * scale, behindY = opponent.y;
  for (const other of m.actors) {
    if (other.active && other !== opponent && other.side !== actor.side && distance(other, { x: behindX, y: behindY }) < 4.5 * scale) return null;
  }
  const level = m.aiLevel(actor.side);
  const edge = (dribbling - m.stat(opponent, 'defending')) / 100;
  const chance = clamp((0.1 + edge * 0.6) * styleOfPlayer(m, actor).flair * (level === 'hard' ? 1.5 : level === 'easy' ? 0.5 : 1), 0, 0.45);
  if (!m.rng.bool(chance)) return null;
  const lateral = actor.facingX * (opponent.y - actor.y) - actor.facingY * (opponent.x - actor.x);
  const away = lateral > 0 ? -1 : 1;
  // A real dribbler reads how the man stands and picks the move that hurts him.
  if (dribbling >= 72) {
    const gap = distance(opponent, actor), sideways = { dx: -actor.facingY * away, dy: actor.facingX * away };
    const options: [Trick, { dx: number; dy: number; special?: boolean }][] = [
      ['step-over', { dx: 0, dy: 0, special: true }], ['ball-roll', sideways], ['knock-on', { dx: actor.facingX, dy: actor.facingY }],
      ...(gap < 2.3 ? [['roulette', { ...sideways, special: true }], ['nutmeg', { dx: actor.facingX, dy: actor.facingY, special: true }]] as [Trick, { dx: number; dy: number; special: boolean }][] : []),
    ];
    const best = options.map(([trick, stick]) => ({ stick, score: trickScore(m, trick, actor, opponent!), wish: m.rng.float(0, 0.14 * styleOfPlayer(m, actor).flair) }))
      .sort((a, b) => b.score + b.wish - a.score - a.wish)[0];
    return best.score >= T.trick.beats ? best.stick : null;
  }
  // Quicker and with a run behind him: push it past. Square-on: a feint. Otherwise a roll to the open side.
  if (m.stat(actor, 'pace') > m.stat(opponent, 'pace') + 6) return { dx: actor.facingX, dy: actor.facingY };
  if (Math.abs(lateral) < 0.35) return { dx: 0, dy: 0 };
  return { dx: -actor.facingY * away, dy: actor.facingX * away };
}

/**
 * A give-and-go is worth it when the receiver is tightly marked (he cannot turn, so he lays it back) and there is room
 * to run into ahead of the passer.
 */
export function wantsOneTwo(m: ArcadeMatch, actor: ArcadeActor, receiver: ArcadeActor, receiverPressure: number): boolean {
  if (actor.stamina < 40 || receiverPressure > 3.6) return false;
  const direction = m.attackDirection(actor.side);
  // The room it needs shrinks with the pitch.
  const scale = FIELD_LENGTH / 105, spaceX = actor.x + direction * 10 * scale, spaceY = actor.y;
  for (const other of m.actors) {
    if (other.active && other.side !== actor.side && distance(other, { x: spaceX, y: spaceY }) < 5 * scale) return false;
  }
  const level = m.aiLevel(actor.side);
  return m.rng.bool(clamp(0.35 * styleOfPlayer(m, actor).combine * (level === 'hard' ? 1.3 : level === 'easy' ? 0.5 : 1), 0, 0.7)) && distance(actor, receiver) < 22 * scale;
}
