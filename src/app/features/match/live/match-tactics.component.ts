import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { I18nService } from '../../../core/services/i18n.service';
import { Mentality, PressingIntensity, Width } from '../../../models/enums';
import { tacticLabel } from '../../../shared/tactic-labels';

export type TacticPreset = 'attack' | 'defend' | 'press' | 'reset';

/** The match plan: presets and one row of choices each. Used by quick tactics, the pause menu and half-time. */
@Component({
  selector: 'app-match-tactics',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="line presets">
      <span id="tactics-presets">{{ i18n.pick('Vorlagen', 'Presets') }}</span>
      <div role="group" aria-labelledby="tactics-presets">
        @for (item of presets; track item.key) { <button type="button" (click)="preset.emit(item.key)">{{ i18n.pick(item.de, item.en) }}</button> }
      </div>
    </div>
    <div class="line">
      <span id="tactics-mentality">{{ i18n.pick('Mentalität', 'Mentality') }}</span>
      <div class="seg" role="group" aria-labelledby="tactics-mentality">
        @for (value of mentalities; track value) { <button type="button" [attr.aria-pressed]="mentality() === value" (click)="mentalityChange.emit(value)">{{ label(value) }}</button> }
      </div>
    </div>
    <div class="line">
      <span id="tactics-pressing">{{ i18n.pick('Pressing', 'Pressing') }}</span>
      <div class="seg" role="group" aria-labelledby="tactics-pressing">
        @for (value of pressings; track value) { <button type="button" [attr.aria-pressed]="pressing() === value" (click)="pressingChange.emit(value)">{{ label(value) }}</button> }
      </div>
    </div>
    <div class="line">
      <span id="tactics-width">{{ i18n.pick('Breite', 'Width') }}</span>
      <div class="seg" role="group" aria-labelledby="tactics-width">
        @for (value of widths; track value) { <button type="button" [attr.aria-pressed]="width() === value" (click)="widthChange.emit(value)">{{ label(value) }}</button> }
      </div>
    </div>
    <div class="line">
      <span id="tactics-counter">{{ i18n.pick('Nach Ballgewinn', 'After winning the ball') }}</span>
      <div class="seg" role="group" aria-labelledby="tactics-counter">
        <button type="button" [attr.aria-pressed]="!counter()" (click)="setCounter(false)">{{ i18n.pick('Ball sichern', 'Keep the ball') }}</button>
        <button type="button" [attr.aria-pressed]="counter()" (click)="setCounter(true)">{{ i18n.pick('Schnell kontern', 'Counter quickly') }}</button>
      </div>
    </div>
  `,
  styles: `
    :host { display: grid; gap: 12px; container-type: inline-size; }
    .line { display: grid; grid-template-columns: 116px minmax(0, 1fr); align-items: center; gap: 6px 10px; }
    .line > span { color: var(--text-dim); font: 600 14px/1.2 var(--font-body); }
    .line > div { display: flex; flex-wrap: wrap; gap: 3px; justify-self: start; }
    .seg { padding: 3px; border: 1px solid var(--border-soft); border-radius: var(--r-xl); background: var(--bg-900); }
    button { min-height: 34px; padding: 6px 11px; border: 0; border-radius: var(--r-sm); background: none; color: var(--text-dim); font: 600 14px/1.2 var(--font-body); cursor: pointer; }
    button:hover { color: var(--text); }
    .presets > div { gap: 6px; }
    .presets button { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-2); color: var(--text); }
    .presets button:hover { background: var(--surface-3); }
    button[aria-pressed='true'] { background: var(--chosen); color: var(--on-chosen); }
    button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    @container (max-width: 500px) { .line { grid-template-columns: 1fr; } }
    @media (pointer: coarse) { button { min-height: 44px; } }
  `,
})
export class MatchTacticsComponent {
  protected readonly i18n = inject(I18nService);
  readonly mentality = input<Mentality>();
  readonly pressing = input<PressingIntensity>();
  readonly width = input<Width>();
  readonly counter = input(false);
  readonly preset = output<TacticPreset>();
  readonly mentalityChange = output<Mentality>();
  readonly pressingChange = output<PressingIntensity>();
  readonly widthChange = output<Width>();
  readonly counterToggle = output<void>();

  protected readonly mentalities: readonly Mentality[] = ['ultra-defensive', 'defensive', 'balanced', 'attacking', 'ultra-attacking'];
  protected readonly pressings: readonly PressingIntensity[] = ['low', 'medium', 'high', 'gegenpress'];
  protected readonly widths: readonly Width[] = ['narrow', 'balanced', 'wide'];
  protected readonly presets: readonly { key: TacticPreset; de: string; en: string }[] = [
    { key: 'attack', de: 'Angriff', en: 'Attack' },
    { key: 'defend', de: 'Abwehr', en: 'Defend' },
    { key: 'press', de: 'Früh stören', en: 'Press high' },
    { key: 'reset', de: 'Standard', en: 'Default' },
  ];

  protected label(value: string): string { return tacticLabel(value, this.i18n.locale()); }
  protected setCounter(on: boolean): void { if (on !== this.counter()) this.counterToggle.emit(); }
}
