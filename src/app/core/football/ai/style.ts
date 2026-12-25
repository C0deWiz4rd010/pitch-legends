import type { Team } from '../../../models/team.model';
import type { TacticalPhilosophy } from '../../../models/game.model';
import type { Formation, Tactics } from '../../../models/tactics.model';
import { clamp } from '../../util';
import { PITCH } from '../match-types';

/**
 * How a side wants to play, read from the tactics it already has: what its players look for, never what they are able to do. All of it is 0 for the
 * balanced default settings (and in the cage, where four men have no lines to keep), so that two balanced sides play as if this file did not exist.
 */
export interface StyleProfile {
  /** Length of the passes it looks for: -1 to the near man, 1 far and forward. */
  length: number;
  /** Rather back and round again than into a crowd. */
  patience: number;
  /** Runs in behind and forward balls in the seconds after winning it. */
  counter: number;
  /** Two compact lines in front of the own area and one man left up for the long ball. */
  block: number;
  /** Play down the wings: wide men stay wide, full-backs overlap, crosses come early. */
  wing: number;
  /** How far ahead its forwards wait all the time (m on the full pitch): a side that breaks after winning the ball does not need that. */
  push: number;
}

/** What a side plays like for somebody who watches it. */
export type StyleName = TacticalPhilosophy | 'wing-play';

const WIDE_ROLES = ['w', 'wb'];

export function styleProfile(t: Tactics, formation?: Formation): StyleProfile {
  const deep = t.defensiveLine === 'deep' ? 1 : 0, low = t.pressing === 'low' ? 1 : 0, shut = t.mentality === 'ultra-defensive' ? 1 : 0;
  const counter = t.counterAttack ? clamp((t.passing === 'direct' ? 0.5 : 0) + (t.buildUp === 'long-ball' ? 0.5 : 0) + deep * 0.5, 0, 1) : 0;
  const wingers = formation?.slots.filter((slot) => WIDE_ROLES.includes(slot.roleId)).length ?? 0;
  return {
    length: t.passing === 'short' ? -1 : t.passing === 'direct' ? 1 : 0,
    patience: t.passing === 'short' ? t.tempo === 'slow' ? 1 : t.tempo === 'fast' ? 0 : 0.5 : 0,
    counter,
    block: clamp((deep + low + shut - 1) / 2, 0, 1),
    // Short passes across the whole width are possession play; the wings are meant when the ball is to go out there and into the middle again.
    wing: t.width === 'wide' && t.passing !== 'short' ? clamp(0.6 + wingers * 0.2, 0, 1) : 0,
    push: t.counterAttack ? 8 * (1 - counter) : 0,
  };
}

/** The one word for it, for the report on an opponent. */
export function styleName(t: Tactics, formation?: Formation): StyleName {
  const style = styleProfile(t, formation);
  if (t.pressing === 'gegenpress') return 'gegenpress';
  if (style.wing) return 'wing-play';
  if (style.block >= 1) return 'low-block';
  if (style.counter >= 0.5) return 'counter';
  if (style.block >= 0.5) return 'low-block';
  return style.patience >= 0.5 ? 'possession' : 'balanced';
}

interface Cached { seen: Tactics; formation: Formation; profile: StyleProfile }
const CACHE = new WeakMap<Team, Cached>();
const KEYS = ['pressing', 'mentality', 'tempo', 'width', 'defensiveLine', 'buildUp', 'passing', 'counterAttack'] as const;
const CAGE: StyleProfile = { length: 0, patience: 0, counter: 0, block: 0, wing: 0, push: 8 }, CAGE_WAITING: StyleProfile = { ...CAGE, push: 0 };

/** The profile of a side in a match; worked out again only when somebody has changed its tactics. */
export function styleOf(team: Team): StyleProfile {
  if (PITCH.id === 'small') return team.tactics.counterAttack ? CAGE : CAGE_WAITING;
  const cached = CACHE.get(team);
  if (cached && cached.formation === team.formation) {
    let same = true;
    for (const key of KEYS) if (cached.seen[key] !== team.tactics[key]) { same = false; break; }
    if (same) return cached.profile;
  }
  const profile = styleProfile(team.tactics, team.formation);
  CACHE.set(team, { seen: { ...team.tactics }, formation: team.formation, profile });
  return profile;
}
