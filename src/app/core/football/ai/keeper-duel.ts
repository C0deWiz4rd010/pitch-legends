import type { KeeperState } from '../../../models/match.model';
import type { ArcadeMatch } from '../../services/arcade-match';
import { HK } from '../../rpg/effects';
import { clamp } from '../../util';
import { ballAtX } from '../ball-physics';
import { airTicks, divePace } from '../keeper-ai';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, distance, len2 } from '../match-types';
import { turnFacing } from '../movement';
import { closestOpponentDistance } from '../pitch-analysis';
import { MATCH_TUNING as T } from '../tuning';
import { keeperIsAlone } from './keeper';
import { handsReach, keeperReaction, keeperSpan, keepsByHand } from './keeper-body';

/**
 * One on one. A carrier who is through meets a keeper who decides: he throws himself at the ball (`smother`), makes himself wide (`spread`) or stays
 * on his feet for now (`stay`). The first two he shows before he does them: for `windUp` ticks he sinks and opens his arms. Where he will go is settled as
 * that begins. Whoever runs on as he came runs into him. What the carrier changes in that time beats him: a chip, a cut, another pace, a wide way round.
 * The same for every keeper, whoever steers him; the level of the computer only changes what it chooses and how early.
 */
type Duel = NonNullable<KeeperState['duel']>;

/** Where the carrier will have the ball in so many ticks if he goes on as he does now. */
function ballThen(m: ArcadeMatch, carrier: ArcadeActor, ticks: number): { x: number; y: number } {
  const seconds = ticks / 60, pace = len2(carrier.vx, carrier.vy);
  // Between two touches the ball is now at his foot, now far ahead: what counts is the middle of it.
  const lead = T.oneOnOne.lead + pace * T.oneOnOne.leadPerPace, nx = pace > 1 ? carrier.vx / pace : carrier.facingX, ny = pace > 1 ? carrier.vy / pace : carrier.facingY;
  return { x: carrier.x + carrier.vx * seconds + nx * lead, y: carrier.y + carrier.vy * seconds + ny * lead };
}

/** The first place on that way where his hands can be at the ball, when he pushes off in `from` ticks. */
function meetingPoint(m: ArcadeMatch, keeper: ArcadeActor, carrier: ArcadeActor, from: number): { x: number; y: number; ticks: number } | null {
  const pace = divePace(m.stat(keeper, 'goalkeeping')), arms = keeperSpan(m, keeper) * T.oneOnOne.arms, flight = T.keeper.pushTicks + airTicks(LOW);
  for (let ticks = 2; ticks <= flight; ticks++) {
    const ball = ballThen(m, carrier, from + ticks);
    if (distance(ball, keeper) - arms <= pace * Math.max(0, ticks - T.keeper.pushTicks / 2) / 60) return { ...ball, ticks };
  }
  return null;
}
/** Height of his hands when he goes down at the feet (m). */
const LOW = 0.25;

/** The carrier a keeper may go for: in reach of his hands and alone with him, or so near that nobody else can help any more. */
function opponentThrough(m: ArcadeMatch, keeper: ArcadeActor): ArcadeActor | undefined {
  const owner = m.owner();
  if (!owner || owner.side === keeper.side || owner.player.positionGroup === 'GK' || m.ball.z > T.oneOnOne.height || m.rule.phase !== 'playing') return undefined;
  const gap = distance(keeper, m.ball);
  if (gap > T.oneOnOne.range || !m.inOwnPenaltyArea(keeper)) return undefined;
  if (gap < T.oneOnOne.near) return owner;
  return keeperIsAlone(m, keeper, owner, m.attackDirection(keeper.side)) ? owner : undefined;
}

