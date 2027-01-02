import type { SeasonPart, StoryStyle, TournamentPlan } from '../core/story/year';
import type { CupRule } from '../data/story-mode/year-words';
import type { Tier } from '../core/schoolworld/world';
import type { Term } from '../core/schoolworld/term-path';
import type { AttributeKey, PositionGroup } from './enums';
import type { Player } from './player.model';

export const STORY_VERSION = 2;

/** What really happened in a match, told from our side. Scenes, promises and the paper only ever read this. */
export interface MatchFacts {
  goals: number;
  against: number;
  /** Set when a shoot-out decided it. */
  shootout?: 'won' | 'lost';
  extraTime?: boolean;
  scorers: { id: string; minute: number; late: boolean }[];
  assists: string[];
  /** Men on the pitch from the start, and everybody who got on. */
  started: string[];
  played: string[];
  reds: string[];
  theirReds: number;
  /** Penalties of ours that did not go in. */
  missedPenalties: number;
  ownGoals: number;
  cleanSheet: boolean;
  /** Shots of the hero that their keeper held. */
  heroSaved: number;
  best: string | null;
  injured: { id: string; rounds: number }[];
  ending: Record<string, number>;
  simulated?: boolean;
  /** Broken off after the kick-off and given away: nobody played, nobody learnt anything. */
  forfeit?: boolean;
}

export type MatchKind = 'friendly' | 'cage' | 'tournament' | 'final';

export interface StoryMatch {
  id: string;
  kind: MatchKind;
  schoolId: string;
  small: boolean;
  home: boolean;
  weather: 'clear' | 'rain' | 'storm' | 'snow';
  night: boolean;
  derby: boolean;
  knockout: boolean;
  /** Strength the opponents turn up with. */
  strength: number;
  round?: string;
}

export interface MatchRecord {
  year: number;
  part: SeasonPart;
  schoolId: string;
  kind: MatchKind;
  goals: number;
  against: number;
  won: boolean;
  drawn: boolean;
}

export interface PromiseState {
  id: string;
  to: string;
  year: number;
  part: SeasonPart;
  /** What has to happen, how often it did, and the tournament after which it is settled. */
  need: number;
  have: number;
  until: { year: number; part: SeasonPart };
  state: 'open' | 'kept' | 'broken';
}

/** Something waiting to happen. The story always shows the first one. */
export type Waiting =
  | { is: 'scene'; scene: string; cast: string[]; school?: string; picked?: number; luck?: boolean; changes?: Change[] }
  /** `kicked` counts the kick-offs: a match that has begun is no longer a plan. */
  | { is: 'match'; match: StoryMatch; kicked?: number }
  | { is: 'report'; facts: MatchFacts; match: StoryMatch; text: [string, string]; changes: Change[] }
  | { is: 'drill' }
  | { is: 'finds'; offer: string[] }
  | { is: 'drop'; find: string }
  | { is: 'build' }
  | { is: 'newcomer'; player: Player; job: [string, string]; reason: [string, string] }
  | { is: 'lesson'; offer: string[] }
  | { is: 'opponent'; offer: string[] }
  | { is: 'sky'; offer: StoryMatch['weather'][] }
  | { is: 'rule'; offer: CupRule[] }
  /** A lost match that could be played once more. */
  | { is: 'again'; match: StoryMatch; facts: MatchFacts }
  /** A scene that waits for its turn and is looked at again before it is shown. Never stands on the page. */
  | { is: 'due'; scene: string; cast: string[]; school?: string }
  | { is: 'draw' }
  | { is: 'standings' }
  | { is: 'prize'; place: number; points: number; changes: Change[] }
  | { is: 'yearEnd'; up: boolean; served: boolean }
  | { is: 'ending'; ending: string };

/** A change worth telling, shown as it is: name, number, sign. */
export interface Change {
  what: 'mood' | 'strength' | 'marks' | 'bricks' | 'trust' | 'respect' | 'friction' | 'grow' | 'trait' | 'find' | 'link' | 'promise' | 'injury' | 'points' | 'plan' | 'joins' | 'leaves' | 'tamed' | 'next';
  by?: number;
  who?: string;
  key?: string;
}

export interface ChronicleEntry {
  year: number;
  part: SeasonPart;
  /** A scene that can be read again, or a line about a match. */
  scene?: string;
  cast?: string[];
  school?: string;
  picked?: number;
  luck?: boolean;
  text?: [string, string];
}

export interface StoryState {
  version: number;
  word: string;
  /** Changes with every new story of the same world, so that the same word gives the same schools but not the same year. */
  run: number;
  startedAt: string;
  hero: { firstName: string; lastName: string };
  /** Only football: scenes without a choice are skipped. */
  onlyFootball: boolean;
  year: number;
  part: SeasonPart;
  tier: Tier;
  yearsOnTier: number;
  points: number;
  players: Player[];
  /** Jobs and reasons of generated men, by player id. */
  about: Record<string, { job: [string, string]; reason: [string, string]; /** Terms before he came, counted from the first. */ since?: number }>;
  /** Trust of each of our men in the hero, 0 to 100. */
  trust: Record<string, number>;
  /** Shared time of two men, "a|b", 0 to 1. */
  links: Record<string, number>;
  marks: number;
  bricks: number;
  built: string[];
  finds: string[];
  /** Bonuses for the next match only. */
  tonic: { id: string; attribute: AttributeKey; by: number; group: PositionGroup | 'all' }[];
  rival: { respect: number; friction: number; scored: number; saved: number; won: number; lost: number };
  flags: Record<string, number>;
  promises: PromiseState[];
  /** The way through the term, the tournament at its end, or the holidays. */
  stage: 'term' | 'cup' | 'holidays';
  term: Term | null;
  tournament: TournamentPlan | null;
  /** How often each man started in the running tournament. */
  cupStarts: Record<string, number>;
  /** Who won the last tournament we were in. */
  lastWinner: string | null;
  waiting: Waiting[];
  /** Line-up by slot for eleven and for five; empty places are filled by strength. */
  lineups: { full: (string | null)[]; small: (string | null)[] };
  style: StoryStyle;
  styles: StoryStyle[];
  /** Men who are out, with the number of matches left. */
  out: Record<string, number>;
  /** Why they are out. */
  why: Record<string, 'hurt' | 'red' | 'detention' | 'away'>;
  /** Free periods of this term: the others used them. */
  idle: number;
  /** The weather we asked for in this tournament. */
  sky: StoryMatch['weather'] | null;
  /** People who left and why, so that they can come back. */
  gone: { id: string; player: Player; year: number; why: 'graduated' | 'poached' | 'moved' | 'quarrel' }[];
  memory: Record<string, number>;
  step: number;
  seen: Record<string, number>;
  known: string[];
  beaten: Record<string, number>;
  records: MatchRecord[];
  chronicle: ChronicleEntry[];
  trophies: { year: number; part: SeasonPart; tier: Tier; place: number; cup: [string, string] }[];
  ending: string | null;
  /** House rules of the endless years. */
  rules: string[];
}
