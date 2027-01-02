import { MatchCheckpoint, PlayerActionState, PendingKick } from '../../../models/match.model';
import { clamp } from '../../util';
import { ACTION_CONTACT_TICKS } from '../action-timing';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, PITCH, distance } from '../match-types';
import { MATCH_TUNING as T } from '../tuning';
import { PassButton, choosePass } from './pass';
import { evadeTackles } from './skill';
import { biteAtFeint } from '../ai/keeper-duel';
import { holdsBall, playRelease, scheduleRelease } from './release';
import type { ArcadeMatch } from '../../services/arcade-match';

/** A released human action: the kick is committed now and the ball is struck ACTION_CONTACT_TICKS later (the wind-up). */
export function executeFootballAction(m: ArcadeMatch, actor: ArcadeActor, action: QueuedAction): void {
  if (m.football.pendingKick) return;
  if (action.kind === 'shoot' && action.feint) { m.feint(actor); return; }
  if (holdsBall(m, actor)) {
    const button = action.kind === 'shoot' ? 'lob' : action.kind;
    const { target, release } = choosePass(m, actor, button, action.power, action.aimX, action.aimY, false, false);
    const shown = action.targetId && m.actors.some((mate) => mate.active && mate.player.id === action.targetId) ? action.targetId : undefined;
    scheduleRelease(m, actor, button, action.power, action.aimX, action.aimY, release!.kind, shown ?? target?.player.id);
    return;
  }
  const { kick, state } = action.kind === 'shoot' ? shotFor(action) : passFor(m, actor, action);
  m.scheduleKick(actor, kick, state);
}

export type QueuedAction = NonNullable<NonNullable<MatchCheckpoint['runtime']['football']>['queuedAction']>;
type Kick = Omit<PendingKick, 'actorId' | 'startTick' | 'contactTick'>;

/** Which shot the buttons ask for. Lob + skill on release is a driven power shot; either alone is a chip or a finesse shot. */
export function shotFor(action: Pick<QueuedAction, 'power' | 'aimX' | 'aimY' | 'chip' | 'finesse' | 'low'>): { kick: Kick & { type: 'shoot' }; state: PlayerActionState } {
  const driven = !!action.chip && action.finesse;
  const chip = !!action.chip && !driven, finesse = action.finesse && !driven, low = action.low && !driven;
  return { kick: { type: 'shoot', power: action.power, aimX: action.aimX, aimY: action.aimY, finesse, low, chip, driven },
    state: chip ? 'chip-shot' : finesse ? 'finesse-shot' : low ? 'low-shot' : 'shot' };
}

/** The pass or cross of a released button, fixed on its man: he may move during the wind-up, but the pass does not change its mind. */
export function passFor(m: ArcadeMatch, actor: ArcadeActor, action: QueuedAction): { kick: Kick; state: PlayerActionState } {
  const button = action.kind as PassButton;
  const { cross, through, lob, sharp, target } = choosePass(m, actor, button, action.power, action.aimX, action.aimY, !!action.sharp, !!action.chip);
  const shown = action.targetId && m.actors.some((mate) => mate.active && mate.player.id === action.targetId) ? action.targetId : undefined;
  const { power, aimX, aimY, curl } = action;
  // He was promised the ball: also when a fresh look a tick later finds somebody else, or nobody.
  const forcedId = shown ?? target?.player.id;
  if (cross) return { kick: { type: 'cross', through, power, aimX, aimY, curl, forcedId }, state: through ? 'pass' : 'lob' };
  return { kick: { type: 'pass', through, lob, power, aimX, aimY, sharp, curl, forcedId }, state: lob && !through ? 'lob' : through ? 'through-pass' : 'pass' };
}

/**
 * Commits a kick: the actor starts the action now, the ball is struck once ACTION_CONTACT_TICKS have passed. A tackle that
 * takes the ball in between (or any other loss of the ball) cancels the strike. Without a wind-up the strike is immediate.
 */
export function scheduleKick(m: ArcadeMatch, actor: ArcadeActor, kick: Omit<PendingKick, 'actorId' | 'startTick' | 'contactTick'>, state: PlayerActionState): void {
  const full: PendingKick = { ...kick, actorId: actor.player.id, startTick: m.tick, contactTick: m.tick + (ACTION_CONTACT_TICKS[state] ?? 0) };
  if (full.contactTick <= m.tick) { m.performKick(actor, full); return; }
  m.football.pendingKick = full;
  m.setAction(actor, state, true);
}

