import type { KeeperRelease, MatchCommand } from '../../../models/match.model';
import type { ArcadeMatch } from '../../services/arcade-match';
import { HK } from '../../rpg/effects';
import { clamp } from '../../util';
import { isDown } from '../action-timing';
import { BALL_RADIUS } from '../ball-physics';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, distance, len2 } from '../match-types';
import { closestOpponentDistance, passLanePressure } from '../pitch-analysis';
import { MATCH_TUNING as T } from '../tuning';
import { PassButton, aidOf, chargeOf, keptTarget } from './pass';

/**
 * The ball out of the keeper's hands: rolled to a man close by, thrown over the first opponents, or kicked out of the hands. Each has its own
 * range, accuracy and time to get ready. The preview and the kick itself ask the same plan.
 */
export interface ReleasePlan {
  kind: KeeperRelease;
  target: ArcadeActor | undefined;
  /** From him to where the ball is meant to come down, in metres. */
  dx: number;
  dy: number;
  length: number;
  /** Metres it goes too far for its man. */
  over: number;
  speed: number;
  vz: number;
  /** Height it leaves the hands or the boot at. */
  height: number;
}

export function holdsBall(m: ArcadeMatch, actor: ArcadeActor): boolean {
  return m.football.keeperHold?.id === actor.player.id && m.ball.ownerId === actor.player.id;
}

const BUTTONS = ['pass', 'through', 'lob', 'shoot'] as const;

/**
 * What the buttons mean with the ball in the hands of the player's keeper: there is no shot, that button kicks it out like the lob. A button
 * still down from the dive or the run before it does nothing until it is pressed anew.
 */
export function handsInput(m: ArcadeMatch, input: MatchCommand): MatchCommand {
  const hold = m.football.keeperHold;
  if (!hold || hold.id !== m.selectedPlayerId || m.ball.ownerId !== hold.id) return input;
  if (!hold.stale) {
    hold.stale = BUTTONS.filter((button) => input[button]);
    m.football.queuedAction = null;
    for (const button of BUTTONS) m.actionHeld[button] = 0;
    m.previousInput = { ...m.previousInput, pass: false, through: false, lob: false, shoot: false };
  } else if (hold.stale.length) hold.stale = hold.stale.filter((button) => input[button as (typeof BUTTONS)[number]]);
  const fresh = (button: (typeof BUTTONS)[number]) => input[button] && !hold.stale!.includes(button);
  return { ...input, pass: fresh('pass'), through: fresh('through'), lob: fresh('lob') || fresh('shoot'), shoot: false };
}

/** The distances a tap and a full charge of each button are meant for. */
function meantReach(button: PassButton, power: number): number {
  const { tap, full } = T.keeper.buttons[button];
  return (tap + (full - tap) * chargeOf(power)) * Math.min(1, FIELD_LENGTH / 80);
}

/** How the ball gets to a spot this far away: along the grass when nobody stands in between. */
export function releaseKind(m: ArcadeMatch, keeper: ArcadeActor, to: { x: number; y: number }, length: number): KeeperRelease {
  const { roll, throw: thrown } = T.keeper.release;
  return length > thrown.reach ? 'punt' : length <= roll.reach && passLanePressure(keeper, to, m.actors) === 0 ? 'roll' : 'throw';
}

/** Pace and lift for this way, before any error. */
function launch(kind: KeeperRelease, length: number): { speed: number; vz: number; height: number } {
  const curve = T.keeper.release[kind], reach = Math.min(curve.reach, length), speed = curve.base + curve.perMetre * reach;
  if (kind === 'roll') return { speed, vz: 0, height: curve.height };
  // It comes down a little before him, so that he can take it on the run.
  const seconds = Math.max(0.15, reach * curve.lands / speed);
  return { speed, vz: clamp((4.905 * seconds * seconds + BALL_RADIUS - curve.height) / seconds, -2, 12), height: curve.height };
}

