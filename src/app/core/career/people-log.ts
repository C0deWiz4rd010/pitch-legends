import { hash32 } from '../visual-identity';

export type Pair = readonly [de: string, en: string];

/** What the people of the career have said already, and how many rivals this season has brought. */
export interface PeopleLog {
  /** The lines used so far, by list and place; the latest last. */
  said: string[];
  season: number;
  /** New personal rivals of this season. */
  named: number;
}

export const emptyPeopleLog = (season = 0): PeopleLog => ({ said: [], season, named: 0 });
/** A copy to write into; a new season counts from the start, but what was said stays said. */
export const logFor = (log: PeopleLog | undefined, season: number): PeopleLog => (log && log.season === season ? { ...log, said: [...log.said] } : { ...emptyPeopleLog(season), said: [...(log?.said ?? [])] });

/**
 * Takes a line nobody has heard yet; once all of a list had their turn, the one that is longest ago. So nothing comes back before everything else
 * of its kind was said. `fits` leaves out lines that would not be true. Notes the choice in `log`.
 */
export function sayOnce(log: PeopleLog, list: string, lines: readonly Pair[], key: string, fits: (line: Pair) => boolean = () => true): Pair | null {
  const open = lines.map((line, i) => ({ line, id: `${list}.${i}` })).filter(({ line }) => fits(line)).map((one) => ({ ...one, last: log.said.lastIndexOf(one.id), turn: hash32(`${key}|${one.id}`) })).sort((a, b) => a.last - b.last || a.turn - b.turn)[0];
  if (!open) return null;
  log.said = [...log.said.filter((id) => id !== open.id), open.id];
  return open.line;
}

/** Puts names and numbers into both languages. */
export const fillPair = (pair: Pair, words: Readonly<Record<string, string | number | undefined>>): [de: string, en: string] => [fillText(pair[0], words), fillText(pair[1], words)];
const fillText = (text: string, words: Readonly<Record<string, string | number | undefined>>): string => text.replace(/\{(\w+)\}/g, (_, word: string) => String(words[word] ?? ''));
