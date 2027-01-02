import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { ExhibitionService } from './core/services/exhibition.service';
import { sidelineConfig } from './core/services/story-sideline';
import { STORY_ASIDE_KEY, STORY_MATCH_KEY, STORY_STORAGE_KEY, STORY_URL, StoryService } from './core/services/story.service';
import { INDEXED_DB, PersistentStore } from './core/storage/persistent-store';
import { act, lineupFor } from './core/story/engine';
import { kickoff } from './core/story/match';
import { Bot, decide } from './core/story/story-bot';
import { Rng } from './core/util';
import { schoolWorld } from './core/schoolworld/world';
import { SCENES } from './data/story-mode/scenes';
import { StoryView } from './features/story/story-view';
import type { StoryState } from './models/story-mode.model';

const WORD = 'KRAN-KREIDE-07', world = schoolWorld(WORD);
const fresh = () => {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: INDEXED_DB, useValue: null }, provideRouter([{ path: 'play', children: [] }, { path: 'modes/story', children: [] }, { path: '**', children: [] }])] });
  return { service: TestBed.inject(StoryService), exhibitions: TestBed.inject(ExhibitionService), router: TestBed.inject(Router), store: TestBed.inject(PersistentStore) };
};
/** A service whose story waits for its first match. */
function beforeMatch() {
  const all = fresh(), bot: Bot = { rng: new Rng(3), skill: 0, careful: true };
  all.service.begin({ word: WORD, firstName: 'Jonte', lastName: 'Brandt', archetype: 'finisher', onlyFootball: false });
  for (let guard = 0; guard < 200 && all.service.first()?.is !== 'match'; guard++) all.service.do(decide(bot, all.service.story()!)!);
  return all;
}
const saved = (store: PersistentStore): StoryState => JSON.parse(store.get(STORY_STORAGE_KEY)!).story;
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('a match of the story that has been kicked off', () => {
  beforeEach(() => localStorage.clear());

  it('is stored as kicked off before the page is left, and skips the preview of the match page', async () => {
    const { service, exhibitions, router, store } = beforeMatch();
    service.play();
    expect(saved(store).waiting[0]).toMatchObject({ is: 'match', kicked: 1 });
    expect(exhibitions.current()).toMatchObject({ autoStart: true, reportAtWhistle: true, returnUrl: STORY_URL });
    await settle();
    expect(router.url).toBe('/play');
  });

  it('can be started again once when there is nothing to go on from, and then only be given away', () => {
    const { service, exhibitions } = beforeMatch(), before = service.story()!, match = before.waiting[0];
    service.play();
    expect(service.mayKickOff()).toBe(true);
    expect(service.do({ do: 'lineup', small: false, ids: [] })).toBe(false);
    service.play();
    expect(service.mayKickOff()).toBe(false);
    exhibitions.clear();
    service.play();
    expect(exhibitions.current()).toBeNull();
    service.forfeit();
    const after = service.story()!;
    expect(after.records.at(-1)).toMatchObject({ goals: 0, against: 3, won: false, drawn: false });
    expect(after.waiting[0]).toMatchObject({ is: 'report', match: match.is === 'match' ? match.match : {} });
    expect(after.chronicle.at(-1)!.text![0]).toMatch(/0:3|im Stehen/);
    expect(after.players.map((p) => p.overall)).toEqual(before.players.map((p) => p.overall));
    expect(after.players.map((p) => p.fitness)).toEqual(before.players.map((p) => p.fitness));
  });

  it('goes on from its checkpoint, also after the page was loaded anew, with the same score', async () => {
    const { service, exhibitions, store } = beforeMatch();
    service.play();
    const request = exhibitions.current()!, state = service.story()!, first = state.waiting[0];
    if (first.is !== 'match') throw new Error('no match');
    const kick = kickoff(world, state, first.match, lineupFor(state, first.match)), config = { ...sidelineConfig(first.match, kick), mode: 'play' as const };
    const match = new ArcadeMatch(kick.home, kick.away, config, 3, kick.seed, 'normal', 0);
    for (let i = 0; i < 60 * 70; i++) { if (match.phase === 'goalReplay') match.endReplay(); if (match.phase === 'halftime') match.resumeSecondHalf(); match.step(MATCH_TICK); }
    request.onCheckpoint!(match.checkpoint());
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(JSON.parse(store.get(STORY_MATCH_KEY)!).homeScore).toBe(match.homeScore);

    const again = fresh();
    expect(again.service.standing()).toMatchObject({ homeScore: match.homeScore, awayScore: match.awayScore });
    expect(again.service.mayKickOff()).toBe(false);
    again.service.play();
    const resumed = again.exhibitions.current()!;
    expect(resumed.resume!.tick).toBe(match.checkpoint().tick);
    expect(saved(again.store).waiting[0]).toMatchObject({ kicked: 1 });
    expect(new ArcadeMatch(resumed.home, resumed.away, resumed.resume!.config, 3, kick.seed, 'normal', 0).restore(resumed.resume!)).toBe(true);
    again.service.forfeit();
    expect(again.service.standing()).toBeNull();
    expect(again.store.get(STORY_MATCH_KEY)).toBe('null');
  });

  it('leads back to the story when /play is loaded or reached again without a match', async () => {
    const { service, exhibitions, router } = beforeMatch();
    service.play();
    await settle();
    exhibitions.clear();
    await router.navigateByUrl('/somewhere');
    await router.navigateByUrl('/play', { state: { exhibition: STORY_URL } });
    await settle();
    expect(router.url).toBe(STORY_URL);
    await router.navigateByUrl('/play', { state: { exhibition: '//elsewhere' } });
    await settle();
    expect(router.url).toBe('/play');
    await router.navigateByUrl('/play?x=1');
    await settle();
    expect(router.url).toBe('/play?x=1');
  });

  it('is the same occasion for the team alone as on the match page', () => {
    const { service } = beforeMatch(), state = service.story()!, first = state.waiting[0];
    if (first.is !== 'match') throw new Error('no match');
    for (const derby of [true, false]) for (const knockout of [true, false]) {
      const match = { ...first.match, derby, knockout }, kick = kickoff(world, state, match, lineupFor(state, match)), config = sidelineConfig(match, kick);
      expect(config).toMatchObject({ derby: !!kick.home.rivalTeamIds?.includes(kick.away.id), bigMatch: knockout, knockout });
    }
  });
});

