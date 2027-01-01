import type { Difficulty } from '../../models/game.model';
import type { Team } from '../../models/team.model';
import type { ArcadeMatch } from '../services/arcade-match';
import type { ExhibitionRequest } from '../services/exhibition.service';
import type { RecordStore } from './challenges';
import type { DrillController, DrillHud, DrillMarker } from './drill';
import { ArcadeActor, FULL_PITCH } from './match-types';
import { createPracticeTeams, fixStrength } from './practice';
import { ScenarioRestart, ScenarioSetup, setupScenario } from './scenario';
import { clamp } from '../util';

export const TRAINING_SITUATIONS = ['open', 'oneOnOne', 'finishing', 'cross', 'corner', 'freeKick', 'penalty'] as const;
export type TrainingSituation = (typeof TRAINING_SITUATIONS)[number];
type Text = { de: string; en: string };

export interface TrainingSettings {
  situation: TrainingSituation;
  /** Outfield players of either side, the goalkeepers come on top. Every situation remembers its own numbers. */
  players: Record<TrainingSituation, { own: number; opponents: number }>;
  level: Difficulty;
  keeper: boolean;
  /** Placed again by itself once a try is over; otherwise play goes on until the player asks for it. */
  autoRepeat: boolean;
}

export const MOST_PLAYERS = 10;

// Always the full pitch: the current one may still be the small one of the last match.
const L = FULL_PITCH.length, MID = FULL_PITCH.width / 2;

/** [place in the formation, metres in front of the goal the player attacks, metres to the side], in the order in which they come on. */
type Spot = readonly [index: number, depth: number, aside: number];

interface Situation {
  title: Text;
  summary: Text;
  /** Fewer than this and there would be nobody to pass to. */
  fewest: number;
  usual: { own: number; opponents: number };
  own: readonly Spot[];
  opponents: readonly Spot[];
  restart?: ScenarioRestart;
  /** Where it begins changes from try to try. The other situations only change sides. */
  starts?: readonly (readonly [depth: number, aside: number])[];
}

