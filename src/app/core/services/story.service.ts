import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { MatchCheckpoint, MatchResult } from '../../models/match.model';
import type { StoryMatch, StoryState, Waiting } from '../../models/story-mode.model';
import { HOME_SCHOOL } from '../../data/story-mode/written-schools';
import { tidyWord, wordFor } from '../schoolworld/seed-word';
import { SchoolWorld, schoolOf, schoolWorld } from '../schoolworld/world';
import { PersistentStore } from '../storage/persistent-store';
import { Action, KICKOFFS, NewStory, act, lineupFor, startStory } from '../story/engine';
import { StoryKickoff, factsOf, kickoff, seedOf } from '../story/match';
import { PastStory, StorySave, emptySave, readSave } from '../story/save';
import { ExhibitionService, exhibitionState } from './exhibition.service';
import { playAlone } from './story-sideline';

export const STORY_STORAGE_KEY = 'pitch-legends:legends-story:v1';
export const STORY_ASIDE_KEY = 'pitch-legends:legends-story:unreadable';
export const STORY_MATCH_KEY = 'pitch-legends:legends-story-match:v1';
export const STORY_URL = '/modes/story';
const fixtureOf = (match: StoryMatch): string => `story-${match.id}`;

/** The story mode: a save of its own, never connected to the career. Every move is saved at once. */
@Injectable({ providedIn: 'root' })
export class StoryService {
  private readonly store = inject(PersistentStore);
  private readonly exhibitions = inject(ExhibitionService);
  private readonly router = inject(Router);
  private readonly save = signal<StorySave>(emptySave());
  private readonly worlds = new Map<string, SchoolWorld>();
  /** Another tab of this browser may hold the same story. Whoever makes a move tells the others. */
  private readonly channel: BroadcastChannel | null = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('pitch-legends-story');
  private readonly checkpoint = signal<MatchCheckpoint | null>(null);
  private unwritten: MatchCheckpoint | null = null;

  /** A save that could not be read. It was put aside, not written over. */
  readonly unreadable = signal(false);

  readonly story = computed(() => this.save().story);
  readonly past = computed(() => this.save().past);
  readonly world = computed(() => { const story = this.story(); return story ? this.worldOf(story.word) : null; });
  /** What has to be dealt with before the story goes on. */
  readonly first = computed<Waiting | null>(() => this.story()?.waiting[0] ?? null);
  readonly storageError = signal(false);
  /** A match is being played without us looking. */
  readonly running = signal(false);

  /** Where the match that has been kicked off stands, if it can be gone on with. */
  readonly standing = computed<MatchCheckpoint | null>(() => {
    const first = this.first(), at = this.checkpoint(), story = this.story();
    return first?.is === 'match' && first.kicked && at && story && at.fixtureId === fixtureOf(first.match) && at.config.seed === seedOf(story, first.match) && at.phase !== 'fulltime' ? at : null;
  });

  constructor() {
    this.save.set(this.load());
    this.checkpoint.set(this.loadCheckpoint());
    if (this.channel) this.channel.onmessage = ({ data }: MessageEvent<{ raw?: string }>) => { const save = readSave(data?.raw ?? null); if (data?.raw && save) { this.save.set(save); this.checkpoint.set(this.loadCheckpoint()); } };
    globalThis.addEventListener?.('pagehide', () => this.flush());
  }

  worldOf(word: string): SchoolWorld {
    let world = this.worlds.get(word);
    if (!world) this.worlds.set(word, (world = schoolWorld(word)));
    return world;
  }

  /** A word nobody has chosen yet. */
  freshWord(): string { return wordFor((Date.now() ^ (performance.now() * 1000)) >>> 0); }

