import { FINDS, Find, findOf } from '../../data/story-mode/finds';
import type { StoryState } from '../../models/story-mode.model';
import type { AttributeKey, PositionGroup } from '../../models/enums';

/** The numbers of the year in one place. STOP_WORDS in the data names the same ones. */
export const STOPS = {
  training: { strength: -14, grow: 2.4, others: 0.5 }, rest: { strength: 22, mood: 3 }, study: { marks: 14, mood: -2 }, lost: { marks: -8 }, workshop: { strength: -10, bricks: 2 }, newcomer: { marks: -4 }, cage: { lostMood: -6 },
} as const;
/** What every step along the way does by itself: legs recover, marks sink, and every mood calms down towards the middle. */
export const DRIFT = { strength: 2, marks: -5, calm: 56, calmer: 0.11 } as const;
/** What a man learns in a match, in points for each attribute of his job, before his talent limits it. */
export const LESSON = { full: 0.32, small: 0.24 } as const;
/** Between two matches of a tournament, and before its first. */
export const BREAK = { strength: 24, arrive: 8 } as const;
export const MARKS_LINE = 40;
export const SQUAD_MAX = 20;
export const FINDS_MAX = 5;
export const MATCH_MOOD = { won: 6, drawn: 0, lost: -5, big: 3 } as const;

export const DRILLS: readonly { id: PositionGroup; key: AttributeKey[] }[] = [
  { id: 'GK', key: ['goalkeeping', 'physical'] }, { id: 'DEF', key: ['defending', 'physical'] }, { id: 'MID', key: ['passing', 'stamina'] }, { id: 'ATT', key: ['shooting', 'pace'] },
];

const own = (state: StoryState): Find[] => state.finds.map((id) => findOf(id)).filter((find): find is Find => !!find);
/** The sum of one rule of all finds. */
export const ruleOf = (state: StoryState, key: 'rain' | 'morale' | 'rest' | 'recover' | 'learn' | 'grow' | 'bricks'): number => own(state).reduce((sum, find) => sum + (find.rule?.[key] ?? 0), 0);
export const atNight = (state: StoryState): boolean => own(state).some((find) => find.rule?.night);
export const findsMax = (state: StoryState): number => (state.rules.includes('poor') ? FINDS_MAX - 1 : FINDS_MAX);
export const ownFinds = own;
export const findPool = (state: StoryState): Find[] => FINDS.filter((find) => !state.finds.includes(find.id));
