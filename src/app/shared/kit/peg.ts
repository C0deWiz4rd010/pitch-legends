import { ChangeDetectionStrategy, Component, Directive, ViewEncapsulation, input } from '@angular/core';
import { pressed, withSheet } from './press';

@Component({ selector: 'app-kit-row-sheet', template: '', styleUrl: './peg.scss', encapsulation: ViewEncapsulation.None, changeDetection: ChangeDetectionStrategy.OnPush })
class RowSheet {}

/** One row of a list on its peg. Inside: `.kit-hang` what hangs there, `.kit-label` the name on tape, `.kit-facts` the rest. */
@Directive({ selector: 'button[appPeg], a[appPeg]', host: { class: 'kit-thing kit-peg', 'data-kit': 'peg', '[attr.aria-pressed]': 'chosen() ?? null' } })
export class KitPeg {
  readonly chosen = input<boolean>();
  constructor() { pressed(); withSheet(RowSheet); }
}

/** The upper edge of a cardboard file: opens and closes its `details`. */
@Directive({ selector: 'summary[appFold]', host: { class: 'kit-fold', 'data-kit': 'fold' } })
export class KitFold {
  constructor() { withSheet(RowSheet); }
}
