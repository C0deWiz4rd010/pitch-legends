import type { DrillMarker } from '../src/app/core/football/drill';
import type { LessonId } from '../src/app/core/football/tutorial';
import type { ArcadeMatch } from '../src/app/core/services/arcade-match';
import { type BufferedButton, TickInputBuffer } from '../src/app/core/football/tick-input';
import { Rng } from '../src/app/core/util';
import { AimMemory, aimFromSticks } from '../src/app/features/match/aim-input';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../src/app/models/match.model';

/**
 * A beginner who does what the sentence on the screen says, step by step, and is not exact about it. `seed` changes how long he hesitates and how
 * far off he is; the match keeps its own dice.
 */
export function lessonPlayer(id: LessonId, seed: number, device: MatchCommand['device'] = 'keyboard'): (match: ArcadeMatch, step: number) => MatchCommand {
  const rng = new Rng(seed * 7919 + 29);
  let epoch = -1, since = 0, wait = 0, off = 0, held = 0, hold = 0, round = -1, lastStep = -1;
  const command = (part: Partial<MatchCommand> = {}): MatchCommand => ({ ...EMPTY_MATCH_COMMAND, device, ...part });

  return (match, step) => {
    if (match.teleportEpoch !== epoch) {
      round = step === lastStep ? round + 1 : 0;
      epoch = match.teleportEpoch; lastStep = step; since = 0; held = 0;
      wait = 25 + rng.float(0, 50);
      off = rng.normal(0, 1);
      hold = 0;
    }
    since++;
    const me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId)!, ball = match.ball, mine = ball.ownerId === me.player.id;
    const owner = match.actors.find((actor) => actor.player.id === ball.ownerId), mid = match.pitch.width / 2, length = match.pitch.length;
    const mates = match.actors.filter((actor) => actor.active && actor.side === 'home' && actor !== me), rivals = match.actors.filter((actor) => actor.active && actor.side === 'away');
    const towards = (x: number, y: number, part: Partial<MatchCommand> = {}): MatchCommand => {
      const gap = Math.hypot(x - me.x, y - me.y) || 1, moveX = (x - me.x) / gap, moveY = (y - me.y) / gap;
      return command({ moveX, moveY, aimX: moveX, aimY: moveY, ...part });
    };
    /** Charges a kick for so many ticks and lets go. */
    const charge = (ticks: number, press: Partial<MatchCommand>, always: Partial<MatchCommand>): MatchCommand => {
      hold ||= Math.max(4, Math.round(ticks + off * ticks * 0.15));
      return command({ ...always, ...(held++ < hold ? press : {}) });
    };
    if (since < wait) return command();

    switch (id) {
      case 'move': {
        if (step === 0) {
          const next = [[50, mid - 8], [60, mid + 7], [70, mid]].find((_, index) => index >= held);
          if (!next) return command();
          if (Math.hypot(next[0] - me.x, next[1] - me.y) < 1.8) held++;
          return towards(next[0], next[1] + off * 0.3);
        }
        if (step === 1) return towards(68, mid, { sprint: true });
        return me.x < 56.4 + off * 0.5 && !held ? towards(58, mid, { sprint: true }) : (held = 1, command());
      }
      case 'pass': {
        // The man he passed to is his now, and comes to meet the ball.
        if (!mine) return ball.ownerId ? command() : towards(ball.x + ball.vx * 0.5, ball.y + ball.vy * 0.5, { sprint: step === 1 });
        const target = step === 0 ? mates.reduce((best, mate) => mate.player.id === match.actors.filter((actor) => actor.side === 'home')[6].player.id ? mate : best) : mates[0];
        const angle = Math.atan2(target.y - me.y, target.x + (step === 1 ? 8 : 0) - me.x) + off * 0.12, aim = { moveX: Math.cos(angle), moveY: Math.sin(angle), aimX: Math.cos(angle), aimY: Math.sin(angle) };
        return step === 0 ? charge(14, { pass: true }, aim) : charge(10, { through: true }, aim);
      }
      case 'shoot': {
        if (!mine) { held = 0; return command(); }
        if (step === 0) return charge(27, { shoot: true }, { aimX: 1 });
        if (step === 1) {
          const side = round % 2 ? 1 : -1;
          // Without help the shot goes where the stick points: he stands in front of the corner and shoots straight on.
          if (match.config.assist === 'manual') return Math.abs(me.y - mid - side * 2) > 0.4 && !held ? towards(me.x, mid + side * 2) : charge(24, { shoot: true }, { aimX: 1 });
          return charge(24, { shoot: true }, { aimX: 1, aimY: side * Math.min(1, 0.75 + off * 0.1) });
        }
        if (!held && length - me.x > 13 + off) return towards(length, mid, {});
        // Without help the stick has to point at the corner itself.
        if (match.config.assist === 'manual') return charge(24, { shoot: true }, { aimX: 1, aimY: (mid + (me.y > mid ? -3 : 3) - ball.y) / (length - ball.x) });
        const keeper = rivals.find((actor) => actor.player.positionGroup === 'GK');
        return charge(24, { shoot: true }, { aimX: 1, aimY: (keeper && keeper.y > mid ? -1 : 1) * 0.85 });
      }
      case 'dribble': {
        if (step === 0) {
          const next = [[52, mid - 4], [58, mid + 4], [64, mid]].find((_, index) => index >= held);
          if (!next) return command({ jockey: true });
          if (Math.hypot(next[0] - me.x, next[1] - me.y) < 1.1) held++;
          return towards(next[0], next[1], { jockey: true });
        }
        const rival = rivals[0], gap = Math.hypot(rival.x - me.x, rival.y - me.y);
        if (step === 1) return command({ skill: gap < 2.9 + off * 0.4 && gap > 1.2 && since % 12 < 6 });
        // Round the outside, away from him.
        const side = rival.y > me.y ? -1 : 1;
        if (rival.x < me.x - 0.5) return towards(76, mid, { sprint: true });
        return gap < 3.2 + off * 0.4 ? command({ moveX: 0.55, moveY: side, aimX: 0.55, aimY: side, sprint: true }) : towards(76, mid + side * 5);
      }
      case 'defend': {
        if (step === 0) return command({ switchPlayer: since % 60 < 8 });
        if (!owner) return towards(ball.x, ball.y);
        if (step === 1) { const gap = Math.hypot(owner.x - me.x, owner.y - me.y); return gap > 3.2 ? towards(owner.x - 2, owner.y * 0.8 + mid * 0.2, { jockey: true }) : command({ moveX: -0.6, moveY: Math.sign(owner.y - me.y) * Math.min(1, Math.abs(owner.y - me.y)), jockey: true }); }
        const gap = Math.hypot(owner.x - me.x, owner.y - me.y);
        if (owner.side === 'home') return command();
        return gap < 1.5 + off * 0.1 ? towards(owner.x, owner.y, { pass: since % 16 < 8 }) : towards(ball.x - (gap > 4 ? 1.5 : 0), ball.y);
      }
      case 'setpiece': {
        if (step === 0) return match.rule.phase === 'corner' ? charge(22, { lob: true }, { aimX: -0.3, aimY: ball.y < mid ? 1 : -1 }) : command();
        // Under the ball, then a tap when it is nearly there.
        const seconds = ball.z > 0.3 ? fallTime(ball.z, ball.vz) : 1, x = ball.z > 0.3 ? ball.x + ball.vx * seconds : length - 8.3, y = ball.z > 0.3 ? ball.y + ball.vy * seconds * 0.93 : mid - 5;
        const shoot = ball.z > 0.3 && seconds * 60 < 18 + off * 2 && held++ < 6;
        return Math.hypot(x - me.x, y - me.y) > 0.35 ? towards(x, y, { shoot, aimX: 1, aimY: 0 }) : command({ shoot, aimX: 1 });
      }
    }
  };

  function fallTime(z: number, vz: number): number { return Math.max(0, (vz + Math.sqrt(Math.max(0, vz * vz + 19.6 * (z - 2)))) / 9.8); }
}

