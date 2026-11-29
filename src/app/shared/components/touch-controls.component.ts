import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { TouchLayout } from '../../core/controls/control-prefs';
import { I18nService } from '../../core/services/i18n.service';
import { TOUCH_BUTTONS, TouchAction } from '../../data/control-bindings';

@Component({
  selector: 'app-touch-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './touch-controls.component.html',
  styleUrl: './touch-controls.component.scss',
  host: {
    '[class.left-handed]': 'layout().leftHanded',
    '[class.preview]': 'preview()',
    '[style.--touch-scale]': 'layout().scale',
    '[style.--touch-opacity]': 'layout().opacity',
    '[style.--touch-lift.px]': 'layout().lift',
  },
})
export class TouchControlsComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly buttons = TOUCH_BUTTONS;
  readonly layout = input.required<TouchLayout>();
  readonly preview = input(false);
  readonly ultimate = input(false);
  readonly move = output<readonly [number, number]>();
  readonly action = output<{ action: TouchAction; pressed: boolean }>();
  protected readonly stick = signal<readonly [number, number]>([0, 0]);
  private origin: { id: number; x: number; y: number; radius: number } | null = null;
  private readonly held = new Map<TouchAction, number>();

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
    if (event.button !== 0 || this.held.has(action)) return;
    (event.currentTarget as HTMLButtonElement).setPointerCapture(event.pointerId);
    this.held.set(action, event.pointerId);
    this.action.emit({ action, pressed: true });
  }

  protected release(event: PointerEvent, action: TouchAction): void {
    if (this.held.get(action) !== event.pointerId) return;
    this.held.delete(action);
    this.action.emit({ action, pressed: false });
  }

  protected activate(event: MouseEvent, action: TouchAction): void {
    if (event.detail !== 0 || this.held.has(action)) return;
    this.action.emit({ action, pressed: true });
    this.action.emit({ action, pressed: false });
  }

  private setStick(vector: readonly [number, number]): void {
    this.stick.set(vector);
    this.move.emit(vector);
  }
}
