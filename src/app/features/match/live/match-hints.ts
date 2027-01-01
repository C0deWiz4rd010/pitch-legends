import { ButtonAction, ControlPrefs, buttonFor, buttonLabel, freePickKeys, keyLabel, primaryKey } from '../../../core/controls/control-prefs';
import type { RulePhase, Side } from '../../../models/match.model';

/** What the player can do right now; decides which keys are worth showing. */
export type HintSituation =
  | 'ball' | 'finish' | 'support' | 'tackle' | 'chase' | 'loose' | 'header'
  | 'kickoff' | 'freeKick' | 'indirectFreeKick' | 'corner' | 'throwIn' | 'goalKick' | 'penalty' | 'penaltyAgainst' | 'penaltyKeeper' | 'keeper' | 'keeperBall';

export interface HintState {
  rule: RulePhase;
  restartSide: Side | null;
  /** A free kick that must not go straight at goal. */
  indirect: boolean;
  side: Side;
  /** Side that has the ball, or null while it is free. */
  ballSide: Side | null;
  lastTouch: Side | null;
  /** The controlled player has the ball himself. */
  carrying: boolean;
  /** Metres from the ball to the controlled player, to the opponents' goal and to the own goal. */
  ballDistance: number;
  goalDistance: number;
  ballHeight: number;
  /** The player stands in his own goal and dives himself. */
  inGoal?: boolean;
  /** His keeper has the ball in his hands. */
  inHands?: boolean;
}

export interface HintEntry { keys: string; label: string }

const FINISH_RANGE = 28;
const TACKLE_RANGE = 6;
const KEEPER_RUSH_RANGE = 22;
/** Below this a free ball is played with the foot. */
const HEADER_HEIGHT = 1.5;
const HEADER_RANGE = 16;
const FREE_BALL_RANGE = 12;

export function hintSituation(state: HintState): HintSituation | null {
  const own = state.restartSide === state.side;
  switch (state.rule) {
    case 'playing': case 'advantage': break;
    case 'penalty': return own ? 'penalty' : state.inGoal ? 'penaltyKeeper' : 'penaltyAgainst';
    case 'freeKick': return !own ? null : state.indirect ? 'indirectFreeKick' : 'freeKick';
    case 'kickoff': case 'corner': case 'throwIn': case 'goalKick': return own ? state.rule : null;
    default: return null;
  }
  if (state.inHands) return 'keeperBall';
  if (state.inGoal && state.ballSide !== state.side) return 'keeper';
  if (state.ballSide === state.side) return !state.carrying ? 'support' : state.goalDistance <= FINISH_RANGE ? 'finish' : 'ball';
  if (state.ballSide) return state.ballDistance <= TACKLE_RANGE ? 'tackle' : 'chase';
  if (state.ballHeight > HEADER_HEIGHT && state.ballDistance <= HEADER_RANGE) return 'header';
  // While the opponents pass among themselves the defending keys stay on screen.
  return state.lastTouch && state.lastTouch !== state.side && state.ballDistance > FREE_BALL_RANGE ? 'chase' : 'loose';
}

const RESTARTS: readonly RulePhase[] = ['kickoff', 'freeKick', 'corner', 'throwIn', 'goalKick', 'penalty'];

/** Whether the action buttons play the ball or defend. At a restart its taker counts: the last touch was often the opponent's. */
export function actsOnBall(state: Pick<HintState, 'rule' | 'restartSide' | 'side' | 'ballSide' | 'lastTouch'>): boolean {
  if (RESTARTS.includes(state.rule)) return state.restartSide === state.side;
  return (state.ballSide ?? state.lastTouch ?? state.side) === state.side;
}

/** Calling the keeper out only works near the own goal. */
export function keeperCanRush(ownGoalDistance: number): boolean {
  return ownGoalDistance < KEEPER_RUSH_RANGE;
}

export interface HintOptions {
  prefs: ControlPrefs;
  device: 'keyboard' | 'gamepad';
  pick: (de: string, en: string) => string;
  keeper?: boolean;
  ultimate?: boolean;
  /** The player is tied to one footballer, so the switch key does nothing. */
  locked?: boolean;
}

