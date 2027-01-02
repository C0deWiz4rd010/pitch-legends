import { ChangeDetectionStrategy, Component, DOCUMENT, ViewEncapsulation, computed, inject, input, linkedSignal } from '@angular/core';
import { FILLED_ICONS } from './icon-shapes';

export type Place = 'office' | 'locker' | 'pegs' | 'tactics' | 'cafe' | 'shed' | 'desk' | 'booth' | 'workshop' | 'fence' | 'trophies' | 'trophies-far'
  | 'cage' | 'pitch' | 'pitch-evening' | 'tailor' | 'boots' | 'boiler';
/**
 * Every picture lies as `<place>.webp` in `public/assets/menu/rooms/`: `-upright` is for phones held upright, `-flat` for phones held sideways,
 * `-foot` is what stands at the end of the page, and with `-club` behind it each has the share that wears the club colour.
 */
interface Layers { club?: true; upright?: true; flat?: true; foot?: true }
const WHOLE: Layers = { club: true, upright: true, flat: true, foot: true };
const LAYERS: Record<Place, Layers> = {
  office: { upright: true }, locker: { club: true }, pegs: WHOLE, tactics: WHOLE, cafe: WHOLE, shed: WHOLE, desk: WHOLE, booth: WHOLE, workshop: WHOLE, fence: WHOLE,
  trophies: WHOLE, 'trophies-far': WHOLE, cage: WHOLE, pitch: WHOLE, 'pitch-evening': WHOLE, tailor: WHOLE, boots: WHOLE, boiler: WHOLE,
};
/** Painted in daylight: writing is dark there whether the page thinks of it or not. */
const BRIGHT: readonly (Place | undefined)[] = ['fence'];
/** In em, because the text size rewrites the px queries of the sheet but not the ones of a picture; room.scss asks the same. */
const UPRIGHT = '(max-aspect-ratio: 3/4)', FLAT = '(max-height: 31em) and (min-aspect-ratio: 8/5)';

/**
 * The wall a converted page stands on. It fills the frame and stays where it is while the page scrolls. Offline without its picture it is
 * a painted wall, so a page may never need the picture to be understood.
 */
@Component({
  selector: 'app-room',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  providers: [{ provide: FILLED_ICONS, useValue: true }],
  host: { class: 'kit-room', '[class.kit-footed]': 'footed()', '[class.kit-bright]': 'lit()', '[attr.data-room]': 'place() ?? "wall"' },
  template: `
    <div class="kit-room-stage" aria-hidden="true">
      @if (place(); as name) {
        <picture>
          @if (layers[name].upright) { <source [media]="upright" [attr.srcset]="url(name + '-upright')" /> }
          @if (layers[name].flat) { <source [media]="flat" [attr.srcset]="url(name + '-flat')" /> }
          <img [src]="url(name)" alt="" decoding="async" [class.kit-there]="there()" (load)="there.set(true)" />
        </picture>
        @if (club() && layers[name].club) {
          <i [class.kit-there]="there()" [style.--mask]="mask('')" [style.--mask-upright]="layers[name].upright ? mask('-upright') : null" [style.--mask-flat]="layers[name].flat ? mask('-flat') : null"></i>
        }
      }
      @if (calm()) { <b></b> }
    </div>
    <ng-content />
    @if (footed()) {
      <div class="kit-room-foot" aria-hidden="true">
        <img [src]="url(place() + '-foot')" alt="" decoding="async" />
        @if (club()) { <i [style.--mask]="mask('-foot')"></i> }
      </div>
    }
  `,
  styleUrl: './room.scss',
})
export class RoomComponent {
  private readonly base = inject(DOCUMENT).baseURI;
  protected readonly layers = LAYERS;
  protected readonly upright = UPRIGHT;
  protected readonly flat = FLAT;
  /** Without a place there is only the painted wall. */
  readonly place = input<Place>();
  /** What belongs to the club in the picture gets its colour. */
  readonly club = input(true);
  /** Quietens the middle of the picture, for pages full of tables. */
  readonly calm = input(false);
  /** A bright wall with dark writing. */
  readonly bright = input(false);
  /** The furniture at the end of the page. The room keeps its height free, so nothing is ever written across it. */
  readonly foot = input(true);
  protected readonly lit = computed(() => this.bright() || BRIGHT.includes(this.place()));
  protected readonly footed = computed(() => this.foot() && !!this.place() && !!LAYERS[this.place()!].foot);
  protected readonly there = linkedSignal({ source: this.place, computation: () => false });
  /** Not in the style sheet: there it would be fetched ahead with everything else. */
  protected url(name: string): string {
    return new URL(`assets/menu/rooms/${name}.webp`, this.base).href;
  }

  /** The share of the club in one of the pictures of this place. */
  protected mask(shape: string): string {
    return `url("${this.url(`${this.place()}${shape}-club`)}")`;
  }
}
