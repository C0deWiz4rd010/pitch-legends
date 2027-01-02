import { Box, Pt, boxOf } from './shapes';
import { WALL_W, type WallMap } from './wall';
import { waysFrom } from './ways';

/** How much of the sheet a phone shows in full height. */
export const PHONE_WIDE = 1620;
/** The part of the sheet a phone should show: from x to x. `whole` says that own school, goal and the way between them all lie in it. */
export interface PhoneView { view: [number, number]; whole: boolean }

/** The view for a game: own school, the other school and every bend of the way, and as few cut names as possible. Without a goal it looks at the own school. */
export function phoneView(map: Pick<WallMap, 'net' | 'places' | 'kept' | 'names'>, goal?: string, way?: readonly Pt[]): PhoneView {
  const at = (id?: string): Box[] => map.places.filter((p) => p.id === id).flatMap((p) => (p.pennant ? [p.box, p.pennant] : [p.box])), need = [...at('home'), ...at(goal)], line = way ?? (goal ? waysFrom(map, 'home', [goal])[0] : []);
  if (line.length) need.push(boxOf(line, 20));
  const low = Math.min(...need.map((b) => b[0])) - 30, high = Math.max(...need.map((b) => b[2])) + 30, whole = high - low <= PHONE_WIDE, first = Math.max(60, high - PHONE_WIDE), last = Math.min(WALL_W - 60 - PHONE_WIDE, low), names = map.names.filter((n) => n.prints.includes('phone')).map((n) => n.box), [title] = map.kept;
  let from = Math.max(60, Math.min(WALL_W - 60 - PHONE_WIDE, whole ? (low + high) / 2 - PHONE_WIDE / 2 : (at('home')[0][0] + at('home')[0][2]) / 2 - PHONE_WIDE / 2)), most = -Infinity;
  // Half a name or half a title helps nobody: there is some room to move.
  if (whole) for (let x = first; x <= last; x += 20) { const cut = (b: Box): boolean => (b[0] < x && b[2] > x) || (b[0] < x + PHONE_WIDE && b[2] > x + PHONE_WIDE), v = -names.filter(cut).length - (cut(title) ? 2 : 0) - Math.abs((low + high) / 2 - x - PHONE_WIDE / 2) / 900; if (v > most) { most = v; from = x; } }
  return { view: [Math.round(from), Math.round(from) + PHONE_WIDE], whole };
}
