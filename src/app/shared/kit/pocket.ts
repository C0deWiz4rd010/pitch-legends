import { ChangeDetectionStrategy, Component, DestroyRef, NgZone, ViewEncapsulation, computed, inject, input, output, signal } from '@angular/core';
import { pressed } from './press';

/** For so long a drawn card waits for the second press (ms). */
const WAIT_MS = 4000;

/**
 * The dangerous button: a red card in the breast pocket. The first press only draws it, the second one counts and sends `confirmed`.
 * Left alone it goes back after four seconds, and at once when the focus leaves. Listen to `confirmed`, never to `click`.
 */
@Component({
  selector: 'button[appPocket]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'kit-thing kit-pocket', 'data-kit': 'pocket', '[class.kit-armed]': 'armed()', '(click)': 'press($event)', '(blur)': 'putBack()', '(keydown.escape)': 'escape($event)' },
  template: `<span class="kit-redcard" aria-hidden="true"></span><span class="kit-word" [attr.aria-live]="armed() ? 'assertive' : null">@if (armed()) { {{ armLabel() }} } @else { <ng-content /> }</span>`,
  styleUrl: './pocket.scss',
})
export class KitPocket {
  /** What stands on the drawn card, for example "Wirklich löschen?". */
  readonly armLabel = input.required<string>();
  /** The card stays drawn for as long as this is true, for example while the page explains what will be lost. */
  readonly held = input(false);
  readonly confirmed = output<void>();
  private readonly drawn = signal(false);
  protected readonly armed = computed(() => this.drawn() || this.held());
  private readonly zone = inject(NgZone);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    pressed();
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected press(event: MouseEvent): void {
    if (!this.armed()) {
      this.drawn.set(true);
      // Outside, or the app would count as busy for as long as the card waits.
      this.timer = this.zone.runOutsideAngular(() => setTimeout(() => this.drawn.set(false), WAIT_MS));
      return;
    }
    // The second half of a double click is no second thought.
    if (event.detail > 1) return;
    this.putBack();
    this.confirmed.emit();
  }

  protected putBack(): void {
    clearTimeout(this.timer);
    this.drawn.set(false);
  }

  /** Escape takes the card back first and closes the dialog around it only with the next press. */
  protected escape(event: Event): void {
    if (!this.drawn()) return;
    event.preventDefault();
    event.stopPropagation();
    this.putBack();
  }
}
