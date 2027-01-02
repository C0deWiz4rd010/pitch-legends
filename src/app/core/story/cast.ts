import { Player } from '../../models/player.model';
import type { MatchFacts, MatchRecord, StoryMatch, StoryState } from '../../models/story-mode.model';
import { PEOPLE } from '../../data/story-mode/people';
import { RIVAL_SCHOOL } from '../../data/story-mode/written-schools';
import { Rng } from '../util';
import type { CastRule, FactName, Line, Scene, When } from './scene';
import { byId, isWritten, storyId } from './squad';

const within = (value: number, range: readonly [number, number] | undefined): boolean => !range || (value >= range[0] && value <= range[1]);
const list = (value: string | readonly string[] | undefined): readonly string[] => (value === undefined ? [] : typeof value === 'string' ? [value] : value);
export const strengthNow = (state: StoryState): number => state.players.length ? Math.round(state.players.reduce((sum, p) => sum + p.fitness, 0) / state.players.length) : 0;
export const moodNow = (state: StoryState): number => state.players.length ? Math.round(state.players.reduce((sum, p) => sum + p.morale, 0) / state.players.length) : 0;
export const isOut = (state: StoryState, id: string): boolean => (state.out[id] ?? 0) > 0;
export const won = (facts: MatchFacts): boolean => facts.goals > facts.against || (facts.goals === facts.against && facts.shootout === 'won');
export const lost = (facts: MatchFacts): boolean => facts.goals < facts.against || (facts.goals === facts.against && facts.shootout === 'lost');

/** Everything a match was, in the words the scenes ask with. */
export function factNames(state: StoryState, facts: MatchFacts, match: StoryMatch): Set<FactName> {
  const out = new Set<FactName>(), hero = facts.scorers.filter((s) => s.id === 'hero').length, rival = match.schoolId === RIVAL_SCHOOL, last = state.records.slice(-4);
  const say = (name: FactName, true_: boolean): void => { if (true_) out.add(name); };
  if (facts.forfeit) return new Set<FactName>(['forfeit']);
  say('won', won(facts)); say('lost', lost(facts)); say('drawn', facts.goals === facts.against && !facts.shootout);
  say('bigWin', facts.goals - facts.against >= 3); say('bigLoss', facts.against - facts.goals >= 3); say('heroScored', hero > 0); say('heroTwice', hero > 1); say('heroBlank', !hero && facts.played.includes('hero'));
  say('lateWinner', won(facts) && facts.goals - facts.against === 1 && !!facts.scorers.at(-1)?.late); say('cleanSheet', facts.cleanSheet); say('missedPenalty', facts.missedPenalties > 0); say('red', facts.reds.length > 0);
  say('shootoutWon', facts.shootout === 'won'); say('shootoutLost', facts.shootout === 'lost');
  // The third one, not the fourth and not the fifth: the texts count.
  const third = (is: (r: MatchRecord) => boolean): boolean => last.length >= 3 && last.slice(-3).every(is) && !(last.length === 4 && is(last[0]));
  say('threeLost', third((r) => !r.won && !r.drawn)); say('threeWon', third((r) => r.won));
  say('firstWin', won(facts) && state.records.filter((r) => r.won).length === 1); say('vsRival', rival); say('heldByRival', rival && facts.heroSaved >= 3); say('scoredOnRival', rival && hero > 0); say('neverBeatenRival', rival && state.rival.won === 0);
  say('final', match.kind === 'final'); say('friendly', match.kind === 'friendly'); say('cage', match.kind === 'cage'); say('cup', match.kind === 'tournament' || match.kind === 'final'); say('injury', facts.injured.length > 0);
  say('brothers', facts.started.includes('ole') && facts.started.includes('arne')); say('gustlScored', facts.scorers.some((s) => s.id === 'gustl')); say('gustlPlayed', facts.played.includes('gustl')); say('keeperBest', facts.best === 'piet'); say('conceded3', facts.against >= 3);
  say('comeback', won(facts) && facts.against >= 2);
  const first = firstMeeting(state, match.schoolId);
  say('revenge', won(facts) && !!first && !first.won && !first.drawn && !state.records.some((r, i) => i < state.records.length - 1 && r.schoolId === match.schoolId && r.won));
  return out;
}

