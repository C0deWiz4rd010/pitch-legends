import type { Team } from './team.model';

export type MatchEventType =
  | 'kickoff'
  | 'chance'
  | 'shot'
  | 'save'
  | 'goal'
  | 'foul'
  | 'yellow'
  | 'red'
  | 'injury'
  | 'sub'
  | 'corner'
  | 'halftime'
  | 'fulltime'
  | 'commentary';

export type Side = 'home' | 'away';
export type MatchMode = 'play' | 'coach' | 'instant';
export type MatchControllerMode = 'human' | 'auto';
export type AssistPreset = 'assisted' | 'balanced' | 'manual';
export type MatchWeather = 'clear' | 'rain' | 'storm' | 'snow';
export type InputDevice = 'keyboard' | 'gamepad' | 'touch' | 'ai';
export type PlayerActionState =
  | 'formation'
  | 'idle'
  | 'jog'
  | 'sprint'
  | 'carry'
  | 'close-control'
  | 'receive'
  | 'heavy-touch'
  | 'pass'
  | 'through-pass'
  | 'lob'
  | 'shot'
  | 'low-shot'
  | 'finesse-shot'
  | 'chip-shot'
  | 'header'
  | 'ball-roll'
  | 'drag-back'
  | 'body-feint'
  | 'knock-on'
  | 'step-over'
  | 'roulette'
  | 'nutmeg'
  | 'flick-up'
  | 'jockey'
  | 'skill-failed'
  | 'press'
  | 'support-press'
  | 'standing-tackle'
  | 'slide'
  | 'stumble'
  | 'fall'
  | 'injured'
  | 'celebrate'
  | 'keeper-ready'
  | 'keeper-rush'
  | 'keeper-catch'
  | 'keeper-parry'
  | 'keeper-dive'
  | 'keeper-throw'
  | 'keeper-roll'
  | 'keeper-kick'
  | 'keeper-punch'
  | 'keeper-smother'
  | 'volley'
  | 'side-volley'
  | 'bicycle-kick'
  | 'flying-header'
  | 'wall-jump'
  | 'fake-shot'
  | 'subbed-on';
export type MatchPhase =
  | 'preMatch'
  | 'intro'
  | 'firstHalf'
  | 'stoppage'
  | 'goalReplay'
  | 'halftime'
  | 'secondHalf'
  | 'fulltime'
  | 'report'
  | 'paused';
export type RulePhase =
  | 'playing'
  | 'advantage'
  | 'freeKick'
  | 'corner'
  | 'throwIn'
  | 'goalKick'
  | 'penalty'
  | 'kickoff'
  | 'halftime'
  | 'fulltime';

export interface MatchConfig {
  mode: MatchMode;
  controllerMode: MatchControllerMode;
  controlledTeamId: string;
  halfMinutes: 3 | 5 | 8;
  seed: number;
  fixtureId?: string;
  difficulty: 'easy' | 'normal' | 'hard';
  /** How well the player's own AI team-mates play; omitted means normal. */
  teammateAi?: 'easy' | 'normal' | 'hard';
  assist: AssistPreset;
  autoSwitch?: 'receivers' | 'assisted' | 'manual';
  /** `manual`: one on one and at penalties the player stands in goal himself. Default: the keeper acts on his own. */
  keeperControl?: 'auto' | 'manual';
  playerLockId: string | null;
  weather: MatchWeather;
  /** Set to false to ignore traits, form and morale (balance comparisons); default on. */
  effects?: boolean;
  /** Rarity rings in the match: on (default), subtle or off. */
  auras?: 'on' | 'subtle' | 'off';
  /** Play a drawn knockout tie's penalties yourself (default on in PLAY mode). */
  interactiveShootout?: boolean;
  /** A match against a rival; quirks such as Derby Hero react to it. */
  derby?: boolean;
  /** A cup or top-of-the-table match for the Big-Game quirk. */
  bigMatch?: boolean;
  inputDevice: InputDevice;
  camera: MatchCameraSettings;
  /** Cup ties: a draw after 90 minutes goes to extra time and then penalties. */
  knockout?: boolean;
  /** Five-a-side cage: small pitch and goals, boards instead of touchlines, no offside. */
  smallSided?: boolean;
}

