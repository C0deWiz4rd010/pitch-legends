import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, computed, inject, input, signal, viewChild } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';
import { formatCoins, ratingColor } from '../rating-color';
import { IconComponent } from '../components/icon.component';
import { FILLED_ICONS } from './icon-shapes';
import { KitThing } from './thing';

/** An amount of money: always gold, always with the coin. */
@Component({
  selector: 'app-money',
  imports: [IconComponent],
  providers: [{ provide: FILLED_ICONS, useValue: true }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'kit-money kit-num' },
  template: `<app-icon name="coin" /><span aria-hidden="true">{{ text() }}</span><span class="kit-sr">{{ full() }} {{ i18n.pick('Münzen', 'coins') }}</span>`,
  styles: '.kit-money { display: inline-flex; align-items: center; gap: .3em; color: var(--money); white-space: nowrap; }',
})
export class MoneyComponent {
  protected readonly i18n = inject(I18nService);
  readonly value = input.required<number>();
  /** With a plus in front, for what comes in. */
  readonly signed = input(false);
  /** 1.25M instead of 1,250,000, where there is no room. */
  readonly short = input(false);
  private readonly sign = computed(() => (this.value() < 0 ? '−' : this.signed() && this.value() > 0 ? '+' : ''));
  protected readonly full = computed(() => this.sign() + Math.abs(Math.round(this.value())).toLocaleString(this.i18n.locale() === 'de' ? 'de-DE' : 'en-GB'));
  protected readonly text = computed(() => (this.short() ? this.sign() + formatCoins(Math.abs(this.value())) : this.full()));
}

/** A rating from 0 to 99, as the number on a patch of cloth; with `to` a guess, from one number to another. The number says it, the colour only repeats it. */
@Component({
  selector: 'app-rate',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'kit-rate kit-num', '[style.--c]': 'colour()' },
  template: '{{ shown() }}',
  styles: `
    .kit-rate { display: inline-grid; place-items: center; box-sizing: border-box; min-width: 46px; height: 38px; padding: 3px 6px 0; color: #07141b; background: var(--c); font-size: 26px; line-height: 1; clip-path: polygon(4px 0, 100% 2px, calc(100% - 4px) 100%, 0 calc(100% - 3px)); }
    body.high-contrast .kit-rate { color: #000508; background: #fff; border: 2px solid #000508; clip-path: none; }
  `,
})
export class RateComponent {
  readonly value = input.required<number>();
  readonly to = input<number>();
  protected readonly shown = computed(() => { const from = Math.round(this.value()), to = Math.round(this.to() ?? from); return to > from ? `${from}–${to}` : `${from}`; });
  protected readonly colour = computed(() => ratingColor((this.value() + (this.to() ?? this.value())) / 2));
}

/** A key or button as a letter in a chalk ring: flat, so that nobody takes it for something to press. */
@Component({
  selector: 'app-key',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'kit-key' },
  template: '<kbd>{{ key() }}</kbd>',
  styleUrl: './key.scss',
})
export class KeyComponent {
  readonly key = input.required<string>();
}

let careLabels = 0;

/**
 * A care label: what a thing needs to know. Instead of `title`, which neither a thumb nor a controller can reach. The small question mark is
 * a real button; pointer and focus show the label, a press keeps it open.
 */
