import { ChangeDetectionStrategy, Component, DOCUMENT, computed, inject, input } from '@angular/core';
import { KitDesign } from '../../models/visual.model';

/** The second colour of a shirt, on a picture 640 wide and 700 high. */
const PATTERNS: Record<Exclude<KitDesign['pattern'], 'solid'>, string> = {
  halves: 'M320 0H640V700H320Z',
  stripes: 'M140 60H180V700H140ZM220 60H260V700H220ZM300 60H340V700H300ZM380 60H420V700H380ZM460 60H500V700H460Z',
  pinstripes: [160, 200, 240, 280, 320, 360, 400, 440, 480].map((x) => `M${x - 4} 60H${x + 4}V700H${x - 4}Z`).join(''),
  hoops: 'M0 150H640V215H0ZM0 280H640V345H0ZM0 410H640V475H0ZM0 540H640V605H0Z',
  sash: 'M150 130 240 70 520 560V700L480 690Z',
  'chest-band': 'M146 236H496V318H146Z',
  chevron: 'M100 190 320 320 540 190V275L320 405 100 275Z',
};

/** A shirt on its hanger, seen from the back: one picture of plain cloth, dyed in the colours of whoever wears it. */
@Component({
  selector: 'app-mini-kit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'img', '[attr.aria-label]': 'label() || null', '[attr.aria-hidden]': 'label() ? null : true', '[style.width.px]': 'size() || null', '[style.height.px]': 'size() || null', '[style.--cloth]': "picture('jersey')", '[style.--dye]': "picture('jersey-dye')" },
  template: `
    <div>
      <svg viewBox="0 0 640 700" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0H640V700H0Z" [attr.fill]="kit().shirt" />
        @if (pattern(); as shape) { <path [attr.d]="shape" [attr.fill]="kit().secondary" /> }
      </svg>
      <i [style.background]="kit().trim"></i>
      @if (name() || number()) { <span [style.color]="kit().number" aria-hidden="true">@if (name()) { <small [class.long]="name().length > 9">{{ name() }}</small> }<b>{{ number() }}</b></span> }
    </div>
  `,
  styles: [`
    :host { display: grid; place-items: center; flex: 0 0 auto; forced-color-adjust: none; }
    div { position: relative; isolation: isolate; width: 100%; max-height: 100%; aspect-ratio: 640 / 700; margin: auto; background: var(--cloth) 0 0 / 100% 100%; container-type: inline-size; }
    svg, i { position: absolute; inset: 0; width: 100%; height: 100%; mix-blend-mode: multiply; mask: var(--dye) 0 0 / 100% 200%; mask-mode: luminance; }
    i { mask-position: 0 100%; }
    span { position: absolute; left: 24%; top: 19%; width: 52%; display: grid; justify-items: center; }
    small { font: 400 max(13px, 9cqw) / 1 var(--font-sign); white-space: nowrap; }
    .long { font-size: max(13px, 7.2cqw); letter-spacing: -.02em; }
    b { font: 400 40cqw / .96 var(--font-sign); }
  `],
})
export class MiniKitComponent {
  private readonly base = inject(DOCUMENT).baseURI;
  readonly kit = input.required<KitDesign>();
  /** Edge of the square it hangs in; with 0 it is as wide as its place. */
  readonly size = input(52);
  readonly name = input('');
  readonly number = input<string | number>('');
  /** Without one it is only a picture beside words that say the same. */
  readonly label = input('');
  protected readonly pattern = computed(() => { const pattern = this.kit().pattern; return pattern === 'solid' ? '' : PATTERNS[pattern]; });
  protected picture(name: string): string { return `url("${new URL(`assets/menu/${name}.webp`, this.base).href}")`; }
}
