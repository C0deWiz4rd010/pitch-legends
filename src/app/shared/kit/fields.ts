import { ChangeDetectionStrategy, Component, Directive, ViewEncapsulation, inject, input } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';
import { EnamelService } from './enamel';
import { turn } from './list';
import { pressed, withSheet } from './press';

@Component({ selector: 'app-kit-field-sheet', template: '', styleUrl: './fields.scss', encapsulation: ViewEncapsulation.None, changeDetection: ChangeDetectionStrategy.OnPush })
class FieldSheet {}

/** A name strip sewn on a shirt: one line of text, or several. A mistake is said with `aria-invalid` and a `.kit-fault` below. */
@Directive({ selector: 'input[appStrip], textarea[appStrip]', host: { class: 'kit-strip', 'data-kit': 'strip' } })
export class KitStrip {
  constructor() { withSheet(FieldSheet); }
}

/** A square in chalk with a tick. The `label` around it gets its height for the thumb by itself. */
@Directive({ selector: 'input[type=checkbox][appTick]', host: { class: 'kit-tick', 'data-kit': 'tick' } })
export class KitTick {
  constructor() { withSheet(FieldSheet); }
}

/**
 * A plate that is turned round: on or off. On a checkbox the state is its own; on a button it is `chosen`, and the text of the button
 * stands beside the plate. The words on the plate are drawn and not read out, the state is.
 */
@Directive({
  selector: 'button[appSwitch], input[type=checkbox][appSwitch]',
  host: { class: 'kit-switch', 'data-kit': 'switch', '[attr.aria-pressed]': 'chosen() ?? null', '[attr.data-on]': 'on() || i18n.pick("An", "On")', '[attr.data-off]': 'off() || i18n.pick("Aus", "Off")' },
})
export class KitSwitch {
  protected readonly i18n = inject(I18nService);
  readonly chosen = input<boolean>();
  /** Short words on the two sides of the plate, if "An" and "Aus" do not fit. */
  readonly on = input('');
  readonly off = input('');
  constructor() {
    withSheet(FieldSheet);
    inject(EnamelService);
    const element = pressed();
    element.addEventListener(element instanceof HTMLInputElement ? 'change' : 'click', () => turn(element));
  }
}

/** A patch of cloth in the chosen colour; a press opens the colour box of the system. */
@Directive({ selector: 'input[type=color][appPatch]', host: { class: 'kit-patch', 'data-kit': 'patch' } })
export class KitPatch {
  constructor() { withSheet(FieldSheet); }
}
