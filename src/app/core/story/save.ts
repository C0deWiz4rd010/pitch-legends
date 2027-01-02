import type { StoryState } from '../../models/story-mode.model';
import { STORY_VERSION } from '../../models/story-mode.model';
import { sceneOf } from '../../data/story-mode/scenes';
import { findOf } from '../../data/story-mode/finds';
import { promiseOf } from '../../data/story-mode/promises';
import { schoolWorld } from '../schoolworld/world';
import { seedFromWord } from '../schoolworld/seed-word';
import { firstSquad } from './squad';

/** What remains of a story that is over, or was given up. */
export interface PastStory { word: string; run: number; hero: string; years: number; cups: number; ending: string | null }
export interface StorySave { version: number; story: StoryState | null; past: PastStory[] }

export const emptySave = (): StorySave => ({ version: STORY_VERSION, story: null, past: [] });

/**
 * Reads a save. Fields that did not exist yet get their starting value; words that no longer exist in the data are dropped.
 * Returns null when it cannot be read: the caller then puts it aside instead of writing over it.
 */
export function readSave(raw: string | null): StorySave | null {
  if (!raw) return emptySave();
  try {
    const save = JSON.parse(raw) as Partial<StorySave>;
    if (typeof save !== 'object' || save === null || typeof save.version !== 'number' || save.version > STORY_VERSION) return null;
    if (save.story && (typeof save.story.word !== 'string' || !Array.isArray(save.story.players) || !save.story.players.length)) return null;
    return { version: STORY_VERSION, story: save.story ? migrateStory(save.story) : null, past: Array.isArray(save.past) ? save.past : [] };
  } catch { return null; }
}

export function migrateStory(old: Partial<StoryState> & Pick<StoryState, 'word' | 'players'>): StoryState {
  const fresh: Omit<StoryState, 'word' | 'players'> = {
    version: STORY_VERSION, run: 1, startedAt: '', hero: { firstName: 'Jonte', lastName: 'Brandt' }, onlyFootball: false, year: 1, part: 'autumn', tier: 1, yearsOnTier: 0, points: 0, about: {}, trust: {}, links: {}, marks: 60, bricks: 0, built: [], finds: [], tonic: [],
    rival: { respect: 10, friction: 20, scored: 0, saved: 0, won: 0, lost: 0 }, flags: {}, promises: [], stage: 'term', term: null, tournament: null, cupStarts: {}, lastWinner: null, waiting: [], lineups: { full: [], small: [] }, style: 'balanced', styles: ['balanced', 'counter'], out: {}, gone: [], memory: {}, step: 0,
    seen: {}, known: [], beaten: {}, records: [], chronicle: [], trophies: [], ending: null, rules: [],
  };
  const story: StoryState = { ...fresh, ...old, rival: { ...fresh.rival, ...old.rival }, lineups: { ...fresh.lineups, ...old.lineups }, version: STORY_VERSION };
  const schools = new Set(schoolWorld(story.word).schools.map((school) => school.id));
  story.finds = story.finds.filter((id) => findOf(id));
  story.promises = story.promises.filter((promise) => promiseOf(promise.id));
  story.chronicle = story.chronicle.filter((entry) => !entry.scene || sceneOf(entry.scene));
  story.waiting = story.waiting.filter((item) => (item.is !== 'scene' || !!sceneOf(item.scene)) && (item.is !== 'match' || schools.has(item.match.schoolId)));
  if (!story.players.some((player) => player.id === 'story-hero')) story.players.unshift(firstSquad(seedFromWord(story.word))[0]);
  return story;
}
