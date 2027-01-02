import type { Pair, SchoolStyle } from '../../data/story-mode/school-words';
import type { PersonId, VoiceId } from '../../data/story-mode/people';
import type { AttributeKey, PositionGroup } from '../../models/enums';
import type { PlaceKind } from '../schoolworld/map/sheet';
import type { SeasonPart } from './year';

/** A, B and C are men of the squad the scene is cast with. */
export type Role = 'A' | 'B' | 'C';
export type Who = PersonId | VoiceId | Role;
/** Who says it, in German, in English. `tell` has no speaker. Names in braces: {A}, {B}, {hero}, {school}, {captain}, {cup}. */
export type Line = readonly [Who, string, string];

/** When a scene comes up by itself. */
export type Moment = 'yearStart' | 'partStart' | 'event' | 'feud' | 'beforeCup' | 'after' | 'afterCup' | 'yearEnd' | 'farewell';

export type FactName =
  | 'won' | 'lost' | 'drawn' | 'bigWin' | 'bigLoss' | 'heroScored' | 'heroTwice' | 'heroBlank' | 'lateWinner' | 'cleanSheet' | 'missedPenalty' | 'red' | 'shootoutWon' | 'shootoutLost' | 'threeLost' | 'threeWon' | 'firstWin'
  | 'vsRival' | 'heldByRival' | 'scoredOnRival' | 'neverBeatenRival' | 'final' | 'friendly' | 'cage' | 'cup' | 'injury' | 'trophy' | 'lastPlace' | 'secondPlace' | 'brothers' | 'gustlScored' | 'gustlPlayed' | 'keeperBest' | 'conceded3' | 'comeback' | 'forfeit' | 'revenge';

export interface When {
  year?: number | readonly [number, number];
  part?: SeasonPart | readonly SeasonPart[];
  tier?: readonly [number, number];
  /** Men who must be with us. */
  here?: readonly string[];
  /** Men who must have left. */
  gone?: readonly string[];
  /** A flag is a number; it is set when it is above zero. */
  flag?: string | readonly string[];
  no?: string | readonly string[];
  trust?: Partial<Record<string, readonly [number, number]>>;
  respect?: readonly [number, number];
  friction?: readonly [number, number];
  mood?: readonly [number, number];
  marks?: readonly [number, number];
  strength?: readonly [number, number];
  built?: string;
  facts?: readonly FactName[];
  notFacts?: readonly FactName[];
  school?: string;
  seen?: string;
  endless?: boolean;
}

export type Effect =
  | { mood: number } | { strength: number } | { marks: number } | { bricks: number }
  | { trust: Who; by: number }
  | { respect: number } | { friction: number }
  | { flag: string; to?: number }
  /** A promise to a man, checked against what really happens (see promises.ts). */
  | { promise: string; to: PersonId }
  | { grow: Who | PositionGroup | 'all'; key: AttributeKey; by: number }
  | { trait: Who; id: string }
  | { tame: Who }
  | { link: readonly [Who, Who]; by: number }
  | { find: 'offer' | string }
  | { plan: SchoolStyle }
  | { leaves: PersonId | 'A'; why: 'graduated' | 'poached' | 'moved' | 'quarrel' }
  | { back: PersonId }
  | { out: Who; rounds: number }
  | { points: number }
  /** Waits until autumn, when everything else begins from the start. */
  | { nextYear: 'find' | 'marks' }
  | { tonic: AttributeKey; by: number; group: PositionGroup | 'all' }
  | { scene: string };

export interface Choice {
  text: Pair;
  then?: readonly Effect[];
  /** A gamble, shown with its odds in percent. */
  risk?: { odds: number; good: readonly Effect[]; bad: readonly Effect[]; goodLines: readonly Line[]; badLines: readonly Line[] };
  lines?: readonly Line[];
  /** A consequence that no number shows, said beforehand. */
  warn?: Pair;
  /** Only offered when this holds. */
  when?: When;
}

export interface Scene {
  id: string;
  moment: Moment | 'call';
  title: Pair;
  /** Where it takes place; an event is only played at a stop of one of these kinds. */
  at?: readonly PlaceKind[];
  when?: When;
  weight?: number;
  /** Comes up at most once in a story. */
  once?: boolean;
  /** Steps until it may come back; 90 when missing (a year has about 45). */
  rest?: number;
  /** Goes before everything else of its moment. */
  must?: boolean;
  /** Who is cast as A, B and C. */
  cast?: readonly CastRule[];
  lines: readonly Line[];
  then?: readonly Effect[];
  choices?: readonly Choice[];
}

export interface CastRule {
  group?: PositionGroup;
  /** Only one of these. */
  of?: readonly PersonId[];
  /** Only generated men. */
  newcomer?: boolean;
  /** Only men who were written. */
  written?: boolean;
  trust?: readonly [number, number];
}
