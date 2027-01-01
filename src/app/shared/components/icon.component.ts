import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { ICONS, IconName } from '../icons';
import { FILLED_ICONS, ShapeName, loadShapes, shape } from '../kit/icon-shapes';

/**
 * One icon in the colour of the text around it: filled in the rooms of the kit, as lines on the pages that are still old. Its size is
 * `--icon-size` or simply the `font-size`, the weight of the lines `--icon-stroke`.
 * It is decoration next to a text and hidden from screen readers; give it a `label` where it stands alone.
 */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.aria-hidden]': "label() ? null : 'true'", '[attr.role]': "label() ? 'img' : null", '[attr.aria-label]': 'label() || null', '[class.filled]': 'filled()' },
  template: '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path [attr.d]="path()" /></svg>',
  styles: [`
    :host{display:inline-flex;flex:none;width:var(--icon-size,1.25em);height:var(--icon-size,1.25em)}
    svg{display:block;width:100%;height:100%;fill:none;stroke:currentcolor;stroke-width:var(--icon-stroke,2);stroke-linecap:round;stroke-linejoin:round}
    :host(.filled) svg{fill:currentcolor;stroke:none}
  `],
})
export class IconComponent {
  readonly name = input.required<IconName | ShapeName>();
  readonly label = input('');
  private readonly inRoom = inject(FILLED_ICONS, { optional: true }) ?? false;
  /** Some signs exist only filled. */
  protected readonly filled = computed(() => this.inRoom || !(this.name() in ICONS));
  protected readonly path = computed(() => (this.filled() ? shape(this.name()) : ICONS[this.name() as IconName]));

  constructor() {
    effect(() => { if (this.filled() && !this.path()) void loadShapes(); });
  }
}
