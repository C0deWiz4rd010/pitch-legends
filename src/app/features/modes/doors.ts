import type { LegendsState } from '../../models/legends.model';
import type { StoryState } from '../../models/story-mode.model';
import { CHALLENGES, ChallengeRecords, Medal } from '../../core/football/challenges';
import { LESSONS, TutorialProgress, nextLesson } from '../../core/football/tutorial';
import { TRAINING_SITUATIONS } from '../../core/football/training';
import { PART_WORDS } from '../../data/story-mode/year-words';

/** German and English. */
export type Words = readonly [string, string];
export type DoorId = 'legends' | 'story' | 'quick' | 'match' | 'tutorial' | 'free' | 'challenges' | 'controls';
/** `waits` switches the light on behind the door, so it may only be true when somebody who goes in really finds something to do. */
export interface Door { id: DoorId; path: string; name: Words; about: Words; state: Words; waits?: boolean; medals?: (Medal | null)[] }
export interface Behind { legends: LegendsState | null; story: StoryState | null; lessons: TutorialProgress; records: ChallengeRecords }

const some = (count: number, one: Words, more: Words): Words => (count === 1 ? one : [`${count} ${more[0]}`, `${count} ${more[1]}`]);

function legendsState(state: LegendsState | null): Pick<Door, 'state' | 'waits'> {
  if (!state) return { state: ['Verein gründen', 'Found a club'] };
  const packs = state.packs.length, tasks = state.tasks.filter((task) => !task.claimed && task.progress >= task.target).length;
  if (packs) return { state: some(packs, ['Ein Pack wartet', 'One pack is waiting'], ['Packs warten', 'packs are waiting']), waits: true };
  if (tasks) return { state: some(tasks, ['Eine Belohnung wartet', 'One reward is waiting'], ['Belohnungen warten', 'rewards are waiting']), waits: true };
  return { state: ['Weiterspielen', 'Continue'] };
}

function storyState(story: StoryState | null): Pick<Door, 'state' | 'waits'> {
  if (!story) return { state: ['Vom Bezirk bis ins Land', 'From the district to the country'] };
  const [de, en] = PART_WORDS[story.part], first = story.waiting[0];
  const next: Words = first?.is === 'match' ? ['ein Spiel wartet', 'a match is waiting'] : ['es geht weiter', 'it goes on'];
  return { state: [`Jahr ${story.year}, ${de}: ${next[0]}`, `Year ${story.year}, ${en.toLowerCase()}: ${next[1]}`], waits: !!first };
}

function tutorialState(progress: TutorialProgress): Pick<Door, 'state' | 'waits'> {
  const next = nextLesson(progress), done = LESSONS.filter((lesson) => progress[lesson.id]).length;
  if (!next) return { state: [`Alle ${LESSONS.length} Lektionen geschafft`, `All ${LESSONS.length} lessons done`] };
  return { state: done ? [`${done} von ${LESSONS.length} Lektionen geschafft`, `${done} of ${LESSONS.length} lessons done`] : [`${LESSONS.length} kurze Lektionen`, `${LESSONS.length} short lessons`], waits: done > 0 };
}

/** The corridor from the left to the right: first what is played, then what is practised and set up. */
export function doorsOf({ legends, story, lessons, records }: Behind): Door[] {
  const medals = CHALLENGES.map(({ id }) => records[id]?.medal ?? null), won = medals.filter(Boolean).length;
  return [
    { id: 'legends', path: '/legends', name: ['Legends Team', 'Legends Team'], about: ['Karten sammeln, Packs öffnen, Chemie bauen, Division Rivals und Draft.', 'Collect cards, open packs, build chemistry, Division Rivals and Draft.'], ...legendsState(legends) },
    { id: 'story', path: '/modes/story', name: ['Endstation', 'Last Stop'], about: ['Ein Kolleg, das keiner ernst nimmt: vier Schulturniere im Jahr, dazwischen suchst du den Weg.', 'A college nobody takes seriously: four school cups a year, and in between you choose the way.'], ...storyState(story) },
    { id: 'quick', path: '/quick', name: ['Schnellspiel', 'Quick match'], about: ['Zwei Vereine, Stadion, Wetter, Tageszeit, Spieldauer: ein Klick bis zum Anstoß.', 'Two clubs, stadium, weather, time of day, length: one click to kick-off.'], state: ['11 gegen 11 oder 5 gegen 5', '11 or 5 a side'] },
    { id: 'match', path: '/play', name: ['Trainingsspiel', 'Practice match'], about: ['Sofort losspielen: Harbour Athletic gegen Sunset Rovers.', 'Play right away: Harbour Athletic against Sunset Rovers.'], state: ['Anstoß', 'Kick off'] },
    { id: 'tutorial', path: '/tutorial', name: ['Tutorial', 'Tutorial'], about: ['Laufen, Passen, Schießen, Dribbeln und Verteidigen auf dem Platz lernen.', 'Learn to run, pass, shoot, dribble and defend on the pitch.'], ...tutorialState(lessons) },
    { id: 'free', path: '/free-training', name: ['Freies Training', 'Free training'], about: ['Eine Situation mit so vielen Mitspielern und Gegnern, wie du willst, und sofort noch mal.', 'One situation with as many team-mates and opponents as you like, and straight away again.'], state: [`${TRAINING_SITUATIONS.length} Situationen`, `${TRAINING_SITUATIONS.length} situations`] },
    { id: 'challenges', path: '/challenges', name: ['Herausforderungen', 'Challenges'], about: ['Parcours, Passen, Abschluss, Freistöße und Elfmeter mit Medaillen und Bestleistungen.', 'Course, passing, finishing, free kicks and penalties with medals and personal bests.'], state: [`${won} von ${medals.length} Medaillen`, `${won} of ${medals.length} medals`], medals },
    { id: 'controls', path: '/controls', name: ['Steuerung', 'Controls'], about: ['Tasten und Gamepad neu belegen, Touch-Steuerung in Größe und Position anpassen.', 'Rebind keys and gamepad, adjust touch controls in size and position.'], state: ['Tastatur, Gamepad, Touch', 'Keyboard, gamepad, touch'] },
  ];
}
