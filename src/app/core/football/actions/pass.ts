import { AssistPreset, PassTarget } from '../../../models/match.model';
import { clamp, power as raise } from '../../util';
import { isDown } from '../action-timing';
import { BALL_PHYSICS, BALL_RADIUS } from '../ball-physics';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, distance, len2 } from '../match-types';
import { passLanePressure } from '../pitch-analysis';
import { HK } from '../../rpg/effects';
import { partnerBonus } from '../../rpg/partners';
import { canUse } from '../../rpg/stat-block';
import { MATCH_TUNING as T } from '../tuning';
import { strengthsOf } from '../ai/strengths';
import { styleOf } from '../ai/style';
import { type ReleasePlan, holdsBall, planRelease } from './release';
import type { ArcadeMatch } from '../../services/arcade-match';

export function inCrossingZone(m: ArcadeMatch, actor: ArcadeActor): boolean {
  const goalDistance = m.attackDirection(actor.side) > 0 ? FIELD_LENGTH - actor.x : actor.x;
  return goalDistance < 34 * FIELD_LENGTH / 105 && Math.abs(actor.y - FIELD_WIDTH / 2) > 13 * FIELD_WIDTH / 68;
}

/** Where a cross is aimed (ahead of the runner), how fast it leaves and how high. Pure: the aim preview uses it too. */
export function crossLaunch(origin: Pick<ArcadeActor, 'x' | 'y'>, runner: ArcadeActor, driven: boolean, power: number): { dx: number; dy: number; length: number; speed: number; vz: number } {
  const rough = distance(origin, runner);
  const speed = driven ? clamp(14 + rough * 0.35 + power * 4, 16, 26) : clamp(12 + rough * 0.3 + power * 5, 14, 24);
  const flight = rough / speed;
  const targetX = clamp(runner.x + runner.vx * flight * 0.8, 1, FIELD_LENGTH - 1);
  const targetY = clamp(runner.y + runner.vy * flight * 0.8, 1, FIELD_WIDTH - 1);
  const dx = targetX - origin.x, dy = targetY - origin.y, length = len2(dx, dy) || 1;
  const time = length / speed;
  // High crosses arrive at about 1.8 m (header height); driven crosses skim the grass.
  const vz = driven ? 0.6 : clamp((1.7 + 4.905 * time * time) / time, 3, 11);
  return { dx, dy, length, speed, vz };
}

/** Delivery to the best-placed runner in the box, timed to arrive at head height (high) or at the feet (driven). */
export function cross(m: ArcadeMatch, actor: ArcadeActor, driven: boolean, power: number, aimX = 0, aimY = 0, curl = 0, forced?: ArcadeActor, accuracy = 1): boolean {
  if (m.ball.ownerId !== actor.player.id) return false;
  const direction = m.attackDirection(actor.side);
  const teammates = m.actors.filter(candidate => candidate.active && candidate.side === actor.side && candidate.player.id !== actor.player.id);
  const runner = forced ?? crossRunner(m, actor, aimX, aimY, driven, power);
  if (!runner) return false;
  const { dx, dy, length, speed, vz } = crossLaunch(m.isHumanControlled(actor) ? m.ball : actor, runner, driven, power);
  const pressure = clamp((5 - m.closestOpponent(actor)) / 5, 0, 1);
  const error = m.rng.normal(0, m.hook(actor, HK.passError, ((100 - m.stat(actor,'passing')) / 100 * 0.07 + pressure * 0.04) * accuracy));
  const cos = Math.cos(error), sin = Math.sin(error);
  const px = dx / length * cos - dy / length * sin, py = dx / length * sin + dy / length * cos;
  m.registerPass(actor, runner, teammates);
  if (m.isHumanControlled(actor)) m.selectReceiver(runner);
  // Crosses bend in towards goal (an in-swinger), more with a good curve.
  const inward = Math.sign(direction * (FIELD_WIDTH / 2 - actor.y)) || 1;
  const bend = Math.abs(curl) > CURL_DEADZONE ? curl : inward;
  m.releaseBall(actor, px * speed, py * speed, vz, m.hook(actor, HK.curve, 3 * bend));
  m.setAction(actor, driven ? 'pass' : 'lob');
  return true;
}

