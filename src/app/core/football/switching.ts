import type { ArcadeMatch } from '../services/arcade-match';
import type { MatchCommand, SwitchRival } from '../../models/match.model';
import { clamp, square } from '../util';
import { ACTION_DURATION_TICKS, actionIsPlaying, isDown } from './action-timing';
import { integrateBall } from './ball-physics';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, MATCH_TICK, PITCH, distance, len2 } from './match-types';
import { ARCADE_MATCH_TUNING, MATCH_TUNING as T } from './tuning';
import { keeperIsAlone } from './ai/keeper';

/**
 * Who gets to the ball first, and whom the switch button takes. Everything but `handleSelection` only looks at the match: no dice, nothing
 * changed, so the marks on the grass and the press ask the same question.
 */

/** The way of the ball over the next seconds, one point every STEP_TICKS: flown and rolled out when it is loose, carried on when somebody has it. */
interface BallPath { key: string; x: Float64Array; y: Float64Array; z: Float64Array }
const STEP_TICKS = 6;
const POINTS = 31;
const STEP = STEP_TICKS / 60;
/** Actions a man has to finish before he can run anywhere. */
const BUSY: ReadonlySet<string> = new Set(['stumble', 'slide', 'injured', 'flying-header', 'bicycle-kick', 'keeper-dive', 'keeper-catch', 'keeper-parry', 'keeper-smother']);

const PATHS = new WeakMap<ArcadeMatch, BallPath>();

function ballPath(m: ArcadeMatch): BallPath {
  const ball = m.ball, owner = m.owner(), from = owner ?? ball;
  const key = `${m.tick}|${ball.ownerId}|${from.x}|${from.y}|${from.vx}|${from.vy}|${ball.z}`;
  let path = PATHS.get(m);
  if (path?.key === key) return path;
  if (!path) PATHS.set(m, path = { key, x: new Float64Array(POINTS), y: new Float64Array(POINTS), z: new Float64Array(POINTS) });
  path.key = key;
  if (owner) {
    for (let i = 0; i < POINTS; i++) {
      // He keeps going the way he runs, but nobody runs straight on for ever.
      const seconds = Math.min(i * STEP, T.switching.carrierSeconds);
      path.x[i] = clamp(owner.x + owner.vx * seconds, 0.8, FIELD_LENGTH - 0.8);
      path.y[i] = clamp(owner.y + owner.vy * seconds, 0.8, FIELD_WIDTH - 0.8);
      path.z[i] = 0;
    }
    return path;
  }
  const { x, y, z, vx, vy, vz, spin, topspin } = ball, wet = m.config.weather !== 'clear';
  const flight = { x, y, z, vx, vy, vz, spin, topspin };
  for (let i = 0; i < POINTS; i++) {
    path.x[i] = clamp(flight.x, 0, FIELD_LENGTH); path.y[i] = clamp(flight.y, 0, FIELD_WIDTH); path.z[i] = flight.z;
    for (let tick = 0; tick < STEP_TICKS; tick++) integrateBall(flight, MATCH_TICK, wet);
  }
  return path;
}

/** On the ground, staggering or in the middle of something he cannot break off: nobody wants to be given him now. */
export function isBusy(m: ArcadeMatch, actor: ArcadeActor): boolean {
  return isDown(actor, m.tick) || (BUSY.has(actor.action) && actionIsPlaying(actor.action, actor.actionStartedTick, m.tick));
}

/** Seconds until this man can start to run: getting up, the end of a slide or a stagger, a leg still swinging, a knock not yet run off. */
export function readyIn(m: ArcadeMatch, actor: ArcadeActor): number {
  const busy = isBusy(m, actor) ? Math.max(0, (ACTION_DURATION_TICKS[actor.action] ?? 0) - (m.tick - actor.actionStartedTick)) / 60 : 0;
  const slowed = Math.max(0, (m.football.recoveryUntil?.[actor.player.id] ?? 0) - m.tick) / 60 * (1 - T.recovery.speed);
  const beaten = Math.max(0, (m.football.beatenUntil?.[actor.player.id] ?? 0) - m.tick) / 60;
  return Math.max(busy, slowed, beaten) + (m.football.sway?.[actor.player.id] ?? 0) * T.switching.swaySeconds;
}

