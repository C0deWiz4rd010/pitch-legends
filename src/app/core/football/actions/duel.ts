import { clamp, power } from '../../util';
import { ArcadeActor, distance, len2 } from '../match-types';
import { isDown } from '../action-timing';
import { MATCH_TUNING as T } from '../tuning';
import { controlFoot } from './skill';
import type { ArcadeMatch } from '../../services/arcade-match';

/**
 * How well a player keeps his feet, 0 to 1: strength first, then fresh legs and close control. A player at full speed, on one
 * leg in a kick or tackle, or still reeling from the last knock goes over more easily; the low stance of shielding steadies him.
 */
export function bodyBalance(m: ArcadeMatch, actor: ArcadeActor): number {
  const physical = m.stat(actor, 'physical'), dribbling = m.stat(actor, 'dribbling');
  const tired = actor.stamina < 50 ? (50 - actor.stamina) / 50 : 0;
  const pace = len2(actor.vx, actor.vy) / 9;
  const oneLeg = (m.football.recoveryUntil?.[actor.player.id] ?? 0) > m.tick ? 0.12 : 0;
  const low = actor.action === 'jockey' || actor.action === 'close-control' || actor.action === 'roulette' ? 0.12 : 0;
  const sway = m.football.sway?.[actor.player.id] ?? 0;
  return clamp(0.25 + physical / 100 * 0.55 + dribbling / 100 * 0.15 - tired * 0.15 - pace * 0.08 - oneLeg + low - sway * 0.3, 0.05, 1);
}

/** The weight a player puts into a challenge: his strength, how steady he is, and the speed he brings. */
function heft(m: ArcadeMatch, actor: ArcadeActor): number {
  return (0.75 + m.stat(actor, 'physical') / 100) * (0.6 + bodyBalance(m, actor) * 0.4) + len2(actor.vx, actor.vy) * 0.025;
}

/** Knocks wear off: called once per tick, before new contacts are added. */
export function settleBalance(m: ArcadeMatch, dt: number): void {
  const sway = m.football.sway;
  if (!sway) return;
  let shaken: Record<string, number> | undefined;
  for (const id of Object.keys(sway)) {
    const left = sway[id] - T.body.settlePerSecond * dt;
    if (left > 0) (shaken ??= {})[id] = left;
  }
  m.football.sway = shaken;
}

/** Adds a knock to a player's balance and returns how far off balance he is now. */
export function addSway(m: ArcadeMatch, actor: ArcadeActor, load: number): number {
  const sway = (m.football.sway ??= {});
  return sway[actor.player.id] = Math.min(1.2, (sway[actor.player.id] ?? 0) + load);
}

/** True when `actor` runs side by side with the carrier: level with him, close, both moving the same way. */
export function runningAlongside(actor: ArcadeActor, carrier: ArcadeActor): boolean {
  const speed = len2(carrier.vx, carrier.vy);
  if (speed < 3.5 || len2(actor.vx, actor.vy) < 3) return false;
  const fx = carrier.vx / speed, fy = carrier.vy / speed;
  const dx = actor.x - carrier.x, dy = actor.y - carrier.y;
  const along = dx * fx + dy * fy, across = Math.abs(dx * fy - dy * fx);
  return Math.abs(along) < 0.7 && across < 1.45 && across > 0.35 && actor.vx * fx + actor.vy * fy > 2.5;
}

/** True when the carrier is ahead of `actor` rather than beside him: a shove from there goes into his back. */
export function chasing(actor: ArcadeActor, carrier: ArcadeActor, limit = 0.55): boolean {
  const dx = carrier.x - actor.x, dy = carrier.y - actor.y;
  return (dx * carrier.vx + dy * carrier.vy) / ((len2(dx, dy) || 1) * (len2(carrier.vx, carrier.vy) || 1)) > limit;
}

