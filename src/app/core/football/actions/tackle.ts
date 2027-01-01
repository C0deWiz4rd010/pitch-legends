import { clamp } from '../../util';
import { ArcadeActor, distance, len2 } from '../match-types';
import { HK } from '../../rpg/effects';
import { canUse } from '../../rpg/stat-block';
import { ARCADE_MATCH_TUNING, MATCH_TUNING as T } from '../tuning';
import type { ArcadeMatch } from '../../services/arcade-match';
import { PendingTackle, TackleOutcome } from '../../../models/match.model';
import { sentTo, standsStill } from '../ai/settled';
import { ACTION_CONTACT_TICKS, isDown } from '../action-timing';
import { BALL_RADIUS } from '../ball-physics';
import { chasing, runningAlongside, startShoulderDuel } from './duel';
import { controlFoot } from './skill';

export function resolvePressureTackles(m: ArcadeMatch, dt: number): void {
  const owner = m.owner();
  if (!owner) return;
  // Whoever has been sent after a man who runs round in circles goes in at the first chance.
  const hunted = standsStill(owner) ? undefined : sentTo(m, m.opposite(owner.side));
  for (const defender of m.actors) {
    if (!defender.active || defender.side === owner.side || defender.player.positionGroup === 'GK' || defender.tackleCooldown > 0) continue;
    // The human-controlled defender only tackles on input.
    if (m.isHumanControlled(defender)) continue;
    if (distance(defender, owner) > 1.45) continue;
    // Side by side in a race for the ball: shoulder to shoulder, long before a leg goes in.
    if (runningAlongside(defender, owner) && !chasing(defender, owner, 0.4) && m.rng.bool(dt * T.duel.aiRate)) { startShoulderDuel(m, defender, owner); continue; }
    const exposed = ballComesToFoot(m, defender, owner);
    if (distance(defender, owner) > 1.25 && !exposed) continue;
    const pressing = m.teamOf(defender.side).tactics.pressing;
    const press = pressing === 'gegenpress' ? 1.45 : pressing === 'high' ? 1.2 : 1;
    // With the carrier's body in between there are only his legs to hit.
    const behind = distance(defender, m.ball) > distance(defender, owner) + 0.1;
    // At the heels of a man at full pace a leg or a shoulder is nearly always a foul: most run on beside him and wait. The same goes for the back
    // of a man who stands: they go round him.
    const pace = len2(owner.vx, owner.vy);
    const covered = !behind ? hunted?.includes(defender.player.id) ? T.settled.eager : 1 : pace > T.tackle.runnerPace && chasing(defender, owner) ? T.tackle.heelsCaution : pace < T.settled.pace ? T.settled.backCaution : T.tackle.behindCaution;
    if (m.rng.bool(dt * covered * m.hook(defender, HK.pressTackle, 0.22 + m.stat(defender,'defending') / 115) * press * T.tackle.readiness * (exposed ? T.tackle.exposed[m.aiLevel(defender.side)] : 1))) {
      if (runningAlongside(defender, owner)) { startShoulderDuel(m, defender, owner); continue; }
      const slideChance = pressing === 'gegenpress' ? 0.08 : pressing === 'high' ? 0.04 : pressing === 'medium' ? 0.01 : 0.004;
      m.attemptTackle(defender, m.rng.bool(slideChance));
    }
  }
}

/** A running carrier has pushed the ball ahead, and a foot put in now would meet it before he gets there again. */
function ballComesToFoot(m: ArcadeMatch, defender: ArcadeActor, owner: ArcadeActor): boolean {
  if (len2(owner.vx, owner.vy) < T.tackle.runnerPace || m.ball.z > 0.5) return false;
  const seconds = (ACTION_CONTACT_TICKS['standing-tackle'] ?? 0) / 60;
  const x = m.ball.x + (m.ball.vx - defender.vx) * seconds - defender.x, y = m.ball.y + (m.ball.vy - defender.vy) * seconds - defender.y;
  const manX = owner.x + (owner.vx - defender.vx) * seconds - defender.x, manY = owner.y + (owner.vy - defender.vy) * seconds - defender.y;
  const gap = len2(x, y);
  return gap < T.tackle.standingReach && gap < len2(manX, manY) - 0.2;
}

/**
 * Going in: the leg starts towards the place where the ball will be, the foot arrives ACTION_CONTACT_TICKS later. What happens
 * then is decided by processTackles from where ball, leg and carrier are at that moment.
 */
