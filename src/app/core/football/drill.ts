/** Something to walk round, reach or aim at on the pitch; it turns green once it is done. */
export interface DrillMarker {
  x: number;
  y: number;
  done: boolean;
  /** A cone unless said otherwise: a circle to reach, a ring round a player, a part of the goal mouth. */
  kind?: 'cone' | 'zone' | 'man' | 'goal';
  /** Of a circle, or half the width of the marked part of the goal (m). */
  radius?: number;
  /** The player the ring belongs to: it is drawn at his feet, wherever the picture has him. */
  id?: string;
}

/** The line a lesson shows; `text` is a template for `instructionParts`. */
export interface LessonHud {
  title: { de: string; en: string };
  step: number;
  steps: number;
  text: { de: string; en: string };
  /** How often it has worked in this step, and how often it has to. */
  count: number;
  goals: number;
  /** Something that has to be kept up for a while: how much of it is done, 0 to 1. */
  progress?: number;
}

/** A ball carried over the line is no goal where shooting is the task: the same word in a lesson and in a challenge. */
export const SHOOT_IT = { de: 'Bitte schießen, nicht hineinlaufen', en: 'Shoot it, do not walk it in' };

/** What the screen shows of a running drill. */
export interface DrillHud {
  attempt: number;
  attempts: number;
  score: number;
  seconds: number;
  /** Feedback for the last attempt, e.g. "Tor!" / "Goal!". */
  flash: { de: string; en: string; good?: boolean } | null;
  lesson?: LessonHud;
  /** Free training, with the name of the situation; `attempt` and `score` count the tries and goals. */
  training?: { de: string; en: string };
}

/**
 * Something played on top of a normal match: a challenge, a lesson of the tutorial, free training. It places its attempts with
 * `setupScenario` and only watches the match in between. All it may do there is to start what it has placed itself: let go a man on hold
 * (`wake`) or a waiting ball (`serve`). Medals and records are a matter of challenges alone.
 */
export interface DrillController {
  /** Over: the page stops the match and shows what comes next. */
  readonly done: boolean;
  /** Places the first attempt. Called once, before the first step. */
  start(): void;
  /** Called after every simulation step, also after the one in which a goal fell: placing the next attempt there skips the celebration. */
  afterStep(): void;
  /** Places the running attempt again at once. A drill that counts its attempts has no such thing. */
  repeat?(): void;
  hud(): DrillHud;
  markers(): readonly DrillMarker[];
}