describe('the story on this device', () => {
  beforeEach(() => localStorage.clear());

  it('counts the stories of a word however it was typed, and keeps counting when old ones are forgotten', () => {
    const { service } = fresh(), begin = (word: string) => { service.begin({ word, firstName: 'A', lastName: 'B', archetype: 'finisher', onlyFootball: true }); return service.story()!; };
    expect(begin('KRAN-KREIDE-07').run).toBe(1);
    expect(begin('kran kreide 07')).toMatchObject({ run: 2, word: 'KRAN-KREIDE-07' });
    for (let i = 0; i < 14; i++) begin('KRAN-KREIDE-07');
    expect(begin(' kran-kreide-07 ').run).toBe(17);
    expect(service.past()).toHaveLength(12);
  });

  it('says so when a save cannot be read, and puts it aside', () => {
    localStorage.setItem(STORY_STORAGE_KEY, '{"version":99,"story":{}}');
    const { service, store } = fresh();
    expect(service.unreadable()).toBe(true);
    expect(service.story()).toBeNull();
    expect(store.get(STORY_ASIDE_KEY)).toBe('{"version":99,"story":{}}');
    expect(store.get(STORY_STORAGE_KEY)).toBe('{"version":99,"story":{}}');
  });

  it('is the same in two tabs: a move in one is taken over by the other', async () => {
    const one = fresh().service;
    one.begin({ word: WORD, firstName: 'Jonte', lastName: 'Brandt', archetype: 'finisher', onlyFootball: false });
    const two = fresh().service, before = two.story()!;
    one.do(decide({ rng: new Rng(1), skill: 0, careful: true }, one.story()!)!);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(two.story()!.step).toBe(before.step + 1);
    expect(two.story()).toEqual(one.story());
  });
});

describe('a save with something missing', () => {
  it('goes on: a tournament that is gone, a step or a style nobody knows, a stage without its way', async () => {
    const { readSave } = await import('./core/story/save'), { service } = beforeMatch(), good = service.story()!;
    const broken: [string, Partial<Record<keyof StoryState, unknown>>][] = [['cup', { stage: 'cup', tournament: null, waiting: [] }], ['style', { style: 'nonsense' }], ['tier', { tier: 9 }], ['part', { part: 'monsoon' }], ['stage', { stage: 'nowhere' }], ['way', { term: null, waiting: [] }], ['match', { waiting: [{ is: 'match' }] }]];
    for (const [name, change] of broken) {
      let s = readSave(JSON.stringify({ version: 2, story: { ...good, ...change }, past: [] }))!.story!;
      const bot: Bot = { rng: new Rng(8), skill: 0, careful: true };
      for (let i = 0; i < 400 && s.year < 2; i++) { const next = act(world, s, decide(bot, s)!); expect(next, name).not.toBe(s); s = next; }
      expect(s.year, name).toBe(2);
      expect(s.tier, name).toBeLessThanOrEqual(4);
    }
  });
});

describe('a choice', () => {
  it('says beforehand that signing for the other school ends the story here', () => {
    const { service } = beforeMatch(), view = TestBed.inject(StoryView), story = service.story()!;
    const signing = SCENES.flatMap((scene) => scene.choices ?? []).filter((choice) => (choice.then ?? []).some((e) => 'flag' in e && e.flag === 'sold' && e.to !== 0));
    expect(signing.length).toBeGreaterThan(0);
    for (const choice of signing) expect(view.hints(story, choice, []).sure.join(' ')).toMatch(/endet|ends/);
  });
});