export interface PenaltyShootout {
  home: boolean[];
  away: boolean[];
  takers: { home: string[]; away: string[] };
  winner: Side;
}

export type MatchCameraPreset = 'arcade' | 'tv' | 'tactic' | 'player';

export interface MatchCameraSettings {
  /** Broadcast angle; older configs derive it from the zoom value. */
  preset?: MatchCameraPreset;
  zoom: number;
  lookAhead: number;
  shake: boolean;
  reducedMotion: boolean;
}

export interface MatchEvent {
  minute: number;
  type: MatchEventType;
  side: Side | null;
  playerId: string | null;
  playerName?: string;
  assistName?: string;
  /** Goal credited to the opponents after the last touch of a defending player. */
  ownGoal?: boolean;
  messageKey?: string;
  params?: Record<string, string | number>;
  /** Fallback for legacy/internal commentary while every event is localised. */
  text?: string;
  injury?: import('./player.model').InjuryRecord;
}

/** One shot of a match, for the shot map and the xG timeline. Telemetry: never read back by the simulation. */
export interface ShotRecord {
  minute: number;
  side: Side;
  playerId: string;
  /** Where it was struck, in attack-right space (the shooting side always attacks towards x = pitch length). */
  x: number;
  y: number;
  xG: number;
  goal: boolean;
  distance?: number;
  kind?: 'normal' | 'placed' | 'power' | 'finesse' | 'chip' | 'volley' | 'header';
}

export interface InputFrame {
  moveX: number;
  moveY: number;
  sprint: boolean;
  pass: boolean;
  through: boolean;
  shoot: boolean;
  switchPlayer: boolean;
  lob?: boolean;
  skill?: boolean;
  keeperRush?: boolean;
  /** Contain the ball carrier: stay goal-side, face the ball, move with restraint. */
  jockey?: boolean;
  /** Fire the Mythic ultimate of the team (needs a full focus meter). */
  ultimate?: boolean;
  /**
   * Modifier button. Held when a pass is released it plays a sharp, flat ball; held (or tapped) when a shot is released
   * or during the wind-up it turns the kick into a feint (a pass is only cancelled).
   */
  modifier?: boolean;
  /** Asks the team-mate nearest to the ball and furthest forward for a run in behind. */
  request?: boolean;
  /** Right stick: flick in a direction to pick the team-mate that way (screen convention, like move). */
  pickX?: number;
  pickY?: number;
  tacticX?: number;
  tacticY?: number;
  pause?: boolean;
  device?: InputDevice;
  /** Bend on a pass or cross, -1 to 1: the cross product of the aim and the bend stick on screen, so the ball curls towards the side the bend stick points to. */
  curl?: number;
}

/** Whom the pass being charged (or, before any button, a tap of the pass button) goes to. */
export interface PassTarget {
  id: string;
  kind: 'pass' | 'through' | 'lob';
  tick: number;
  charging: boolean;
  sharp: boolean;
  chip: boolean;
  /** Direction it was chosen for, in pitch coordinates. */
  aimX: number;
  aimY: number;
  /** Since when this man is the choice, and the direction the stick had then. */
  since?: number;
  fromX?: number;
  fromY?: number;
  /** Who was given up for him. */
  leftId?: string;
  /** Since when he has been just out of reach: he stays marked for a moment more. */
  lostTick?: number;
}

/** A kick that has been released but whose ball contact (see ACTION_CONTACT_TICKS) has not happened yet. */
export interface PendingKick {
  actorId: string;
  startTick: number;
  contactTick: number;
  type: 'pass' | 'shoot' | 'cross' | 'release' | 'volley' | 'side-volley' | 'bicycle-kick' | 'flying-header' | 'first-time';
  power: number;
  aimX: number;
  aimY: number;
  through?: boolean;
  lob?: boolean;
  forcedId?: string;
  /** Out of the keeper's hands: which way, and the button it was asked for with. */
  release?: KeeperRelease;
  button?: 'pass' | 'through' | 'lob';
  /** Sharp flat pass (modifier held at release). */
  sharp?: boolean;
  finesse?: boolean;
  low?: boolean;
  chip?: boolean;
  driven?: boolean;
  /** Second shoot press inside the wind-up: the finish is cleaner. */
  timed?: boolean;
  /** Side spin asked for by the player, -1 to 1 in pitch coordinates. */
  curl?: number;
  /** Factor on the error of a strike taken with one touch. */
  accuracy?: number;
  /** One touch: the tick the button was let go. */
  madeTick?: number;
}