/** Seconds a man needs at a full run to be within reach of a point: his own pace, the momentum he has or has to lose, and the turn. */
export function runTime(m: ArcadeMatch, actor: ArcadeActor, x: number, y: number, top = Math.max(1, m.maxSpeed(actor, true))): number {
  const dx = x - actor.x, dy = y - actor.y, gap = len2(dx, dy);
  const way = Math.max(0, gap - T.switching.reach);
  if (way === 0) return 0;
  const nx = dx / gap, ny = dy / gap, along = actor.vx * nx + actor.vy * ny;
  // What getting up to speed costs, never more than the way itself takes from a standstill.
  const lost = Math.min(square(top - Math.max(0, along)) / (2 * ARCADE_MATCH_TUNING.acceleration * top), 0.5 * Math.sqrt(2 * way / ARCADE_MATCH_TUNING.acceleration));
  const brake = along < 0 ? -along / ARCADE_MATCH_TUNING.braking : 0;
  return way / top + lost + brake + (1 - (actor.facingX * nx + actor.facingY * ny)) * T.switching.turnSeconds;
}

/** Seconds until this man can really meet the ball or its carrier, along the way it is taking. */
export function reachTime(m: ArcadeMatch, actor: ArcadeActor): number {
  if (m.ball.ownerId === actor.player.id) return 0;
  const path = ballPath(m), wait = readyIn(m, actor), top = Math.max(1, m.maxSpeed(actor, true));
  let before = Infinity;
  for (let i = 0; i < POINTS; i++) {
    // Over his head nobody gets it; he has to wait for it to come down.
    if (path.z[i] > T.switching.height) { before = Infinity; continue; }
    const late = wait + runTime(m, actor, path.x[i], path.y[i], top) - i * STEP;
    if (late <= 0) return i === 0 || before === Infinity ? i * STEP : (i - late / (late - before)) * STEP;
    before = late;
  }
  return wait + runTime(m, actor, path.x[POINTS - 1], path.y[POINTS - 1], top);
}

/** The same for choosing a man: behind a carrier who runs at the own goal he is worth less than in front of him. */
function worth(m: ArcadeMatch, actor: ArcadeActor): number {
  const carrier = m.owner();
  const chasing = !!carrier && carrier.side !== actor.side && (actor.x - carrier.x) * m.attackDirection(actor.side) > 1;
  return reachTime(m, actor) + (chasing ? T.switching.wrongSide : 0);
}

/** Taking over the keeper only makes sense for a ball in his own area that he gets to clearly before every defender, and never with a shot on its way. */
export function keeperIsTheMan(m: ArcadeMatch, keeper: ArcadeActor): boolean {
  if (m.activeShot || m.ball.ownerId === keeper.player.id) return false;
  const depth = m.attackDirection(keeper.side) > 0 ? m.ball.x : FIELD_LENGTH - m.ball.x;
  if (depth > PITCH.penaltyDepth || Math.abs(m.ball.y - FIELD_WIDTH / 2) > PITCH.penaltyHalfWidth) return false;
  const own = reachTime(m, keeper);
  return m.actors.every((actor) => !actor.active || actor.side !== keeper.side || actor === keeper || isBusy(m, actor) || reachTime(m, actor) > own + T.switching.keeperLead);
}