/** The team-mate a cross is aimed at. The stick chooses: a direction picks the runner that way, pulling back looks for the cut-back at the edge of the box. */
export function crossRunner(m: ArcadeMatch, actor: ArcadeActor, aimX: number, aimY: number, driven = false, power = 0.7): ArcadeActor | undefined {
  const human = m.isHumanControlled(actor);
  if (human && m.config.assist === 'manual' && len2(aimX, aimY) > 0.35) return undefined;
  const direction = m.attackDirection(actor.side);
  const goalX = direction > 0 ? FIELD_LENGTH : 0;
  const aim = len2(aimX, aimY);
  const stick = aim > 0.35;
  const cutBack = stick && aimX * direction < -0.4;
  const depthScale = FIELD_LENGTH / 105;
  const widthScale = FIELD_WIDTH / 68;
  const kept = human ? keptTarget(m, driven ? 'through' : 'lob', aimX, aimY) : undefined;
  const room = (candidate: ArcadeActor) => candidate.player.id === kept?.id ? T.pass.keepRange : 0;
  // A side that plays down the wings also crosses from further out, to men who are still on their way into the area.
  const far = (18 + (human ? 0 : styleOf(m.teamOf(actor.side)).wing * T.style.wingCross)) * depthScale;
  return m.actors
    .filter(candidate => candidate.active && candidate.side === actor.side && candidate.player.id !== actor.player.id
      && candidate.player.positionGroup !== 'GK' && Math.abs(candidate.y - FIELD_WIDTH / 2) < 17 * widthScale + room(candidate)
      && (cutBack ? Math.abs(goalX - candidate.x) > 9 * depthScale - room(candidate) && Math.abs(goalX - candidate.x) < 30 * depthScale + room(candidate)
        : Math.abs(goalX - candidate.x) < far + room(candidate)))
    .map(candidate => {
      const launch = human ? crossLaunch(m.ball, candidate, driven, power) : undefined;
      const dx = launch?.dx ?? candidate.x - actor.x, dy = launch?.dy ?? candidate.y - actor.y;
      const gap = len2(dx, dy) || 1;
      const alignment = stick && !cutBack ? (dx * aimX + dy * aimY) / (gap * aim) : 0;
      const lane = launch ? passLanePressure({ x: m.ball.x, y: m.ball.y, side: actor.side },
        { x: m.ball.x + dx, y: m.ball.y + dy }, m.actors, T.pass.laneBlur) : m.passLanePressure(actor, candidate);
      return { candidate, score: lane * (human && !driven ? 0.55 : 1.4) + Math.abs(candidate.y - FIELD_WIDTH / 2) * 0.05
        + (human ? Math.abs(gap - (12 + power * 27)) * 0.04 : 0)
        + Math.abs(goalX - candidate.x) * 0.04 - Math.max(0, candidate.vx * direction) * 0.08 - (candidate.player.id === kept?.id ? kept.stick : 0) + (m.isOffside(candidate, actor) ? T.ai.offsideRiskPenalty : 0) - alignment * 1.6
        - (human ? 0 : strengthsOf(candidate.player, m.teamOf(actor.side)).target * T.star.drawsCross) };
    })
    .sort((a, b) => a.score - b.score)[0]?.candidate;
}

/** Bookkeeping shared by passes and crosses: stats, offside snapshot at the moment of release, receiver. */
export function registerPass(m: ArcadeMatch, actor: ArcadeActor, target: ArcadeActor | undefined, teammates: readonly ArcadeActor[]): void {
  m.passAttempts[actor.side]++;
  m.stats(actor.side).passesAttempted++;
  m.lastPasser = { id: actor.player.id, side: actor.side, at: m.elapsed };
  m.passOriginX = actor.x;
  m.football.interceptTried = [];
  m.football.offsideCandidates = teammates.filter(candidate => m.isOffside(candidate, actor)).map(candidate => candidate.player.id);
  m.pendingOffsideTargetId = target && m.isOffside(target, actor) ? target.player.id : null;
  m.intendedReceiverId = target?.player.id ?? null;
  m.activeShot = null;
}