export function attemptTackle(m: ArcadeMatch, actor: ArcadeActor, sliding: boolean): void {
  const owner = m.owner();
  if (!owner || owner.side === actor.side || (actor.tackleCooldown > 0 && !(sliding && goesToGround(m, actor))) || isDown(actor, m.tick)) return;
  const gap = distance(actor, owner);
  // A tackle can be started from further out than the foot reaches: too early leaves the player short, and out of the play.
  if (gap > (sliding ? T.tackle.slideLungeReach : T.tackle.standingLungeReach)) return;
  // The standing tackle of a player running beside the carrier is a shoulder duel.
  if (!sliding && runningAlongside(actor, owner)) { startShoulderDuel(m, actor, owner); return; }
  const jockeyed = actor.action === 'jockey' || (m.isHumanControlled(actor) && m.previousInput.jockey);
  const state = sliding ? 'slide' : 'standing-tackle';
  actor.tackleCooldown = sliding ? 1.15 : 0.45;
  if (sliding) dropStandingTackle(m, actor);
  m.setAction(actor, state, true);
  // A keeper who has the ball in his own area is protected: going in on him is mostly a foul.
  if (m.football.keeperHold?.id === owner.player.id && m.inOwnPenaltyArea(owner) && m.rng.bool(0.8)) {
    m.callFoul(actor, owner, sliding, len2(actor.vx - owner.vx, actor.vy - owner.vy));
    return;
  }
  const early = jockeyed && !sliding ? T.jockey.sooner : 0;
  // The weight is already on the right foot: the swing starts where another one has got to by then.
  actor.actionStartedTick -= early;
  const ticks = (ACTION_CONTACT_TICKS[state] ?? 0) - early;
  // A good defender reads where the ball is going; a poor one kicks at where it was.
  const read = ticks / 60 * clamp(0.35 + m.stat(actor, 'defending') / 150, 0.35, 1);
  const lunge = sliding ? T.tackle.slideLunge : T.tackle.standingLunge;
  let toX = m.ball.x + (owner.vx - actor.vx) * read - actor.x, toY = m.ball.y + (owner.vy - actor.vy) * read - actor.y;
  if (early) {
    // He has watched the ball: the foot goes past the man, on the side where it lies.
    const manX = owner.x + (owner.vx - actor.vx) * read - actor.x, manY = owner.y + (owner.vy - actor.vy) * read - actor.y, reach = len2(toX, toY) || 1;
    const across = (manX * toY - manY * toX) / reach, room = T.tackle.legWidth + 0.06 - Math.abs(across);
    if (room > 0 && manX * toX + manY * toY > 0) {
      const side = Math.sign(across) || 1, shift = Math.min(room, 0.24) * side;
      const sideX = toY / reach, sideY = -toX / reach;
      toX -= sideX * shift; toY -= sideY * shift;
    }
  }
  const length = len2(toX, toY);
  const aimX = length > 0.05 ? toX / length : actor.facingX, aimY = length > 0.05 ? toY / length : actor.facingY;
  const speed = len2(actor.vx - owner.vx, actor.vy - owner.vy);
  const keep = sliding ? 0.4 : 0.8;
  actor.vx = actor.vx * keep + aimX * lunge;
  actor.vy = actor.vy * keep + aimY * lunge;
  if (sliding) { actor.facingX = aimX; actor.facingY = aimY; }
  // Going in costs time whatever comes of it; winning the ball cuts it short.
  m.startRecovery(actor, sliding ? T.recovery.slideMissTicks : early ? T.jockey.missTicks : T.recovery.tackleMissTicks);
  (m.football.pendingTackles ??= []).push({
    actorId: actor.player.id, startTick: m.tick, contactTick: m.tick + ticks, sliding, aimX, aimY, speed, ...(jockeyed && { jockeyed }),
  });
}

/**
 * A standing tackle may still turn into a slide while the leg is out: the swipe on a touch screen starts with the tackle and ends on the
 * slide. The other way round, or a second standing tackle, has to wait for the cooldown.
 */
function goesToGround(m: ArcadeMatch, actor: ArcadeActor): boolean {
  const duel = m.football.shoulderDuel;
  if (duel?.actorId === actor.player.id) return m.tick - duel.startTick <= T.tackle.slideOverTicks;
  return actor.action === 'standing-tackle' && m.tick - actor.actionStartedTick <= T.tackle.slideOverTicks;
}

/** The slide takes the place of what the standing leg had started. */
function dropStandingTackle(m: ArcadeMatch, actor: ArcadeActor): void {
  const pending = m.football.pendingTackles, at = pending?.findIndex((tackle) => tackle.actorId === actor.player.id) ?? -1;
  if (at >= 0) pending!.splice(at, 1);
  if (m.football.shoulderDuel?.actorId === actor.player.id) {
    m.football.shoulderDuel = null;
    for (const other of m.actors) other.lean = 0;
  }
}

