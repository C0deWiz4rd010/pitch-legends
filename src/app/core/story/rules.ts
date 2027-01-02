import { BUILDINGS, Building, FINDS, Find, FindRule, findOf } from '../../data/story-mode/finds';
import type { Pair, SchoolStyle } from '../../data/story-mode/school-words';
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
/** What a man who left can do for the marks of the next year. */
export const GIFT_MARKS = 15;
export const SQUAD_MAX = 20;
export const FINDS_MAX = 5;
export const MATCH_MOOD = { won: 6, drawn: 0, lost: -5, big: 3 } as const;

export const DRILLS: readonly { id: PositionGroup; key: AttributeKey[] }[] = [
  { id: 'GK', key: ['goalkeeping', 'physical'] }, { id: 'DEF', key: ['defending', 'physical'] }, { id: 'MID', key: ['passing', 'stamina'] }, { id: 'ATT', key: ['shooting', 'pace'] },
];

const own = (state: StoryState): Find[] => state.finds.map((id) => findOf(id)).filter((find): find is Find => !!find);
/** The sum of one rule of all finds. */
export const ruleOf = (state: StoryState, key: FindRule): number => own(state).reduce((sum, find) => sum + (find.rule?.[key] ?? 0), 0);
export const atNight = (state: StoryState): boolean => ruleOf(state, 'night') > 0;
export const findsMax = (state: StoryState): number => (state.rules.includes('poor') ? FINDS_MAX - 2 : FINDS_MAX);

/** What each building does on its first and on its second step; the first number is the one without it. */
const BUILT = { pitch: [1, 1.25, 1.4], gym: [1, 1.2, 1.35], library: [1, 0.5, 0.25], canteen: [0, 6, 10], lights: [0, 6, 10], stand: [0, 2, 4] } as const;
const step = (state: Pick<StoryState, 'built'>, id: Building['id']): 0 | 1 | 2 => (state.built.includes(`${id}+`) ? 2 : state.built.includes(id) ? 1 : 0);
export const builtFor = (state: Pick<StoryState, 'built'>, id: Building['id']): number => BUILT[id][step(state, id)];
/** The next step of a building, with the price of today. Null when everything stands. */
export function nextStep(state: StoryState, building: Building): { mark: string; name: Pair; does: Pair; price: number } | null {
  const at = step(state, building.id), part = at ? building.more : building;
  return at === 2 ? null : { mark: at ? `${building.id}+` : building.id, name: part.name, does: part.does, price: Math.max(1, part.price - ruleOf(state, 'cheap')) };
}
/** Whether something can be built with the bricks there are. */
export const canBuild = (state: StoryState): boolean => BUILDINGS.some((building) => { const next = nextStep(state, building); return !!next && next.price <= state.bricks; });
/** Every way to play that is open today. */
export const stylesOf = (state: StoryState): readonly SchoolStyle[] => (ruleOf(state, 'styles') ? [...new Set([...state.styles, ...ALL_STYLES])] : state.styles);
const ALL_STYLES: readonly SchoolStyle[] = ['balanced', 'possession', 'gegenpress', 'counter', 'low-block', 'wing'];
/** The line that trains along when the compasses are at hand. */
export const NEXT_LINE: Record<PositionGroup, PositionGroup> = { GK: 'DEF', DEF: 'MID', MID: 'ATT', ATT: 'MID' };
/** The endless years get harder up to here and no further. */
export const ENDLESS_MAX = 3;
export const RULES_A_YEAR = 2;
export const ownFinds = own;
export const findPool = (state: StoryState): Find[] => FINDS.filter((find) => !state.finds.includes(find.id));