/** Whether the carrier is through: he runs at the goal, and no defender can be in his way before he is in the area. `slack` is how much too late that may be (s). */
function isThrough(m: ArcadeMatch, keeper: ArcadeActor, carrier: ArcadeActor | undefined, slack: number): boolean {
  if (!carrier || carrier.side === keeper.side) return false;
  const direction = m.attackDirection(keeper.side), depth = direction > 0 ? carrier.x : FIELD_LENGTH - carrier.x, area = PITCH.penaltyDepth;
  if (depth <= area || depth > T.switching.throughDepth * FIELD_LENGTH / 105 || carrier.vx * direction > -T.switching.throughPace) return false;
  const share = (depth - area) / depth, x = carrier.x - direction * (depth - area), y = carrier.y + (FIELD_WIDTH / 2 - carrier.y) * share;
  const seconds = len2(x - carrier.x, y - carrier.y) / Math.max(1, m.maxSpeed(carrier, true));
  return m.actors.every((actor) => !actor.active || actor.side !== keeper.side || actor === keeper || readyIn(m, actor) + runTime(m, actor, x, y) > seconds - slack);
}

/** Whoever keeps goal by hand is called for when an attacker is through or alone in front of it, and stays until shot and danger are over. */
function calledToGoal(m: ArcadeMatch, keeper: ArcadeActor): boolean {
  if (m.config.keeperControl !== 'manual' || keeper.player.positionGroup !== 'GK' || keeper.side !== m.controlledSide) return false;
  const call = m.football.goalCall, owner = m.owner(), stays = keeper.player.id === m.selectedPlayerId;
  if (call?.refused !== undefined && m.tick - call.refused < T.switching.defendHoldTicks) return false;
  if (stays && (m.activeShot && m.activeShot.side !== keeper.side || keeper.keeper?.dive || keeper.keeper?.phase === 'contact')) return true;
  // Nobody has the use of a keeper for the blink of an eye.
  if (stays && call && owner?.side !== keeper.side && m.tick - call.tick < T.switching.callTicks) return true;
  // Once the call has begun it does not end because a defender gains half a step.
  const begun = stays || m.football.switchCandidate?.id === keeper.player.id;
  return keeperIsAlone(m, keeper, owner, m.attackDirection(keeper.side)) || isThrough(m, keeper, owner, begun ? T.switching.throughSlack : 0);
}

/** The keeper of the player while he is about to be handed over: he already wears the mark of the next man, and the keys already say what they do in goal. */
export function keeperIsNext(m: ArcadeMatch): ArcadeActor | undefined {
  const id = m.football.switchCandidate?.id;
  return m.config.keeperControl === 'manual' && id && id !== m.selectedPlayerId ? m.actors.find((actor) => actor.player.id === id && actor.player.positionGroup === 'GK') : undefined;
}

export interface SwitchWish {
  /** Direction on the pitch the player points in; zero without one. */
  x: number;
  y: number;
  /** A flick or a swipe names a direction and nothing else counts much; with the button it is only a hint. */
  pointed: boolean;
}

/** Everybody the player may take over now instead of the one he has, best first. Men on the ground are never offered. */
export function switchOrder(m: ArcadeMatch, wish: SwitchWish): ArcadeActor[] {
  if (m.config.playerLockId) return [];
  const selected = m.actors.find((actor) => actor.player.id === m.selectedPlayerId);
  const length = len2(wish.x, wish.y), cycle = m.football.switchCycle, marks = m.football.switchMarks;
  const seen = !wish.pointed && cycle && m.tick <= cycle.untilTick ? cycle.ids : [];
  const options: { actor: ArcadeActor; score: number }[] = [];
  for (const actor of m.actors) {
    if (!actor.active || actor.side !== m.controlledSide || actor === selected || seen.includes(actor.player.id) || isBusy(m, actor)) continue;
    if (actor.player.positionGroup === 'GK' && !keeperIsTheMan(m, actor) && !calledToGoal(m, actor)) continue;
    const gap = selected ? distance(actor, selected) : 0;
    const alignment = selected && length > 0.25 && gap > 0.5 ? ((actor.x - selected.x) * wish.x + (actor.y - selected.y) * wish.y) / (gap * length) : 0;
    if (wish.pointed) {
      if (gap < 0.5 || gap > T.switching.pointRange || alignment < 0.5) continue;
      options.push({ actor, score: gap * 0.04 - alignment * 3 });
      continue;
    }
    // The man already marked keeps his mark unless another one is clearly earlier, so that it never jumps to and fro.
    const kept = marks?.first === actor.player.id ? T.switching.stick : marks?.second === actor.player.id ? T.switching.stick / 2 : 0;
    options.push({ actor, score: worth(m, actor) - alignment * T.switching.direction - kept });
  }
  options.sort((a, b) => a.score - b.score);
  return options.map((option) => option.actor);
}