/** The intended receiver of a human pass is controlled at once; the stick already steers his run. */
export function selectReceiver(m: ArcadeMatch, receiver: ArcadeActor): void {
  if (m.config.playerLockId || (m.config.autoSwitch ?? 'receivers') === 'manual' || receiver.player.positionGroup === 'GK') return;
  m.selectedPlayerId = receiver.player.id;
  // Whoever wanted this very man with the button and was a moment late has him now: his press only confirms it.
  const marks = m.football.switchMarks;
  if (marks?.tick === m.tick && marks.first === receiver.player.id) m.football.autoSwitch = { tick: m.tick, marked: receiver.player.id };
  m.football.selectionUntilTick = m.tick + 45;
  m.football.switchCandidate = null;
}

/** Stick deflection below this is no curl input. */
export const CURL_DEADZONE = 0.15;

export type PassKind = keyof typeof T.pass.power;

export function passKind(through: boolean, lob: boolean, sharp: boolean): PassKind {
  if (lob) return through ? 'lofted' : 'lob';
  return sharp ? through ? 'sharpThrough' : 'sharp' : through ? 'through' : 'ground';
}

/** Share of a full charge in a power value: the shortest tap is 0.3 (see `charge`). */
export const chargeOf = (power: number): number => clamp((power - 0.3) / 0.7, 0, 1);

/** The distance in metres a charge of this kind of pass is meant for. */
export function passReach(kind: PassKind, power: number): number {
  const curve = T.pass.power[kind];
  return curve.tap + (curve.full - curve.tap) * raise(chargeOf(power), curve.bend);
}

/** How fast the ball leaves (m/s) for a distance and a charge. */
export function passSpeed(kind: PassKind, reach: number, power: number): number {
  const curve = T.pass.power[kind];
  return Math.min(curve.max, curve.base + curve.perMetre * reach + curve.charge * chargeOf(power));
}

/**
 * How far a pass to a man `length` metres away is really played. The assistance adds up to `help` metres to a pass that is hit too softly
 * and takes up to `forgive` off one that is hit too hard. What goes beyond stays as it is: the ball falls short or runs on past him.
 */
export function playedReach(kind: PassKind, length: number, power: number, { help, forgive }: { help: number; forgive: number }): number {
  const meant = passReach(kind, power);
  return clamp(length, meant - forgive, meant + help);
}

/** Metres by which a pass runs past its man, 0 when it is hit right or too softly. */
export function overrun(m: ArcadeMatch, actor: ArcadeActor, kind: PassKind, length: number, power: number): number {
  return Math.max(0, passReach(kind, power) - aidOf(m, actor).forgive - length);
}

/** The charge that plays a pass of this length as firmly as it goes without running on: what the AI presses. */
export function chargeForPass(kind: PassKind, length: number): number {
  const curve = T.pass.power[kind];
  const share = clamp((length + T.pass.aid.balanced.forgive * 0.9 - curve.tap) / (curve.full - curve.tap), 0, 1);
  return clamp(0.3 + 0.7 * raise(share, 1 / curve.bend), 0.3, 0.95);
}

export function aidOf(m: ArcadeMatch, actor: ArcadeActor): { help: number; forgive: number } {
  return T.pass.aid[m.isHumanControlled(actor) ? m.config.assist : 'balanced'];
}

/** The receiver the player was shown a tick ago for this button, and the lead he has over the others: a big one while he is new and the stick rests. */
export function keptTarget(m: ArcadeMatch, kind: PassButton, aimX: number, aimY: number): { id: string; stick: number } | undefined {
  const shown = m.football.passTarget;
  if (!shown || shown.kind !== kind || m.tick - shown.tick > 1) return undefined;
  const fresh = m.tick - (shown.since ?? 0) < (shown.charging ? T.pass.holdTicks : T.pass.aimTicks)
    && sameDirection(shown.fromX ?? shown.aimX, shown.fromY ?? shown.aimY, aimX, aimY) > Math.cos(T.pass.holdTurn);
  return { id: shown.id, stick: fresh ? T.pass.holdStick : T.pass.stick };
}

