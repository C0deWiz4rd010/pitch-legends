import type { ArcadeMatch } from '../../services/arcade-match';
import type { Side } from '../../../models/match.model';
import { clamp } from '../../util';
import { FIELD_LENGTH, FIELD_WIDTH } from '../match-types';
import { MATCH_TUNING as T } from '../tuning';

/**
 * The defence remembers which flank the attacks come down. Per attacking side one figure from -1 (always down its left) to 1 (always down its
 * right), seen in the direction of attack, so that it still holds after the change of ends. It is a moving share: every attack that comes into the last third
 * pulls it towards its own flank, or less firmly towards 0 when it comes through the middle. Time takes only a little away, because a side has no more than
 * about ten such attacks in a match: how one-sided they are is to decide, not how fast they follow each other.
 */

/** Runs once per tick of open play. */
export function noteFlank(m: ArcadeMatch): void {
  const heat = m.football.flankHeat, owner = m.owner();
  if (heat) {
    const kept = 1 - 90 * Math.LN2 / (m.totalSeconds * 60 * T.flank.minutes);
    heat.home *= kept;
    heat.away *= kept;
  }
  if (!owner) return;
  const { side } = owner, forward = m.attackDirection(side) > 0, depth = (forward ? m.ball.x : FIELD_LENGTH - m.ball.x) / FIELD_LENGTH;
  // Second balls and rebounds in front of the area belong to the same attack: it is over when the ball has been brought out.
  if (heat?.attack && (heat.attack.side === side ? depth : 1 - depth) < T.flank.over) heat.attack = null;
  if (depth < T.flank.third) return;
  const across = ((forward ? m.ball.y : FIELD_WIDTH - m.ball.y) / FIELD_WIDTH - 0.5) * 2, wide = Math.abs(across) > T.flank.wide;
  // Who comes down the wing and cuts inside has still come down the wing; who comes through the middle and is out wide at the area has done so too.
  if (heat?.attack?.side === side && (heat.attack.wide || !wide || depth < T.flank.box)) return;
  const now = m.football.flankHeat ??= { home: 0, away: 0 };
  now.attack = { side, wide };
  now[side] += ((wide ? Math.sign(across) : 0) - now[side]) * T.flank.weight * (wide ? 1 : T.flank.middle);
  tellPlayer(m, side);
}

/**
 * How far the side without the ball leans to the flank it is attacked on: 0 as long as it has not noticed, otherwise from 0.5 (2 m) to 1 (4 m), with the
 * sign of the pitch (above 0 towards large y). An easy opponent never notices, a hard one sooner.
 */
export function flankLean(m: ArcadeMatch, defending: Side): number {
  const attacking = m.opposite(defending), heat = m.football.flankHeat?.[attacking] ?? 0, notices = T.flank.notices[m.aiLevel(defending)];
  if (Math.abs(heat) < notices) return 0;
  return Math.sign(heat) * m.attackDirection(attacking) * (0.5 + 0.5 * clamp((Math.abs(heat) - notices) / (T.flank.full - notices), 0, 1));
}

/** Once per flank and half the player hears that the opponent has seen it. */
function tellPlayer(m: ArcadeMatch, attacking: Side): void {
  if (attacking !== m.controlledSide || m.config.mode === 'instant' || !flankLean(m, m.opposite(attacking))) return;
  const heat = m.football.flankHeat!, flank = heat[attacking] > 0 ? 'right' : 'left', key = `${flank}-${m.half}`;
  if (heat.told?.includes(key)) return;
  (heat.told ??= []).push(key);
  m.pushCommentary(`match.flankSeen.${flank}`, { team: m.teamOf(m.opposite(attacking)).shortName });
}
