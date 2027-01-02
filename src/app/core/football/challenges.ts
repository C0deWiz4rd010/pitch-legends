import type { Team } from '../../models/team.model';
import type { ArcadeMatch, ScenarioSetup } from '../services/arcade-match';
import type { ExhibitionRequest } from '../services/exhibition.service';
import { DrillController, DrillHud, DrillMarker, SHOOT_IT } from './drill';
import { FIELD_LENGTH, FIELD_WIDTH, MATCH_TICK, len2 } from './match-types';
import { createPracticeTeams, fixStrength } from './practice';

export type ChallengeId = 'slalom' | 'passing' | 'finishing' | 'freekick' | 'penalty';
export type Medal = 'gold' | 'silver' | 'bronze';

export interface ChallengeDefinition {
  id: ChallengeId;
  de: string;
  en: string;
  descriptionDe: string;
  descriptionEn: string;
  /** Bronze, silver, gold thresholds. */
  medals: [number, number, number];
  lowerIsBetter: boolean;
  unit: { de: string; en: string };
  /** For a single one of them. */
  one?: { de: string; en: string };
  seed: number;
  /** How good the shooter and the keeper are, whoever the seed brings: the medals depend on it. */
  strength?: { shooter: number; keeper: number };
}

export const CHALLENGES: ChallengeDefinition[] = [
  { id: 'slalom', de: 'Dribbel-Parcours', en: 'Dribble course', descriptionDe: 'Umdribble die sechs Hütchen abwechselnd links und rechts und schieb ins leere Tor ein. Falsche Seite kostet 2 Sekunden.', descriptionEn: 'Dribble round the six cones, alternating sides, and finish into the empty goal. A wrong side costs 2 seconds.', medals: [24, 18, 14], lowerIsBetter: true, unit: { de: 's', en: 's' }, seed: 70101 },
  { id: 'passing', de: 'Passkombination', en: 'Passing combination', descriptionDe: '60 Sekunden: Spiele so viele Pässe wie möglich, ohne dass die zwei Verteidiger den Ball erobern.', descriptionEn: '60 seconds: complete as many passes as you can while two defenders hunt the ball.', medals: [6, 10, 15], lowerIsBetter: false, unit: { de: 'Pässe', en: 'passes' }, one: { de: 'Pass', en: 'pass' }, seed: 70102 },
  { id: 'finishing', de: 'Abschluss', en: 'Finishing', descriptionDe: '8 Versuche. Du startest 24 Meter vor dem Tor: Lauf näher heran und ziele neben den Torwart. Kommt er heraus und duckt sich, holt er sich gleich den Ball: dann schnell schießen oder über ihn heben. Es zählen nur Schüsse vor den Hütchen.', descriptionEn: '8 attempts. You start 24 metres out: get closer and aim past the keeper. When he comes out and crouches, he is about to take the ball: shoot at once or lift it over him. Only shots from before the cones count.', medals: [3, 5, 7], lowerIsBetter: false, unit: { de: 'Tore', en: 'goals' }, one: { de: 'Tor', en: 'goal' }, seed: 70103, strength: { shooter: 82, keeper: 56 } },
  { id: 'freekick', de: 'Freistöße', en: 'Free kicks', descriptionDe: '5 direkte Freistöße an der Mauer vorbei. Beim Schießen nach oben lenken: Dort lässt sie das Eck frei.', descriptionEn: '5 direct free kicks past the wall. Steer up as you shoot: that is the corner it leaves open.', medals: [1, 2, 3], lowerIsBetter: false, unit: { de: 'Tore', en: 'goals' }, one: { de: 'Tor', en: 'goal' }, seed: 70104, strength: { shooter: 92, keeper: 50 } },
  { id: 'penalty', de: 'Elfmeter', en: 'Penalties', descriptionDe: '5 Elfmeter. Der Torwart springt in eine Ecke oder bleibt in der Mitte.', descriptionEn: '5 penalties. The keeper dives to one side or stays in the middle.', medals: [3, 4, 5], lowerIsBetter: false, unit: { de: 'Tore', en: 'goals' }, one: { de: 'Tor', en: 'goal' }, seed: 70115 },
];

export function medalFor(definition: ChallengeDefinition, score: number): Medal | null {
  const [bronze, silver, gold] = definition.medals;
  const reached = (limit: number) => definition.lowerIsBetter ? score <= limit : score >= limit;
  return reached(gold) ? 'gold' : reached(silver) ? 'silver' : reached(bronze) ? 'bronze' : null;
}