/** Our first match against a school in an earlier year. */
export const firstMeeting = (state: StoryState, school: string): MatchRecord | null => state.records.find((r) => r.schoolId === school && r.year < state.year) ?? null;
/** Schools that won the first meeting with us. */
export const beatUsFirst = (state: StoryState): string[] => [...new Set(state.records.map((r) => r.schoolId))].filter((id) => { const first = state.records.find((r) => r.schoolId === id)!; return !first.won && !first.drawn; });

export interface Around { facts?: ReadonlySet<FactName>; school?: string }

export function holds(state: StoryState, when: When | undefined, around: Around = {}): boolean {
  if (!when) return true;
  const year = typeof when.year === 'number' ? ([when.year, when.year] as const) : when.year;
  if (!within(state.year, year) || !within(state.tier, when.tier) || (when.endless !== undefined && when.endless !== state.year > 5)) return false;
  if (when.part && !(typeof when.part === 'string' ? [when.part] : when.part).includes(state.part)) return false;
  if (when.here?.some((id) => !byId(state.players, id)) || when.gone?.some((id) => !state.gone.some((g) => g.id === id))) return false;
  if (list(when.flag).some((flag) => !(state.flags[flag] > 0)) || list(when.no).some((flag) => state.flags[flag] > 0)) return false;
  for (const [id, range] of Object.entries(when.trust ?? {})) if (!byId(state.players, id) || !within(state.trust[id] ?? 50, range)) return false;
  if (!within(state.rival.respect, when.respect) || !within(state.rival.friction, when.friction) || !within(moodNow(state), when.mood) || !within(state.marks, when.marks) || !within(strengthNow(state), when.strength)) return false;
  if (when.built && !state.built.includes(when.built)) return false;
  if (when.facts?.some((fact) => !around.facts?.has(fact)) || when.notFacts?.some((fact) => around.facts?.has(fact))) return false;
  if (when.school && when.school !== around.school) return false;
  return !when.seen || state.seen[when.seen] !== undefined;
}

/** Casts a scene with men who are really there. Null when somebody is missing. */
export function castOf(state: StoryState, scene: Scene, rng: Rng): string[] | null {
  const cast: string[] = [];
  for (const rule of scene.cast ?? []) {
    const fits = state.players.filter((p) => !cast.includes(storyId(p)) && storyId(p) !== 'hero' && suits(state, p, rule));
    if (!fits.length) return null;
    cast.push(storyId(rng.pick(fits)));
  }
  return cast;
}

function suits(state: StoryState, player: Player, rule: CastRule): boolean {
  const id = storyId(player);
  return (!rule.group || player.positionGroup === rule.group) && (!rule.of || (rule.of as readonly string[]).includes(id)) && (!rule.newcomer || !isWritten(id)) && (!rule.written || isWritten(id)) && within(state.trust[id] ?? 50, rule.trust);
}

/** Men whose names fall in a scene, without having to speak. */
const named = new WeakMap<Scene, string[]>();
function namedIn(scene: Scene): string[] {
  let ids = named.get(scene);
  if (!ids) {
    const text = [...scene.lines, ...(scene.choices ?? []).flatMap((c) => [['hero', ...c.text] as Line, ...(c.lines ?? []), ...(c.risk?.goodLines ?? []), ...(c.risk?.badLines ?? [])])].map((line) => `${line[1]} ${line[2]}`).join(' ');
    named.set(scene, (ids = PEOPLE.filter((p) => p.id !== 'hero' && new RegExp(`\\b${p.firstName}s?\\b`).test(text)).map((p) => p.id)));
  }
  return ids;
}

/** Men who speak in a scene must be there, unless the scene says that they have left; and nobody talks about Gustl's soup when Gustl has gone. */
export function speakersHere(state: StoryState, scene: Scene): boolean {
  const gone = scene.when?.gone ?? [], here = (id: string): boolean => gone.includes(id) || !!byId(state.players, id);
  // What the written years have to say is said all the same; up to then only those leave of whom it knows.
  return scene.lines.every(([who]) => !isWritten(who) || here(who)) && ((scene.must && state.year <= 5) || namedIn(scene).every(here));
}
