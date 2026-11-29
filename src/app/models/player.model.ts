import { AttributeKey, Foot, Position, PositionGroup } from './enums';
import { PlayerLook, PlayerVisualIdentity } from './visual.model';
import type { EffectSpec } from '../core/rpg/effects';
import type { Rarity } from '../data/rarity';
import type { Nickname } from '../data/nicknames';
import type { EquipmentState } from '../core/rpg/equipment';

/** A trait/perk that modifies a player's match behaviour. */
export interface Trait {
  id: string;
  name: string;
  description: string;
  /** Attribute the trait is thematically tied to (for UI grouping). */
  category: AttributeKey | 'mental';
  /** Flat modifiers applied to effective match rating in relevant phases. */
  modifiers: Partial<Record<AttributeKey, number>>;
  /** What the live match applies, each under the condition the description promises. */
  effects?: EffectSpec[];
  /** Level at which the trait becomes available to unlock. */
  unlockLevel: number;
  /** German name and description; the English ones above are the fallback. */
  nameDe?: string;
  descriptionDe?: string;
}

export type PlayerAttributes = Record<AttributeKey, number>;

export type PlayerArchetype =
  | 'shot-stopper'
  | 'sweeper'
  | 'distributor'
  | 'stopper'
  | 'ball-player'
  | 'runner'
  | 'ball-winner'
  | 'playmaker'
  | 'box-to-box'
  | 'finisher'
  | 'creator'
  | 'speedster';

export type DevelopmentPlan = 'balanced' | 'technical' | 'physical' | 'position';
export type PlayerPersonality = 'professional' | 'driven' | 'flair' | 'team-player' | 'volatile';
export type CentreBackPath = 'stopper' | 'bpd';

export interface CentreBackDevelopment {
  path: CentreBackPath;
  trained: boolean;
  interceptions: number;
}

export interface PersonalGoal {
  type: 'appearances' | 'goals' | 'assists' | 'clean-sheets' | 'rating' | RoleGoalType;
  target: number;
  progress: number;
  rewardXp: number;
  completed: boolean;
}

export type RoleGoalType = 'saves' | 'defensive-actions' | 'progressive-passes' | 'quality-shots';

export type InjuryArea = 'head' | 'shoulder' | 'back' | 'groin' | 'hamstring' | 'knee' | 'calf' | 'ankle' | 'foot';
export type InjurySeverity = 'minor' | 'moderate' | 'serious';
export type InjuryCause = 'contact' | 'non-contact' | 'training' | 'travel' | 'legacy';
export type RehabPlan = 'conservative' | 'standard' | 'accelerated';

export interface InjuryRecord {
  id: string;
  diagnosisId: string;
  area: InjuryArea;
  severity: InjurySeverity;
  cause: InjuryCause;
  fixtureId: string | null;
  matchMinute: number | null;
  initialWeeks: number;
  remainingWeeks: number;
  rehabPlan: RehabPlan;
  recurrenceRisk: number;
  returnFitness: number;
  rehabBaselineRisk?: number;
  rehabWeekAdjustment?: number;
  occurredSeason: number;
  occurredWeek: number;
}

export interface InjuryHistoryEntry extends InjuryRecord {
  recoveredSeason: number;
  recoveredWeek: number;
}

export interface PlayerMedicalState {
  activeInjury: InjuryRecord | null;
  history: InjuryHistoryEntry[];
  recurrenceUntilWeek: number | null;
}

/** Permanent identity of a player beyond the numbers: rarity and nickname now, signature and story later. */
export interface SignatureState {
  id: string;
  /** German/English name of this player's variant. */
  name: [string, string];
  /** Strength: 1 = as written in the data; scaled by rarity and a small personal tuning. */
  power: number;
  /** Evolution stage (Phase 6) and the branch chosen at stage II. */
  level: 1 | 2 | 3;
  path: 'a' | 'b' | null;
  /** What the signature did over the career; fuels the evolution quest. */
  progress?: { activations: number; shots: number; goals: number; roleActions?: number };
}

/** A quirk a player carries; hidden ones already act but are shown as "???" until discovered. */
export interface QuirkState {
  id: string;
  revealed: boolean;
  /** Trained away through mastery: the drawback no longer acts, the advantage stays. */
  tamed?: boolean;
}

export type ChronicleKind = 'signature' | 'ascension' | 'debut' | 'firstGoal' | 'hattrick' | 'motm' | 'injury' | 'comeback' | 'level' | 'quirk' | 'evolution' | 'mastery' | 'transfer' | 'loanStart' | 'loanReturn' | 'academyPromotion' | 'tamed';