/** Somebody waits beside him with the goal open: whoever goes down at his feet leaves it to that one. */
export function squareMate(m: ArcadeMatch, carrier: ArcadeActor): ArcadeActor | undefined {
  const scale = FIELD_LENGTH / 105, direction = m.attackDirection(carrier.side), goalX = direction > 0 ? FIELD_LENGTH : 0;
  let best: ArcadeActor | undefined, nearest = T.oneOnOne.square * scale;
  for (const mate of m.actors) {
    if (!mate.active || mate === carrier || mate.side !== carrier.side || mate.player.positionGroup === 'GK') continue;
    const gap = distance(mate, carrier);
    if (gap < 3 * scale || gap > nearest || len2(mate.x - goalX, mate.y - FIELD_WIDTH / 2) > len2(carrier.x - goalX, carrier.y - FIELD_WIDTH / 2) + 3 * scale) continue;
    if (closestOpponentDistance(mate, m.actors) < 2.5 * scale || m.passLanePressure(carrier, mate) > 0 || m.isOffside(mate, carrier)) continue;
    best = mate; nearest = gap;
  }
  return best;
}

function begin(m: ArcadeMatch, keeper: ArcadeActor, state: KeeperState, carrier: ArcadeActor, kind: Duel['kind'], aim: { x: number; y: number }): void {
  if (kind !== 'stay') {
    // Judged by eye: a little beside it, a poor keeper more.
    const dx = aim.x - keeper.x, dy = aim.y - keeper.y, way = len2(dx, dy) || 1;
    const off = clamp(m.rng.normal(0, 1), -2, 2) * T.oneOnOne.misjudges * clamp(1 + (75 - keeperReaction(m, keeper)) * 0.02, 0.4, 2);
    aim = { x: aim.x - dy / way * off, y: aim.y + dx / way * off };
  }
  const wait = kind === 'smother' ? T.oneOnOne.windUp : kind === 'spread' ? T.oneOnOne.spreadUp : 0;
  const lasts = kind === 'smother' ? 1 : kind === 'spread' ? T.oneOnOne.spreadTicks : T.oneOnOne.stayTicks;
  state.duel = { kind, carrierId: carrier.player.id, since: m.tick, at: m.tick + wait, until: m.tick + wait + lasts, x: aim.x, y: aim.y };
  if (kind === 'stay') return;
  state.phase = 'set'; state.since = m.tick; state.until = 0;
  m.setAction(keeper, 'keeper-ready');
  // The computer's carrier sees it too, in his own time.
  if (!m.isHumanControlled(carrier)) carrier.decisionCooldown = Math.min(carrier.decisionCooldown, T.oneOnOne.answer[m.aiLevel(carrier.side)].ticks / 60);
}

/** What the computer makes of it: how fast the carrier comes, whether there is somebody to lay it off to, and how well this level reads it. */
function decide(m: ArcadeMatch, keeper: ArcadeActor, carrier: ArcadeActor, aside: number): Duel['kind'] {
  const mind = T.oneOnOne.mind[m.aiLevel(keeper.side)], running = clamp((len2(carrier.vx, carrier.vy) - 3) / 3.5, 0, 1);
  const square = squareMate(m, carrier) ? T.oneOnOne.squareShare : 1;
  // Wide and low is for a man in front of him: one who goes past at the side has to be fetched.
  const front = clamp(1.8 - aside, 0, 1), spread = mind.spread * (2 - running) * front;
  const smother = mind.smother * (0.5 + 0.5 * running) * square + mind.spread * (1 - front);
  const roll = m.rng.next() * (smother + spread + mind.stay);
  return roll < smother ? 'smother' : roll < smother + spread ? 'spread' : 'stay';
}

/** Whoever has the ball within reach of the player's own keeper. */
function inReachOfHand(m: ArcadeMatch, keeper: ArcadeActor): ArcadeActor | undefined {
  const owner = m.owner();
  return owner && owner.side !== keeper.side && owner.player.positionGroup !== 'GK' && !shooting(m, owner) && m.ball.z <= T.oneOnOne.height && distance(keeper, m.ball) < T.oneOnOne.range ? owner : undefined;
}