/** At most five keys with what they do in this situation, most useful first. Together they fit on one line of `HINTS_AREA`, or they would cover the badges above. */
export function hintsFor(situation: HintSituation | null, options: HintOptions): HintEntry[] {
  if (!situation) return [];
  const { prefs, device, pick } = options;
  const key = (action: ButtonAction) => (device === 'gamepad' ? buttonLabel(buttonFor(prefs, action)) : keyLabel(primaryKey(prefs, action)));
  const entry = (action: ButtonAction, de: string, en: string): HintEntry => ({ keys: key(action), label: pick(de, en) });
  const move = (de: string, en: string): HintEntry => ({
    keys: device === 'gamepad' ? pick('Linker Stick', 'Left stick')
      : (['move-up', 'move-left', 'move-down', 'move-right'] as const).map((action) => keyLabel(primaryKey(prefs, action))).join(' '),
    label: pick(de, en),
  });
  const free = freePickKeys(prefs);
  const point: HintEntry = {
    keys: device === 'gamepad' ? pick('Rechter Stick', 'Right stick') : (['up', 'left', 'down', 'right'] as const).flatMap((side) => free[side] ? [keyLabel(free[side])] : []).join(' '),
    label: pick('Mann wählen', 'Pick a man'),
  };
  const entries = ((): HintEntry[] => {
    switch (situation) {
      case 'ball': return [
        entry('pass', 'Pass', 'Pass'), entry('through', 'Steilpass', 'Through ball'), entry('lob', 'Hoher Ball', 'High ball'),
        entry('sprint', 'Sprint', 'Sprint'), entry('skill', 'Trick', 'Skill'),
      ];
      case 'finish': return [
        entry('shoot', 'Schuss (halten)', 'Shoot (hold)'), entry('pass', 'Pass', 'Pass'), entry('through', 'Steilpass', 'Through ball'),
        entry('lob', 'Flanke', 'Cross'), entry('skill', 'Trick', 'Skill'),
      ];
      case 'support': return [
        entry('request', 'Mitspieler in die Tiefe schicken', 'Send a runner'), entry('switch', 'Wechseln', 'Switch'), move('Freilaufen', 'Find space'),
      ];
      case 'tackle': return [
        entry('pass', 'Tackling', 'Tackle'), entry('lob', 'Grätsche', 'Slide'), entry('jockey', 'Stellen', 'Jockey'),
        entry('skill', 'Zweiter Mann', 'Second defender'), entry('switch', 'Wechseln', 'Switch'),
      ];
      case 'chase': return [
        entry('switch', 'Wechseln', 'Switch'), entry('jockey', 'Stellen', 'Jockey'), entry('skill', 'Zweiter Mann', 'Second defender'), point,
      ];
      case 'loose': return [
        entry('pass', 'Direkt passen', 'First-time pass'), entry('shoot', 'Direkt schießen', 'First-time shot'),
        entry('sprint', 'Sprint', 'Sprint'), entry('switch', 'Wechseln', 'Switch'),
      ];
      case 'header': return [
        entry('shoot', 'Kopfball', 'Header'), entry('pass', 'Weiterleiten', 'Lay it off'), move('Unter den Ball laufen', 'Get under the ball'),
      ];
      case 'kickoff': return [entry('pass', 'Anstoß', 'Kick off'), move('Zielen', 'Aim')];
      case 'freeKick': return [
        entry('shoot', 'Schuss', 'Shoot'), entry('pass', 'Kurz spielen', 'Play it short'), entry('lob', 'Flanke', 'Cross'), move('Zielen', 'Aim'),
      ];
      case 'indirectFreeKick': return [entry('pass', 'Kurz spielen', 'Play it short'), entry('lob', 'Flanke', 'Cross'), move('Zielen', 'Aim')];
      case 'corner': return [
        entry('lob', 'Hohe Ecke', 'High delivery'), entry('through', 'Scharfe Ecke', 'Driven delivery'), entry('pass', 'Kurze Ecke', 'Short corner'), move('Zielen', 'Aim'),
      ];
      case 'throwIn': return [entry('pass', 'Kurzer Einwurf', 'Short throw'), entry('lob', 'Weiter Einwurf', 'Long throw'), move('Zielen', 'Aim')];
      case 'goalKick': return [entry('pass', 'Kurz spielen', 'Play it short'), entry('lob', 'Weiter Abstoß', 'Long goal kick'), move('Zielen', 'Aim')];
      case 'penalty': return [entry('shoot', 'Schuss (halten)', 'Shoot (hold)'), move('Ecke wählen', 'Pick a corner')];
      case 'penaltyKeeper': return [entry('shoot', 'Springen', 'Dive'), move('Hoch oder runter: Ecke wählen', 'Up or down: pick a corner')];
      case 'keeper': return [
        entry('shoot', 'Springen', 'Dive'), move('Hoch oder runter: Seite', 'Up or down: side'), entry('jockey', 'Bereit stehen', 'Get set'),
        entry('through', 'Rauslaufen', 'Rush out'),
      ];
      case 'keeperBall': return [
        entry('pass', 'Rollen, werfen', 'Roll, throw'), entry('through', 'In den Lauf werfen', 'Throw into space'), entry('lob', 'Abschlag', 'Kick it out'), move('Zielen', 'Aim'),
      ];
      case 'penaltyAgainst': return [move('Hoch oder runter: Ecke wählen', 'Up or down: pick a corner')];
    }
  })();
  if (options.keeper && situation === 'tackle') entries[3] = entry('through', 'Torwart raus', 'Rush keeper');
  // The choice by direction stays: near the own goal the right defender matters most.
  if (options.keeper && situation === 'chase') entries[2] = entry('through', 'Torwart raus', 'Rush keeper');
  if (options.ultimate && (situation === 'ball' || situation === 'finish')) entries[4] = entry('ultimate', 'Ultimate', 'Ultimate');
  return (options.locked ? entries.filter((hint) => hint !== point && hint.keys !== key('switch')) : entries).filter((hint) => hint.keys).slice(0, 5);
}

/** Keeps a value for a minimum time, so that a line of hints can be read before the next one replaces it. */
export class SteadyValue<T> {
  private value: T;
  private since = -Infinity;
  constructor(initial: T, private readonly holdMs = 400) { this.value = initial; }

  next(value: T, now: number): T {
    if (value !== this.value && now - this.since >= this.holdMs) {
      this.value = value;
      this.since = now;
    }
    return this.value;
  }

  reset(value: T): void {
    this.value = value;
    this.since = -Infinity;
  }
}
