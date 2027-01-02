import { Rng } from '../util';

export interface Block {
  id: string;
  /** How likely it is compared with the others; 1 when missing. */
  weight?: number;
}

/** When a block last came up, by its id, counted in steps of the story. */
export type Memory = Record<string, number>;

/**
 * Picks a block by weight. What came up lately is unlikely and recovers over `rest` steps, so that nothing repeats soon, yet
 * a small pool never runs dry.
 */
export function choose<T extends Block>(rng: Rng, blocks: readonly T[], memory: Memory = {}, now = 0, rest = 60): T | null {
  if (!blocks.length) return null;
  const loads = blocks.map((block) => {
    const last = memory[block.id], age = last === undefined ? 1 : Math.max(0, now - last) / rest;
    return (block.weight ?? 1) * (age >= 1 ? 1 : 0.004 + age * age * age * 0.5);
  });
  let roll = rng.next() * loads.reduce((sum, load) => sum + load, 0);
  for (let i = 0; i < blocks.length; i++) { roll -= loads[i]; if (roll < 0) return blocks[i]; }
  return blocks[blocks.length - 1];
}