/** One line of a player's career story; the text is built from kind and params in the UI language. */
export interface ChronicleEntry {
  season: number;
  week: number;
  kind: ChronicleKind;
  params?: Record<string, string | number>;
}

export interface PlayerDNA {
  version: number;
  rarity: Rarity;
  /** One or two signatures: Common 1 passive, Rare/Epic 1 triggered, Legendary/Mythic both. */
  signatures?: SignatureState[];
  /** Quirks with a plus and a minus; one to three by rarity. */
  quirks?: QuirkState[];
  /** Set once the player has used his single rarity step. */
  ascended?: boolean;
  /** The career story, newest last, at most 40 entries. */
  chronicle?: ChronicleEntry[];
  /** German/English epithet from Epic upwards. */
  nickname: Nickname | null;
}

/** A short-lived bonus earned in training; it plays in the next match and then expires. */
export interface TrainingBuff {
  drillId: string;
  effects: EffectSpec[];
  /** Season and week the session took place. */
  season: number;
  week: number;
}

/** Long-term training memory of a player. Created on first use, so older saves need no migration. */
export interface PlayerTrainingState {
  /** Mastery per attribute, 0-100. 100 unlocks the attribute's signature trait. */
  mastery: Partial<Record<AttributeKey, number>>;
  /** Training load of the last completed weeks, oldest first (at most four). */
  load: number[];
  /** Load collected so far in the running week. */
  weekLoad: number;
  buffs: TrainingBuff[];
}

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  nationality: string;
  age: number;
  foot: Foot;
  kitNumber: number;
  visuals: PlayerVisualIdentity;
  appearanceOverride?: PlayerLook;

  position: Position;
  positionGroup: PositionGroup;
  /** Secondary positions the player is comfortable in. */
  altPositions: Position[];

  attributes: PlayerAttributes;
  /** Cached overall rating (0-99), derived from attributes + position. */
  overall: number;
  /** Maximum overall this player can reach through training. */
  potential: number;

  // RPG progression
  level: number;
  xp: number;
  xpToNext: number;
  skillPoints: number;
  traitIds: string[];
  archetype: PlayerArchetype;
  developmentPlan: DevelopmentPlan;
  talentRanks: Record<string, number>;
  personality: PlayerPersonality;
  personalGoal: PersonalGoal;
  /** The Anticipation development goal and its chosen centre-back specialism. */
  centreBackDevelopment?: CentreBackDevelopment;
  youthDevelopment?: { position: Position; points: number; mentorId?: string };
  contractPromise?: import('./transfer.model').PlayingTimePromise;
  /** Mastery, load history and match buffs from the training camp. */
  training?: PlayerTrainingState;
  /** Boots with a trade-off (managed club only; see core/rpg/equipment.ts). */
  equipment?: EquipmentState;
  /** Season of the last talent respec: one per player and season. */
  respecSeason?: number;
  /** Club id of the academy the player came through, for duo chemistry. */
  fromAcademy?: string;
  /** Rarity, nickname and (later) signature, quirks and story. Assigned once, never re-rolled. */
  dna?: PlayerDNA;

  // Condition & psychology (0-100 unless noted)
  morale: number;
  fitness: number;
  /** Recent form, -5 (poor) .. +5 (excellent). */
  form: number;
  /** The last few match ratings, newest last; they give form its trend arrow. */
  recentRatings?: number[];
  /** Weeks remaining until injury heals; 0 = fit. */
  injuryWeeks: number;
  medical: PlayerMedicalState;

  // Career / economy
  marketValue: number;
  salary: number;
  contractWeeks: number;

  // Season stats
  seasonStats: PlayerSeasonStats;
  /** Totals of all completed seasons. */
  career?: import('./career.model').PlayerCareerStats;
}

export interface PlayerSeasonStats {
  appearances: number;
  /** Recorded minutes in this season, when supported by the match engine. */
  minutes?: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  yellowCards: number;
  redCards: number;
  /** Sum of match ratings, used to derive an average. */
  ratingSum: number;
  motmAwards: number;
}

export function emptySeasonStats(): PlayerSeasonStats {
  return {
    appearances: 0,
    goals: 0,
    assists: 0,
    cleanSheets: 0,
    yellowCards: 0,
    redCards: 0,
    ratingSum: 0,
    motmAwards: 0,
  };
}