/** A tackle counts as won once somebody else than the man who lost the ball has it: poked away, it may still come back to him. */
function settleTackle(m: ArcadeMatch): void {
  const tackled = m.football.tackled, owner = m.owner();
  if (!tackled || !owner) return;
  m.football.tackled = null;
  const actor = m.actors.find((other) => other.player.id === tackled.actorId), carrier = m.actors.find((other) => other.player.id === tackled.carrierId);
  if (actor && carrier && owner !== carrier) creditTackle(m, actor, carrier);
}

/** Tackles whose foot arrives this tick. */
export function processTackles(m: ArcadeMatch): void {
  settleTackle(m);
  const pending = m.football.pendingTackles;
  if (!pending?.length) return;
  for (const tackle of [...pending]) {
    if (m.tick < tackle.contactTick) continue;
    pending.splice(pending.indexOf(tackle), 1);
    const actor = m.actors.find((candidate) => candidate.player.id === tackle.actorId && candidate.active);
    const owner = m.owner();
    // Knocked over on the way, or the ball already belongs to a team-mate: the leg swings through without a result.
    if (!actor || actor.action !== (tackle.sliding ? 'slide' : 'standing-tackle') || owner?.side === actor.side) continue;
    const outcome = resolveContact(m, actor, owner, tackle);
    m.football.lastTackle = { tick: m.tick, actorId: actor.player.id, outcome };
    // A foul stops the game and clears whatever else was under way.
    if (outcome === 'foul') return;
  }
}