export type HandDevice = 'keyboard' | 'gamepad' | 'touch';
export const HAND_DEVICES: readonly HandDevice[] = ['keyboard', 'gamepad', 'touch'];

const FINGERS: readonly BufferedButton[] = ['pass', 'through', 'lob', 'shoot', 'skill', 'switchPlayer', 'sprint', 'jockey'];

/** What fingers do with a wish: how late it gets there (ticks), how far off a direction is (rad), how often stick and button are let go together. */
const HANDS: Record<HandDevice, { late: [number, number]; off: number; tremble: number; together: number; tap: number }> = {
  keyboard: { late: [9, 14], off: 0, tremble: 0, together: 0.4, tap: 3 },
  gamepad: { late: [9, 14], off: 0.08, tremble: 0.03, together: 0.35, tap: 3 },
  touch: { late: [11, 18], off: 0.14, tremble: 0.07, together: 0.7, tap: 5 },
};

/**
 * The same beginner with real hands. He sees what happens a moment late, a keyboard knows eight directions and a stick is never quite where he
 * wants it, the kick is aimed by the very stick or keys he runs with, and often he lets go of everything at once; the two keys of a diagonal never
 * come up together. He goes where the mark on the
 * pitch is, and after a pass he waits for what comes instead of chasing the ball: a lesson has to get along with that.
 */