/** The player sends his own keeper down at the feet. He shows it as long as every other. True when there is somebody to go for. */
export function smotherByHand(m: ArcadeMatch, keeper: ArcadeActor, state: KeeperState): boolean {
  const carrier = inReachOfHand(m, keeper);
  if (!carrier) return false;
  if (!state.duel || state.duel.kind === 'stay') begin(m, keeper, state, carrier, 'smother', meetingPoint(m, keeper, carrier, T.oneOnOne.windUp) ?? ballThen(m, carrier, T.oneOnOne.windUp + 8));
  return true;
}

/** Standing ready with somebody right in front of him, the player's keeper makes himself wide for as long as the button is held. */
export function spreadByHand(m: ArcadeMatch, keeper: ArcadeActor, state: KeeperState): void {
  const carrier = inReachOfHand(m, keeper);
  if (!carrier || distance(keeper, m.ball) > T.oneOnOne.spreadRange) return;
  if (!state.duel) begin(m, keeper, state, carrier, 'spread', m.ball);
  else if (state.duel.kind === 'spread') state.duel.until = Math.max(state.duel.until, m.tick + 2);
}

function shooting(m: ArcadeMatch, actor: ArcadeActor): boolean {
  const kick = m.football.pendingKick;
  return kick?.actorId === actor.player.id && kick.type === 'shoot';
}

/** From here on he goes through with it, whatever happens to the ball. */
function settled(m: ArcadeMatch, duel: Duel): boolean { return duel.kind !== 'stay' && m.tick - duel.since >= T.oneOnOne.settles; }

/** He is on his way down or wide and low: over him there is nothing. */
export function keeperIsLow(m: ArcadeMatch, state: KeeperState | undefined): 'sinking' | 'wide' | null {
  const duel = state?.duel;
  return !duel || !settled(m, duel) ? null : duel.kind === 'spread' && m.tick >= duel.at ? 'wide' : 'sinking';
}

/** One tick of it. True while his body is taken up. `alone`: nobody steers him. */
export function stepKeeperDuel(m: ArcadeMatch, keeper: ArcadeActor, state: KeeperState, dt: number, alone: boolean): boolean {
  let duel = state.duel;
  if (duel && m.tick >= duel.until) duel = state.duel = undefined;
  if (!duel) {
    const carrier = alone ? opponentThrough(m, keeper) : undefined;
    if (!carrier || shooting(m, carrier)) return false;
    const mind = T.oneOnOne.mind[m.aiLevel(keeper.side)], meets = meetingPoint(m, keeper, carrier, T.oneOnOne.windUp);
    if (!meets) return false;
    if (meets.ticks > mind.sees) {
      // Not in his hands yet. He waits, unless the man is on his way past him and it will never be easier.
      const later = mind.lastChance ? meetingPoint(m, keeper, carrier, T.oneOnOne.windUp + 5) : meets;
      if (later && later.ticks <= meets.ticks) return false;
    }
    begin(m, keeper, state, carrier, decide(m, keeper, carrier, Math.abs(meets.y - keeper.y)), meets);
    duel = state.duel!;
  }
  if (duel.kind === 'stay') return false;
  const owner = m.owner(), carrier = owner?.player.id === duel.carrierId ? owner : undefined;
  // The ball is free or somebody else's: nothing left to go for, unless it is a shot and his weight is already on the way.
  if (!carrier && !(m.activeShot?.shooterId === duel.carrierId && !m.activeShot.checkedKeeper && settled(m, duel))) { state.duel = undefined; return false; }
  // Struck while he shows it: he goes at once, off balance, with what he has left.
  if (!carrier && duel.kind === 'smother') duel.at = Math.min(duel.at, Math.max(m.tick, (m.activeShot!.releasedTick ?? m.tick) + T.oneOnOne.struckTicks));
  m.setAction(keeper, 'keeper-ready');
  if (m.tick < duel.at) {
    // He stops and sinks; what he shows now he cannot take back.
    m.moveActor(keeper, 0, 0, false, dt);
    turnFacing(keeper, m.ball.x - keeper.x, m.ball.y - keeper.y, 10 * dt);
    return true;
  }
  if (duel.kind === 'smother') { leap(m, keeper, state, duel, carrier); return true; }
  // Wide and low he only shuffles, to stay between ball and goal.
  const goalX = m.attackDirection(keeper.side) > 0 ? 0 : FIELD_LENGTH, far = Math.abs(m.ball.x - goalX) || 1;
  const line = FIELD_WIDTH / 2 + (m.ball.y - FIELD_WIDTH / 2) * clamp(Math.abs(keeper.x - goalX) / far, 0, 1), aside = line - keeper.y;
  m.moveActor(keeper, 0, aside, false, dt, Math.min(T.oneOnOne.spreadPace, Math.abs(aside) * 6) / Math.max(0.1, m.maxSpeed(keeper, false)));
  turnFacing(keeper, m.ball.x - keeper.x, m.ball.y - keeper.y, 10 * dt);
  return true;
}

