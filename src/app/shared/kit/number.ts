import { ChangeDetectionStrategy, Component, Directive, DoCheck, ElementRef, ViewEncapsulation, computed, inject, input, signal } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';
import { KitSnip } from './thing';

/**
 * The turn-over scoreboard around a number: `<app-number><input type="number" appNumber ...></app-number>`, with a snip for less and one
 * for more. From five digits on it is a plain strip, because nobody hangs out that many cards.
 */
@Component({
  selector: 'app-number',
  imports: [KitSnip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'kit-number', '[class.kit-number-long]': 'places() > 4', '[style.--digits]': 'places()' },
  template: `
    <button type="button" appSnip="less" tabindex="-1" [disabled]="field()?.atLow()" [attr.aria-label]="i18n.pick('Weniger', 'Less')" (click)="field()?.step(-1)"></button>
    <span class="kit-number-board"><ng-content /></span>
    <button type="button" appSnip="more" tabindex="-1" [disabled]="field()?.atHigh()" [attr.aria-label]="i18n.pick('Mehr', 'More')" (click)="field()?.step(1)"></button>
  `,
  styleUrl: './number.scss',
})
export class KitNumberBoard {
  protected readonly i18n = inject(I18nService);
  /** Cards on the board. Without it as many as the highest value needs, or three. */
  readonly digits = input<number>();
  readonly field = signal<KitNumber | undefined>(undefined);
  protected readonly places = computed(() => this.digits() ?? this.field()?.longest() ?? 3);
}

@Directive({ selector: 'input[type=number][appNumber]', host: { class: 'kit-number-input', 'data-kit': 'number', inputmode: 'numeric', '(input)': 'look()' } })
export class KitNumber implements DoCheck {
  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  readonly atLow = signal(false);
  readonly atHigh = signal(false);
  readonly longest = signal<number | undefined>(undefined);

  constructor() { inject(KitNumberBoard, { optional: true })?.field.set(this); }

  ngDoCheck(): void { this.look(); }

  protected look(): void {
    const { value, min, max, disabled } = this.element;
    this.atLow.set(disabled || (value !== '' && min !== '' && +value <= +min));
    this.atHigh.set(disabled || (value !== '' && max !== '' && +value >= +max));
    this.longest.set(max === '' ? undefined : max.length);
  }

  /** One step as the arrow keys of the field do it, with the same two events for the page. */
  step(way: 1 | -1): void {
    if (way > 0) this.element.stepUp(); else this.element.stepDown();
    this.element.dispatchEvent(new Event('input', { bubbles: true }));
    this.element.dispatchEvent(new Event('change', { bubbles: true }));
  }
}
