import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { MatchResult } from '../../models/match.model';
import type { StoryMatch, StoryState, Waiting } from '../../models/story-mode.model';
import { HOME_SCHOOL } from '../../data/story-mode/written-schools';
import { wordFor } from '../schoolworld/seed-word';
import { SchoolWorld, schoolOf, schoolWorld } from '../schoolworld/world';
import { PersistentStore } from '../storage/persistent-store';
import { Action, NewStory, act, lineupFor, startStory } from '../story/engine';
import { StoryKickoff, factsOf, kickoff } from '../story/match';
import { PastStory, StorySave, emptySave, readSave } from '../story/save';
import { ExhibitionService } from './exhibition.service';
import { playAlone } from './story-sideline';

export const STORY_STORAGE_KEY = 'pitch-legends:legends-story:v1';
export const STORY_ASIDE_KEY = 'pitch-legends:legends-story:unreadable';
export const STORY_URL = '/modes/story';

/** The story mode: a save of its own, never connected to the career. Every move is saved at once. */
@Injectable({ providedIn: 'root' })
export class StoryService {
  private readonly store = inject(PersistentStore);
  private readonly exhibitions = inject(ExhibitionService);
  private readonly router = inject(Router);
  private readonly save = signal<StorySave>(this.load());
  private readonly worlds = new Map<string, SchoolWorld>();

  readonly story = computed(() => this.save().story);
  readonly past = computed(() => this.save().past);
  readonly world = computed(() => { const story = this.story(); return story ? this.worldOf(story.word) : null; });
  /** What has to be dealt with before the story goes on. */
  readonly first = computed<Waiting | null>(() => this.story()?.waiting[0] ?? null);
  readonly storageError = signal(false);
  /** A match is being played without us looking. */
  readonly running = signal(false);

  worldOf(word: string): SchoolWorld {
    let world = this.worlds.get(word);
    if (!world) this.worlds.set(word, (world = schoolWorld(word)));
    return world;
  }

  /** A word nobody has chosen yet. */
  freshWord(): string { return wordFor((Date.now() ^ (performance.now() * 1000)) >>> 0); }

  begin(wish: Omit<NewStory, 'run' | 'now'>): void {
    const past = this.withCurrent(), run = past.filter((old) => old.word === wish.word).length + 1;
    this.write({ ...this.save(), story: startStory(this.worldOf(wish.word), { ...wish, run, now: new Date().toISOString() }), past });
  }

  giveUp(): void { this.write({ ...this.save(), story: null, past: this.withCurrent() }); }

  /** False when the move is not possible now. */
  do(action: Action): boolean {
    const story = this.story(), world = this.world();
    if (!story || !world) return false;
    const next = act(world, story, action);
    if (next === story) return false;
    this.write({ ...this.save(), story: next });
    return true;
  }

  lineup(match: StoryMatch): string[] { const story = this.story(); return story ? lineupFor(story, match) : []; }

  /** Plays the waiting match ourselves, through the same door as quick match. */
  play(): void {
    const ready = this.prepare();
    if (!ready) return;
    const { match, kick, title } = ready;
    this.exhibitions.start({
      id: `story-${match.id}`, home: kick.home, away: kick.away, controlledTeamId: kick.ourId, seed: kick.seed, title, returnUrl: STORY_URL, returnLabel: { de: 'Zurück zur Schule', en: 'Back to school' },
      knockout: match.knockout, weather: match.weather, smallSided: match.small, halfMinutes: 3, onResult: (result) => this.report(match.id, kick, result, false),
    });
    void this.router.navigateByUrl('/play');
  }

  /** Lets the team play alone; the same engine, without pictures. */
  async watch(): Promise<void> {
    const ready = this.prepare();
    if (!ready || this.running()) return;
    const { match, kick } = ready;
    this.running.set(true);
    try { this.report(match.id, kick, await playAlone(match, kick), true); } finally { this.running.set(false); }
  }

  private report(id: string, kick: StoryKickoff, result: MatchResult, alone: boolean): void {
    const first = this.first();
    if (first?.is === 'match' && first.match.id === id) this.do({ do: 'played', facts: factsOf(result, kick, alone) });
  }

  private prepare(): { match: StoryMatch; kick: StoryKickoff; title: { de: string; en: string } } | null {
    const story = this.story(), world = this.world(), first = this.first();
    if (!story || !world || first?.is !== 'match') return null;
    const match = first.match, school = schoolOf(world, match.schoolId), sides = match.home ? [HOME_SCHOOL.call, school.call] : [school.call, HOME_SCHOOL.call];
    return { match, kick: kickoff(world, story, match, this.lineup(match)), title: { de: `${sides[0].de} gegen ${sides[1].de}`, en: `${sides[0].en} v ${sides[1].en}` } };
  }

  private withCurrent(): PastStory[] {
    const { story, past } = this.save();
    return story ? [...past, summary(story)].slice(-12) : past;
  }

  private load(): StorySave {
    const raw = this.store.get(STORY_STORAGE_KEY), save = readSave(raw);
    if (save) return save;
    void this.store.set(STORY_ASIDE_KEY, raw!);
    return emptySave();
  }

  private write(save: StorySave): void {
    this.save.set(save);
    void this.store.set(STORY_STORAGE_KEY, JSON.stringify(save)).then((result) => this.storageError.set(!result.ok));
  }
}

const summary = (story: StoryState): PastStory => ({ word: story.word, run: story.run, hero: `${story.hero.firstName} ${story.hero.lastName}`, years: story.year, cups: story.trophies.filter((t) => t.place === 1).length, ending: story.ending });
