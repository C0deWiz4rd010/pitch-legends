import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { buttonLabel } from '../../../core/controls/control-prefs';
import { I18nService } from '../../../core/services/i18n.service';
import type { HumanInputDevice } from '../../../data/control-bindings';
import { IconComponent } from '../../../shared/components/icon.component';

/** Places the running try of a lesson or of free training again, and names the key that does the same. The mouse gives it no focus: Space, which changes the man, would press it again. */
@Component({
  selector: 'app-repeat-button',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.touch]': "device() === 'touch'" },
  template: `<button type="button" (mousedown)="$event.preventDefault()" (click)="repeat.emit()" [attr.aria-label]="i18n.pick('Noch mal von vorn', 'Start this try again')"><app-icon name="repeat" />@if (key(); as name) { <kbd>{{ name }}</kbd> }</button>`,
  styles: `
    button { display: inline-flex; align-items: center; gap: 6px; min-height: 28px; padding: 3px 8px; border: 0; border-radius: var(--r-md); background: none; color: var(--text); font: inherit; pointer-events: auto; cursor: pointer; }
    button:hover { background: var(--surface-2); }
    kbd { display: inline-block; padding: 1px 7px; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-2); color: var(--text); font: 700 .95em/1.25 var(--font-display); }
    :host(.touch) button { min-width: 44px; min-height: 36px; justify-content: center; margin-block: -6px; }
  `,
})
export class RepeatButtonComponent {
  protected readonly i18n = inject(I18nService);
  readonly device = input.required<HumanInputDevice>();
  /** The controller button that does the same, or nothing if the player uses it for something else. */
  readonly button = input<number | null>(null);
  readonly repeat = output<void>();

  protected readonly key = computed(() => {
    const button = this.button();
    return this.device() === 'touch' ? '' : this.device() === 'gamepad' ? (button === null ? '' : buttonLabel(button)) : '⌫';
  });
}
