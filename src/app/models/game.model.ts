import { League } from './league.model';
import { AssistPreset, MatchResult } from './match.model';
import { Team } from './team.model';
import { TransferState } from './transfer.model';
import { AttributeKey } from './enums';
import { ManagerVisualIdentity } from './visual.model';
import { WorldState } from './world.model';
import { AcademyState, BoardState, CupState, ScoutAssignment, SeasonArchive } from './career.model';
import { DressingRoomState } from './dressing-room.model';
import { StaffState } from './staff.model';
import { ChemistryState, PressState, SupplierContract } from './club-life.model';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type Locale = 'de' | 'en';
export type MatchDuration = 3 | 5 | 8;
export type ManagerPerkPath = 'coaching' | 'tactics' | 'scouting' | 'leadership' | 'negotiation' | 'youthDevelopment' | 'media';
export type ManagerPath = 'academy' | 'leadership' | 'analysis' | 'negotiation';
export type TacticalPhilosophy = 'balanced' | 'possession' | 'gegenpress' | 'counter' | 'low-block';
export type RecruitmentPhilosophy = 'academy' | 'stars' | 'value' | 'athletic' | 'loyalty';

export interface ManagerAttributes {
  coaching: number;
  tactics: number;
  scouting: number;
  leadership: number;
  negotiation: number;
  youthDevelopment: number;
  /** Dealing with the press (version 8); a missing value counts as 55. */
  media?: number;
}
export type InputAction = 'move' | 'pass' | 'through' | 'lob' | 'shoot' | 'sprint' | 'skill' | 'switch' | 'tactics' | 'keeper' | 'keeper-hand' | 'jockey' | 'ultimate' | 'modifier' | 'request';

export interface ControlLearningState {
  introSeen: boolean;
  completedActions: InputAction[];
  dismissedHints: InputAction[];
  preferredDevice: import('./match.model').InputDevice;
}

export type MessageParams = Record<string, string | number>;

export interface NewsItem {
  id: string;
  week: number;
  icon: string;
  titleKey: string;
  bodyKey: string;
  params?: MessageParams;
}

export interface ManagerProfile {
  id: string;
  clubId: string;
  firstName: string;
  lastName: string;
  age: number;
  nationality: string;
  visuals: ManagerVisualIdentity;
  attributes: ManagerAttributes;
  tacticalPhilosophy: TacticalPhilosophy;
  recruitmentPhilosophy: RecruitmentPhilosophy;
  preferredFormation: string;
  traits: string[];
  level: number;
  xp: number;
  xpToNext: number;
  skillPoints: number;
  perks: Partial<Record<ManagerPerkPath, number>>;
  careerPath?: { id: ManagerPath; selectedSeason: number };
}

export type TrainingScope = 'individual' | 'unit';
export type TrainingIntensity = 'light' | 'normal' | 'intense';

export interface TrainingSessionPlan {
  id: string;
  slot: 0 | 1 | 2;
  drillId: string;
  scope: TrainingScope;
  intensity: TrainingIntensity;
  targetIds: string[];
  /** Result of the optional self-played drill; scales XP, growth and mastery. Omitted counts as B. */
  grade?: TrainingGrade;
  /** Correct decisions in the optional individual practice. */
  practiceScore?: number;
}

export type TrainingGrade = 'S' | 'A' | 'B' | 'C';

export interface TrainingPlayerResult {
  playerId: string;
  xpGained: number;
  fitnessDelta: number;
  attributeGained: AttributeKey | null;
  injuredWeeks: number;
  /** A breakthrough gave +2 instead of +1. */
  breakthrough?: boolean;
  masteryAttribute?: AttributeKey;
  masteryGained?: number;
  /** Trait id unlocked by reaching 100 mastery. */
  masteryTrait?: string;
  /** Mastery milestone reached (25 or 50) with its reward. */
  masteryMilestone?: 25 | 50;
  /** Label of the match buff earned. */
  buffLabel?: [string, string];
  /** The junior of a mentoring pair. */
  mentored?: boolean;
  /** Quirk a senior passed on in a unit session (it starts hidden). */
  inheritedQuirk?: string;
}

