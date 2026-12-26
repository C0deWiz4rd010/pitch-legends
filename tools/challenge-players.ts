import type { ChallengeId } from '../src/app/core/football/challenges';
import type { ArcadeMatch } from '../src/app/core/services/arcade-match';
import { Rng } from '../src/app/core/util';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../src/app/models/match.model';

/**
 * Three people at the challenges. `blind` presses the button and never looks up, `sensible` is a beginner who knows where he wants to go and is
 * not exact about it, `good` knows the game: he picks the right moment and the right kick and is only a little off. What they do differently
 * from one try to the next comes from a generator of their own, so the match itself keeps its fixed seed.
 */
export type Skill = 'blind' | 'sensible' | 'good';
export const SKILLS: readonly Skill[] = ['blind', 'sensible', 'good'];

export interface Technique { distance: number; hold: number; aim: number; finesse: boolean; sprint: boolean; /** The corner that is free anyway, -1 is the upper one on screen; without it he goes for the one the keeper leaves open. */ corner?: 1 | -1; /** How far off he is: metres, ticks and share of the stick. */ off: [number, number, number] }
/** From where, how long on the button and how far towards the corner. Without an entry he shoots at once and at the middle. */
export const TECHNIQUES: Record<'finishing' | 'freekick' | 'penalty', Record<'sensible' | 'good', Technique>> = {
  finishing: {
    sensible: { distance: 15, hold: 26, aim: 0.75, finesse: false, sprint: false, off: [2.5, 8, 0.2] },
    good: { distance: 13, hold: 28, aim: 0.85, finesse: false, sprint: true, off: [1.5, 5, 0.12] },
  },
  freekick: {
    sensible: { distance: 0, hold: 28, aim: 0.75, finesse: false, sprint: false, corner: -1, off: [0, 8, 0.2] },
    good: { distance: 0, hold: 32, aim: 0.85, finesse: true, sprint: false, corner: -1, off: [0, 5, 0.12] },
  },
  penalty: {
    sensible: { distance: 0, hold: 24, aim: 0.75, finesse: false, sprint: false, off: [0, 8, 0.2] },
    good: { distance: 0, hold: 14, aim: 0.85, finesse: false, sprint: false, off: [0, 5, 0.12] },
  },
};

const unit = (value: number) => Math.max(-1, Math.min(1, value));