/** The man the attempts are set up for, by his place in the formation. */
const SHOOTER = 9;
/** Metres from the goal line to the cones in front of it: whoever runs on until he stands before the line has not finished, he has walked it in. */
const SHOOTING_LINE = 8;
/** What a run over the dribble course gets that never reached the goal (s). */
const NOT_FINISHED = 99;

export function challengeTeams(definition: ChallengeDefinition): { home: Team; away: Team } {
  const teams = createPracticeTeams(definition.seed);
  if (definition.strength) {
    fixStrength(teams.home, SHOOTER, 'shooting', definition.strength.shooter);
    fixStrength(teams.away, 0, 'goalkeeping', definition.strength.keeper);
  }
  return teams;
}

/** What the match page needs to play a challenge. */
export function challengeRequest(definition: ChallengeDefinition): ExhibitionRequest {
  const { home, away } = challengeTeams(definition);
  return {
    id: `challenge-${definition.id}`, home, away, controlledTeamId: home.id, seed: definition.seed,
    title: { de: `Herausforderung · ${definition.de}`, en: `Challenge · ${definition.en}` },
    returnUrl: '/challenges', returnLabel: { de: 'Herausforderungen', en: 'Challenges' },
    // The medals are meant for this level, whatever the career is played on.
    difficulty: 'normal', halfMinutes: 8, autoStart: true, rematch: true, challengeId: definition.id,
  };
}

/** A result in words: "1 Tor", "4 Tore", "14,2 s". */
export function scoreText({ id, unit, one = unit }: ChallengeDefinition, score: number): { de: string; en: string } {
  const figure = id === 'slalom' ? score.toFixed(1) : String(score), word = score === 1 ? one : unit;
  return { de: `${figure.replace('.', ',')} ${word.de}`, en: `${figure} ${word.en}` };
}

export interface ChallengeOutcome {
  id: ChallengeId;
  score: number;
  medal: Medal | null;
  /** Time ran out before the finish: nothing that could be a personal best. */
  unfinished?: boolean;
}

/**
 * Drives one challenge on top of a normal match: sets up every attempt, watches the match after
 * each 60 Hz step and ends the challenge. The match engine itself stays unchanged.
 */
export class ChallengeController implements DrillController {
  done = false;
  private attempt = 0;
  private score = 0;
  private attemptStartTick = 0;
  private startTick = 0;
  private goalsBefore = 0;
  private passesBefore = 0;
  private shotsBefore = 0;
  /** How many events there were when a shot of this try counted for the first time; null before that. */
  private countedAt: number | null = null;
  /** The ball is on its way from a shot that counts, and nobody of the own side has gathered it since. */
  private struck = false;
  /** Shot from behind the cones. */
  private near = false;
  private flash: DrillHud['flash'] = null;
  private flashUntil = 0;
  private cones: DrillMarker[] = [];
  private penalties = 0;
  private finishSeconds = 0;
  /** Tick at which the ball came into play (set pieces wait for the kick). */
  private kickedAt: number | null = null;

  constructor(readonly definition: ChallengeDefinition, private readonly match: ArcadeMatch) {}

  get attempts(): number {
    return this.definition.id === 'finishing' ? 8 : this.definition.id === 'freekick' || this.definition.id === 'penalty' ? 5 : 1;
  }

  start(): void {
    this.startTick = this.match.tick;
    this.passesBefore = this.match.homeStats.passesCompleted;
    this.nextAttempt();
  }

  private nextAttempt(): void {
    const match = this.match;
    this.attemptStartTick = match.tick;
    this.kickedAt = null;
    this.goalsBefore = match.homeScore;
    this.shotsBefore = match.shotLog.length;
    this.countedAt = null;
    this.struck = this.near = false;
    match.setupScenario(this.setup(this.attempt));
  }

