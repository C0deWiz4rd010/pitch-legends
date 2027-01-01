import { AfterViewInit, ChangeDetectionStrategy, Component, Directive, DoCheck, ElementRef, ViewEncapsulation, computed, inject, input, signal } from '@angular/core';

/** The chalk line, the ball and the number around a slider: `<app-slide unit=" %"><input type="range" appSlide ...></app-slide>`. */
@Component({
  selector: 'app-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'kit-slide', '[style.--p]': 'share()', '[style.--f]': 'frame()', '[style.--steps]': 'steps()' },
  template: `
    <ng-content />
    <i class="kit-slide-line"></i><i class="kit-slide-ticks"></i><i class="kit-slide-done"></i><i class="kit-slide-ball"></i><i class="kit-slide-ring"></i>
    @if (unit() !== null) { <output class="kit-slide-value" aria-hidden="true">{{ text() || value() + unit()! }}</output> }
  `,
  styleUrl: './slide.scss',
})
export class KitSlideLine {
  /** Stands behind the number; `null` shows no number at all. */
  readonly unit = input<string | null>('');
  /** What to show instead of the plain number, for example "1,5 x". The slider itself still tells a screen reader its `aria-valuetext`. */
  readonly text = input('');
  /** Marks under the line. */
  readonly steps = input(10);
  readonly value = signal('');
  readonly share = signal(0);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** One fifth of a turn is eight pictures; the ball is 36 px across and rolls about 22 px in that time. */
  protected readonly frame = computed(() => Math.round(this.share() * Math.max(0, this.element.clientWidth - 40) / 22.6 * 8) % 8);
}

/** The slider itself lies see-through on top and does everything; the ball only follows, also when somebody else writes the value. */
@Directive({ selector: 'input[type=range][appSlide]', host: { class: 'kit-slide-input', 'data-kit': 'slide', '(input)': 'follow()' } })
export class KitSlide implements DoCheck, AfterViewInit {
  private readonly line = inject(KitSlideLine, { optional: true });
  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  ngDoCheck(): void { this.follow(); }
  ngAfterViewInit(): void { this.follow(); }

  protected follow(): void {
    const { value, min, max } = this.element, low = +(min || 0), high = +(max || 100);
    this.line?.value.set(value);
    this.line?.share.set(high > low ? Math.min(1, Math.max(0, (+value - low) / (high - low))) : 0);
  }
}