/** Cosine of the angle between two directions. */
function sameDirection(ax: number, ay: number, bx: number, by: number): number {
  return (ax * bx + ay * by) / ((len2(ax, ay) || 1) * (len2(bx, by) || 1));
}

export interface PassPlan { teammates: ArcadeActor[]; target: ArcadeActor | undefined; dx: number; dy: number; length: number }

/** Who a pass goes to and where exactly it is aimed, before any execution error. Pure: the aim preview uses it too. */
export function passPlan(m: ArcadeMatch, actor: ArcadeActor, through: boolean, lob: boolean, power: number, aimX: number, aimY: number, forced?: ArcadeActor, sharp = false): PassPlan {
  const aimLength = len2(aimX, aimY) || 1;
  const nx = aimX / aimLength;
  const ny = aimY / aimLength;
  const assistCone: Record<AssistPreset, number> = { assisted: Math.PI * 0.38, balanced: Math.PI * 0.22, manual: 0 };
  const humanPass = m.isHumanControlled(actor);
  const teammates = m.actors.filter((candidate) => candidate.active && candidate.side === actor.side && candidate.player.id !== actor.player.id);
  const kind = passKind(through, lob, sharp), reach = passReach(kind, power);
  if (humanPass && !lob) return groundPassPlan(m, actor, teammates, through, power, nx, ny, assistCone[m.config.assist], forced, sharp);
  const kept = humanPass ? keptTarget(m, through ? 'through' : 'lob', aimX, aimY) : undefined, aid = aidOf(m, actor);
  const targetOptions = teammates
    .map((candidate) => {
      const dx = candidate.x - actor.x;
      const dy = candidate.y - actor.y;
      const length = len2(dx, dy) || 1;
      const angle = Math.acos(clamp((dx / length) * nx + (dy / length) * ny, -1, 1));
      const lanePressure = humanPass ? passLanePressure(actor, candidate, m.actors, T.pass.laneBlur) : m.passLanePressure(actor, candidate);
      const runBonus = through ? Math.max(0, (candidate.vx * m.attackDirection(actor.side) + 1) * 0.12) : 0;
      const forwardGain = (candidate.x - actor.x) * m.attackDirection(actor.side);
      const preferredDistance = m.teamOf(actor.side).tactics.passing === 'direct' ? 25 : m.teamOf(actor.side).tactics.passing === 'short' ? 10 : 17;
      return { candidate, angle, length, lanePressure, score: angle * (humanPass ? 2.2 : 0.25) - (candidate.player.id === kept?.id ? kept.stick : 0) + Math.abs(length - (humanPass ? reach : preferredDistance)) * 0.035 + (humanPass ? Math.max(0, length - reach - aid.help) * T.pass.outOfReach : 0) + lanePressure * (humanPass ? 0.45 : T.ai.laneCaution) - runBonus - (humanPass ? 0 : forwardGain * 0.025) + (m.isOffside(candidate, actor) ? T.ai.offsideRiskPenalty * 0.8 : 0) };
    })
    .sort((a, b) => a.score - b.score);
  const assistedOptions = humanPass
    ? targetOptions.filter(({ candidate, angle, length }) => {
      const keep = candidate.player.id === kept?.id;
      return angle <= assistCone[m.config.assist] + (keep ? T.pass.keepAngle : 0) && length < 50 + (keep ? T.pass.keepRange : 0) && !isDown(candidate, m.tick);
    })
    : targetOptions.filter(({ length, lanePressure }) => length < (lob ? 48 : 36) && lanePressure === 0);
  const target = forced ?? (humanPass
    ? m.config.assist === 'manual' ? undefined : assistedOptions[0]?.candidate
    : (assistedOptions.length ? assistedOptions : targetOptions)[0]?.candidate);
  const manualTarget = { x: actor.x + nx * reach, y: actor.y + ny * reach };
  const rawDistance = target ? distance(actor, target) : len2(manualTarget.x - actor.x, manualTarget.y - actor.y);
  const travelEstimate = rawDistance / 19;
  // A through ball is played into the space ahead of the runner, further with more power.
  const lead = through ? m.hook(actor, HK.throughLead, clamp(4 + power * 9, 4, 13)) : 0;
  // The lead follows the runner's own path (blended with the direction of attack); a standing receiver gets it towards goal.
  let leadX = m.attackDirection(actor.side), leadY = 0;
  const runSpeed = target ? len2(target.vx, target.vy) : 0;
  if (target && lead > 0 && runSpeed > 1.2) {
    leadX = (target.vx / runSpeed) * 0.7 + leadX * 0.3;
    leadY = (target.vy / runSpeed) * 0.7;
    const leadLength = len2(leadX, leadY) || 1;
    leadX /= leadLength; leadY /= leadLength;
  }
  const targetX = target ? clamp(target.x + target.vx * travelEstimate * 0.65 + leadX * lead, 1, FIELD_LENGTH - 1) : manualTarget.x;
  const targetY = target ? clamp(target.y + target.vy * travelEstimate * 0.65 + leadY * lead, 1, FIELD_WIDTH - 1) : manualTarget.y;
  const dx = targetX - actor.x;
  const dy = targetY - actor.y;
  const length = len2(dx, dy) || 1;
  return { teammates, target, dx, dy, length };
}

