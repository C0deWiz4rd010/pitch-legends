import { ChangeDetectionStrategy, Component, OnDestroy, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { TouchLayout } from '../../core/controls/control-prefs';
import { TouchEdge, TouchGesture, swipeSide, swipesFor } from '../../core/controls/touch-gestures';
import { HapticsService } from '../../core/services/haptics.service';
import { HudPrefsService } from '../../core/services/hud-prefs.service';
import { I18nService } from '../../core/services/i18n.service';
import { KEEPER_LABELS, TOUCH_BUTTONS, TOUCH_PADS, TouchAction, TouchRole } from '../../data/control-bindings';

interface Finger {
  id: number;
  gesture: TouchGesture;
  timer?: ReturnType<typeof setTimeout>;
}

@Component({
  selector: 'app-touch-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './touch-controls.component.html',
  styleUrl: './touch-controls.component.scss',
  host: {
    '[class.left-handed]': 'layout().leftHanded',
    '[class.preview]': 'preview()',
    '[class.high-contrast]': 'hud.prefs().highContrast',
    '[style.--touch-scale]': 'layout().scale',
    '[style.--touch-opacity]': 'layout().opacity',
    '[style.--touch-lift.px]': 'layout().lift',
  },
})
export class TouchControlsComponent implements OnDestroy {
  protected readonly i18n = inject(I18nService);
  protected readonly hud = inject(HudPrefsService);
  private readonly haptics = inject(HapticsService);
  protected readonly buttons = computed(() => TOUCH_BUTTONS.map((group) => ({ ...group, actions: group.actions.map((button) => ({ ...button, ...this.asKeeper(button) })) })));
  readonly layout = input.required<TouchLayout>();
  readonly preview = input(false);
  readonly ultimate = input(false);
  /** Whether the controlled player has the ball: it decides the labels and how long a button waits for a swipe. */
  readonly onBall = input(true);
  /** In his own goal, or with the ball in the keeper's hands, some buttons do something else. */
  readonly role = input<TouchRole>('field');
  readonly move = output<readonly [number, number]>();
  readonly action = output<{ action: TouchAction; pressed: boolean }>();
  /** Direction on the screen in which the player wants to take over a man. */
  readonly pick = output<readonly [number, number]>();
  protected readonly stick = signal<readonly [number, number]>([0, 0]);
  protected readonly pads = computed(() => {
    const context = this.context();
    return TOUCH_PADS.filter((pad) => pad.action !== 'ultimate' || this.ultimate()).map((pad) => ({
      ...pad,
      label: context.onBall ? pad.label : (pad.offBall ?? pad.label),
      ...this.asKeeper(pad),
      // Without the ball the switch button takes a swipe in any direction.
      arrows: context.gestures && pad.action === 'switch' && !context.onBall ? (['up', 'left', 'right'] as const)
        : swipesFor(pad.action, context).map((swipe) => swipeSide(swipe.direction, context.leftHanded)),
    }));
  });
  private readonly context = computed(() => ({
    gestures: this.layout().gestures, onBall: this.onBall(), leftHanded: this.layout().leftHanded,
  }));
  private origin: { id: number; x: number; y: number; radius: number } | null = null;
  private readonly fingers = new Map<TouchAction, Finger>();
  /** How many fingers hold an action: two swipes can share the modifier. */
  private readonly held = new Map<TouchAction, number>();

  /** Label and spoken name of a button in goal; nothing where it stays as it is. */
  private asKeeper({ action }: { action: TouchAction }) {
    const role = this.role(), label = role === 'field' ? undefined : KEEPER_LABELS[role][action];
    return label ? { label, name: label } : {};
  }

  constructor() {
    // A button that leaves the screen under the finger gets no more pointer events.
    effect(() => {
      if (!this.ultimate()) untracked(() => this.letGo('ultimate'));
    });
  }

  ngOnDestroy(): void {
    for (const action of [...this.fingers.keys()]) this.letGo(action);
    if (this.origin) {
      this.origin = null;
      this.move.emit([0, 0]);
    }
  }

  protected startStick(event: PointerEvent): void {
    if (event.button !== 0 || this.origin) return;
    const target = event.currentTarget as HTMLElement;
    this.origin = { id: event.pointerId, x: event.clientX, y: event.clientY, radius: target.clientWidth * .4 };
    target.setPointerCapture(event.pointerId);
  }

  protected moveStick(event: PointerEvent): void {
    if (this.origin?.id !== event.pointerId) return;
    const dx = event.clientX - this.origin.x;
    const dy = event.clientY - this.origin.y;
    const length = Math.max(this.origin.radius, Math.hypot(dx, dy));
    this.setStick([dx / length, dy / length]);
  }

  protected endStick(event: PointerEvent): void {
    if (this.origin?.id !== event.pointerId) return;
    this.origin = null;
    this.setStick([0, 0]);
  }

  protected press(event: PointerEvent, action: TouchAction): void {
    if (event.button !== 0 || this.fingers.has(action)) return;
    (event.currentTarget as HTMLButtonElement).setPointerCapture(event.pointerId);
    const finger: Finger = {
      id: event.pointerId,
      gesture: new TouchGesture(action, this.context(), event.clientX, event.clientY, performance.now()),
    };
    this.fingers.set(action, finger);
    if (!this.preview()) this.haptics.pulse('tap', 'touch');
    this.send(finger.gesture.start());
    this.arm(finger);
  }

  protected drag(event: PointerEvent, action: TouchAction): void {
    const finger = this.fingerOf(event, action);
    if (!finger) return;
    this.send(finger.gesture.move(event.clientX, event.clientY, performance.now()));
    this.point(finger);
  }

  protected release(event: PointerEvent, action: TouchAction): void {
    const finger = this.fingerOf(event, action);
    if (!finger) return;
    this.forget(action, finger);
    this.send(finger.gesture.end(event.clientX, event.clientY, performance.now()));
    this.point(finger);
  }

  protected drop(event: PointerEvent, action: TouchAction): void {
    if (this.fingerOf(event, action)) this.letGo(action);
  }

  /** Keyboard and assistive technology click without a pointer. */
  protected activate(event: MouseEvent, action: TouchAction): void {
    if (event.detail !== 0 || this.fingers.has(action)) return;
    this.send([{ action, pressed: true }, { action, pressed: false }]);
  }

  private point(finger: Finger): void {
    const pick = finger.gesture.takePick();
    if (pick) this.pick.emit(pick);
  }

  private fingerOf(event: PointerEvent, action: TouchAction): Finger | undefined {
    const finger = this.fingers.get(action);
    return finger?.id === event.pointerId ? finger : undefined;
  }

  private letGo(action: TouchAction): void {
    const finger = this.fingers.get(action);
    if (!finger) return;
    this.forget(action, finger);
    this.send(finger.gesture.cancel());
  }

  private forget(action: TouchAction, finger: Finger): void {
    clearTimeout(finger.timer);
    this.fingers.delete(action);
  }

  /** The deadline moves while the finger does, so the timer asks again until the gesture is decided. */
  private arm(finger: Finger): void {
    const deadline = finger.gesture.deadline();
    if (deadline === null) return;
    finger.timer = setTimeout(() => {
      this.send(finger.gesture.wait(performance.now()));
      this.arm(finger);
    }, Math.max(1, deadline - performance.now()));
  }

  private send(edges: readonly TouchEdge[]): void {
    for (const { action, pressed } of edges) {
      const before = this.held.get(action) ?? 0;
      const after = Math.max(0, before + (pressed ? 1 : -1));
      this.held.set(action, after);
      if (!before !== !after) this.action.emit({ action, pressed });
    }
  }

  private setStick(vector: readonly [number, number]): void {
    this.stick.set(vector);
    this.move.emit(vector);
  }
}
