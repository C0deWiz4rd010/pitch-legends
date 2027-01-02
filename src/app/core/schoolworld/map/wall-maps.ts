import { hash32 } from '../../visual-identity';
import type { SchoolWorld } from '../world';
import type { BothWords, SheetScale } from './sheet';
import type { RemarkTag, WallMap } from './wall';
import { wallDistrict } from './wall-district';
import { wallWide } from './wall-wide';
import { REMARKS } from './wall-words';

/** The four maps on the rail of the classroom. The same word gives the same sheets in every browser. */
export function wallMap(world: SchoolWorld, sheet: SheetScale): WallMap { return sheet === 'district' ? wallDistrict(world) : wallWide(world, sheet); }

/** What is written at the edge in a term (year x 4 + season, from 0). Every kind of place has twenty remarks: five years without hearing one twice. */
export function remarksFor(map: WallMap, term: number): (BothWords | null)[] {
  // Two spots of the same kind share one pile: the second starts in its middle.
  const met = new Map<string, number>();
  return map.margins.map(({ about, prints }) => { const list = order(map.seed, about), key = `${about}|${prints[0]}`, nth = met.get(key) ?? 0, at = term + nth * (list.length >> 1); met.set(key, nth + 1); const [de, en] = list[((at % list.length) + list.length) % list.length]; return { de, en }; });
}
function order(seed: number, about: RemarkTag): readonly (readonly [string, string])[] { return REMARKS[about].map((text, i) => ({ text, k: hash32(`${seed}|remark|${about}|${i}`) })).sort((a, b) => a.k - b.k || (a.text[0] < b.text[0] ? -1 : 1)).map(({ text }) => text); }
