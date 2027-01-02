import { ChangeDetectionStrategy, Component, Directive, ViewEncapsulation, input } from '@angular/core';
import { withSheet } from './press';

/** What a group of things is written on. Paper: news and texts. Card: something to keep. Slate: everything with numbers and tables. */
export type SheetKind = 'paper' | 'card' | 'slate';

@Component({
  selector: 'app-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'kit-sheet', '[attr.data-kind]': 'kind()', '[attr.data-held]': 'held() || null', '[attr.role]': 'label() ? "region" : null', '[attr.aria-label]': 'label() || null' },
  template: '<ng-content />',
  styleUrl: './sheet.scss',
})
export class SheetComponent {
  readonly kind = input<SheetKind>('paper');
  /** What holds it on the wall. */
  readonly held = input<'' | 'pin' | 'tape'>('');
  /** A name for screen readers; only for a part of the page somebody would want to jump to. */
  readonly label = input('');
}

@Component({ selector: 'app-kit-dialog-sheet', template: '', styleUrl: './sheet.scss', encapsulation: ViewEncapsulation.None, changeDetection: ChangeDetectionStrategy.OnPush })
class DialogSheet {}

/**
 * Dresses a native dialog; `[appModal]` still opens it and keeps the focus. Note: questions. Contract: something that is signed.
 * Redcard: something that hurts and cannot be undone. Shoebox: a collection to look through. Place: no paper at all, one walks into another
 * room; it fills the window and an `app-room` goes inside.
 */
@Directive({ selector: 'dialog[appSheet]', host: { class: 'kit-dialog', '[attr.data-kind]': 'appSheet()' } })
export class KitDialog {
  readonly appSheet = input.required<'note' | 'contract' | 'redcard' | 'shoebox' | 'place'>();
  constructor() { withSheet(DialogSheet); }
}