/** How a tackle ended: ball taken, poked loose, blocked between both feet, nothing touched, or the man instead of the ball. */
export type TackleOutcome = 'won' | 'poked' | 'blocked' | 'missed' | 'foul';

/** A tackle between the press and the moment the foot arrives: the leg goes where the ball was expected when it started. */
export interface PendingTackle {
  actorId: string;
  startTick: number;
  contactTick: number;
  sliding: boolean;
  /** Direction of the leg (unit vector on the pitch). */
  aimX: number;
  aimY: number;
  /** How fast the two were closing in on each other before the lunge (m/s). */
  speed: number;
  /** The defender was containing the carrier before he went in. */
  jockeyed?: boolean;
  /** The carrier moved the ball away inside the wind-up. */
  evaded?: boolean;
}

export interface MatchCommand extends Required<InputFrame> {
  aimX: number;
  aimY: number;
}

export const EMPTY_MATCH_COMMAND: MatchCommand = {
  moveX: 0,
  moveY: 0,
  aimX: 0,
  aimY: 0,
  sprint: false,
  pass: false,
  through: false,
  lob: false,
  shoot: false,
  skill: false,
  switchPlayer: false,
  keeperRush: false,
  jockey: false,
  ultimate: false,
  modifier: false,
  request: false,
  pickX: 0,
  pickY: 0,
  tacticX: 0,
  tacticY: 0,
  pause: false,
  device: 'ai',
  curl: 0,
};

export interface TeamMatchStats {
  /** Shots blocked by outfield players. */
  blocks?: number;
  possession: number; // percentage 0-100
  shots: number;
  shotsOnTarget: number;
  corners: number;
  fouls: number;
  yellows: number;
  reds: number;
  passAccuracy: number;
  xG: number;
  passesAttempted: number;
  passesCompleted: number;
  tacklesWon: number;
  interceptions: number;
  saves: number;
  offsides: number;
}

export function emptyTeamMatchStats(): TeamMatchStats {
  return {
    possession: 50,
    shots: 0,
    shotsOnTarget: 0,
    corners: 0,
    fouls: 0,
    yellows: 0,
    reds: 0,
    passAccuracy: 80,
    xG: 0,
    passesAttempted: 0,
    passesCompleted: 0,
    tacklesWon: 0,
    interceptions: 0,
    saves: 0,
    offsides: 0,
  };
}

export interface RuleState {
  /** A penalty against a keeper the player moves himself: seconds after the whistle at which it is struck. */
  runUp?: number;
  phase: RulePhase;
  restartSide: Side | null;
  spotX: number;
  spotY: number;
  elapsed: number;
  indirect: boolean;
  advantageSide: Side | null;
  pendingCardPlayerId: string | null;
}

export interface FootballContact {
  tick: number;
  x: number;
  y: number;
  z: number;
  kind: 'foot' | 'thigh' | 'chest' | 'head' | 'hand';
  foot: 'left' | 'right';
  /** Close-control touches while dribbling are presented quieter than strikes. */
  dribble?: boolean;
  /** A buffered pass redirected the incoming ball at this contact. */
  directPass?: boolean;
}

/** What a goalkeeper's body is doing: finding his place, waiting on his toes, pushing off and flying, hands at the ball, getting up. */
export type KeeperPhase = 'position' | 'set' | 'takeoff' | 'contact' | 'recover';
/** The ways out of his hands, and the kick from the edge of the goal area. */
export type KeeperRelease = 'roll' | 'throw' | 'punt';

/** One on one: down at his feet, wide and low in front of him, or on his own feet for now. */
export type KeeperDuelKind = 'smother' | 'spread' | 'stay';
export type KeeperDuelOutcome = 'won' | 'poked' | 'missed' | 'foul';