/**
 * The earliest man of the controlled side at the ball, without the keeper; those on the ground only when nobody else is left. In a drill the last
 * man can be sent off: then there is nobody, and whoever was selected stays it until the next try is placed.
 */
export function bestControlledActor(m: ArcadeMatch): ArcadeActor | undefined {
  let best: ArcadeActor | undefined, bestTime = Infinity;
  for (const actor of m.actors) {
    if (!actor.active || actor.side !== m.controlledSide || actor.player.positionGroup === 'GK') continue;
    const time = worth(m, actor) + (isBusy(m, actor) ? 100 : 0);
    if (time < bestTime) { best = actor; bestTime = time; }
  }
  return best ?? m.actors.find((actor) => actor.active && actor.side === m.controlledSide);
}

/** The two men the next presses would take, first and second; null while there is nothing to switch to. */
export function switchTargets(m: ArcadeMatch): { first: string | null; second: string | null } {
  const marks = m.football.switchMarks;
  if (marks && marks.tick === m.tick && marks.from === m.selectedPlayerId) return marks;
  if (afterAutomatic(m) === 'confirms') return { first: null, second: null };
  const command = m.previousInput;
  const [first, second] = switchOrder(m, { x: command.aimX * m.currentAttackDirection, y: command.aimY, pointed: false });
  return { first: first?.player.id ?? null, second: second?.player.id ?? null };
}

/**
 * The automatic was a moment faster than the thumb. A press this soon after it still means the man who was marked before: when the automatic
 * took him, or the man who has just won the ball, it only confirms the choice; otherwise he is taken after all. The marks show the same.
 */
function afterAutomatic(m: ArcadeMatch): ArcadeActor | 'confirms' | undefined {
  const auto = m.football.autoSwitch;
  if (!auto || m.tick - auto.tick > T.switching.confirmTicks) return undefined;
  if (auto.marked === m.selectedPlayerId || m.ball.ownerId === m.selectedPlayerId) return 'confirms';
  return m.actors.find((actor) => actor.player.id === auto.marked && actor.active && !isBusy(m, actor) && (actor.player.positionGroup !== 'GK' || keeperIsTheMan(m, actor) || calledToGoal(m, actor)));
}

/** The automatic and the button, once per tick. */
export function handleSelection(m: ArcadeMatch, input: MatchCommand): void {
  if (m.config.playerLockId) {
    const locked = m.actors.find((actor) => actor.player.id === m.config.playerLockId && actor.active);
    m.selectedPlayerId = (locked ?? bestControlledActor(m))?.player.id ?? m.selectedPlayerId;
    return;
  }
  const human = m.config.controllerMode === 'human';
  if (!m.actors.some((actor) => actor.player.id === m.selectedPlayerId && actor.active)) {
    const next = bestControlledActor(m);
    if (!next) { m.football.switchMarks = null; return; }
    m.selectedPlayerId = next.player.id;
  }
  automatic(m, input);
  if (!human) return;
  const wish = { x: input.aimX * m.currentAttackDirection, y: input.aimY, pointed: false };
  if (len2(input.pickX, input.pickY) > 0.65 && len2(m.previousInput.pickX, m.previousInput.pickY) <= 0.65) {
    const [pick] = switchOrder(m, { x: input.pickX * m.currentAttackDirection, y: input.pickY, pointed: true });
    if (pick) choose(m, pick);
  }
  if (input.switchPlayer && !m.previousInput.switchPlayer) {
    const marks = m.football.switchMarks, meant = afterAutomatic(m);
    if (meant === 'confirms') holdChoice(m);
    else {
      const shown = meant ?? (marks && marks.tick === m.tick - 1 && marks.from === m.selectedPlayerId && sameWish(marks, wish)
        ? m.actors.find((actor) => actor.player.id === marks.first && actor.active && !isBusy(m, actor)) : undefined);
      const next = shown ?? switchOrder(m, wish)[0];
      if (next) {
        const cycle = m.football.switchCycle, ids = cycle && m.tick <= cycle.untilTick ? cycle.ids : [];
        // After a few men the round starts again at the best one.
        m.football.switchCycle = { ids: ids.length + 1 >= T.switching.round ? [] : [...ids, m.selectedPlayerId], untilTick: m.tick + T.switching.roundTicks };
        choose(m, next);
      } else holdChoice(m);
    }
  }
  mark(m, wish);
}

