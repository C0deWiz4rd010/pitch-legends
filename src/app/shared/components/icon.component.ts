import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ICONS, IconName } from '../icons';

/**
 * One icon as lines in the colour of the text around it. Its size is `--icon-size` or simply the `font-size`, its weight `--icon-stroke`.
 * It is decoration next to a text and hidden from screen readers; give it a `label` where it stands alone.
 */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.aria-hidden]': "label() ? null : 'true'", '[attr.role]': "label() ? 'img' : null", '[attr.aria-label]': 'label() || null' },
  template: '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path [attr.d]="path()" /></svg>',
  styles: [`
    :host{display:inline-flex;flex:none;width:var(--icon-size,1.25em);height:var(--icon-size,1.25em)}
    svg{display:block;width:100%;height:100%;fill:none;stroke:currentcolor;stroke-width:var(--icon-stroke,2);stroke-linecap:round;stroke-linejoin:round}
  `],
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly label = input('');
  protected readonly path = computed(() => ICONS[this.name()]);
}