/** Off balance: the player staggers, or goes down and has to get up again. A carrier loses the ball either way. */
export function knockDown(m: ArcadeMatch, victim: ArcadeActor, fall: boolean, awayX: number, awayY: number): void {
  victim.vx = victim.vx * (fall ? 0.5 : 0.35) + awayX * 1.6;
  victim.vy = victim.vy * (fall ? 0.5 : 0.35) + awayY * 1.6;
  m.setAction(victim, fall ? 'fall' : 'stumble', true);
  if (fall) {
    // He goes over the way he is moving now, his own run and the knock together.
    victim.actionTarget = { x: victim.x + victim.vx, y: victim.y + victim.vy, z: 0 };
    victim.tackleCooldown = Math.max(victim.tackleCooldown, 1.2);
    victim.skillCooldown = Math.max(victim.skillCooldown, 1.2);
    m.startRecovery(victim, 76);
  } else m.startRecovery(victim, 22);
  if (m.football.sway) m.football.sway[victim.player.id] = 0;
  if (m.football.pendingKick?.actorId === victim.player.id) m.football.pendingKick = null;
  if (m.ball.ownerId === victim.player.id) {
    // The ball runs on loose in the direction he was going.
    m.ball.ownerId = null;
    m.ball.vx = victim.vx + awayX * 1.5 + m.rng.float(-1, 1);
    m.ball.vy = victim.vy + awayY * 1.5 + m.rng.float(-1, 1);
    m.ball.controlledTouch = 0;
  }
}

/**
 * Contacts between opponents found by the collision pass this tick. Each knock puts both bodies off balance, the lighter and
 * less steady one more; knocks in quick succession add up. A little is run off, more makes a player stagger, too much puts
 * him down. The same bodies at the same speed always end the same way. Running a man over from behind is a foul.
 */
export function resolveContacts(m: ArcadeMatch, contacts: readonly { a: ArcadeActor; b: ArcadeActor; speed: number }[]): void {
  for (const { a, b, speed } of contacts) {
    if (m.rule.phase !== 'playing') return;
    if (a.action === 'stumble' || b.action === 'stumble' || isDown(a, m.tick) || isDown(b, m.tick)) continue;
    const held = m.football.keeperHold?.id;
    if (held && (held === a.player.id || held === b.player.id)) continue;
    const swayA = addSway(m, a, knockLoad(m, a, b, speed)), swayB = addSway(m, b, knockLoad(m, b, a, speed));
    const [victim, other, sway] = swayA > swayB ? [a, b, swayA] : [b, a, swayB];
    if (sway < T.body.stumbleAt) continue;
    const fall = sway >= T.body.fallAt;
    const dx = victim.x - other.x, dy = victim.y - other.y, gap = len2(dx, dy) || 1;
    // From behind: the victim was moving away from the player who ran into him.
    const fromBehind = (victim.vx * dx + victim.vy * dy) / gap > 1 && (other.vx * dx + other.vy * dy) / gap > 2;
    const onTheBall = m.ball.lastTouchPlayerId === victim.player.id;
    knockDown(m, victim, fall, dx / gap, dy / gap);
    if (fromBehind && onTheBall && (fall || speed >= T.body.foulSpeed)) m.callFoul(other, victim, false, speed);
  }
}

/** What a knock at this closing speed does to `actor`; a player who stands firm and square to it takes less of it. */
function knockLoad(m: ArcadeMatch, actor: ArcadeActor, other: ArcadeActor, speed: number): number {
  return speed / T.body.fullKnock * power(heft(m, other) / heft(m, actor), 1.5) * (1.25 - bodyBalance(m, actor));
}

/**
 * Going shoulder to shoulder in a race for the ball. From behind it is a foul; otherwise the duel starts here and is fought
 * out over the next ticks by `stepShoulderDuel`.
 */
export function startShoulderDuel(m: ArcadeMatch, actor: ArcadeActor, carrier: ArcadeActor): void {
  if (m.football.shoulderDuel) return;
  actor.tackleCooldown = 0.6;
  if (chasing(actor, carrier)) {
    m.setAction(actor, 'standing-tackle');
    m.callFoul(actor, carrier, false, len2(actor.vx - carrier.vx, actor.vy - carrier.vy) + 2);
    return;
  }
  // With a man at his shoulder the AI needs a moment before it finds a pass.
  if (!m.isHumanControlled(carrier)) carrier.decisionCooldown = Math.max(carrier.decisionCooldown, 0.3);
  m.football.shoulderDuel = { actorId: actor.player.id, carrierId: carrier.player.id, startTick: m.tick, push: 0 };
}