export const SITUATIONS: Record<TrainingSituation, Situation> = {
  open: {
    title: { de: 'Offenes Spiel', en: 'Open play' },
    summary: { de: 'Angriff aus dem Mittelfeld. Verlierst du den Ball, verteidigst du.', en: 'Attack from midfield. Lose the ball and you defend.' },
    fewest: 1, usual: { own: 5, opponents: 5 },
    own: [[6, 54, -4], [9, 38, 2], [10, 42, 20], [8, 42, -20], [7, 53, 12], [5, 62, 3], [4, 60, 25], [1, 60, -25], [3, 70, 9], [2, 70, -9]],
    opponents: [[2, 30, -5], [3, 30, 6], [5, 43, -2], [1, 32, -19], [4, 32, 19], [6, 46, -13], [7, 45, 11], [9, 66, -2], [8, 58, -18], [10, 58, 18]],
  },
  oneOnOne: {
    title: { de: 'Eins gegen eins', en: 'One on one' },
    summary: { de: 'Nur ein Verteidiger steht noch vor dir. Alle weiteren kommen von hinten.', en: 'One defender left in front of you. Everybody else comes from behind.' },
    fewest: 1, usual: { own: 1, opponents: 1 },
    own: [[9, 36, 6], [10, 46, 20], [8, 44, -12], [7, 51, 9], [6, 52, -6], [5, 58, 2], [4, 60, 24], [1, 60, -24], [3, 68, 8], [2, 68, -8]],
    opponents: [[2, 25, 3], [3, 46, 11], [5, 46, 1], [1, 48, -18], [4, 52, 16], [6, 56, -12], [7, 56, 13], [8, 64, -16], [10, 64, 18], [9, 63, -2]],
  },
  finishing: {
    title: { de: 'Abschluss', en: 'Finishing' },
    summary: { de: 'Mit dem Ball am Fuß vor dem Strafraum, jedes Mal von einer anderen Stelle.', en: 'On the ball outside the box, from a different spot every time.' },
    fewest: 1, usual: { own: 1, opponents: 0 },
    own: [[9, 24, 0], [10, 28, 17], [8, 28, -17], [7, 34, 8], [6, 34, -8], [5, 40, 0], [4, 44, 24], [1, 44, -24], [3, 52, 8], [2, 52, -8]],
    opponents: [[2, 14, -4], [3, 14, 6], [5, 30, 3], [1, 18, -17], [4, 18, 17], [6, 33, -14], [7, 33, 14], [8, 40, -13], [10, 40, 13], [9, 48, 0]],
    starts: [[24, -8], [24, 6], [22, -3], [24, 9], [21, 0], [23, -10], [25, 4], [22, -6]],
  },
  cross: {
    title: { de: 'Flanke', en: 'Cross' },
    summary: { de: 'Am Flügel vor der Grundlinie, deine Mitspieler laufen in den Strafraum.', en: 'Out wide near the goal line, with team-mates running into the box.' },
    fewest: 2, usual: { own: 3, opponents: 2 },
    own: [[10, 15, 26], [9, 17, -2], [8, 19, -12], [7, 25, 6], [6, 27, -6], [5, 35, 2], [4, 29, 25], [1, 38, -22], [3, 50, 8], [2, 50, -8]],
    opponents: [[2, 11, -1], [3, 11, 5], [4, 10, 20], [5, 20, 1], [1, 13, -13], [6, 22, -9], [7, 22, 13], [8, 36, -14], [10, 36, 16], [9, 46, 0]],
  },
  corner: {
    title: { de: 'Ecke', en: 'Corner' },
    summary: { de: 'Abwechselnd von links und rechts, hoch in den Strafraum oder kurz gespielt.', en: 'From left and right in turn, high into the box or played short.' },
    fewest: 2, usual: { own: 5, opponents: 4 }, restart: 'corner',
    own: [[7, 1, 33], [9, 9, 0], [3, 8, 6], [10, 14, 9], [2, 12, -5], [8, 7, -9], [6, 20, -3], [5, 32, 0], [4, 46, 15], [1, 46, -12]],
    opponents: [[2, 7, 1], [3, 6, 4], [5, 10, -3], [1, 4, -5], [4, 4, 7], [6, 12, 3], [7, 13, -8], [8, 21, 6], [10, 25, -10], [9, 50, 0]],
  },
  freeKick: {
    title: { de: 'Freistoß', en: 'Free kick' },
    summary: { de: 'Direkt vor dem Strafraum, von fünf Stellen. Die ersten Gegner bilden die Mauer.', en: 'Just outside the box, from five spots. The first opponents form the wall.' },
    fewest: 1, usual: { own: 1, opponents: 2 }, restart: 'freeKick',
    own: [[9, 22, 0], [10, 17, 16], [8, 17, -16], [7, 32, 6], [6, 32, -10], [5, 38, 0], [3, 15, 11], [2, 15, -11], [4, 46, 18], [1, 46, -18]],
    opponents: [[2, 12, 0], [3, 12, 2], [5, 13, -3], [6, 13, 4], [1, 11, -9], [4, 11, 9], [7, 17, 10], [8, 28, -16], [10, 28, 16], [9, 44, 0]],
    starts: [[22, -4], [25, 6], [20, 9], [24, 0], [21, -9]],
  },
  penalty: {
    title: { de: 'Elfmeter', en: 'Penalty' },
    summary: { de: 'Schütze gegen Torwart. Alle anderen warten vor dem Strafraum auf den Abpraller.', en: 'Taker against keeper. Everybody else waits outside the box for the rebound.' },
    fewest: 1, usual: { own: 1, opponents: 0 }, restart: 'penalty',
    own: [[9, 12, 0], [10, 19, 11], [8, 19, -11], [7, 21, 4], [6, 21, -4], [5, 30, 0], [4, 40, 20], [1, 40, -20], [3, 50, 8], [2, 50, -8]],
    opponents: [[2, 19, -8], [3, 19, 8], [5, 24, 0], [1, 19, -14], [4, 19, 14], [6, 25, -8], [7, 25, 8], [8, 36, -12], [10, 36, 12], [9, 48, 0]],
  },
};

/** Changing sides, everybody hands his place to the man who plays there: a winger set up on the wrong wing would only run across. */
const OTHER_SIDE: Record<number, number> = { 1: 4, 4: 1, 2: 3, 3: 2, 6: 7, 7: 6, 8: 10, 10: 8 };
const KEEPER = 0, STRIKER = 9, KEEPER_DEPTH = 1.2;

export const DEFAULT_TRAINING: TrainingSettings = {
  situation: 'finishing',
  players: Object.fromEntries(TRAINING_SITUATIONS.map((id) => [id, SITUATIONS[id].usual])) as TrainingSettings['players'],
  level: 'normal', keeper: true, autoRepeat: true,
};

