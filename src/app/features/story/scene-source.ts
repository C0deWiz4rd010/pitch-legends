import { ENDINGS, EPILOGUES } from '../../data/story-mode/endings';
import { sceneOf } from '../../data/story-mode/scenes';
import type { StoryState } from '../../models/story-mode.model';
import { holds } from '../../core/story/cast';
import type { Line, Scene } from '../../core/story/scene';

/** The scene of an item. An unknown one, from a save of a newer version, is an empty page instead of an error. */
export const sceneOfItem = (id: string): Scene => sceneOf(id) ?? { id, moment: 'call', title: ['…', '…'], lines: [['tell', '…', '…']] };

/** What became of everybody: for each person the first line that is true. */
export function endingOf(s: StoryState, id: string): { title: readonly [string, string]; hint: readonly [string, string]; lines: readonly Line[]; after: { who: string; text: readonly [string, string] }[] } {
  const ending = ENDINGS.find((e) => e.id === id) ?? ENDINGS[0], told = new Set<string>(), after: { who: string; text: readonly [string, string] }[] = [];
  for (const line of EPILOGUES) if (!told.has(line.who) && holds(s, line.when)) { told.add(line.who); after.push({ who: line.who, text: line.text }); }
  return { title: ending.title, hint: ending.hint, lines: ending.bare && !s.trophies.some((t) => t.place === 1) ? [ending.bare, ...ending.lines.slice(1)] : ending.lines, after };
}
