import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import type { DrillHud } from '../../../core/football/drill';
import { ControlPrefsService } from '../../../core/services/control-prefs.service';
import { HudPrefsService } from '../../../core/services/hud-prefs.service';
import { I18nService } from '../../../core/services/i18n.service';
import type { HumanInputDevice } from '../../../data/control-bindings';
import { RepeatButtonComponent } from './repeat-button.component';

/** Free training at a glance: which try this is, how many went in, and once more. At the upper left, where no goal is attacked, on a touch screen between the thumbs. */
@Component({
  selector: 'app-training-panel',
  imports: [RepeatButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.touch]': "device() === 'touch'", '[class.left-handed]': 'controls.prefs().touch.leftHanded', '[class.below-map]': "display.prefs().minimap === 'top-left'", '[style.--touch-scale]': 'controls.prefs().touch.scale' },
  template: `
    @if (hud().training; as situation) {
      <section class="panel" [attr.aria-label]="i18n.pick('Freies Training', 'Free training')">
        <strong>{{ i18n.pick(situation.de, situation.en) }}</strong>
        <span>{{ i18n.pick('Versuch', 'Try') }} <b>{{ hud().attempt }}</b></span>
        <span>{{ i18n.pick('Tore', 'Goals') }} <b>{{ hud().score }}</b></span>
        <app-repeat-button [device]="device()" [button]="repeatButton()" (repeat)="repeat.emit()" />
      </section>
      <!-- Always there, empty or not: a screen reader only notices what changes inside an element it already knows. -->
      <div role="status">@if (hud().flash; as flash) { <strong class="flash" [class.good]="flash.good">{{ i18n.pick(flash.de, flash.en) }}</strong> }</div>
    }
  `,
  styles: `
    /* Out of the way of the men in the box; beside the score as long as there is room, else a line below it. */
    :host { position: absolute; z-index: 4; left: 20px; top: 14px; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; width: max-content; max-width: calc(100% - 32px); color: var(--text); pointer-events: none; }
    :host(.below-map) { top: calc(50px + 130px * var(--hud-scale, 1)); }
    @media (max-width: 1180px) { :host { top: calc(20px + 46px * var(--hud-scale, 1)); } :host(.below-map) { top: calc(70px + 130px * var(--hud-scale, 1)); } }
    :host(.touch) { top: auto; bottom: 8px; left: calc(50% - 45px * var(--touch-scale)); translate: -50% 0; align-items: center; flex-direction: column-reverse; max-width: clamp(220px, 100% - 396px * var(--touch-scale), 430px); }
    :host(.touch.left-handed) { left: calc(50% + 45px * var(--touch-scale)); }
    .panel { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 4px 14px; padding: 6px 8px 6px 14px; border: 1px solid var(--hud-line); border-radius: var(--r-xl); background: var(--hud-panel); font: 600 calc(14px * var(--hud-scale, 1))/1.2 var(--font-body); }
    .panel strong { font: 700 calc(17px * var(--hud-scale, 1))/1.1 var(--font-display); }
    span { color: var(--text-dim); white-space: nowrap; }
    b { color: var(--text); font: 700 calc(17px * var(--hud-scale, 1))/1 var(--font-display); font-variant-numeric: tabular-nums; }
    .flash { display: block; padding: 7px 14px; border-radius: var(--r-xl); background: var(--hud-panel); font: 700 calc(18px * var(--hud-scale, 1))/1.2 var(--font-display); }
    .flash.good { background: var(--accent); color: var(--on-accent); }
  `,
})
export class TrainingPanelComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly controls = inject(ControlPrefsService);
  protected readonly display = inject(HudPrefsService);
  readonly hud = input.required<DrillHud>();
  readonly device = input.required<HumanInputDevice>();
  readonly repeatButton = input<number | null>(null);
  readonly repeat = output<void>();
}
