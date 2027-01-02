import type { StopKind } from '../../data/story-mode/year-words';
import { Rng } from '../util';
import type { PlaceKind } from './map/sheet';

/** One stop of a term. It lies at a real place of the map. */
export interface Stop {
  id: string;
  layer: number;
  kind: StopKind;
  place: PlaceKind;
  /** The stops one can go to from here. */
  to: string[];
  /** A friendly or a cage match is against somebody. */
  school?: string;
}

export interface Term {
  stops: Stop[];
  at: string | null;
  done: string[];
}

export interface TermWishes {
  newcomer: boolean;
  feud: boolean;
  /** Schools for friendlies and cage matches, best first. */
  schools: readonly string[];
}

export const LAYERS = 6;
const WIDTHS = [2, 3, 3, 3, 3, 2] as const;
const PLACES: Record<StopKind, readonly PlaceKind[]> = {
  training: ['home', 'park', 'hall'], friendly: ['school'], cage: ['cage'], event: ['market', 'kiosk', 'harbour', 'church', 'gardens', 'bakery', 'station', 'office', 'depot', 'park', 'works', 'towers', 'library'], rest: ['park', 'kiosk', 'bakery', 'harbour'],
  newcomer: ['station', 'market', 'harbour'], study: ['library', 'office'], feud: ['school'], lost: ['depot'], workshop: ['workshop'],
};
const WEIGHT: Record<StopKind, number> = { training: 2.4, event: 3.2, study: 1.5, lost: 1, workshop: 1.3, rest: 1.1, friendly: 0, cage: 0, newcomer: 0, feud: 0 };

/**
 * The branching way through one term: six steps, two or three ways each. At most two matches lie on any way, a rest is offered
 * before the tournament, and no step offers the same kind twice.
 */
export function makeTerm(rng: Rng, wishes: TermWishes): Term {
  const [first, second] = rng.pick([[1, 3], [1, 4], [2, 4]] as const), special: Partial<Record<number, StopKind>> = { [first]: rng.bool(0.5) ? 'friendly' : 'cage' };
  special[second] = special[first] === 'cage' ? 'friendly' : 'cage';
  const quiet = rng.shuffle([1, 2, 3, 4].filter((layer) => layer !== first && layer !== second));
  if (wishes.newcomer) special[quiet.pop()!] = 'newcomer';
  if (wishes.feud && quiet.length) special[quiet.pop()!] = 'feud';
  let used = 0;
  const layers = WIDTHS.map((width, layer) => {
    const kinds: StopKind[] = [];
    if (special[layer]) kinds.push(special[layer]);
    if (layer === LAYERS - 1) kinds.push('rest');
    if (layer === 0) kinds.push(rng.bool(0.6) ? 'training' : 'event');
    while (kinds.length < width) {
      const free = (Object.keys(WEIGHT) as StopKind[]).filter((kind) => WEIGHT[kind] > 0 && !kinds.includes(kind) && !(kind === 'rest' && layer === 0));
      let roll = rng.next() * free.reduce((sum, kind) => sum + WEIGHT[kind], 0);
      kinds.push(free.find((kind) => (roll -= WEIGHT[kind]) < 0) ?? free[0]);
    }
    return rng.shuffle(kinds).map((kind, i): Stop => ({ id: `${layer}${'abc'[i]}`, layer, kind, place: rng.pick(PLACES[kind]), to: [], ...(kind === 'friendly' || kind === 'cage' ? { school: wishes.schools[used++ % wishes.schools.length] } : {}) }));
  });
  layers.forEach((stops, layer) => {
    const next = layers[layer + 1];
    if (!next) return;
    stops.forEach((stop, i) => {
      const from = Math.round((i * (next.length - 2)) / (stops.length - 1));
      stop.to = next.slice(from, from + 2).map((other) => other.id);
    });
  });
  return { stops: layers.flat(), at: null, done: [] };
}

export const stopOf = (term: Term, id: string): Stop => term.stops.find((stop) => stop.id === id)!;
/** Where one can go now. Empty once the term is over. */
export const waysFrom = (term: Term): Stop[] => (term.at === null ? term.stops.filter((stop) => stop.layer === 0) : stopOf(term, term.at).to.map((id) => stopOf(term, id)));
export const termOver = (term: Term): boolean => term.at !== null && stopOf(term, term.at).to.length === 0;