export interface KeeperState {
  phase: KeeperPhase;
  /** Tick it began, and the one it ends (0: open). */
  since: number;
  until: number;
  /** The strike he has read, by its tick, and the first tick he can push off after it. */
  read?: number;
  leaves?: number;
  /** The side the player has sent him to while this strike is in the air: he goes when the ball asks for it. */
  called?: 1 | -1;
  /** A dive: ticks of the push, the landing and of standing again. In the air the velocity stays what it was at the push. `z` is the height he goes for. */
  dive?: { tick: number; land: number; up: number; vx: number; vy: number; z: number; /** He goes down at the feet of this man, who still has the ball. */ feet?: string };
  /**
   * One on one with this carrier: what he is about to do. From `since` to `at` he shows it and where he means to go (`x`, `y`); `until` ends it. As he leaps he makes up for
   * most of what the carrier has changed since. `fooled`: he has fallen for a trick and goes for what he has shown.
   */
  duel?: { kind: KeeperDuelKind; carrierId: string; since: number; at: number; until: number; x: number; y: number; fooled?: boolean };
  /** His first go at this man has come to nothing: until this tick he goes with him and needs only a short moment for the next. */
  again?: { id: string; until: number };
  /** How he is about to give the ball away, and since when. */
  release?: { kind: KeeperRelease; since: number; at: number };
}

export interface PlayerRuntimeSnapshot {
  contact?: FootballContact;
  actionTarget?: {x:number;y:number;z:number};
  id: string;
  side: Side;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  fitness: number;
  active: boolean;
  card: 'none' | 'yellow' | 'red';
  action: PlayerActionState;
  actionStartedTick: number;
  decisionCooldown: number;
  skillCooldown: number;
  tackleCooldown: number;
  intentX: number;
  intentY: number;
  /** Presentation-only locomotion phase in travelled metres; excluded from simulation hashes. */
  animationDistance: number;
  /** How far the body leans into an opponent beside it, -1 (to his left) to 1 (to his right). */
  lean?: number;
  /** Goalkeepers only. */
  keeper?: KeeperState;
}

export interface BallSnapshot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  /** Positive topspin dips and kicks on, negative backspin floats and checks up. */
  topspin?: number;
  ownerId: string | null;
  controlledTouch: number;
}

export interface MatchSnapshot {
  tick: number;
  phase: MatchPhase;
  footballMinute: number;
  elapsed: number;
  homeScore: number;
  awayScore: number;
  controlledPlayerId: string;
  attackDirection: 1 | -1;
  rule: RuleState;
  ball: BallSnapshot;
  players: PlayerRuntimeSnapshot[];
}

/** Small immutable state consumed by the renderer between fixed simulation ticks. */
export interface MatchRenderState {
  tick: number;
  controlledPlayerId: string;
  attackDirection: 1 | -1;
  /** Bumps whenever players or ball are placed rather than moved (restarts, kick-off, substitutions, restores). */
  teleportEpoch: number;
  ball: BallSnapshot;
  players: PlayerRuntimeSnapshot[];
}

export interface MatchRenderFrame {
  previous: MatchRenderState;
  current: MatchRenderState;
  alpha: number;
  deltaSeconds: number;
}

/** Throttled reactive projection for Angular HUD elements. */
export interface MatchViewState {
  footballMinute: number;
  homeScore: number;
  awayScore: number;
  phase: MatchPhase;
  rulePhase: RulePhase;
  momentumHome: number;
  controlledPlayerId: string;
  controlledFitness: number;
  controllerMode: MatchControllerMode;
  eventRevision: number;
  /** Announced added minutes (0 before the end of regular time). */
  stoppage: number;
  /** Minutes already played beyond 45/90. */
  stoppageMinute: number;
  extraTime: boolean;
  /** Focus meter of the controlled side (0-100), and whether it has a Mythic player to use it. */
  focus: number;
  hasUltimate: boolean;
  /** Seconds left before a waiting human restart is taken automatically (0 when none waits). */
  restartSeconds: number;
}

export interface SwitchRival { id: string; sinceTick: number }