function groundPassPlan(m: ArcadeMatch, actor: ArcadeActor, teammates: ArcadeActor[], through: boolean, power: number,
  nx: number, ny: number, cone: number, forced: ArcadeActor | undefined, sharp: boolean): PassPlan {
  const origin = m.ball.ownerId === actor.player.id ? m.ball : actor;
  const kind = passKind(through, false, sharp), aid = aidOf(m, actor);
  const manualDistance = passReach(kind, power);
  const kept = keptTarget(m, through ? 'through' : 'pass', nx, ny);
  const lead = through ? m.hook(actor, HK.throughLead, clamp(4 + power * 9, 4, 13)) : 0;
  const dir = m.attackDirection(actor.side);
  const drag = BALL_PHYSICS.rollingDrag[m.config.weather === 'clear' ? 'dry' : 'wet'];
  let dx = nx * manualDistance, dy = ny * manualDistance, length = len2(dx, dy) || 1;
  let target: ArcadeActor | undefined;
  let bestScore = Infinity;
  if (!forced && m.config.assist === 'manual') return { teammates, target, dx, dy, length };

  for (const candidate of forced ? [forced] : teammates) {
    if (!forced && isDown(candidate, m.tick)) continue;
    const runnerSpeed = len2(candidate.vx, candidate.vy);
    const movingRun = through && runnerSpeed > 1.2;
    const leadX = movingRun ? candidate.vx / runnerSpeed * 0.7 + dir * 0.3 : dir;
    const leadY = movingRun ? candidate.vy / runnerSpeed * 0.7 : 0;
    const leadLength = len2(leadX, leadY) || 1;
    const baseX = candidate.x + leadX / leadLength * lead, baseY = candidate.y + leadY / leadLength * lead;
    let targetX = baseX, targetY = baseY;
    let flight = 0;
    // Re-evaluate the travel time after leading the runner: the diagonal can be longer than the pass to his feet.
    for (let i = 0; i < 3; i++) {
      const span = len2(targetX - origin.x, targetY - origin.y);
      const speed = passSpeed(kind, playedReach(kind, span, power, aid), power);
      flight = Math.min(1.9, -Math.log1p(-clamp(span * drag / speed, 0, 0.65)) / drag);
      targetX = clamp(baseX + candidate.vx * flight * 0.95, 1, FIELD_LENGTH - 1);
      targetY = clamp(baseY + candidate.vy * flight * 0.95, 1, FIELD_WIDTH - 1);
    }
    const offsetX = targetX - origin.x, offsetY = targetY - origin.y, span = len2(offsetX, offsetY) || 1;
    const angle = Math.acos(clamp((offsetX * nx + offsetY * ny) / span, -1, 1));
    const feetX = candidate.x - origin.x, feetY = candidate.y - origin.y;
    const feetAngle = Math.acos(clamp((feetX * nx + feetY * ny) / (len2(feetX, feetY) || 1), -1, 1));
    const aimedAngle = Math.min(feetAngle, angle);
    const keep = candidate.player.id === kept?.id;
    if (!forced && (aimedAngle > cone + (keep ? T.pass.keepAngle : 0) || span >= 50 + (keep ? T.pass.keepRange : 0))) continue;
    const lane = passLanePressure({ x: origin.x, y: origin.y, side: actor.side }, { x: targetX, y: targetY }, m.actors, T.pass.laneBlur);
    const score = (aimedAngle * 1.8 + angle * 0.4) + Math.abs(span - manualDistance) * 0.032 + Math.max(0, span - manualDistance - aid.help) * T.pass.outOfReach + lane * 0.56 + flight * 0.12
      - (movingRun ? Math.max(0, candidate.vx * dir) * 0.11 : 0) - (keep ? kept!.stick : 0) + (m.isOffside(candidate, actor) ? T.ai.offsideRiskPenalty * 0.8 : 0);
    if (score >= bestScore) continue;
    bestScore = score;
    target = candidate;
    dx = offsetX; dy = offsetY; length = span;
  }
  return { teammates, target, dx, dy, length };
}