export function planRelease(m: ArcadeMatch, keeper: ArcadeActor, button: PassButton, power: number, aimX: number, aimY: number, forced?: ArcadeActor, kind?: KeeperRelease): ReleasePlan {
  const human = m.isHumanControlled(keeper), aid = aidOf(m, keeper), meant = meantReach(button, power), aim = len2(aimX, aimY) || 1, nx = aimX / aim, ny = aimY / aim;
  const cone = { assisted: Math.PI * 0.38, balanced: Math.PI * 0.24, manual: 0 }[m.config.assist], kept = human ? keptTarget(m, button, aimX, aimY) : undefined;
  let target = forced, best = Infinity;
  if (!forced && m.config.assist !== 'manual') for (const mate of m.actors) {
    if (!mate.active || mate.side !== keeper.side || mate === keeper || isDown(mate, m.tick)) continue;
    const dx = mate.x - keeper.x, dy = mate.y - keeper.y, gap = len2(dx, dy) || 1, keep = mate.player.id === kept?.id;
    const angle = Math.acos(clamp((dx * nx + dy * ny) / gap, -1, 1));
    if (angle > cone + (keep ? T.pass.keepAngle : 0) || gap > T.keeper.release[button === 'lob' ? 'punt' : 'throw'].reach + aid.help / 2) continue;
    // A man with an opponent at his back is no good for a ball he has to wait for.
    const score = angle * 1.9 + Math.abs(gap - meant) * 0.032 + Math.max(0, gap - meant - aid.help) * T.pass.outOfReach
      + clamp((4 - closestOpponentDistance(mate, m.actors)) / 3, 0, 1) * 0.35 - (keep ? kept!.stick : 0) + (m.isOffside(mate, keeper) ? 0.5 : 0);
    if (score < best) { best = score; target = mate; }
  }
  let x = keeper.x + nx * meant, y = keeper.y + ny * meant;
  if (target) {
    const away = distance(keeper, target), seconds = Math.min(2.2, away / (button === 'lob' ? 22 : 16)), dir = m.attackDirection(keeper.side);
    const lead = button === 'through' ? 5 : 0;
    x = target.x + target.vx * seconds * 0.8 + dir * lead;
    y = target.y + target.vy * seconds * 0.8;
  }
  x = clamp(x, 1, FIELD_LENGTH - 1); y = clamp(y, 1, FIELD_WIDTH - 1);
  let dx = x - keeper.x, dy = y - keeper.y, length = len2(dx, dy) || 1, over = 0;
  if (target && human) {
    // Too little or too much on it shows, as with every pass: the assistance only takes the edge off.
    const played = clamp(length, meant - aid.forgive, meant + aid.help);
    over = Math.max(0, played - length);
    dx *= played / length; dy *= played / length; length = played;
  }
  const way = kind ?? (button === 'lob' ? 'punt' : button === 'through' ? 'throw' : releaseKind(m, keeper, { x, y }, length));
  const limit = T.keeper.release[way].reach;
  if (length > limit) { dx *= limit / length; dy *= limit / length; length = limit; }
  return { kind: way, target, dx, dy, length, over, ...launch(way, length) };
}

/** He makes ready: the ball goes into the throwing hand or down towards the boot, and he turns to his man. */
export function scheduleRelease(m: ArcadeMatch, keeper: ArcadeActor, button: PassButton, power: number, aimX: number, aimY: number, kind: KeeperRelease, forcedId?: string): void {
  // On the ground there is no swing: after a dive he stands up first, after a catch on his feet he has the ball safe.
  const state = keeper.keeper ??= { phase: 'position', since: m.tick, until: 0 };
  const from = state.dive?.up ?? (state.phase === 'contact' ? Math.max(m.tick, state.since + T.keeper.contactTicks) : m.tick), at = from + T.keeper.release[kind].ready;
  m.football.pendingKick = { type: 'release', button, release: kind, power, aimX, aimY, forcedId, actorId: keeper.player.id, startTick: m.tick, contactTick: at };
  state.release = { kind, since: from, at };
  if (!state.dive) m.setAction(keeper, 'keeper-ready');
}

/** The ball leaves him, exactly as it was shown, but for his error. */
export function playRelease(m: ArcadeMatch, keeper: ArcadeActor, button: PassButton, power: number, aimX: number, aimY: number, kind: KeeperRelease, forced?: ArcadeActor): void {
  if (m.ball.ownerId !== keeper.player.id) return;
  const plan = planRelease(m, keeper, button, power, aimX, aimY, forced, kind), human = m.isHumanControlled(keeper);
  const assist = human ? { assisted: 0.55, balanced: 0.82, manual: 1.2 }[m.config.assist] : 0.3;
  const skill = m.stat(keeper, 'passing') * 0.5 + m.stat(keeper, 'goalkeeping') * 0.5, curve = T.keeper.release[kind];
  const error = m.rng.normal(0, m.hook(keeper, HK.passError, (0.02 + (100 - skill) / 100 * 0.075) * curve.error) * assist * m.composure(keeper.side) * T.pass.errorDeviation);
  const cos = Math.cos(error), sin = Math.sin(error), nx = plan.dx / plan.length, ny = plan.dy / plan.length;
  // The hand lets go beside the body: the short way from the chest there belongs to the swing.
  m.ball.z = plan.height;
  m.registerPass(keeper, plan.target, m.actors.filter((mate) => mate.active && mate.side === keeper.side && mate !== keeper));
  if (human && plan.target) m.selectReceiver(plan.target);
  m.releaseBall(keeper, (nx * cos - ny * sin) * plan.speed, (nx * sin + ny * cos) * plan.speed, plan.vz, 0, kind === 'punt' ? -1 : 0);
  m.setAction(keeper, kind === 'roll' ? 'keeper-roll' : kind === 'throw' ? 'keeper-throw' : 'keeper-kick', true);
  if (keeper.contact && kind !== 'punt') keeper.contact.kind = 'hand';
  m.football.keeperHold = null;
  if (keeper.keeper) keeper.keeper.release = undefined;
  m.football.keeperRelease = { side: keeper.side, x: keeper.x, y: keeper.y, tick: m.tick, id: keeper.player.id };
}

/** The ball he has just let go of is no longer one for his hands until somebody else has touched it. */
export function gaveItAway(m: ArcadeMatch, keeper: ArcadeActor): boolean {
  return m.football.keeperRelease?.id === keeper.player.id && m.ball.lastTouchPlayerId === keeper.player.id;
}

/** Whoever stands right in front of the keeper may not catch the ball as it leaves his hands; that is a foul, so nobody tries. */
export function blocksRelease(m: ArcadeMatch, actor: ArcadeActor): boolean {
  const release = m.football.keeperRelease;
  if (!release || actor.side === release.side) return false;
  return m.tick - release.tick < T.keeper.clearTicks && distance(m.ball, release) < T.keeper.clearRange;
}