/** Renews the two marks. Somebody new has to be the better one for a moment before a mark leaves its man, unless the player points elsewhere. */
function mark(m: ArcadeMatch, wish: SwitchWish): void {
  const meant = afterAutomatic(m), order = m.rule.phase === 'playing' && meant !== 'confirms' ? switchOrder(m, wish) : [], old = m.football.switchMarks;
  let kept: [string | null, string | null] = [null, null], rivals: [SwitchRival | null, SwitchRival | null] = [null, null];
  if (old && old.tick === m.tick - 1 && sameWish(old, wish)) {
    if (old.from === m.selectedPlayerId) { kept = [old.first, old.second]; rivals = old.rivals; }
    // The first one has just been taken: the second mark is the next press now.
    else if (old.first === m.selectedPlayerId) kept = [old.second, null];
  }
  const settle = (slot: 0 | 1, taken: string | null): string | null => {
    const best = order.find((actor) => actor.player.id !== taken)?.player.id ?? null, id = kept[slot];
    const before = id !== taken ? order.find((actor) => actor.player.id === id) : undefined;
    if (!before || !best || best === id) { rivals[slot] = null; return best; }
    const rival = rivals[slot];
    if (rival?.id !== best) { rivals[slot] = { id: best, sinceTick: m.tick }; return id; }
    if (m.tick - rival.sinceTick < T.switching.settleTicks) return id;
    rivals[slot] = null;
    return best;
  };
  const next = keeperIsNext(m);
  const first = order.length && meant && meant !== 'confirms' ? meant.player.id : next && order.includes(next) ? next.player.id : settle(0, null), second = settle(1, first);
  m.football.switchMarks = { first, second, from: m.selectedPlayerId, tick: m.tick, x: wish.x, y: wish.y, rivals };
}

function sameWish(marks: { x: number; y: number }, wish: SwitchWish): boolean {
  const a = len2(marks.x, marks.y), b = len2(wish.x, wish.y);
  if (a <= 0.25 || b <= 0.25) return a <= 0.25 === b <= 0.25;
  return (marks.x * wish.x + marks.y * wish.y) / (a * b) > 0.8;
}

function choose(m: ArcadeMatch, actor: ArcadeActor): void {
  // Switching away from his keeper he does not want him back for this attack.
  const keeper = m.actors.find((other) => other.player.id === m.selectedPlayerId && other.player.positionGroup === 'GK');
  if (m.football.goalCall) m.football.goalCall = keeper ? { ...m.football.goalCall, refused: m.tick } : null;
  m.selectedPlayerId = actor.player.id;
  holdChoice(m);
}

/** The player has chosen: the automatic keeps its hands off for a while, longer in defence, where he picked his man on purpose. */
function holdChoice(m: ArcadeMatch): void {
  m.football.selectionUntilTick = m.tick + T.switching.holdTicks;
  m.football.manualTick = m.tick;
  m.football.autoSwitch = null;
  m.football.switchCandidate = null;
}