/** One person at one challenge: what he does on every tick. */
export function challengePlayer(id: ChallengeId, skill: Skill, seed: number, technique?: Technique): (match: ArcadeMatch) => MatchCommand {
  const rng = new Rng(seed * 7919 + 13);
  let epoch = -1, wait = 0, held = 0, hold = 0, aimX = 1, aimY = 0, distance = 0, corner = 0;
  const command = (part: Partial<MatchCommand>): MatchCommand => ({ ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...part });

  const strike = (match: ArcadeMatch): MatchCommand => {
    const plan = technique ?? (skill === 'blind' ? undefined : TECHNIQUES[id as 'finishing'][skill]);
    const mid = match.pitch.width / 2, length = match.pitch.length;
    const me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId);
    if (match.teleportEpoch !== epoch) {
      epoch = match.teleportEpoch;
      wait = 20 + rng.float(0, 40);
      held = 0;
      hold = Math.round(plan ? Math.max(3, plan.hold + rng.normal(0, plan.off[1])) : rng.float(4, 54));
      distance = plan ? plan.distance + rng.normal(0, plan.off[0]) : 99;
      corner = plan ? unit(plan.aim + rng.normal(0, plan.off[2])) * (plan.corner ?? (rng.bool() ? 1 : -1)) : 0;
    }
    const mine = match.ball.ownerId === me?.player.id, waiting = match.rule.phase !== 'playing' && match.rule.phase !== 'advantage';
    if (!me || (!mine && !waiting) || held > hold) return command({});
    if (--wait > 0) return command({});
    const dx = length - me.x, dy = mid - me.y;
    if (!waiting && !held && plan && Math.hypot(dx, dy) > distance) return command({ moveX: 1, moveY: unit(dy / 12), aimX: 1, sprint: plan.sprint && Math.hypot(dx, dy) > distance + 4 });
    // Who looks up puts it where the keeper is not.
    if (!held && plan && !waiting) {
      const keeper = match.actors.find((actor) => actor.active && actor.side !== me.side && actor.player.positionGroup === 'GK');
      if (keeper && Math.abs(keeper.y - mid) > 0.3) corner = -Math.sign(keeper.y - mid) * Math.abs(corner);
    }
    held++;
    return command({ moveX: plan && !waiting ? 0.5 : 0, aimX: plan ? 1 : 0, aimY: corner, shoot: held <= hold, skill: !!plan?.finesse });
  };

  const slalom = (match: ArcadeMatch): MatchCommand => {
    const me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId)!, mid = match.pitch.width / 2, mine = match.ball.ownerId === me.player.id;
    if (!mine) { held = 0; return command({ moveX: unit(match.ball.x - me.x), moveY: unit(match.ball.y - me.y), sprint: true }); }
    const next = Math.ceil((me.x - 34) / 8.5), room = match.pitch.length - me.x;
    // Round the outside of nothing: one step on the right side of the next cone is enough.
    const cone = mid + (next % 2 ? 4 : -4), side = next % 2 ? -1 : 1;
    const lane = skill === 'blind' || next > 5 || next < 0 ? mid : cone + side * (skill === 'good' ? 3 : 5.5);
    if (room < (skill === 'good' ? 24 : 16)) { hold ||= 12 + Math.round(rng.float(0, 10)); if (++held <= hold) return command({ moveX: 1, aimX: 1, shoot: true }); held = 0; hold = 0; return command({ moveX: 1, aimX: 1 }); }
    return command({ moveX: 1, moveY: unit((lane - me.y) / 3), sprint: skill !== 'sensible' });
  };

  const passing = (match: ArcadeMatch): MatchCommand => {
    const me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId)!, mine = match.ball.ownerId === me.player.id;
    if (!mine) { held = 0; wait = skill === 'good' ? 6 + rng.float(0, 8) : skill === 'sensible' ? 18 + rng.float(0, 24) : 20 + rng.float(0, 60); return skill === 'blind' || match.ball.ownerId ? command({}) : command({ moveX: unit(match.ball.x - me.x), moveY: unit(match.ball.y - me.y) }); }
    const rivals = match.actors.filter((actor) => actor.active && actor.side !== me.side);
    if (!held && --wait > 0) {
      if (skill === 'blind') return command({});
      const near = rivals.reduce((best, actor) => Math.hypot(actor.x - me.x, actor.y - me.y) < Math.hypot(best.x - me.x, best.y - me.y) ? actor : best);
      const gap = Math.hypot(near.x - me.x, near.y - me.y);
      return gap < (skill === 'good' ? 6 : 3.5) ? command({ moveX: (me.x - near.x) / gap, moveY: (me.y - near.y) / gap }) : command({});
    }
    if (!held) {
      hold = skill === 'blind' ? 4 + Math.round(rng.float(0, 30)) : 6 + Math.round(rng.float(0, 8));
      if (skill !== 'blind') {
        // The man with the most room; the good one also sees who stands in the way.
        let best = -Infinity;
        for (const mate of match.actors) {
          if (!mate.active || mate === me || mate.side !== me.side || (skill === 'good' && match.isOffside(mate, me))) continue;
          const x = mate.x - me.x, y = mate.y - me.y, gap = Math.hypot(x, y) || 1;
          let value = Math.min(...rivals.map((actor) => Math.hypot(actor.x - mate.x, actor.y - mate.y))) - gap * 0.1;
          if (skill === 'good') for (const actor of rivals) {
            const along = ((actor.x - me.x) * x + (actor.y - me.y) * y) / gap, off = Math.abs((actor.x - me.x) * y - (actor.y - me.y) * x) / gap;
            if (along > 0 && along < gap && off < 2.5) value -= 12;
          }
          if (value > best) { best = value; aimX = x / gap; aimY = y / gap; }
        }
        const turn = rng.normal(0, skill === 'good' ? 0.05 : 0.18), x = aimX;
        aimX = x * Math.cos(turn) - aimY * Math.sin(turn);
        aimY = x * Math.sin(turn) + aimY * Math.cos(turn);
      }
    }
    if (++held <= hold) return command({ pass: true, ...(skill === 'blind' ? {} : { aimX, aimY, moveX: aimX * 0.3, moveY: aimY * 0.3 }) });
    held = 0; wait = 30;
    return command(skill === 'blind' ? {} : { aimX, aimY });
  };
  return id === 'slalom' ? slalom : id === 'passing' ? passing : strike;
}
