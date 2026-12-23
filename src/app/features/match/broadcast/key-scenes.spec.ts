import type { MatchEvent, ShotRecord } from '../../../models/match.model';
import { keyScenes, shotPitch } from './key-scenes';

const de = (german: string) => german;
const en = (_: string, english: string) => english;
const names = { a: 'Aimé Mathieu', b: 'Felícia Costa', k: 'Jan Keeper', x: 'Ole Brink' };
const shot = (patch: Partial<ShotRecord>): ShotRecord => ({ minute: 10, side: 'home', playerId: 'a', x: 92, y: 30, xG: 0.3, goal: false, ...patch });
const goal = (patch: Partial<MatchEvent>): MatchEvent => ({ minute: 10, type: 'goal', side: 'home', playerId: 'a', playerName: 'Aimé Mathieu', ...patch });
const post = (patch: Partial<MatchEvent>): MatchEvent => ({ minute: 10, type: 'commentary', side: 'home', playerId: 'a', messageKey: 'match.post', ...patch });

describe('Key scenes', () => {
  it('merges a goal with its shot and counts the score along', () => {
    const shots = [shot({ goal: true }), shot({ minute: 19, side: 'away', playerId: 'x', goal: true })];
    const events = [goal({ assistName: 'Felícia Costa' }), goal({ minute: 20, side: 'away', playerId: 'x', playerName: 'Ole Brink' }), goal({ minute: 30, playerId: null, playerName: 'Ole Brink', ownGoal: true })];
    const scenes = keyScenes({ events, shots, names }, de);
    expect(scenes.map((scene) => scene.detail)).toEqual(['Tor zum 1:0 · Vorlage Felícia Costa', 'Tor zum 1:1', 'Eigentor zum 2:1']);
    expect(scenes.map((scene) => scene.shot)).toEqual([shots[0], shots[1], undefined]);
    expect(keyScenes({ events, shots, names }, en)[0].detail).toBe('Goal, 1:0 · Assist Felícia Costa');
  });

  it('says off whom a goal was deflected', () => {
    const events = [goal({ assistName: 'Felícia Costa', params: { by: 'Ole Brink' } })];
    expect(keyScenes({ events, shots: [], names }, de)[0].detail).toBe('Tor zum 1:0 · abgefälscht von Ole Brink · Vorlage Felícia Costa');
    expect(keyScenes({ events, shots: [], names }, en)[0].detail).toContain('deflected off Ole Brink');
  });

  it('shows the three biggest misses from 0.2 xG on, sorted by minute', () => {
    const shots = [0.19, 0.5, 0.21, 0.35, 0.4].map((xG, index) => shot({ minute: 80 - index * 10, xG }));
    const scenes = keyScenes({ events: [], shots, names }, de);
    expect(scenes.map((scene) => scene.shot!.xG)).toEqual([0.4, 0.35, 0.5]);
    expect(scenes[2]).toMatchObject({ kind: 'chance', title: 'Aimé Mathieu', detail: 'Großchance · xG\u00a00.50' });
  });

  it('lists one goalmouth scramble once, by its biggest chance', () => {
    const shots = [shot({ minute: 84, xG: 0.31 }), shot({ minute: 84, xG: 0.32 }), shot({ minute: 85, xG: 0.31 }), shot({ minute: 84, side: 'away', playerId: 'x', xG: 0.25 }), shot({ minute: 40, xG: 0.21 })];
    const scenes = keyScenes({ events: [], shots, names }, de);
    expect(scenes.map((scene) => [scene.minute, scene.side, scene.shot!.xG])).toEqual([[40, 'home', 0.21], [84, 'home', 0.32], [84, 'away', 0.25]]);
  });

  it('leaves out a chance in the minute of a goal of the same side', () => {
    const shots = [shot({}), shot({ goal: true }), shot({ side: 'away', playerId: 'x' })];
    expect(keyScenes({ events: [goal({ minute: 11 })], shots, names }, de).map((scene) => [scene.kind, scene.side])).toEqual([['chance', 'away'], ['goal', 'home']]);
  });

  it('names the keeper only when it is clear which shot was saved', () => {
    const save: MatchEvent = { minute: 10, type: 'save', side: 'away', playerId: 'k', params: { keeper: 'Jan Keeper' } };
    expect(keyScenes({ events: [save], shots: [shot({})], names }, de)[0].detail).toBe('Großchance · gehalten von Jan Keeper · xG\u00a00.30');
    expect(keyScenes({ events: [save], shots: [shot({}), shot({ xG: 0.05 })], names }, de)[0].detail).toBe('Großchance · xG\u00a00.30');
  });

  it('finds the shot behind a hit on the woodwork, also after the keeper touched it', () => {
    const shots = [shot({ xG: 0.08 })];
    const scenes = keyScenes({ events: [post({ side: 'away', playerId: 'k' }), post({})], shots, names }, de);
    expect(scenes).toEqual([{ minute: 10, side: 'home', kind: 'post', title: 'Aimé Mathieu', detail: 'Aluminiumtreffer · xG\u00a00.08', shot: shots[0] }]);
  });

  it('does not list a goal twice that went in off the post, but keeps a cross against the bar', () => {
    expect(keyScenes({ events: [post({}), goal({})], shots: [shot({ goal: true })], names }, de).map((scene) => scene.kind)).toEqual(['goal']);
    expect(keyScenes({ events: [post({})], shots: [], names }, de)).toMatchObject([{ kind: 'post', title: 'Aimé Mathieu', detail: 'Aluminiumtreffer' }]);
  });

  it('knows penalties by the whistle and the spot', () => {
    const foul: MatchEvent = { minute: 60, type: 'foul', side: 'away', playerId: 'x', messageKey: 'match.penalty', params: { player: 'Ole Brink' } };
    const spot = { minute: 62, x: 93.6, y: 34 };
    const open = shot({ minute: 60, x: 88, y: 20, xG: 0.05 });
    expect(keyScenes({ events: [foul], shots: [open, shot(spot)], names }, de)).toMatchObject([{ kind: 'penalty', minute: 62, side: 'home', detail: 'Elfmeter vergeben' }]);
    expect(keyScenes({ events: [foul, post({ minute: 62 })], shots: [shot(spot)], names }, de)).toMatchObject([{ kind: 'penalty', detail: 'Elfmeter vergeben · ans Aluminium' }]);
    expect(keyScenes({ events: [foul, goal({ minute: 62 })], shots: [shot({ ...spot, goal: true })], names }, de)).toMatchObject([{ kind: 'goal', detail: 'Elfmeter zum 1:0' }]);
  });

  it('leaves the kicks of a shoot-out to the shoot-out board', () => {
    const kick: MatchEvent = { minute: 120, type: 'commentary', side: 'home', playerId: 'a', messageKey: 'match.shootoutMissed', params: { player: 'a' } };
    expect(keyScenes({ events: [kick], shots: [], names }, de)).toEqual([]);
  });

  it('works without shots and keeps goals and red cards first when there is too much', () => {
    const events = [goal({ minute: 5 }), { minute: 7, type: 'red', side: 'away', playerId: 'x', playerName: 'Ole Brink' } as MatchEvent, post({ minute: 50 }), goal({ minute: 80 })];
    expect(keyScenes({ events, shots: [], names }, de)).toHaveLength(4);
    expect(keyScenes({ events, shots: [shot({ minute: 60 })], names }, de, 3).map((scene) => [scene.minute, scene.kind])).toEqual([[5, 'goal'], [7, 'red'], [80, 'goal']]);
    expect(keyScenes({ events, shots: [], names }, de, 1)).toHaveLength(1);
    expect(keyScenes({ events: [], shots: [], names }, de)).toEqual([]);
  });

  it('tells the five-a-side cage from the big pitch', () => {
    expect(shotPitch(shot({ x: 38, y: 14, distance: 8.3 })).id).toBe('small');
    expect(shotPitch(shot({ x: 92, y: 30, distance: 13.9 })).id).toBe('full');
    expect(shotPitch(shot({})).id).toBe('full');
  });
});