/** Speed and lift of a pass over the planned distance. An overcharged one is hit for a longer way than the man is away. */
export function passLaunch(m: ArcadeMatch, actor: ArcadeActor, plan: PassPlan, through: boolean, lob: boolean, power: number, sharp: boolean): { speed: number; vz: number } {
  const kind = passKind(through, lob, sharp);
  const reach = plan.target ? playedReach(kind, plan.length, power, aidOf(m, actor)) : plan.length;
  const speed = passSpeed(kind, reach, power);
  const hang = reach / speed * 4.905;
  const vz = kind === 'lofted' ? clamp(hang * 0.8 + 0.3, 2.5, 7) : lob ? clamp(hang + 0.5, 3, 10) : sharp ? 0.05 : 0.15;
  return { speed, vz };
}

export type PassButton = 'pass' | 'through' | 'lob';
/** What a pass button turns into in the present situation, and whom it goes to. */
export interface PassChoice { cross: boolean; through: boolean; lob: boolean; sharp: boolean; target: ArcadeActor | undefined; plan?: PassPlan; /** Out of the keeper's hands. */ release?: ReleasePlan }

/**
 * The one answer to "what happens if this button is let go now": a cross near the goal line, otherwise a pass, with the man it is meant
 * for. The kick itself, the choice kept while charging and the marker on the grass all ask here.
 */
export function choosePass(m: ArcadeMatch, actor: ArcadeActor, button: PassButton, power: number, aimX: number, aimY: number, sharp: boolean, chip: boolean): PassChoice {
  const through = button === 'through';
  if (holdsBall(m, actor)) {
    const release = planRelease(m, actor, button, power, aimX, aimY);
    return { cross: false, through: false, lob: release.kind === 'punt', sharp: false, target: release.target, release };
  }
  if (button !== 'pass' && inCrossingZone(m, actor)) {
    const target = crossRunner(m, actor, aimX, aimY, through, power);
    if (target) return { cross: true, through, lob: !through, sharp: false, target };
  }
  const lob = button === 'lob' || (through && chip), flat = sharp && !lob;
  const plan = passPlan(m, actor, through, lob, power, aimX, aimY, undefined, flat);
  return { cross: false, through, lob, sharp: flat, target: plan.target, plan };
}

/**
 * The man of a moment ago, when a fresh look finds nobody at all: at the edge of reach he would vanish and be back a few ticks later. Only while
 * the ball still gets to him, that is within a slightly wider cone and range, and never from the keeper's hands, where the throw has its limit.
 */