/** Who stands where in one try; the next `round` begins on the other side or from another spot. */
export function trainingSetup(settings: TrainingSettings, round: number): ScenarioSetup {
  const { situation, keeper } = settings, { own, opponents, restart, starts } = SITUATIONS[situation], count = settings.players[situation];
  const side = !starts && round % 2 ? -1 : 1, start = starts?.[round % starts.length];
  const place = ([index, depth, aside]: Spot) => ({ index: side < 0 ? OTHER_SIDE[index] ?? index : index, x: L - depth, y: MID + side * aside });
  const home = own.slice(0, count.own).map((spot, at) => place(at === 0 && start ? [spot[0], ...start] : spot));
  const away = opponents.slice(0, count.opponents).map(place);
  const taker = { ...home[0] };
  if (keeper) {
    away.push({ index: KEEPER, x: L - KEEPER_DEPTH, y: MID });
    // The own goal is only in danger when there is somebody to attack it.
    if (count.opponents) home.push({ index: KEEPER, x: KEEPER_DEPTH, y: MID });
  }
  if (restart) return { home, away, ball: { x: taker.x, y: taker.y }, restart: { phase: restart, side: 'home' } };
  return { home, away, ball: { x: taker.x + 0.6, y: taker.y, owner: { side: 'home', index: taker.index } } };
}

/** The keepers of the practice teams are rated 80 and more, and then hardly a shot goes in. */
const KEEPER_STRENGTH: Record<Difficulty, number> = { easy: 45, normal: 58, hard: 74 };
const TEAMS_SEED = 80201;

export function trainingTeams(level: Difficulty): { home: Team; away: Team } {
  const teams = createPracticeTeams(TEAMS_SEED);
  fixStrength(teams.home, STRIKER, 'shooting', 90);
  fixStrength(teams.away, KEEPER, 'goalkeeping', KEEPER_STRENGTH[level]);
  // The man who stands at the ball also takes it.
  Object.assign(teams.home.tactics, { penaltyTakerId: null, cornerTakerId: null, freeKickTakerId: null });
  return teams;
}

/** What the match page needs for free training. */
export function trainingRequest(settings: TrainingSettings, seed: number): ExhibitionRequest {
  const { home, away } = trainingTeams(settings.level);
  return {
    id: 'free-training', home, away, controlledTeamId: home.id, seed, title: { de: 'Freies Training', en: 'Free training' },
    returnUrl: '/free-training', returnLabel: { de: 'Training ändern', en: 'Change training' },
    difficulty: settings.level, halfMinutes: 8, autoStart: true, rematch: true, training: settings,
  };
}

/** Somebody has to have had the ball for this long before it counts as lost (ticks). */
const LOST_TICKS = 20;
/** The end of a try is still seen before the next one is placed. */
const LINGER_TICKS = 45;
const FLASH_TICKS = 75;

const WORDS = {
  goal: { de: 'Tor!', en: 'Goal!', good: true }, conceded: { de: 'Gegentor', en: 'Goal against you' }, saved: { de: 'Gehalten', en: 'Saved' },
  lost: { de: 'Ball verloren', en: 'Lost the ball' }, out: { de: 'Im Aus', en: 'Out of play' }, foul: { de: 'Foul', en: 'Foul' }, offside: { de: 'Abseits', en: 'Offside' },
  sentOff: { de: 'Rote Karte, Platzverweis', en: 'Red card, sent off' },
} as const satisfies Record<string, Text & { good?: boolean }>;

/**
 * Free training: the same situation as often as the player wants. A finished try is followed by the next one, from the other side or another
 * spot; one that is broken off is placed again just as it was. After a goal it always starts again, for a kick-off there are not enough players.
 */
export class TrainingController implements DrillController {
  readonly done = false;
  private round = 0;
  private goals = 0;
  /** The running try has been decided, even if play still goes on. */
  private over = false;
  private placeAt = 0;
  private lostFor = 0;
  private started = false;
  private score: Record<'home' | 'away', number> = { home: 0, away: 0 };
  private flash: DrillHud['flash'] = null;
  private flashUntil = 0;

  constructor(private readonly settings: TrainingSettings, private readonly match: ArcadeMatch) {}

  start(): void {
    this.place();
  }

  repeat(): void {
    this.flash = null;
    if (this.over) this.round++;
    this.place();
  }

  private place(): void {
    this.over = this.started = false;
    this.placeAt = this.lostFor = 0;
    setupScenario(this.match, trainingSetup(this.settings, this.round));
    this.score = { home: this.match.homeScore, away: this.match.awayScore };
  }