  private setup(attempt: number): ScenarioSetup {
    const L = FIELD_LENGTH, W = FIELD_WIDTH, mid = W / 2;
    const keeper = { index: 0, x: L - 1.2, y: mid };
    switch (this.definition.id) {
      case 'slalom': {
        this.cones = Array.from({ length: 6 }, (_, index) => ({ x: 34 + index * 8.5, y: mid + (index % 2 ? 4 : -4), done: false }));
        return { home: [{ index: 9, x: 26, y: mid }], away: [], ball: { x: 26.6, y: mid, owner: { side: 'home', index: 9 } } };
      }
      case 'passing':
        return {
          home: [{ index: 5, x: 40, y: mid - 8 }, { index: 6, x: 48, y: mid + 8 }, { index: 7, x: 56, y: mid - 8 }, { index: 9, x: 48, y: mid - 1 }],
          away: [{ index: 2, x: 50, y: mid + 2 }, { index: 3, x: 44, y: mid - 3 }],
          ball: { x: 40.6, y: mid - 8, owner: { side: 'home', index: 5 } },
        };
      case 'finishing': {
        this.cones = [-10, -4, 4, 10].map((side) => ({ x: L - SHOOTING_LINE, y: mid + side, done: false }));
        const lateral = [-8, 6, -3, 9, 0, -10, 4, -6][attempt % 8];
        return { home: [{ index: 9, x: L - 24, y: mid + lateral }], away: [keeper], ball: { x: L - 23.4, y: mid + lateral, owner: { side: 'home', index: 9 } } };
      }
      case 'freekick': {
        const spot = [{ x: L - 22, y: mid - 4 }, { x: L - 25, y: mid + 6 }, { x: L - 20, y: mid + 9 }, { x: L - 24, y: mid }, { x: L - 21, y: mid - 9 }][attempt % 5];
        return {
          home: [{ index: 9, x: spot.x - 0.5, y: spot.y }],
          // Nobody gets a free kick over the wall from here, only past it: with more than two men hardly any corner would be left.
          away: [keeper, { index: 2, x: L - 12, y: mid }, { index: 3, x: L - 12, y: mid + 2 }],
          ball: { x: spot.x, y: spot.y }, restart: { phase: 'freeKick', side: 'home' },
        };
      }
      case 'penalty':
        return { home: [{ index: 9, x: L - 13, y: mid }], away: [keeper], ball: { x: L - 11, y: mid }, restart: { phase: 'penalty', side: 'home' } };
    }
  }

  /** Called after every simulation step. */
  afterStep(): void {
    if (this.done) return;
    const match = this.match;
    const tick = match.tick;
    const seconds = (tick - this.attemptStartTick) * MATCH_TICK;
    const scored = match.homeScore > this.goalsBefore;
    if (this.flash && tick > this.flashUntil) this.flash = null;
    switch (this.definition.id) {
      case 'slalom': return this.slalom(scored);
      case 'passing': return this.passing();
      default: {
        if (this.definition.id === 'finishing') this.watchShots(scored);
        const lost = this.attemptOver(seconds);
        if (scored || lost) this.endAttempt(scored);
      }
    }
  }

  private attemptOver(seconds: number): boolean {
    const match = this.match;
    const live = match.rule.phase === 'playing' || match.rule.phase === 'advantage';
    if (live && this.kickedAt === null) this.kickedAt = match.tick;
    // Penalties and free kicks wait for the taker (with a generous cap).
    if (this.kickedAt === null) return seconds > 30;
    const sinceKick = (match.tick - this.kickedAt) * MATCH_TICK;
    if (sinceKick > (this.definition.id === 'finishing' ? 8 : 5)) return true;
    // Ball held by the keeper or a defender, or out of play.
    const owner = match.actors.find((actor) => actor.player.id === match.ball.ownerId);
    if (owner && owner.side === 'away') return true;
    if (!live) return true;
    // A free ball that has stopped.
    return !match.ball.ownerId && len2(match.ball.vx, match.ball.vy) < 0.4 && sinceKick > 2;
  }

  /** Only a shot from before the cones counts, and every one after it once the keeper has had to save that one. */
  private watchShots(scored: boolean): void {
    const { match } = this, shot = match.shotLog.at(-1);
    if (shot && match.shotLog.length > this.shotsBefore) {
      this.shotsBefore = match.shotLog.length;
      const before = shot.x <= FIELD_LENGTH - SHOOTING_LINE;
      this.struck ||= before || (this.countedAt !== null && match.events.slice(this.countedAt).some((event) => event.type === 'save'));
      if (before) this.countedAt ??= match.events.length;
      this.near = !this.struck;
    } else if (!scored && match.ball.ownerId && match.ball.lastTouch === 'home') this.struck = this.near = false;
  }

  private endAttempt(scored: boolean): void {
    const counts = scored && (this.definition.id !== 'finishing' || this.struck);
    if (counts) this.score++;
    this.flash = counts ? { de: 'Tor!', en: 'Goal!' } : !scored ? { de: 'Vergeben', en: 'Missed' } : this.near ? { de: 'Zu nah, schieß vor den Hütchen', en: 'Too close, shoot before the cones' } : SHOOT_IT;
    this.flashUntil = this.match.tick + (scored && !counts ? 110 : 70);
    this.attempt++;
    if (this.attempt >= this.attempts) { this.done = true; return; }
    this.nextAttempt();
  }