/** How hard a player leans towards the opponent beside him, -1 to 1: the stick for a human, a steady shove for the AI. */
function leanInto(m: ArcadeMatch, actor: ArcadeActor, towardsX: number, towardsY: number, attacking: boolean): number {
  if (!m.isHumanControlled(actor)) return attacking ? 0.7 : 0.55;
  return clamp(m.previousInput.moveX * m.currentAttackDirection * towardsX + m.previousInput.moveY * towardsY, -1, 1);
}

/**
 * One tick of the running shoulder duel. Weight, balance and speed push, and so does steering into the opponent: a lighter
 * player who leans in at the right time holds off a heavier one who does not. Pulling away breaks it off. No dice.
 */
export function stepShoulderDuel(m: ArcadeMatch): void {
  const duel = m.football.shoulderDuel;
  if (!duel) return;
  const actor = m.actors.find((candidate) => candidate.active && candidate.player.id === duel.actorId);
  const carrier = m.actors.find((candidate) => candidate.active && candidate.player.id === duel.carrierId);
  const over = !actor || !carrier || m.ball.ownerId !== carrier.player.id || m.tick - duel.startTick > T.duel.maxTicks || distance(actor, carrier) > 1.6
    || actor.action === 'stumble' || carrier.action === 'stumble' || isDown(actor, m.tick) || isDown(carrier, m.tick);
  if (over) { endShoulderDuel(m, actor, carrier); return; }
  const dx = carrier.x - actor.x, dy = carrier.y - actor.y, gap = len2(dx, dy) || 1;
  const nx = dx / gap, ny = dy / gap;
  const actorLean = leanInto(m, actor, nx, ny, true), carrierLean = leanInto(m, carrier, -nx, -ny, false);
  const edge = heft(m, actor) * (1 + T.duel.lean * actorLean) - heft(m, carrier) * (1 + T.duel.lean * carrierLean)
    + (m.stat(actor, 'defending') - m.stat(carrier, 'dribbling')) / 450;
  duel.push += edge * T.duel.pace;
  actor.tackleCooldown = Math.max(actor.tackleCooldown, 0.3);
  // Both bodies give way to the stronger shove, and lean into each other.
  actor.vx += nx * edge * 0.12; actor.vy += ny * edge * 0.12;
  carrier.vx += nx * edge * 0.12; carrier.vy += ny * edge * 0.12;
  // The AI stays at its man; a human does that with the stick.
  if (gap > 1.15) {
    if (!m.isHumanControlled(actor)) { actor.vx += nx * T.duel.cling; actor.vy += ny * T.duel.cling; }
    if (!m.isHumanControlled(carrier)) { carrier.vx -= nx * T.duel.cling * 0.5; carrier.vy -= ny * T.duel.cling * 0.5; }
  }
  actor.lean = towardsSide(actor, nx, ny) * (0.55 + actorLean * 0.45);
  carrier.lean = towardsSide(carrier, -nx, -ny) * (0.55 + carrierLean * 0.45);
  if (duel.push >= 1) {
    endShoulderDuel(m, actor, carrier);
    if (!m.legalRestartTouch(actor)) return;
    m.ball.ownerId = actor.player.id;
    m.ball.lastTouch = actor.side;
    m.ball.lastTouchPlayerId = actor.player.id;
    m.ball.controlledTouch = 0;
    actor.contact = { tick: m.tick, x: m.ball.x, y: m.ball.y, z: m.ball.z, kind: 'foot', foot: controlFoot(m, actor) };
    m.stats(actor.side).tacklesWon++;
    m.recordRoleAction(actor, 'tacklesWon');
    // Shoved off it: a clear win puts the carrier off balance.
    if (edge > 0.25) knockDown(m, carrier, false, nx, ny);
    else m.startRecovery(carrier, 10);
  } else if (duel.push <= -1) {
    endShoulderDuel(m, actor, carrier);
    // Bounced off: the challenger staggers away from the stronger man.
    if (edge < -0.2) knockDown(m, actor, false, -nx, -ny);
    else m.startRecovery(actor, 14);
  }
}

/** The side of his own body on which something in this direction lies: 1 right, -1 left. */
function towardsSide(actor: ArcadeActor, x: number, y: number): number {
  return actor.facingX * y - actor.facingY * x >= 0 ? 1 : -1;
}

function endShoulderDuel(m: ArcadeMatch, actor?: ArcadeActor, carrier?: ArcadeActor): void {
  m.football.shoulderDuel = null;
  if (actor) actor.lean = 0;
  if (carrier) carrier.lean = 0;
}