/** Down at the feet. He goes where he meant to; of what the carrier has changed since, a good one still makes up a part, and little of it once a trick has fooled him. */
function leap(m: ArcadeMatch, keeper: ArcadeActor, state: KeeperState, duel: Duel, carrier: ArcadeActor | undefined): void {
  const crossing = carrier ? null : ballAtX(m.ball, keeper.x, m.config.weather !== 'clear', 1);
  const skill = m.stat(keeper, 'goalkeeping'), flight = T.keeper.pushTicks + airTicks(LOW), now = carrier ? meetingPoint(m, keeper, carrier, 0) ?? ballThen(m, carrier, flight * 0.6) : { x: duel.x, y: duel.y, ...(crossing && { x: keeper.x, y: crossing.y }) };
  const share = clamp(T.oneOnOne.corrects + (keeperReaction(m, keeper) - 75) * T.oneOnOne.correctsPerSkill, 0.05, 0.9) * (carrier ? 1 : T.oneOnOne.struckShare) * (duel.fooled ? T.oneOnOne.fooledShare : 1);
  const x = duel.x + (now.x - duel.x) * share, y = duel.y + (now.y - duel.y) * share;
  const dx = x - keeper.x, dy = y - keeper.y, way = len2(dx, dy) || 1, most = divePace(skill);
  const pace = carrier ? clamp((way - 0.5) / (flight * 0.6 / 60), most * 0.5, most) : most, land = m.tick + flight;
  const rise = Math.round(T.keeper.riseTicks - (m.stat(keeper, 'pace') + m.stat(keeper, 'physical')) / 2 * T.keeper.risePerSkill);
  state.duel = undefined;
  state.phase = 'takeoff'; state.since = m.tick; state.until = land;
  state.dive = { tick: m.tick, land, up: land + rise, vx: dx / way * pace, vy: dy / way * pace, z: LOW, feet: duel.carrierId };
  m.setAction(keeper, 'keeper-dive', true);
  keeper.actionTarget = { x, y, z: LOW };
}

/** How far his hands or his body get to a ball at somebody's feet. */
function feetReach(m: ArcadeMatch, keeper: ArcadeActor, state: KeeperState): number {
  const ball = m.ball, { dive, duel } = state;
  if (dive) {
    if (!dive.feet) return 0;
    if (m.tick >= dive.land + 5) return m.tick < dive.up - 12 ? T.oneOnOne.lying : 0;
    return handsReach(m, keeper, ball.z, ball.x - keeper.x, ball.y - keeper.y) * T.oneOnOne.grip;
  }
  return duel?.kind === 'spread' && m.tick >= duel.at ? keeperSpan(m, keeper) * T.oneOnOne.spreadGrip : 0;
}

/**
 * Keeper and carrier meet. No dice: where ball, hands and bodies are at this moment decides. The ball in his hands is his or, if he only just gets to it or it is
 * held close, knocked away to the side. If he takes the man instead it is a penalty.
 */