function graceTarget(m: ArcadeMatch, actor: ArcadeActor, last: PassTarget, power: number, aimX: number, aimY: number, sharp: boolean, chip: boolean): ArcadeActor | undefined {
  if (m.tick - (last.lostTick ?? m.tick) >= T.pass.graceTicks || holdsBall(m, actor)) return undefined;
  const mate = m.actors.find((candidate) => candidate.active && candidate.player.id === last.id);
  if (!mate || isDown(mate, m.tick)) return undefined;
  const cone = m.config.assist === 'assisted' ? Math.PI * 0.38 : Math.PI * 0.22, lob = last.kind === 'lob' || (last.kind === 'through' && chip);
  const { dx, dy, length } = passPlan(m, actor, last.kind === 'through', lob, power, aimX, aimY, mate, sharp && !lob);
  const near = Math.max(sameDirection(dx, dy, aimX, aimY), sameDirection(mate.x - actor.x, mate.y - actor.y, aimX, aimY));
  return length < 50 + T.pass.keepRange + T.pass.graceRange && near >= Math.cos(cone + T.pass.keepAngle + T.pass.graceAngle) ? mate : undefined;
}

/** Keeps the receiver of the pass the player is charging, or would play with a tap. Runs once per tick with the ball at his feet. */
export function updatePassTarget(m: ArcadeMatch, actor: ArcadeActor, button: PassButton | null, power: number, aimX: number, aimY: number, sharp: boolean, chip: boolean): void {
  const kind = button ?? 'pass';
  let { target } = choosePass(m, actor, kind, power, aimX, aimY, sharp, chip);
  const last = m.football.passTarget, running = !!last && last.kind === kind && m.tick - last.tick <= 1;
  // Never straight back to the man who was given up a moment ago, unless the stick has been turned to him.
  if (running && target && target.player.id === last.leftId && m.tick - (last.since ?? 0) < T.pass.returnTicks
    && sameDirection(last.fromX ?? last.aimX, last.fromY ?? last.aimY, aimX, aimY) > Math.cos(T.pass.holdTurn)) {
    target = m.actors.find((mate) => mate.active && mate.player.id === last.id && !isDown(mate, m.tick)) ?? target;
  }
  const lost = !target && running;
  if (lost) target = graceTarget(m, actor, last, power, aimX, aimY, sharp, chip);
  const same = running && !!target && last.id === target.player.id;
  m.football.passTarget = target ? { id: target.player.id, kind, tick: m.tick, charging: button !== null, sharp, chip, aimX, aimY,
    since: same ? last.since ?? m.tick : m.tick, fromX: same ? last.fromX ?? aimX : aimX, fromY: same ? last.fromY ?? aimY : aimY,
    ...(running && (same ? last.leftId && { leftId: last.leftId } : { leftId: last.id })), ...(lost && { lostTick: last.lostTick ?? m.tick }) } : null;
}

/** The man shown a tick ago gets the ball, as long as the button and the direction are still the ones he was shown for. */
export function shownReceiver(m: ArcadeMatch, button: PassButton, aimX: number, aimY: number, sharp: boolean, chip: boolean): string | undefined {
  const shown = m.football.passTarget;
  if (!shown || !shown.charging || shown.kind !== button || shown.sharp !== sharp || shown.chip !== chip || m.tick - shown.tick > 1) return undefined;
  return sameDirection(shown.aimX, shown.aimY, aimX, aimY) > 0.97 ? shown.id : undefined;
}

/** A stick that springs back in the very tick the button is let go does not turn the pass round: the last direction counts. */
export function releasedAim(m: ArcadeMatch, button: PassButton, aimX: number, aimY: number, neutral: boolean): { aimX: number; aimY: number } {
  const shown = m.football.passTarget;
  return neutral && shown?.charging && shown.kind === button && m.tick - shown.tick <= 1 ? { aimX: shown.aimX, aimY: shown.aimY } : { aimX, aimY };
}

