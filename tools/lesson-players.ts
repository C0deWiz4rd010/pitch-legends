import type { LessonId } from '../src/app/core/football/tutorial';
import type { ArcadeMatch } from '../src/app/core/services/arcade-match';
import { Rng } from '../src/app/core/util';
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
        // Under the ball, then the button when it is nearly there.
        const seconds = ball.vz > -20 && ball.z > 0 ? fallTime(ball.z, ball.vz) : 0;
        const x = ball.x + ball.vx * seconds, y = ball.y + ball.vy * seconds * 0.93;
        const away = Math.hypot(x - me.x, y - me.y);
        const shoot = ball.z > 1.5 && seconds < 0.14 + off * 0.03 && ball.vz < 0;
        return away > 0.35 ? towards(x, y, { shoot, aimX: 1, aimY: 0 }) : command({ shoot, aimX: 1 });
      }
    }
  };

  function fallTime(z: number, vz: number): number { return Math.max(0, (vz + Math.sqrt(Math.max(0, vz * vz + 19.6 * (z - 2)))) / 9.8); }
}