export interface MatchCheckpoint {
  version: 2;
  controllerMode: MatchControllerMode;
  controllerChangedAtTick: number;
  fixtureId: string;
  matchId: string;
  config: MatchConfig;
  tick: number;
  elapsed: number;
  phase: MatchPhase;
  rngState: number;
  homeScore: number;
  awayScore: number;
  selectedPlayerId: string;
  ball: BallSnapshot & { lastTouch: Side; lastTouchPlayerId: string | null };
  actors: PlayerRuntimeSnapshot[];
  rule: RuleState;
  events: MatchEvent[];
  homeStats: TeamMatchStats;
  awayStats: TeamMatchStats;
  ratings: Record<string, number>;
  contributions: Record<string, MatchContribution>;
  /** Absent in checkpoints created before participation tracking. */
  appearances?: Record<string, MatchAppearanceClock>;
  passOriginX?: number;
  safeSnapshot: MatchSnapshot;
  runtime: {
    teamState?: Record<Side, Pick<Team, 'formation' | 'tactics'>>;
    football?: {
      selectionUntilTick: number;
      switchCandidate?: {id:string;sinceTick:number} | null;
      /** The men the next two presses of the switch button take, for whom (`from`) and for which direction of the stick. */
      switchMarks?: { first: string | null; second: string | null; from: string; tick: number; x: number; y: number;
        /** Who would like to have the first or the second mark, and since when. */
        rivals: [SwitchRival | null, SwitchRival | null] } | null;
      /** Men already left behind by quick presses in a row: the next press goes on to somebody new. */
      switchCycle?: { ids: string[]; untilTick: number } | null;
      /** When the player last chose a man himself; when the automatic last did it for him, and who wore the first mark then. */
      manualTick?: number | null;
      autoSwitch?: { tick: number; marked: string } | null;
      /** The team-mate sent to help while the button is held, for the ball or to close the space behind; against whom, and who would be earlier by now. */
      secondDefender?: { id: string; cover: boolean; carrierId: string; rival?: SwitchRival | null } | null;
      /** Seconds of hard running the help has cost lately, and whether it has to get its breath back. */
      secondEffort?: { seconds: number; spent: boolean } | null;
      queuedAction: { kind: 'pass' | 'through' | 'lob' | 'shoot'; expiresTick: number; power: number; aimX: number; aimY: number; finesse: boolean; low: boolean; chip?: boolean; sharp?: boolean; feint?: boolean; curl?: number; receiverId?: string; targetId?: string; madeTick?: number; /** Who had touched the ball last when it was asked for. */ touchId?: string } | null;
      /** The team-mate a pass of the player would go to right now. Kept, so that the choice does not flicker between two of them. */
      passTarget?: PassTarget | null;
      /**
       * The man on the ball: since when he has it, where and since when he has been staying in one place, how near to the goal he has come and when,
       * and who has been sent to him because he gets nowhere.
       */
      settled?: { id: string; x: number; y: number; sinceTick: number; gotTick?: number; goal?: number; goalTick?: number; sent?: string[] } | null;
      /** A save, the woodwork or a block left the ball loose: the attackers hunt it until this tick. */
      rebound?: { side: Side; untilTick: number } | null;
      offsideCandidates: string[];
      oneTwoRunnerId: string | null;
      oneTwoUntilTick: number;
      restartRelease?: { phase: RuleState['phase']; side: Side; takerId: string; indirect?: boolean } | null;
      subbedOutIds?: string[];
      /** Players hurt during this match; they limp until substituted. */
      injuredIds?: string[];
      /** Substitution budget of the side that is not managed by the player. */
      opponentSubs?: { used: number; windows: number; lastAt: number };
      /** Added football minutes per half and the real seconds the first half ran over. */
      stoppage?: { added: [number, number]; overrun: number };
      /** Extra time of a knockout tie: current period and the elapsed time it started at. */
      extra?: { period: 1 | 2; periodStart: number };
      /** Defenders that already had their one try at the pass currently in flight. */
      interceptTried?: string[];
      /** Per player: the tick until which a kick, tackle or lunge still slows the body down. */
      recoveryUntil?: Record<string, number>;
      /** Per player: how far knocks have put him off balance (0 to 1); it wears off within a second. */
      sway?: Record<string, number>;
      /** Per player: beaten by a trick or a foot until this tick; the ball that went past him is out of his reach. */
      beatenUntil?: Record<string, number>;
      /** Per defender: how often he has faced each trick in this match. He learns. */
      tricksSeen?: Record<string, Partial<Record<PlayerActionState, number>>>;
      /** Per attacking side: down which flank its attacks come, -1 (left) to 1 (right) in the direction of attack; missing means 0 (see `ai/flank.ts`). */
      flankHeat?: Record<Side, number> & { /** The attack that has been counted last and whether as one down the wing. */ attack?: { side: Side; wide: boolean } | null; /** What the player has been told. */ told?: string[] };
      /** Two players shoulder to shoulder in a race for the ball; `push` runs to 1 (ball won) or -1 (bounced off). */
      shoulderDuel?: { actorId: string; carrierId: string; startTick: number; push: number } | null;
      /** The kick between release and ball contact (wind-up); at most one, as only one player owns the ball. */
      pendingKick?: PendingKick | null;
      /** Tackles whose foot has not arrived yet, and how the latest one ended. */
      pendingTackles?: PendingTackle[];
      lastTackle?: { tick: number; actorId: string; outcome: TackleOutcome };
      /** How the latest one on one with a keeper ended: ball in his hands, knocked away, past him, or the man instead of the ball. Where the two met and how fast they came together (m/s). */
      lastKeeperDuel?: { tick: number; keeperId: string; carrierId: string; kind: KeeperDuelKind; outcome: KeeperDuelOutcome; x: number; y: number; speed: number };
      /** Who took the ball off whom or poked it away, until somebody has it. */
      tackled?: { actorId: string; carrierId: string } | null;
      /** The release of a shoot press that only served as the timing tap of a finish is not a shot of its own. */
      ignoreRelease?: boolean;
      /** A team-mate sent on a run in behind (the "request run" button). */
      runRequest?: { id: string; side: Side; untilTick: number } | null;
      /** AI give-and-go: the receiver hands the ball straight back to the runner. */
      oneTwoReturn?: { receiverId: string; runnerId: string; untilTick: number } | null;
      /** The keeper with the ball in his hands and the tick he got it: he looks for a team-mate before he lets go. */
      keeperHold?: { id: string; sinceTick: number; /** Buttons still down from before he had it: they mean nothing until they are let go. */ stale?: string[] } | null;
      /** Where and when a keeper last gave the ball out of his hands: for a moment nobody may stand in its way. */
      keeperRelease?: { side: Side; x: number; y: number; tick: number; /** Until somebody else has touched it he may not pick it up again. */ id?: string } | null;
      /** The keeper has been given to the player for an attacker who is through; `refused` when he then switched away. */
      goalCall?: { tick: number; refused?: number } | null;
      /** A yellow card held back during an advantage; shown at the next stoppage. */
      pendingYellow?: string | null;
      /** Cards waiting for the next stoppage because the referee played advantage. */
      pendingCards?: { playerId: string; side: Side; card: 'yellow' | 'red' }[];
    };
    previousInput: MatchCommand;
    actionHeld: { pass: number; through: number; lob: number; shoot: number };
    possessionHomeSeconds: number;
    possessionAwaySeconds: number;
    passAttempts: Record<Side, number>;
    passCompletions: Record<Side, number>;
    lastPasser: { id: string; side: Side; at: number; received?: boolean } | null;
    pendingOffsideTargetId: string | null;
    intendedReceiverId: string | null;
    activeShot: { shooterId: string; side: Side; xG: number; targetY: number; checkedKeeper: boolean; keeperQuality?: number; keeperHands?: number; releasedTick?: number; awaitingOnTarget?: true; deflectedBy?: string; wasOnTarget?: boolean } | null;
    /** Effect pipeline state that decides later ticks: situation flags, awake signatures and their tallies. */
    effects?: {
      possessionGainedTick: Record<Side, number>;
      lastOwnerSide: Side | null;
      lastOwnerId: string | null;
      sharedFlags: number;
      sharedFlagsTick: number;
      focus?: Record<Side, number>;
      ultimateUntil?: Record<Side, number>;
      ultimateUser?: Record<Side, string | null>;
      actors: Record<string, { flags: number; sig: { until: number; readyAt: number; awake: boolean; refilled: boolean }[] }>;
      signatureStats: SignatureReport[];
    };
    /** The match was waiting for the player's penalties when the checkpoint was written. */
    shootoutPending?: boolean;
    halftimeReached: boolean;
    halftimeRecoveryApplied: boolean;
    subsUsed: number;
    substitutionWindows: number;
    lastSubAt: number;
    keyframes: MatchKeyframe[];
    heatmaps: Record<string, { x: number; y: number; weight: number }[]>;
    /** Shots so far (optional: checkpoints from before the shot map have none). */
    shots?: ShotRecord[];
  };
  savedAt: number;
}