  private slalom(scored: boolean): void {
    const match = this.match;
    const runner = match.actors.find((actor) => actor.player.id === match.selectedPlayerId);
    const elapsed = (match.tick - this.startTick) * MATCH_TICK;
    if (runner) {
      for (const [index, cone] of this.cones.entries()) {
        if (cone.done || runner.x < cone.x) continue;
        cone.done = true;
        const wantsLeft = index % 2 === 0; // pass the first cone on the right-hand side of the screen (y > cone)
        const correct = wantsLeft ? runner.y > cone.y : runner.y < cone.y;
        if (!correct) { this.penalties += 2; this.flash = { de: '+2 S', en: '+2 S' }; this.flashUntil = match.tick + 60; }
      }
    }
    if (scored) {
      this.finishSeconds = Math.round((elapsed + this.penalties) * 10) / 10;
      this.score = this.finishSeconds;
      this.done = true;
      return;
    }
    // Lost the ball or out: start again from the beginning, the clock keeps running.
    if (match.rule.phase !== 'playing' && match.rule.phase !== 'advantage' || elapsed > 60) {
      if (elapsed > 60) { this.score = NOT_FINISHED; this.done = true; return; }
      this.nextAttempt();
    }
  }

  private passing(): void {
    const match = this.match;
    const elapsed = (match.tick - this.startTick) * MATCH_TICK;
    this.score = match.homeStats.passesCompleted - this.passesBefore;
    const owner = match.actors.find((actor) => actor.player.id === match.ball.ownerId);
    const out = match.rule.phase !== 'playing' && match.rule.phase !== 'advantage';
    if (elapsed >= 60) { this.done = true; return; }
    if (out || owner?.side === 'away') {
      // Possession lost: the counter stays, play restarts with the ball back at the squad.
      this.flash = { de: 'Ballverlust', en: 'Turnover' };
      this.flashUntil = match.tick + 60;
      const start = this.attemptStartTick;
      this.nextAttempt();
      this.attemptStartTick = start;
    }
  }

  hud(): DrillHud {
    const elapsed = (this.match.tick - this.startTick) * MATCH_TICK;
    const seconds = this.definition.id === 'passing' ? Math.max(0, 60 - elapsed) : this.definition.id === 'slalom' ? elapsed + this.penalties : 0;
    return { attempt: Math.min(this.attempt + 1, this.attempts), attempts: this.attempts, score: this.definition.id === 'slalom' ? this.penalties : this.score, seconds: Math.round(seconds * 10) / 10, flash: this.flash };
  }

  markers(): DrillMarker[] {
    return this.cones;
  }

  outcome(): ChallengeOutcome {
    const unfinished = this.definition.id === 'slalom' && this.score >= NOT_FINISHED;
    return { id: this.definition.id, score: this.score, medal: medalFor(this.definition, this.score), ...(unfinished ? { unfinished } : {}) };
  }
}

const RECORDS_KEY = 'pitch-legends:challenges:v1';

export type ChallengeRecords = Partial<Record<ChallengeId, { best: number; medal: Medal | null; attempts: number }>>;

/** Where personal bests live; the app passes its `PersistentStore`. */
export interface RecordStore { get(key: string): string | null; set(key: string, value: string): unknown }

export function loadChallengeRecords(store: RecordStore): ChallengeRecords {
  try { return JSON.parse(store.get(RECORDS_KEY) ?? '{}') as ChallengeRecords; } catch { return {}; }
}

/** Stores a result and returns whether it is a new personal best; nothing at all is none, even the first time. */
export function saveChallengeResult(store: RecordStore, outcome: ChallengeOutcome): boolean {
  if (outcome.unfinished) return false;
  const records = loadChallengeRecords(store);
  const definition = CHALLENGES.find((candidate) => candidate.id === outcome.id)!;
  const previous = records[outcome.id];
  const better = !previous || (definition.lowerIsBetter ? outcome.score < previous.best : outcome.score > previous.best);
  records[outcome.id] = {
    best: better ? outcome.score : previous!.best,
    medal: better ? outcome.medal : previous!.medal,
    attempts: (previous?.attempts ?? 0) + 1,
  };
  void store.set(RECORDS_KEY, JSON.stringify(records));
  return better && (definition.lowerIsBetter || outcome.score > 0);
}