function automatic(m: ArcadeMatch, input: MatchCommand): void {
  const policy = m.config.autoSwitch ?? 'receivers';
  // Keeping goal by hand is a choice of its own: he is handed over whatever the switching does otherwise, and given back afterwards.
  const toGoal = goalChoice(m, input), ready = m.tick >= m.football.selectionUntilTick;
  const candidate = toGoal ?? (!ready || policy === 'manual' && !comesFromGoal(m) ? undefined : automaticChoice(m, input, policy === 'assisted'));
  if (!candidate || candidate.player.id === m.selectedPlayerId) { m.football.switchCandidate = null; return; }
  if (m.football.switchCandidate?.id !== candidate.player.id) m.football.switchCandidate = { id: candidate.player.id, sinceTick: m.tick };
  // With an attacker still on his way there is time to see it coming.
  const wait = toGoal && !keeperIsAlone(m, toGoal, m.owner(), m.attackDirection(toGoal.side)) ? T.switching.callNotice : T.switching.settleTicks;
  if (m.tick - m.football.switchCandidate.sinceTick < wait) return;
  if (toGoal) m.football.goalCall = { tick: m.tick };
  const shown = m.football.switchMarks, marked = shown && shown.tick === m.tick - 1 ? shown.first : null;
  m.selectedPlayerId = candidate.player.id;
  m.football.selectionUntilTick = m.tick + T.switching.autoHoldTicks;
  m.football.autoSwitch = marked ? { tick: m.tick, marked } : null;
  m.football.switchCandidate = null;
  m.football.switchCycle = null;
}

/** The keeper, when an attacker is through and the player keeps goal himself; not out of a tackle, and not against a choice he has just made. */
function goalChoice(m: ArcadeMatch, input: MatchCommand): ArcadeActor | undefined {
  if (m.config.keeperControl !== 'manual' || m.config.controllerMode !== 'human') return undefined;
  const selected = m.selectedPlayerId, keeper = m.actors.find((actor) => actor.active && actor.side === m.controlledSide && actor.player.positionGroup === 'GK');
  if (!keeper || keeper.player.id === selected || m.tick - (m.football.manualTick ?? -100_000) < T.switching.callAfterChoice
    || input.jockey && closeToCarrier(m) || m.football.pendingTackles?.some((tackle) => tackle.actorId === selected)) return undefined;
  return calledToGoal(m, keeper) ? keeper : undefined;
}

/** Holding the jockey button near the carrier he is still in the duel. */
function closeToCarrier(m: ArcadeMatch): boolean {
  const owner = m.owner(), selected = m.actors.find((actor) => actor.player.id === m.selectedPlayerId);
  return !!owner && !!selected && distance(owner, selected) < T.switching.duelRange;
}

/** He has been put in goal and has not switched since. */
function comesFromGoal(m: ArcadeMatch): boolean {
  const call = m.football.goalCall;
  return !!call && call.refused === undefined && m.actors.some((actor) => actor.player.id === m.selectedPlayerId && actor.player.positionGroup === 'GK');
}

function automaticChoice(m: ArcadeMatch, input: MatchCommand, eager: boolean): ArcadeActor | undefined {
  const owner = m.owner();
  if (owner?.side === m.controlledSide) return owner.player.positionGroup === 'GK' ? undefined : owner;
  const selected = m.actors.find((actor) => actor.player.id === m.selectedPlayerId)!;
  // The keeper dives better on his own: he goes back to the computer when a shot comes or the danger has left his area.
  if (selected.player.positionGroup === 'GK') return keeperIsTheMan(m, selected) || calledToGoal(m, selected) ? undefined : bestControlledActor(m);
  if (!owner && !eager) return undefined;
  // A man picked by hand, containing his opponent or in the middle of a tackle is left alone.
  if (m.tick - (m.football.manualTick ?? -100_000) < T.switching.defendHoldTicks || input.jockey || m.football.pendingTackles?.some((tackle) => tackle.actorId === selected.player.id)) return undefined;
  const best = bestControlledActor(m), own = worth(m, selected);
  const lead = eager ? T.switching.eagerLead : T.switching.lead;
  return best && own > T.switching.nearSeconds && own - worth(m, best) > lead ? best : undefined;
}
