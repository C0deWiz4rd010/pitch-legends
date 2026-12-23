import { SwipeDirection, TOUCH_SWIPES, TouchAction, TouchSwipe } from '../../data/control-bindings';

export interface TouchEdge {
  action: TouchAction;
  pressed: boolean;
}

export interface TouchContext {
  /** False for the full grid: every button does exactly one thing. */
  gestures: boolean;
  onBall: boolean;
  leftHanded: boolean;
}

/** Travel in px that makes a touch a swipe. */
export const SWIPE_DISTANCE = 24;
/** With the ball a finger that rests this long means the button itself. */
export const DECISION_MS = 90;
/** A finger already on its way gets a little longer to finish the swipe. */
export const DRIFT_MS = 160;
const DRIFT_DISTANCE = 8;
/** Without the ball the button has already acted; a swipe can still replace it for this long. */
export const OFF_BALL_MS = 200;

/** Where a swipe points on the screen: the left-handed layout is the mirror image. */
export function swipeSide(direction: SwipeDirection, leftHanded: boolean): SwipeDirection {
  if (!leftHanded || direction === 'up') return direction;
  return direction === 'left' ? 'right' : 'left';
}

/** The swipes a button offers right now. */
export function swipesFor(action: TouchAction, context: TouchContext): readonly TouchSwipe[] {
  if (!context.gestures) return [];
  return TOUCH_SWIPES.filter((swipe) => swipe.on === action && (context.onBall || !!swipe.offBall));
}

/**
 * One finger on one button. Every method returns the presses and releases to send, in order.
 * With the ball nothing is sent until it is clear what the finger wants, because a kick starts charging with the press.
 * Without the ball the press is sent at once: a tackle must not wait.
 */
export class TouchGesture {
  private readonly swipes: readonly TouchSwipe[];
  private held: readonly TouchAction[] = [];
  private open: boolean;
  private x: number;
  private y: number;

  constructor(
    private readonly action: TouchAction,
    private readonly context: TouchContext,
    private readonly startX: number,
    private readonly startY: number,
    private readonly startedAt: number,
  ) {
    this.swipes = swipesFor(action, context);
    this.open = this.swipes.length > 0;
    this.x = startX;
    this.y = startY;
  }

  start(): TouchEdge[] {
    return this.open && this.context.onBall ? [] : this.press([this.action]);
  }

  /** When the finger has to be asked again with `wait`; null once everything is decided. */
  deadline(): number | null {
    if (!this.open || !this.context.onBall) return null;
    return this.startedAt + (this.travel() > DRIFT_DISTANCE ? DRIFT_MS : DECISION_MS);
  }

  move(x: number, y: number, at: number): TouchEdge[] {
    this.x = x;
    this.y = y;
    if (!this.open) return [];
    if (!this.context.onBall && at - this.startedAt > OFF_BALL_MS) {
      this.open = false;
      return [];
    }
    if (this.travel() < SWIPE_DISTANCE) return [];
    this.open = false;
    const direction = this.direction();
    const swipe = this.swipes.find(
      (candidate) => swipeSide(candidate.direction, this.context.leftHanded) === direction,
    );
    if (swipe) return [...this.release(), ...this.press(swipe.actions)];
    return this.held.length ? [] : this.press([this.action]);
  }

  wait(at: number): TouchEdge[] {
    const deadline = this.deadline();
    return deadline === null || at < deadline ? [] : this.settle();
  }

  end(x: number, y: number, at: number): TouchEdge[] {
    return [...this.move(x, y, at), ...this.settle(), ...this.release()];
  }

  /** The system took the finger away: let go of what is held, start nothing new. */
  cancel(): TouchEdge[] {
    this.open = false;
    return this.release();
  }

  private settle(): TouchEdge[] {
    this.open = false;
    return this.held.length ? [] : this.press([this.action]);
  }

  private travel(): number {
    return Math.hypot(this.x - this.startX, this.y - this.startY);
  }

  private direction(): SwipeDirection | 'down' {
    const dx = this.x - this.startX;
    const dy = this.y - this.startY;
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'up' : 'down';
  }

  private press(actions: readonly TouchAction[]): TouchEdge[] {
    this.held = actions;
    return actions.map((action) => ({ action, pressed: true }));
  }

  /** In reverse order, so that the modifier outlasts the action it belongs to. */
  private release(): TouchEdge[] {
    const edges = [...this.held].reverse().map((action) => ({ action, pressed: false }));
    this.held = [];
    return edges;
  }
}