export function processPendingKick(m: ArcadeMatch): void {
  const kick = m.football.pendingKick;
  if (!kick) return;
  const actor = m.actors.find((candidate) => candidate.player.id === kick.actorId && candidate.active);
  const aerial = kick.type === 'volley' || kick.type === 'side-volley' || kick.type === 'bicycle-kick' || kick.type === 'flying-header' || kick.type === 'first-time';
  if (!actor || (aerial ? !!m.ball.ownerId : m.ball.ownerId !== actor.player.id)) { m.football.pendingKick = null; return; }
  if (m.tick < kick.contactTick) return;
  m.football.pendingKick = null;
  m.performKick(actor, kick);
}

export function performKick(m: ArcadeMatch, actor: ArcadeActor, kick: PendingKick): void {
  const forced = kick.forcedId ? m.actors.find((candidate) => candidate.active && candidate.side === actor.side && candidate.player.id === kick.forcedId) : undefined;
  switch (kick.type) {
    case 'pass':
      m.pass(actor, !!kick.through, !!kick.lob, kick.power, kick.aimX, kick.aimY, forced, !!kick.sharp, kick.curl ?? 0, kick.accuracy ?? 1);
      return;
    case 'cross':
      if (!m.cross(actor, !!kick.through, kick.power, kick.aimX, kick.aimY, kick.curl ?? 0, forced, kick.accuracy ?? 1)) {
        // The runner is gone: the cross is still hit, a hopeful ball into the area in front of goal.
        const direction = m.attackDirection(actor.side);
        const spotX = (direction > 0 ? FIELD_LENGTH : 0) - direction * PITCH.penaltySpot;
        m.pass(actor, false, !kick.through, kick.power, spotX - actor.x, FIELD_WIDTH / 2 - actor.y, undefined, false, kick.curl ?? 0);
      }
      return;
    case 'release':
      playRelease(m, actor, kick.button ?? 'pass', kick.power, kick.aimX, kick.aimY, kick.release ?? 'throw', forced);
      return;
    case 'shoot':
      m.shoot(actor, kick.power, kick.aimX, kick.aimY, !!kick.finesse, !!kick.low, !!kick.chip, !!kick.driven, false, (kick.timed ? 0.6 : 1) * (kick.accuracy ?? 1));
      return;
    default:
      m.strikeAerial(actor, kick);
  }
}

/** Releases the pending kick without touching the ball: a shot becomes a feint, a pass is simply not played. */
export function cancelKick(m: ArcadeMatch, actor: ArcadeActor): void {
  const kick = m.football.pendingKick;
  m.football.pendingKick = null;
  if (!kick) return;
  if (kick.type === 'release') { if (actor.keeper) actor.keeper.release = undefined; }
  else if (kick.type === 'shoot') m.feint(actor);
  else m.setAction(actor, 'carry', true);
}

/** Fake shot: the kicker keeps the ball, defenders close by may bite and are frozen for a moment. */
export function feint(m: ArcadeMatch, actor: ArcadeActor): void {
  m.football.pendingKick = null;
  m.setAction(actor, 'fake-shot', true);
  evadeTackles(m);
  // With the stick to the side the feint becomes a cut: the ball goes across the body, past the man who jumped into the shot.
  const stick = m.isHumanControlled(actor) ? { x: m.previousInput.moveX * m.currentAttackDirection, y: m.previousInput.moveY } : { x: 0, y: 0 };
  const across = actor.facingX * stick.y - actor.facingY * stick.x;
  if (Math.abs(across) > 0.4 && m.ball.ownerId === actor.player.id) {
    const sideX = -actor.facingY * Math.sign(across), sideY = actor.facingX * Math.sign(across);
    actor.vx = actor.vx * 0.4 + sideX * T.feint.cut; actor.vy = actor.vy * 0.4 + sideY * T.feint.cut;
    m.ball.vx = actor.vx + sideX; m.ball.vy = actor.vy + sideY;
    m.ball.controlledTouch = 0;
  } else m.startRecovery(actor, 8);
  const keeper = m.actors.find((other) => other.active && other.side !== actor.side && other.player.positionGroup === 'GK');
  if (keeper) biteAtFeint(m, keeper, actor);
  for (const defender of m.actors) {
    if (!defender.active || defender.side === actor.side || defender.player.positionGroup === 'GK') continue;
    const gap = distance(defender, actor);
    if (gap > 4.5) continue;
    const bite = clamp(0.7 - m.stat(defender, 'defending') / 220 - (m.aiLevel(defender.side) === 'hard' ? 0.1 : 0) - Math.max(0, gap - 2.5) * 0.08, 0.15, 0.8);
    if (!m.rng.bool(bite)) continue;
    defender.tackleCooldown = Math.max(defender.tackleCooldown, T.feint.freezeTicks / 60);
    defender.vx *= 0.25; defender.vy *= 0.25;
    m.startRecovery(defender, T.feint.freezeTicks);
    if (!m.isHumanControlled(defender)) defender.decisionCooldown += T.feint.freezeTicks / 60;
  }
}