@Component({
  selector: 'app-care',
  imports: [KitThing],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'kit-care', '[class.kit-open]': 'open()', '[class.kit-below]': 'below()', '[style.--shift.px]': 'shift()', '(pointerenter)': 'place()', '(focusin)': 'place()', '(focusout)': 'open.set(false)', '(keydown.escape)': 'escape($event)' },
  template: `
    <button type="button" appThing [attr.aria-label]="label() || i18n.pick('Erklärung', 'Explanation')" [attr.aria-describedby]="id" [attr.aria-expanded]="open()" (click)="open.set(!open())"><span aria-hidden="true">?</span></button>
    <span class="kit-care-holder"><span #tip class="kit-care-label" role="tooltip" [id]="id">{{ text() }}</span></span>
  `,
  styleUrl: './care.scss',
})
export class CareComponent {
  protected readonly i18n = inject(I18nService);
  readonly text = input.required<string>();
  /** What is explained, for example "Was ist Form?". */
  readonly label = input('');
  protected readonly id = `kit-care-${++careLabels}`;
  protected readonly open = signal(false);
  protected readonly below = signal(false);
  protected readonly shift = signal(0);
  private readonly tip = viewChild.required<ElementRef<HTMLElement>>('tip');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Keeps the label inside the window: sideways by a push, and under the mark where there is no room above it. */
  protected place(): void {
    this.host.classList.add('kit-measured');
    const mark = this.host.getBoundingClientRect(), { offsetWidth: width, offsetHeight: height } = this.tip().nativeElement;
    this.host.classList.remove('kit-measured');
    // In a zoomed menu the boxes come in window pixels, the offsets in those of the page.
    const zoom = this.host.offsetWidth ? mark.width / this.host.offsetWidth : 1, half = (width * zoom) / 2, middle = mark.left + mark.width / 2;
    this.below.set(mark.top < height * zoom + 20);
    this.shift.set((Math.max(0, 8 - (middle - half)) + Math.min(0, innerWidth - 8 - (middle + half))) / (zoom || 1));
  }

  protected escape(event: Event): void {
    if (!this.open()) return;
    event.stopPropagation();
    this.open.set(false);
  }
}

/** Nothing here yet: a drawing, one sentence, and inside one strip of tape that leads somewhere. */
@Component({
  selector: 'app-empty',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'kit-empty' },
  template: `
    <svg [attr.viewBox]="drawing().box" aria-hidden="true"><path class="kit-empty-far" [attr.d]="drawing().far" /><path [attr.d]="drawing().near" /></svg>
    <p>{{ text() }}</p>
    <ng-content />
  `,
  styles: `
    .kit-empty { display: grid; justify-items: center; gap: 10px; padding: 14px; text-align: center; color: var(--on-wall); font: 400 15px/1.5 var(--font-read); }
    .kit-empty > svg { width: 150px; fill: none; stroke: var(--chalk); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
    .kit-empty > svg .kit-empty-far { stroke-width: 1.8; opacity: .6; }
    .kit-empty > p { max-width: 34em; margin: 0; text-wrap: balance; }
  `,
})
export class EmptyComponent {
  readonly text = input.required<string>();
  /** Peg: no shirts, players, offers. Net: no goals, matches, results. */
  readonly picture = input<'peg' | 'net'>('peg');
  protected readonly drawing = computed(() => DRAWINGS[this.picture()]);
}

const DRAWINGS = {
  // A board with three hooks, and a coat hanger that somebody left behind.
  peg: {
    box: '0 0 150 92',
    near: 'M9 17Q74 13 141 18Q142 26 140 33Q76 30 10 34Q7 25 9 17zM32 27Q31 41 39 42Q45 42 44 36M119 27Q118 41 126 42Q132 42 131 36M76 27Q74 38 81 40Q88 42 86 49Q84 54 78 55L45 79Q42 85 49 85Q79 82 109 86Q115 85 110 79L78 55',
    far: 'M17 24Q44 21 66 24M92 23Q113 22 132 25M57 78Q78 75 99 78',
  },
  // A goal with a hole in the net.
  net: {
    box: '0 6 150 104',
    near: 'M16 103Q14 56 17 15Q74 11 134 16Q136 60 133 103M5 104Q74 100 145 105',
    far: 'M17 15L36 30Q75 27 115 31L134 16M36 30Q34 66 36 90L16 103M115 31Q117 63 114 90L133 103M49 30V91M62 29V52M62 78V92M76 28V46M75 82V92M89 29V55M90 75V91M102 30V91M36 42Q53 40 68 42M84 41Q101 41 115 42M36 54Q46 52 57 54M95 54Q104 53 115 54M36 66Q46 65 55 66M97 66Q106 65 115 66M36 78Q50 77 63 79M88 78Q101 77 115 78M62 52Q69 55 76 46M89 55Q97 62 90 75M62 78Q68 75 75 82',
  },
} as const;
