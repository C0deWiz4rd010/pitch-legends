import type { Scene } from '../../../core/story/scene';
import { PROMISES } from '../promises';
import { EVENTS } from './events';
import { FAREWELLS } from './farewells';
import { FEUD } from './feud';
import { MATCHES } from './matches';
import { MATCHES_MORE } from './matches-more';
import { STORY_EARLY } from './story-early';
import { STORY_LATE } from './story-late';
import { TERMS } from './terms';

/** Nobody forgets a promise: each has a scene for the day it is kept and one for the day it is broken. */
const WORDS: readonly Scene[] = PROMISES.flatMap((promise): Scene[] => [
  { id: `kept:${promise.id}`, moment: 'call', title: ['Gehalten', 'Kept'], lines: [[promise.to, ...promise.kept]] },
  { id: `broke:${promise.id}`, moment: 'call', title: ['Nicht gehalten', 'Not kept'], lines: [[promise.to, ...promise.broken]] },
]);

export const SCENES: readonly Scene[] = [...STORY_EARLY, ...STORY_LATE, ...FEUD, ...EVENTS, ...MATCHES, ...MATCHES_MORE, ...TERMS, ...FAREWELLS, ...WORDS];
const BY_ID = new Map(SCENES.map((scene) => [scene.id, scene]));
export const sceneOf = (id: string): Scene | undefined => BY_ID.get(id);
