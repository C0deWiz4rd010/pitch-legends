import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input } from '@angular/core';

/** A chalk line as far as the value goes. The number itself has to stand next to it, the line only shows it. */
@Component({
  selector: 'app-stroke',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'kit-stroke', role: 'meter', 'aria-valuemin': '0', '[attr.aria-label]': 'label()', '[attr.aria-valuemax]': 'max()', '[attr.aria-valuenow]': 'shown()',
    '[attr.data-tone]': 'tone() || null', '[style.--v]': 'max() > 0 ? 100 * shown() / max() : 0',
  },
  template: '',
  styleUrl: './stroke.scss',
})
export class StrokeComponent {
  readonly value = input.required<number>();
  readonly max = input(100);
  readonly label = input.required<string>();
  /** Good, middle and poor are said by the number first; the colour only repeats it. */
  readonly tone = input<'' | 'good' | 'middle' | 'poor'>('');
  protected readonly shown = computed(() => Math.min(Math.max(0, this.value()), this.max()));
}

/** A small shake of the hand, always the same for the same stroke. */
const shake = (i: number) => (((i * 7919) % 11) - 5) / 2.6;
const near = (value: number) => +value.toFixed(1);

/** Chalk strokes in bundles of five: points to spend, steps of a lesson. Above thirty nobody counts them, then it is a number. */
@Component({
  selector: 'app-tally',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'kit-tally', role: 'meter', 'aria-valuemin': '0', '[attr.aria-label]': 'label()', '[attr.aria-valuemax]': 'of()', '[attr.aria-valuenow]': 'value()', '[attr.aria-valuetext]': 'value() + " / " + of()' },
  template: `
    @if (of() > 30) { <span class="kit-num">{{ value() }} / {{ of() }}</span> }
    @else { @for (bundle of bundles(); track $index) { <svg viewBox="0 0 46 34" aria-hidden="true">@for (stroke of bundle; track $index) { <path [class.kit-open]="stroke.open" [attr.d]="stroke.path" /> }</svg> } }
  `,
  styles: `
    .kit-tally { display: inline-flex; flex-wrap: wrap; gap: 4px 13px; }
    .kit-tally svg { width: 46px; height: 34px; overflow: visible; fill: none; stroke: var(--chalk); stroke-width: 4; stroke-linecap: round; }
    .kit-tally .kit-open { opacity: .28; stroke-width: 2.5; }
    .kit-tally .kit-num { font-size: 24px; }
  `,
})
export class TallyComponent {
  readonly value = input.required<number>();
  readonly of = input.required<number>();
  readonly label = input.required<string>();
  protected readonly bundles = computed(() => {
    const bundles: { path: string; open: boolean }[][] = [];
    for (let n = 0; n < this.of(); n++) {
      const i = n % 5, x = i * 10;
      const path = i < 4
        ? `M${near(6 + x + shake(n))} ${near(3 + shake(n + 3))}Q${7.5 + x} 17 ${near(5 + x - shake(n + 1))} ${near(31 + shake(n + 5))}`
        : `M0 ${near(26 + shake(n))}Q22 16 44 ${near(7 + shake(n + 2))}`;
      (bundles[Math.floor(n / 5)] ??= []).push({ path, open: n >= this.value() });
    }
    return bundles;
  });
}