/** A lightweight positional snapshot used by the canvas renderer. */
export interface MatchKeyframe {
  minute: number;
  /** Ball position in normalised pitch coords (0-1, 0-1). */
  ball: { x: number; y: number };
  /** true when the possession/attack belongs to home. */
  homeInPossession: boolean;
}

export interface MatchResult {
  id: string;
  week: number;
  homeTeamId: string;
  awayTeamId: string;
  homeTeamName: string;
  awayTeamName: string;
  homeScore: number;
  awayScore: number;
  events: MatchEvent[];
  homeStats: TeamMatchStats;
  awayStats: TeamMatchStats;
  keyframes: MatchKeyframe[];
  manOfTheMatchId: string | null;
  /** Per-player match ratings keyed by player id. */
  ratings: Record<string, number>;
  /** Per-player goal/assist/card tallies keyed by player id. */
  contributions: Record<string, MatchContribution>;
  /** Actual football minutes, including added time. Absent for legacy or quick-sim results. */
  participation?: Record<string, MatchParticipation>;
  /** A quick simulation estimates individual minutes and contributions from the team totals. */
  participationEstimated?: true;
  roleDevelopment?: import('../core/rpg/match-development').RoleMatchReport[];
  /** The managed club's Anticipation progress recorded when the career result was settled. */
  centreBackDevelopment?: import('../core/rpg/match-development').CentreBackMatchReport[];
  played: boolean;
  /** Stable career commit key. Older saves may not contain it. */
  fixtureId?: string;
  matchSeed?: number;
  weather?: MatchWeather;
  heatmaps?: Record<string, { x: number; y: number; weight: number }[]>;
  shots?: ShotRecord[];
  endingFitness?: Record<string, number>;
  extraTime?: boolean;
  shootout?: PenaltyShootout;
  signatures?: SignatureReport[];
}