/** The five outcomes. No dice: the same positions, speeds and players always give the same result. */
function resolveContact(m: ArcadeMatch, actor: ArcadeActor, owner: ArcadeActor | undefined, tackle: PendingTackle): TackleOutcome {
  const { sliding, aimX, aimY, speed } = tackle;
  const ball = m.ball;
  const defending = m.stat(actor, 'defending');
  // The Kaiser slide: a clean, well-timed slide that reaches a little further.
  const kaiser = sliding && canUse(m.statsOf(actor), 'kaiser-slide');
  const reach = (sliding ? T.tackle.slideReach : T.tackle.standingReach) + defending * T.tackle.reachPerDefending + (kaiser ? T.tackle.kaiserReach : 0);
  const jockeyed = !sliding && !!tackle.jockeyed;
  const window = (sliding ? T.tackle.slideWindow : T.tackle.standingWindow) + defending * T.tackle.windowPerDefending + (jockeyed ? T.jockey.window : 0);
  const ballX = ball.x - actor.x, ballY = ball.y - actor.y;
  const ballAlong = ballX * aimX + ballY * aimY, ballAcross = Math.abs(ballX * aimY - ballY * aimX);
  const onBall = !tackle.evaded && ball.z < 0.65 && ballAlong > -0.2 && ballAlong <= reach && ballAcross <= window;

  // The ball ran loose in the meantime: whoever gets a foot to it sends it on.
  if (!owner) {
    if (!onBall || !m.legalRestartTouch(actor)) return 'missed';
    knockBall(m, actor, aimX * 5, aimY * 5, 0);
    return 'poked';
  }

  const relativeX = owner.x - actor.x, relativeY = owner.y - actor.y, gap = Math.max(0.1, len2(relativeX, relativeY));
  const manAlong = relativeX * aimX + relativeY * aimY, manAcross = Math.abs(relativeX * aimY - relativeY * aimX);
  const manInPath = manAlong > 0 && manAlong - T.tackle.legWidth <= reach && manAcross <= T.tackle.legWidth + (sliding ? 0.12 : 0);
  const approach = (relativeX * actor.facingX + relativeY * actor.facingY) / gap;
  const behind = (-relativeX * owner.facingX - relativeY * owner.facingY) / gap < -0.2;

  // Shielding is a matter of place: the carrier's body stands in the foot's way to the ball. A carrier who is not sprinting makes
  // himself wide against a man behind him, more so when he is strong, trained for it, or the button is held.
  const shieldingBase = behind && len2(owner.vx, owner.vy) < m.maxSpeed(owner, false) * 0.95 ? 0.12 * m.stat(owner, 'physical') / 80 : 0;
  const shielding = m.hook(owner, HK.shielding, shieldingBase + (m.isHumanControlled(owner) && m.previousInput.jockey ? 0.14 : 0));

  const inFront = manAlong > 0 && manAlong < ballAlong - 0.05;
  const heldOff = inFront && manAcross <= T.tackle.legWidth + Math.max(0, shielding) * T.shield.width;

  if (onBall && !(inFront && manInPath) && !heldOff) {
    const jockeyBonus = (jockeyed ? T.jockey.skill : 0) + (actor.side === 'home' ? ARCADE_MATCH_TUNING.homeComposure * 0.3 : 0);
    const skill = clamp(m.hook(actor, HK.tackleWin, 0.28 + defending / 170 - m.stat(owner, 'dribbling') / 260 + approach * 0.12 + (sliding ? 0.08 : 0) + (kaiser ? 0.05 : 0) + jockeyBonus), 0.12, 0.82);
    // How well the foot meets the ball: in the middle of the sweep, and not at full stretch.
    const clean = (1 - ballAcross / window) * 0.6 + (1 - clamp(ballAlong / reach, 0, 1)) * 0.4;
    const quality = skill + (clean - 0.5) * 0.5;
    if (quality >= T.tackle.blocked) {
      if (!m.legalRestartTouch(actor)) return 'missed';
      if (quality >= (sliding && !kaiser ? T.tackle.slideWon : T.tackle.won)) {
        touchBall(m, actor);
        ball.ownerId = actor.player.id;
        m.football.tackled = { actorId: actor.player.id, carrierId: owner.player.id };
        m.startRecovery(actor, 6);
        return 'won';
      }
      if (quality >= T.tackle.poked) {
        // Past the carrier, on the side the ball already was. With his legs in the way it goes out beside them instead.
        const past = Math.sign(ballX * aimY - ballY * aimX) || 1, power = sliding ? 7 : 5;
        const manX = owner.x - ball.x, manY = owner.y - ball.y, beside = manX * aimY - manY * aimX;
        const legs = manX * aimX + manY * aimY > 0 && Math.abs(beside) < T.tackle.legWidth + BALL_RADIUS;
        const side = legs ? -Math.sign(beside) || past : past, on = legs ? 0.25 : 1, out = legs ? 1 : 0.45;
        knockBall(m, actor, (aimX * on + aimY * side * out) * power, (aimY * on - aimX * side * out) * power, sliding ? 1.2 : 0.4);
        outOfReach(m, owner);
        m.football.tackled = { actorId: actor.player.id, carrierId: owner.player.id };
        m.startRecovery(owner, 8);
        if (!sliding) m.startRecovery(actor, 10);
        return 'poked';
      }
      // Both feet on the ball: it squirts out sideways, and neither has it.
      const side = Math.sign(owner.facingX * aimY - owner.facingY * aimX) || 1;
      knockBall(m, actor, -aimY * side * 3.2 + owner.vx * 0.3, aimX * side * 3.2 + owner.vy * 0.3, 1.4);
      outOfReach(m, owner);
      m.startRecovery(owner, 12);
      if (!sliding) m.startRecovery(actor, 12);
      return 'blocked';
    }
  }

  if (manInPath && !tackle.evaded) {
    // A carrier who backs into the defender while shielding gives the foul away himself.
    const backing = -(owner.vx * relativeX + owner.vy * relativeY) / gap;
    if (behind && shielding >= 0.2 && !sliding && backing > 2.2) { m.callFoul(owner, actor, false, 2.5); return 'foul'; }
    // The man before the ball: at walking pace the leg is simply held off, with speed or on the ground it takes him down.
    if (sliding || speed > (jockeyed ? T.jockey.foulSpeed : T.tackle.foulSpeed)) { m.callFoul(actor, owner, sliding, speed); return 'foul'; }
  }
  return 'missed';
}

/** The ball still lies right before the man it was kicked away from; without this he would have it back in the same tick. */
function outOfReach(m: ArcadeMatch, carrier: ArcadeActor): void {
  (m.football.beatenUntil ??= {})[carrier.player.id] = m.tick + T.tackle.lostTicks;
}

function touchBall(m: ArcadeMatch, actor: ArcadeActor): void {
  const ball = m.ball;
  actor.contact = { tick: m.tick, x: ball.x, y: ball.y, z: ball.z, kind: 'foot', foot: controlFoot(m, actor) };
  ball.lastTouch = actor.side;
  ball.lastTouchPlayerId = actor.player.id;
  ball.controlledTouch = 0;
}

function knockBall(m: ArcadeMatch, actor: ArcadeActor, vx: number, vy: number, vz: number): void {
  touchBall(m, actor);
  Object.assign(m.ball, { ownerId: null, vx, vy, vz, spin: 0, topspin: 0 });
}

function creditTackle(m: ArcadeMatch, actor: ArcadeActor, owner: ArcadeActor): void {
  m.stats(actor.side).tacklesWon++;
  m.recordRoleAction(actor, 'tacklesWon');
  m.ratings[actor.player.id] = clamp((m.ratings[actor.player.id] ?? 6.5) + 0.09, 1, 10);
  m.adjustRating(owner.player.id, -0.06);
}