/** How much of the error of a pass is left: the same for everybody, and the assistance of a player takes some more of it away. */
export function passSpread(m: ArcadeMatch, byHand: boolean): number {
  return byHand ? T.pass.spread * T.pass.steadies[m.config.assist] : T.pass.spread;
}

export function pass(m: ArcadeMatch, actor: ArcadeActor, through: boolean, lob: boolean, power: number, aimX: number, aimY: number, forced?: ArcadeActor, sharp = false, curl = 0, accuracy = 1): void {
  if (m.ball.ownerId !== actor.player.id) return;
  const humanPass = m.isHumanControlled(actor);
  const plan = passPlan(m, actor, through, lob, power, aimX, aimY, forced, sharp);
  const { teammates, target, dx, dy, length } = plan;
  const pressure = clamp((5 - m.closestOpponent(actor)) / 5, 0, 1);
  // Lateral side relative to the passer's facing, so the weak foot survives the change of ends.
  const lateral = actor.facingX * dy - actor.facingY * dx;
  const weakFoot = actor.player.foot !== 'Both' && ((actor.player.foot === 'Right' && lateral < -1) || (actor.player.foot === 'Left' && lateral > 1)) ? 1 : 0;
  const fatigue = actor.stamina < 30 ? (30 - actor.stamina) / 30 : 0;
  // A sharp pass is hit harder and flatter; the shorter flight leaves less room for the receiver and the error is larger.
  const flat = sharp && !lob;
  // A duo partner at the other end: the bond makes the pass a little cleaner (managed club only).
  // The trivela pass: bent with the outside of the boot, it finds its man through traffic a little more often.
  const trivela = !flat && pressure > 0.25 && canUse(m.statsOf(actor), 'trivela-pass') ? 0.88 : 1;
  const partnerPass = (target ? partnerBonus(m.partnerStrength(actor, target)).passErrorMul : 1) * trivela;
  const error = m.hook(actor, HK.passError, ((100 - m.stat(actor,'passing')) / 100 * 0.075 + pressure * 0.045 + weakFoot * 0.018 + fatigue * 0.04) * T.pass.skill * (flat ? 1.3 : 1) * accuracy * partnerPass);
  const angleError = m.rng.normal(0, error * passSpread(m, humanPass) * m.composure(actor.side) * T.pass.errorDeviation);
  const cos = Math.cos(angleError);
  const sin = Math.sin(angleError);
  const px = dx / length * cos - dy / length * sin;
  const py = dx / length * sin + dy / length * cos;
  const { speed, vz } = passLaunch(m, actor, plan, through, lob, power, sharp);
  m.registerPass(actor, target, teammates);
  if (humanPass && target) m.selectReceiver(target);
  // A human bends the ball himself (curl input); otherwise a lofted ball drifts a little either way.
  const spin = Math.abs(curl) > CURL_DEADZONE ? curl * (lob ? T.pass.curlLob : T.pass.curlFlat) : lob ? m.rng.float(-2, 2) : 0;
  m.releaseBall(actor, px * speed, py * speed, vz, spin, lob ? -2 : 0);
  m.setAction(actor, lob && !through ? 'lob' : through ? 'through-pass' : 'pass');
}

export function releaseBall(m: ArcadeMatch, actor: ArcadeActor, vx: number, vy: number, vz: number, spin: number, topspin = 0, recoveryTicks = 7): void {
  m.ball.ownerId = null;
  m.startRecovery(actor, recoveryTicks);
  actor.contact = { tick: m.tick, x: m.ball.x, y: m.ball.y, z: m.ball.z, kind: 'foot', foot: actor.player.foot === 'Left' ? 'left' : 'right' };
  // The ball leaves its actual contact point, preserving visual continuity.
  m.ball.z = Math.max(BALL_RADIUS, m.ball.z);
  m.ball.vx = vx;
  m.ball.vy = vy;
  m.ball.vz = vz;
  m.ball.spin = spin;
  m.ball.topspin = topspin;
  m.ball.lastTouch = actor.side;
  m.ball.lastTouchPlayerId = actor.player.id;
  m.ball.controlledTouch = 0;
}
