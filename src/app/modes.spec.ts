import { CHALLENGES } from './core/football/challenges';
import { LESSONS } from './core/football/tutorial';
import { createLegendsState } from './core/legends/legends-engine';
import { schoolWorld } from './core/schoolworld/world';
import { startStory } from './core/story/engine';
import { Behind, doorsOf } from './features/modes/doors';
import { storyHint } from './features/start/title-story';

const nothing: Behind = { legends: null, story: null, lessons: {}, records: {} };
const door = (behind: Partial<Behind>, id: string) => doorsOf({ ...nothing, ...behind }).find((one) => one.id === id)!;
const word = 'KREIDE', story = () => startStory(schoolWorld(word), { word, run: 1, now: '2027-01-01T00:00:00.000Z', firstName: 'Jonte', lastName: 'Brandt', archetype: 'finisher', onlyFootball: false });

describe('The corridor of the game modes', () => {
  it('has eight doors to eight places, all of them dark for somebody new', () => {
    const doors = doorsOf(nothing);
    expect(doors.map((one) => one.path)).toEqual(['/legends', '/modes/story', '/quick', '/play', '/tutorial', '/free-training', '/challenges', '/controls']);
    expect(doors.some((one) => one.waits)).toBe(false);
    for (const one of doors) for (const words of [one.name, one.about, one.state]) for (const side of [0, 1] as const) expect(words[side].length, one.id).toBeGreaterThan(3);
  });

  it('puts the light on for packs and rewards, and out again when they are fetched', () => {
    const legends = createLegendsState('Kabine XI', 7, 0), ready = { ...legends, packs: [], tasks: legends.tasks.map((task) => ({ ...task, progress: 0, claimed: false })) };
    expect(door({ legends: ready }, 'legends')).toMatchObject({ state: ['Weiterspielen', 'Continue'] });
    expect(door({ legends: ready }, 'legends').waits).toBeFalsy();
    expect(door({ legends: { ...ready, packs: ['bronze', 'bronze'] as never } }, 'legends')).toMatchObject({ waits: true, state: ['2 Packs warten', '2 packs are waiting'] });
    const task = { id: 'a', period: 'daily', periodKey: 'x', kind: 'win', target: 2, progress: 2, claimed: false } as never;
    expect(door({ legends: { ...ready, tasks: [task] } }, 'legends')).toMatchObject({ waits: true, state: ['Eine Belohnung wartet', 'One reward is waiting'] });
    expect(door({ legends: { ...ready, tasks: [{ ...(task as object), claimed: true } as never] } }, 'legends').waits).toBeFalsy();
  });

  it('knows where the story stands', () => {
    const running = story();
    expect(door({ story: running }, 'story').state[0]).toMatch(/^Jahr 1, Herbst: /);
    expect(door({ story: running }, 'story').waits).toBe(running.waiting.length > 0);
    expect(door({ story: { ...running, waiting: [] } }, 'story').waits).toBe(false);
  });

  it('counts lessons and medals from what has been done', () => {
    expect(door({ lessons: { move: true, pass: true } }, 'tutorial')).toMatchObject({ waits: true, state: [`2 von ${LESSONS.length} Lektionen geschafft`, `2 of ${LESSONS.length} lessons done`] });
    expect(door({ lessons: Object.fromEntries(LESSONS.map((one) => [one.id, true])) }, 'tutorial').waits).toBeFalsy();
    const shown = door({ records: { slalom: { best: 1, medal: 'gold', attempts: 3 }, penalty: { best: 0, medal: null, attempts: 1 } } }, 'challenges');
    expect(shown.medals).toHaveLength(CHALLENGES.length);
    expect(shown.state[0]).toBe(`1 von ${CHALLENGES.length} Medaillen`);
  });

  it('lets the title say the same of a running story, and nothing wrong of a broken one', () => {
    expect(storyHint(JSON.stringify({ version: 2, story: story() }))).toEqual(['Jahr 1, Herbst: hier geht es weiter', 'Year 1, autumn: go on here']);
    for (const raw of [null, '', '{', 'null', '[]', '{"story":null}', '{"story":{"year":"x"}}']) expect(storyHint(raw)[0]).toContain('Kolleg');
  });
});
