import { hash32 } from '../visual-identity';

/** Words for the code of a world. Short, easy to read out, the same in both languages. */
const FIRST = ['MOLE', 'KRAN', 'DECK', 'BOJE', 'TANG', 'PIER', 'LOTSE', 'ANKER', 'SEGEL', 'HAFEN', 'MÖWE', 'TAU', 'KOMPASS', 'LATERNE', 'SIRENE', 'NEBEL'] as const;
const SECOND = ['KREIDE', 'TAFEL', 'PAUSE', 'HEFT', 'KLINGEL', 'TINTE', 'LINEAL', 'ZIRKEL', 'RANZEN', 'GLOBUS', 'ATLAS', 'MAPPE', 'STEMPEL', 'KASTEN', 'TURNBEUTEL', 'TINTENFASS'] as const;

/** A shareable word for a world, such as KRAN-KREIDE-07. */
export function wordFor(seed: number): string {
  const key = hash32(`word|${seed}`);
  return `${FIRST[key & 15]}-${SECOND[(key >>> 4) & 15]}-${String((key >>> 8) % 100).padStart(2, '0')}`;
}

/** Any text makes a world; capitals, spaces and dashes do not matter. */
export const seedFromWord = (word: string): number => hash32(`world|${tidyWord(word)}`);
export const tidyWord = (word: string): string => word.trim().toUpperCase().replace(/[\s_-]+/g, '-').slice(0, 40);