export function handsPlayer(id: LessonId, seed: number, device: HandDevice, memory: AimMemory | null = new AimMemory()): (match: ArcadeMatch, step: number, markers: readonly DrillMarker[]) => MatchCommand {
  const rng = new Rng(seed * 6151 + HAND_DEVICES.indexOf(device) * 97 + 5), hand = HANDS[device], exact = lessonPlayer(id, seed, device);
  const late = Math.round(rng.float(...hand.late)), keeps = rng.bool(), line: MatchCommand[] = [];
  let epoch = -1, lastStep = -1, since = 0, tries = 0, wait = 0, off = 0, turn = 0, hold = 0, lead = 0, together = false, pressedAt = -1, before = EMPTY_MATCH_COMMAND, clock = 0;
  const command = (part: Partial<MatchCommand> = {}): MatchCommand => ({ ...EMPTY_MATCH_COMMAND, device, ...part });
  const go = (angle: number, part: Partial<MatchCommand> = {}) => command({ moveX: Math.cos(angle), moveY: Math.sin(angle), ...part });

  const mind = (match: ArcadeMatch, step: number, markers: readonly DrillMarker[]): MatchCommand => {
    if (match.teleportEpoch !== epoch) {
      // The sentence of a new step takes time to read, the next try does not.
      tries = step === lastStep ? tries + 1 : 0;
      epoch = match.teleportEpoch; lastStep = step; since = 0; pressedAt = -1;
      wait = tries ? rng.float(20, 50) : rng.float(40, 90);
      off = rng.normal(0, 1); turn = rng.normal(0, 1); lead = rng.float(5, 20);
      hold = 0; together = rng.bool(hand.together);
    }
    since++;
    const me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId)!, ball = match.ball, mine = ball.ownerId === me.player.id;
    const mark = markers.find((marker) => !marker.done), mid = match.pitch.width / 2;
    /** Steers, charges for so many ticks and lets go: of everything, or of the direction a little later. */
    const strike = (angle: number, ticks: number, spread: number, button: Partial<MatchCommand>): MatchCommand => {
      if (since < wait) return command();
      if (pressedAt < 0) { pressedAt = since + lead; hold = Math.max(hand.tap, Math.round(ticks + off * spread)); }
      const held = since - pressedAt;
      if (held < 0) return go(angle);
      if (held < hold) return go(angle, button);
      return !together && held < hold + (keeps ? 60 : 12) ? go(angle) : command();
    };
    // It has worked: he looks on until the next thing comes.
    if (markers.length && !mark) return command();
    if (id === 'pass') {
      // Towards the man, whom he still sees where he was; of two marks the last one is the man.
      const man = markers[markers.length - 1];
      if (!mine && pressedAt < 0) return command();
      if (pressedAt < 0) turn = Math.atan2(man.y - me.y, man.x - me.x);
      return step ? strike(turn, 10, 4, { through: true }) : strike(turn, 14, 5, { pass: true });
    }
    if (id === 'shoot') {
      const length = match.pitch.length;
      // He has the ball again: once more.
      if (mine && pressedAt >= 0 && since > pressedAt + hold + 45) { pressedAt = -1; wait = since + 10; }
      if (!mine && pressedAt < 0) return command();
      if (!step) return strike(0, 27, 7, { shoot: true });
      if (step === 2 && pressedAt < 0 && length - me.x > 13 + off) return since < wait ? command() : go(Math.atan2(mid - me.y, length - me.x));
      const keeper = match.actors.find((actor) => actor.active && actor.side === 'away'), side = step === 1 ? Math.sign(mark!.y - mid) : keeper && keeper.y > mid ? -1 : 1;
      if (step === 2 && pressedAt < 0) { wait = since; lead = 2; }
      if (pressedAt < 0) corner = side;
      return strike(corner * (0.7 + turn * (device === 'keyboard' ? 0 : 0.2)), 24, 7, { shoot: true });
    }
    if (id === 'setpiece' && !step) {
      if (match.rule.phase !== 'corner' && pressedAt < 0) return command();
      if (pressedAt < 0) turn = Math.atan2(mid - ball.y, match.pitch.length - 8 - ball.x);
      return strike(turn, 20, 7, { lob: true });
    }
    if (id === 'setpiece') {
      // There is no time to read: the ball is on its way. He runs for the mark, or for the ball when there is none.
      if (since < wait * 0.5) return command();
      const left = ball.z > 0.3 ? arrival(ball.z, ball.vz, 2.1) : 9, at = mark ?? { x: ball.x, y: ball.y };
      if (pressedAt < 0 && left * 60 < late + 15 + 7 + off * 6) { pressedAt = since; hold = Math.max(hand.tap, Math.round(7 + turn * 3)); }
      const shoot = pressedAt >= 0 && since - pressedAt < hold;
      // He knows how far he still runs after he has let go.
      const x = at.x + off * 0.35 - me.x - me.vx * (late / 60 + 0.1), y = at.y + turn * 0.35 - me.y - me.vy * (late / 60 + 0.1);
      return Math.hypot(x, y) > 0.5 ? go(Math.atan2(y, x), { shoot }) : command({ shoot });
    }
    if (id === 'defend' && step === 2) {
      // Between him and the goal, and the button when he is about to be there.
      const owner = match.actors.find((actor) => actor.player.id === ball.ownerId), ahead = late / 60;
      if (since < wait * 0.5 || owner?.side === 'home') return command();
      const x = ball.x + ball.vx * ahead - me.x - me.vx * ahead, y = ball.y + ball.vy * ahead - me.y - me.vy * ahead, gap = Math.hypot(x, y);
      if (gap < 1.6 + off * 0.3 && since > pressedAt + 30) pressedAt = since;
      const pass = pressedAt >= 0 && since - pressedAt < hand.tap + 2;
      return go(Math.atan2(y, gap > 3 ? x - 1.5 : x), { pass });
    }
    const wish = exact(match, step);
    return { ...wish, moveX: wish.moveX || wish.aimX, moveY: wish.moveY || wish.aimY };
  };
  let corner = 1, placed = -1, keys = [0, 0], trailing = 0;
  const fingers = new TickInputBuffer();

  return (match, step, markers) => {
    if (match.placedEpoch !== placed) { placed = match.placedEpoch; fingers.holdBack(); }
    line.push(mind(match, step, markers));
    const wish = line.length > late ? line.shift()! : command();
    let moveX = wish.moveX, moveY = wish.moveY;
    const length = Math.hypot(moveX, moveY);
    if (length < 0.2) moveX = moveY = 0;
    else if (device === 'keyboard') {
      moveX = Math.abs(moveX / length) > 0.38 ? Math.sign(moveX) : 0;
      moveY = Math.abs(moveY / length) > 0.38 ? Math.sign(moveY) : 0;
    } else {
      const angle = Math.atan2(moveY, moveX) + off * hand.off + Math.sin(clock * 0.13 + seed) * hand.tremble, push = Math.max(0.8, Math.min(1, length));
      moveX = Math.cos(angle) * push;
      moveY = Math.sin(angle) * push;
    }
    if (device === 'keyboard') {
      if (moveX || moveY) { keys = [moveX, moveY]; trailing = 1 + (clock + seed) % 3; }
      else if (keys[0] && keys[1] && trailing-- > 0) { if (seed % 2) moveX = keys[0]; else moveY = keys[1]; }
    }
    clock++;
    for (const button of FINGERS) fingers.set(button, button, wish[button], clock);
    const buttons = (from: MatchCommand) => from.pass || from.through || from.lob || from.shoot;
    const charging = buttons(wish) || buttons(before), aim = aimFromSticks(charging, 0, 0, moveX, moveY), kept = memory?.hold(charging, aim, clock * 1000 / 60) ?? aim;
    return before = fingers.consume({ ...wish, moveX, moveY, aimX: kept.aimX, aimY: kept.aimY }, clock);
  };
}

/** Seconds until a falling ball is down to this height. */
function arrival(z: number, vz: number, height: number): number {
  return Math.max(0, (vz + Math.sqrt(Math.max(0, vz * vz + 19.6 * (z - height)))) / 9.8);
}