export interface TrainingSessionResult {
  plan: TrainingSessionPlan;
  players: TrainingPlayerResult[];
  seed: number;
}

export interface TrainingWeekState {
  season: number;
  week: number;
  slotsUsed: number;
  maxSlots: 3;
  completedSessions: TrainingSessionResult[];
  /** Option picked for this week's camp event (null/omitted while open). */
  eventChoice?: 0 | 1 | null;
}

export function emptyTrainingWeek(season: number, week: number): TrainingWeekState {
  return { season, week, slotsUsed: 0, maxSlots: 3, completedSessions: [], eventChoice: null };
}

export interface CareerObjective {
  id: string;
  type: 'league-position' | 'player-growth' | 'wins' | 'cup-round' | 'youth-appearances' | 'budget';
  season?: number;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  completed: boolean;
}

export interface GameSettings {
  difficulty: Difficulty;
  /** Quality of the AI team-mates of the player's side; omitted means normal. */
  teammateAi?: Difficulty;
  soundEnabled: boolean;
  autoSave: boolean;
  locale: Locale;
  matchDuration: MatchDuration;
  musicVolume: number;
  sfxVolume: number;
  crowdVolume?: number;
  assistPreset: AssistPreset;
  cameraShake: boolean;
  reducedMotion: boolean;
  /** Rarity rings under Epic and better players in the match; omitted means on. */
  auras?: 'on' | 'subtle' | 'off';
  controlLearning: ControlLearningState;
}

export function defaultSettings(): GameSettings {
  return {
    difficulty: 'normal',
    soundEnabled: true,
    autoSave: true,
    locale: 'de',
    matchDuration: 3,
    musicVolume: 0.35,
    sfxVolume: 0.65,
    crowdVolume: 0.45,
    assistPreset: 'balanced',
    cameraShake: true,
    reducedMotion: false,
    controlLearning: {
      introSeen: false,
      completedActions: [],
      dismissedHints: [],
      preferredDevice: 'keyboard',
    },
  };
}

export const SAVE_VERSION = 8;

export interface GameState {
  version: number;
  createdAt: number;
  updatedAt: number;
  managerName: string;
  clubId: string;
  teams: Team[];
  league: League;
  results: MatchResult[];
  news: NewsItem[];
  settings: GameSettings;
  manager: ManagerProfile;
  managers: ManagerProfile[];
  trainingWeek: TrainingWeekState;
  objectives: CareerObjective[];
  transfers: TransferState;
  world: WorldState;
  /** Divisions the player's club does not currently play in. */
  otherLeagues: League[];
  cup: CupState;
  archive: SeasonArchive[];
  board: BoardState;
  scouting: ScoutAssignment[];
  academy: AcademyState;
  /** Version 8: the backroom team of the managed club. */
  staff?: StaffState;
  /** Version 8: team spirit, grievances and events of the managed club's dressing room. */
  dressingRoom?: DressingRoomState;
  /** Version 8: levels and signatures when the season started, for the RPG recap of the review. */
  clubSeasonLog?: { season: number; teamId: string; movements: import('./career.model').ClubMovement[]; youthMinutes?: number };
  rpgBaseline?: import('../core/career/rpg-recap').RpgBaseline;
  /** Version 8: the kit supplier of the managed club; absent means the basic deal. */
  supplier?: SupplierContract;
  /** Version 8: matches the managed club's players started together, for duo chemistry. */
  chemistry?: ChemistryState;
  /** Version 8: the press conference before a big match and the weeks of the last ones. */
  press?: PressState;
  /** Men of other clubs who have hurt ours, and the stories with the men of the own squad. Both belong to the managed club; absent means none yet. */
  personalRivals?: import('../core/career/personal-rivals').PersonalRival[];
  arcs?: import('../core/career/story-arcs').CareerArc[];
  /** What these people have said already, so that nobody repeats himself. */
  peopleLog?: import('../core/career/people-log').PeopleLog;
}