export interface MatchParticipation {
  started: boolean;
  position: string;
  minutes: number;
  interceptions: number;
  /** Absent in results and checkpoints from before role development. */
  roleActions?: MatchRoleActions;
}

export interface MatchRoleActions {
  saves: number;
  tacklesWon: number;
  progressivePasses: number;
  qualityShots: number;
  goalsConceded: number;
}

export function emptyMatchRoleActions(): MatchRoleActions {
  return { saves: 0, tacklesWon: 0, progressivePasses: 0, qualityShots: 0, goalsConceded: 0 };
}

/** Internal match clock in simulation seconds, persisted so resuming preserves the full appearance. */
export interface MatchAppearanceClock extends Omit<MatchParticipation, 'minutes'> {
  enteredAt: number;
  exitedAt?: number;
}

/** What a signature did in one match; shown in the report tab. */
export interface SignatureReport {
  playerId: string;
  playerName: string;
  side: Side;
  signatureId: string;
  name: [string, string];
  activations: number;
  /** Shots and xG of the player while the signature was awake, and goals scored then. */
  shots: number;
  xG: number;
  goals: number;
  /** Saves, defensive stops or progressive passes while the signature was awake. */
  roleActions?: number;
}

export interface MatchContribution {
  goals: number;
  assists: number;
  yellows: number;
  reds: number;
}

export function emptyContribution(): MatchContribution {
  return { goals: 0, assists: 0, yellows: 0, reds: 0 };
}