  afterStep(): void {
    const { match, score } = this;
    if (this.flash && match.tick > this.flashUntil) this.flash = null;
    const scored = match.homeScore > score.home;
    if (scored || match.awayScore > score.away) {
      if (scored) this.goals++;
      this.say(scored ? WORDS.goal : WORDS.conceded);
      this.next();
      return;
    }
    if (this.placeAt) {
      if (match.tick >= this.placeAt) this.next();
      return;
    }
    const abandoned = this.abandoned();
    if (this.over && !abandoned) return;
    const end = abandoned ?? this.ending();
    if (!end) return;
    this.over = true;
    if (!this.settings.autoRepeat && !abandoned) return;
    this.say(end);
    this.placeAt = match.tick + LINGER_TICKS;
  }

  private next(): void {
    this.round++;
    this.place();
  }

  /** What has ended the try, or nothing while it goes on. */
  private ending(): Text | undefined {
    const { match } = this, live = match.rule.phase === 'playing' || match.rule.phase === 'advantage';
    this.started ||= live;
    if (!this.started) return undefined;
    if (!live) return match.events.at(-1)?.messageKey === 'match.offside' ? WORDS.offside : match.rule.phase === 'freeKick' || match.rule.phase === 'penalty' ? WORDS.foul : WORDS.out;
    // In open play the opponents may have it: then it is time to defend.
    if (this.settings.situation === 'open') return undefined;
    const owner: ArcadeActor | undefined = match.actors.find((actor) => actor.player.id === match.ball.ownerId);
    this.lostFor = owner?.side === 'away' ? this.lostFor + 1 : 0;
    return this.lostFor < LOST_TICKS ? undefined : owner?.player.positionGroup === 'GK' ? WORDS.saved : WORDS.lost;
  }

  /** What has ended the try so that nobody could play on, whatever the settings: the player's last man is off, or a side without a single player would have to restart. */
  private abandoned(): Text | undefined {
    const { match } = this, side = match.rule.restartSide;
    if (!match.actors.some((actor) => actor.active && actor.side === match.controlledSide && actor.player.positionGroup !== 'GK')) return WORDS.sentOff;
    return side && match.rule.phase !== 'playing' && match.rule.phase !== 'advantage' && !match.actors.some((actor) => actor.active && actor.side === side) ? WORDS.out : undefined;
  }

  private say(flash: Text & { good?: boolean }): void {
    this.flash = flash;
    this.flashUntil = this.match.tick + FLASH_TICKS;
  }

  hud(): DrillHud {
    return { attempt: this.round + 1, attempts: 1, score: this.goals, seconds: 0, flash: this.flash, training: SITUATIONS[this.settings.situation].title };
  }

  markers(): readonly DrillMarker[] {
    return NOTHING;
  }
}

const NOTHING: readonly DrillMarker[] = [];

const SETTINGS_KEY = 'pitch-legends:free-training:v1';

export function trainingPlayers(situation: TrainingSituation, wanted: { own?: unknown; opponents?: unknown } | undefined): { own: number; opponents: number } {
  const { fewest, usual } = SITUATIONS[situation], whole = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return { own: clamp(whole(wanted?.own, usual.own), fewest, MOST_PLAYERS), opponents: clamp(whole(wanted?.opponents, usual.opponents), 0, MOST_PLAYERS) };
}

export function loadTraining(store: RecordStore): TrainingSettings {
  let saved: Partial<TrainingSettings> = {};
  try { saved = (JSON.parse(store.get(SETTINGS_KEY) ?? '{}') ?? {}) as Partial<TrainingSettings>; } catch { /* A broken note only costs the last choice. */ }
  const flag = (value: unknown, fallback: boolean) => typeof value === 'boolean' ? value : fallback;
  return {
    situation: TRAINING_SITUATIONS.find((id) => id === saved.situation) ?? DEFAULT_TRAINING.situation,
    players: Object.fromEntries(TRAINING_SITUATIONS.map((id) => [id, trainingPlayers(id, saved.players?.[id])])) as TrainingSettings['players'],
    level: (['easy', 'normal', 'hard'] as const).find((level) => level === saved.level) ?? DEFAULT_TRAINING.level,
    keeper: flag(saved.keeper, DEFAULT_TRAINING.keeper), autoRepeat: flag(saved.autoRepeat, DEFAULT_TRAINING.autoRepeat),
  };
}

export function saveTraining(store: RecordStore, settings: TrainingSettings): void {
  void store.set(SETTINGS_KEY, JSON.stringify(settings));
}
