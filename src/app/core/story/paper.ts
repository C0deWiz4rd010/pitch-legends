import { HEADLINES } from '../../data/story-mode/headlines';
import type { MatchFacts, StoryMatch, StoryState } from '../../models/story-mode.model';
import { choose } from '../schoolworld/choose';
import { SchoolWorld, schoolOf } from '../schoolworld/world';
import { Rng } from '../util';
import { factNames } from './cast';
import { byId } from './squad';

export const scoreLine = (facts: MatchFacts): string => `${facts.goals}:${facts.against}`;

/** The headline of the college paper for a match that was really played this way. */
export function report(world: SchoolWorld, s: StoryState, match: StoryMatch, facts: MatchFacts, rng: Rng): [string, string] {
  const names = factNames(s, facts, match), man = facts.best ? byId(s.players, facts.best) : undefined, school = schoolOf(world, match.schoolId);
  const pool = HEADLINES.filter((h) => (h.when ?? []).every((f) => names.has(f)) && (!names.has('forfeit') || !!h.when?.includes('forfeit')) && !(h.not ?? []).some((f) => names.has(f)) && (!h.man || (man && facts.best !== 'hero'))).map((h) => ({ ...h, id: `paper:${h.id}` }));
  const line = choose(rng, pool, s.memory, s.step, 70)!;
  s.memory[line.id] = s.step;
  const fill = (text: string, call: string, en: boolean): string => text.replace('{score}', en ? scoreLine(facts).replace(':', '–') : scoreLine(facts)).replace('{school}', call).replace('{captain}', school.captain.lastName).replace('{hero}', s.hero.firstName).replace('{man}', man?.firstName ?? '');
  return [fill(line.text[0], school.call.de, false), fill(line.text[1], school.call.en, true)];
}