export function resolveKeeperDuels(m: ArcadeMatch): void {
  const carrier = m.owner();
  if (!carrier || carrier.player.positionGroup === 'GK' || m.rule.phase !== 'playing') return;
  for (const keeper of m.actors) {
    const state = keeper.keeper;
    if (!keeper.active || keeper.side === carrier.side || !state || (!state.dive?.feet && !state.duel) || state.phase === 'contact' || !m.inOwnPenaltyArea(keeper)) continue;
    const ball = m.ball, gap = distance(keeper, ball), reach = feetReach(m, keeper, state);
    if (gap < reach && ball.z < T.oneOnOne.height && m.ballInPenaltyAreaOf(keeper.side)) { take(m, keeper, state, carrier, reach); return; }
    const dive = state.dive;
    if (!dive || dive.feet !== carrier.player.id || m.tick >= dive.land || m.tick - dive.tick < T.keeper.pushTicks) continue;
    // Past the ball and with arms and body into his legs.
    const pace = len2(dive.vx, dive.vy) || 1, dx = carrier.x - keeper.x, dy = carrier.y - keeper.y;
    const ahead = (dx * dive.vx + dy * dive.vy) / pace, beside = Math.abs(dx * dive.vy - dy * dive.vx) / pace;
    if (ahead > 0 && ahead < T.oneOnOne.manAhead && beside < T.oneOnOne.manBeside) {
      note(m, keeper, carrier, 'smother', 'foul');
      m.callFoul(keeper, carrier, false, T.oneOnOne.foulWeight);
      return;
    }
  }
}

function take(m: ArcadeMatch, keeper: ArcadeActor, state: KeeperState, carrier: ArcadeActor, reach: number): void {
  const ball = m.ball, k = T.oneOnOne, { dive } = state, wayX = dive ? dive.vx : keeper.facingX, wayY = dive ? dive.vy : keeper.facingY;
  // How far beside the way he went for it the ball lies: 0 is square in front of him.
  const tight = Math.abs((ball.x - keeper.x) * wayY - (ball.y - keeper.y) * wayX) / (len2(wayX, wayY) || 1) / reach;
  const kind = state.dive ? 'smother' : 'spread', away = m.attackDirection(keeper.side);
  const open = clamp(distance(ball, carrier) - k.openFrom, 0, 0.8);
  const held = k.holds + (m.stat(keeper, 'goalkeeping') - 75) * k.holdsPerSkill + open * k.openGain - tight * k.tightCost
    - (m.stat(carrier, 'dribbling') - 75) * k.holdsPerSkill - Math.max(0, m.hook(carrier, HK.shielding, 0)) * k.shieldCost > 0;
  const touch = { x: ball.x, y: ball.y, z: ball.z };
  if (!m.legalRestartTouch(keeper)) return;
  keeper.contact = { tick: m.tick, ...touch, kind: 'hand', foot: 'right' };
  ball.lastTouch = keeper.side;
  ball.lastTouchPlayerId = keeper.player.id;
  ball.controlledTouch = 0;
  ball.spin = ball.topspin = 0;
  m.football.tackled = null;
  if (m.football.pendingKick?.actorId === carrier.player.id) m.football.pendingKick = null;
  m.startRecovery(carrier, k.stopped);
  (m.football.beatenUntil ??= {})[carrier.player.id] = m.tick + k.lostTicks;
  if (held) {
    ball.ownerId = keeper.player.id;
    ball.vx = ball.vy = ball.vz = 0;
    m.setAction(keeper, state.dive ? 'keeper-catch' : 'keeper-smother', true);
    keeper.decisionCooldown = 0.45;
    m.football.keeperHold = { id: keeper.player.id, sinceTick: m.tick };
    m.football.offsideCandidates = [];
    m.intendedReceiverId = null;
  } else {
    // To the side on which it lies, away from the goal and out of the carrier's way.
    const side = Math.sign(Math.abs(ball.y - keeper.y) > 0.1 ? ball.y - keeper.y : ball.y - FIELD_WIDTH / 2) || 1;
    Object.assign(ball, { ownerId: null, vx: away * k.pokePace * 0.35, vy: side * k.pokePace, vz: 1.2 });
    if (!state.dive) m.setAction(keeper, 'keeper-smother', true);
    m.football.rebound = { side: carrier.side, untilTick: m.tick + T.rebound.ticks };
  }
  state.duel = undefined;
  state.phase = 'contact'; state.since = m.tick;
  state.until = m.tick + (held && !state.dive ? 40 : T.keeper.contactTicks);
  if (!state.dive) keeper.actionTarget = touch;
  m.adjustRating(keeper.player.id, 0.14);
  m.addFocus(keeper.side, 4);
  note(m, keeper, carrier, kind, held ? 'won' : 'poked');
}

