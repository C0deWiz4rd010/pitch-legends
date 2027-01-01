import { ChangeDetectionStrategy, Component, DOCUMENT, ViewEncapsulation, computed, inject, input, linkedSignal } from '@angular/core';
import { FILLED_ICONS } from './icon-shapes';

/** Every picture lies as `<place>.webp`, its club layer as `<place>-club.webp`, in `public/assets/menu/rooms/`. */
export type Place = 'office' | 'locker';

/**
 * The wall a converted page stands on. It fills the frame and stays where it is while the page scrolls. Offline without its picture it is
 * a painted wall, so a page may never need the picture to be understood.
 */
@Component({
  selector: 'app-room',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  providers: [{ provide: FILLED_ICONS, useValue: true }],
  host: { class: 'kit-room', '[class.kit-bright]': 'bright()', '[attr.data-room]': 'place() ?? "wall"' },
  template: `
    <div class="kit-room-stage" aria-hidden="true">
      @if (place(); as name) {
        <img [src]="url(name)" alt="" decoding="async" [class.kit-there]="there()" (load)="there.set(true)" />
        @if (club()) { <i [class.kit-there]="there()" [style.mask-image]="mask()"></i> }
      }
      @if (calm()) { <b></b> }
    </div>
    <ng-content />
  `,
  styleUrl: './room.scss',
})
export class RoomComponent {
  private readonly base = inject(DOCUMENT).baseURI;
  /** Without a place there is only the painted wall. */
  readonly place = input<Place>();
  /** What belongs to the club in the picture gets its colour. */
  readonly club = input(true);
  /** Quietens the middle of the picture, for pages full of tables. */
  readonly calm = input(false);
  /** A bright wall with dark writing. */
  readonly bright = input(false);
  protected readonly there = linkedSignal({ source: this.place, computation: () => false });
  protected readonly mask = computed(() => `url("${this.url(`${this.place()}-club`)}")`);

  /** Not in the style sheet: there it would be fetched ahead with everything else. */
  protected url(name: string): string {
    return new URL(`assets/menu/rooms/${name}.webp`, this.base).href;
  }
}