  begin(wish: Omit<NewStory, 'run' | 'now'>): void {
    const word = tidyWord(wish.word), runs = this.save().runs, run = (runs[word] ?? 0) + 1;
    this.unreadable.set(false);
    this.write({ ...this.save(), story: startStory(this.worldOf(word), { ...wish, word, run, now: new Date().toISOString() }), past: this.withCurrent(), runs: { ...runs, [word]: run } });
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

  /** Whether the waiting match may be kicked off: once as planned, and once more when there is nothing to go on from. */
  readonly mayKickOff = computed(() => { const first = this.first(); return first?.is === 'match' && !this.standing() && (first.kicked ?? 0) < KICKOFFS; });

  /**
   * Plays the waiting match ourselves, through the same door as quick match. It is stored as kicked off before the page is left: whoever
   * comes back without a result is asked what is to become of it.
   */
  play(): void {
    const ready = this.prepare(), resume = this.standing();
    if (!ready || this.running() || (!resume && !this.mayKickOff())) return;
    const { match, kick, title } = ready;
    if (!resume) { this.keep(null); this.do({ do: 'kickoff' }); }
    this.exhibitions.start({
      autoStart: true, walkOn: true, reportAtWhistle: true, onCheckpoint: (at) => this.keep(at), ...(resume ? { resume: structuredClone(resume) } : {}),
      id: fixtureOf(match), home: kick.home, away: kick.away, controlledTeamId: kick.ourId, seed: kick.seed, title, strangers: !this.story()!.known.includes(match.schoolId), returnUrl: STORY_URL, returnLabel: { de: 'Zurück zur Schule', en: 'Back to school' },
      knockout: match.knockout, weather: match.weather, smallSided: match.small, halfMinutes: 3, onResult: (result) => this.report(match.id, kick, result, false),
    });
    void this.router.navigateByUrl('/play', { state: exhibitionState(STORY_URL) });
  }

  /** Accepts a match that was broken off as lost. */
  forfeit(): void { if (!this.running() && this.do({ do: 'forfeit' })) this.keep(null); }

  /** Lets the team play alone; the same engine, without pictures. */
  async watch(): Promise<void> {
    const ready = this.prepare(), first = this.first();
    if (!ready || this.running() || (first?.is === 'match' && first.kicked)) return;
    const { match, kick } = ready;
    this.running.set(true);
    try { this.report(match.id, kick, await playAlone(match, kick), true); } finally { this.running.set(false); }
  }

  private report(id: string, kick: StoryKickoff, result: MatchResult, alone: boolean): void {
    const first = this.first();
    if (first?.is === 'match' && first.match.id === id && this.do({ do: 'played', facts: factsOf(result, kick, alone) })) this.keep(null);
  }

  /** The state of a running match is large and comes often: it is written when the page has time, and at the latest when it goes. */
  private keep(at: MatchCheckpoint | null): void {
    this.checkpoint.set(at);
    if (!at) { this.unwritten = null; void this.store.set(STORY_MATCH_KEY, 'null'); return; }
    const waits = !!this.unwritten;
    this.unwritten = at;
    if (!waits) setTimeout(() => this.flush(), 400);
  }

  private flush(): void {
    if (!this.unwritten) return;
    void this.store.set(STORY_MATCH_KEY, JSON.stringify(this.unwritten));
    this.unwritten = null;
  }

  private loadCheckpoint(): MatchCheckpoint | null {
    try { const at = JSON.parse(this.store.get(STORY_MATCH_KEY) ?? 'null') as MatchCheckpoint | null; return at?.version === 2 && typeof at.fixtureId === 'string' && !!at.config && Array.isArray(at.actors) ? at : null; } catch { return null; }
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
    this.unreadable.set(true);
    const aside = this.store.get(STORY_ASIDE_KEY);
    if (aside !== raw) void this.store.set(aside ? `${STORY_ASIDE_KEY}-${Date.now()}` : STORY_ASIDE_KEY, raw!);
    return emptySave();
  }

  private write(save: StorySave): void {
    this.save.set(save);
    const raw = JSON.stringify(save);
    void this.store.set(STORY_STORAGE_KEY, raw).then((result) => this.storageError.set(!result.ok));
    this.channel?.postMessage({ raw });
  }
}

const summary = (story: StoryState): PastStory => ({ word: story.word, run: story.run, hero: `${story.hero.firstName} ${story.hero.lastName}`, years: story.year, cups: story.trophies.filter((t) => t.place === 1).length, ending: story.ending });