function note(m: ArcadeMatch, keeper: ArcadeActor, carrier: ArcadeActor, kind: 'smother' | 'spread', outcome: 'won' | 'poked' | 'missed' | 'foul'): void {
  const dx = carrier.x - keeper.x, dy = carrier.y - keeper.y, gap = len2(dx, dy) || 1;
  const speed = Math.max(0, ((keeper.vx - carrier.vx) * dx + (keeper.vy - carrier.vy) * dy) / gap);
  m.football.lastKeeperDuel = { tick: m.tick, keeperId: keeper.player.id, carrierId: carrier.player.id, kind, outcome, x: (keeper.x + carrier.x) / 2, y: (keeper.y + carrier.y) / 2, speed };
}
/** He lies there and has touched nothing. */
export function missedAtFeet(m: ArcadeMatch, keeper: ArcadeActor, carrierId: string): void {
  m.football.lastKeeperDuel = { tick: m.tick, keeperId: keeper.player.id, carrierId, kind: 'smother', outcome: 'missed', x: keeper.x, y: keeper.y, speed: 0 };
}

/** The keeper who is showing what he will do to this carrier, or has just done it. */
export function keeperAgainst(m: ArcadeMatch, carrier: ArcadeActor): ArcadeActor | undefined {
  return m.actors.find((actor) => actor.active && actor.side !== carrier.side && actor.player.positionGroup === 'GK'
    && (actor.keeper?.duel?.carrierId === carrier.player.id || actor.keeper?.dive?.feet === carrier.player.id));
}

/** A trick in front of a keeper who is about to go: he keeps to what he has shown. */
export function foolKeeper(keeper: ArcadeActor): void {
  const duel = keeper.keeper?.duel;
  if (duel && duel.kind !== 'stay') duel.fooled = true;
}

/** A feinted shot draws him down at once, where the ball is now. */
export function biteAtFeint(m: ArcadeMatch, keeper: ArcadeActor, carrier: ArcadeActor): void {
  const state = keeper.keeper, duel = state?.duel;
  if (duel?.carrierId === carrier.player.id && duel.kind !== 'stay') { duel.fooled = true; return; }
  // Whoever keeps goal by hand is fooled by his own eyes or not at all.
  if (!state || state.dive || state.phase === 'contact' || state.phase === 'recover' || keepsByHand(m, keeper) || opponentThrough(m, keeper) !== carrier || distance(keeper, m.ball) > T.oneOnOne.bites) return;
  if (!m.rng.bool(clamp(1 - m.stat(keeper, 'goalkeeping') / 220 - (m.aiLevel(keeper.side) === 'hard' ? 0.15 : 0), 0.2, 0.9))) return;
  begin(m, keeper, state, carrier, 'smother', ballThen(m, carrier, 6));
  Object.assign(state.duel!, { at: m.tick + T.oneOnOne.biteTicks, until: m.tick + T.oneOnOne.biteTicks + 1, fooled: true });
}
