import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, input, output, viewChild } from '@angular/core';
import { KitTape } from '../kit/band';
import { KitPocket } from '../kit/pocket';
import { KitDialog } from '../kit/sheet';
import { KitChalk } from '../kit/thing';

/** Modal confirmation built on the native dialog: focus is trapped and Escape cancels. What hurts is a red card, the rest a note. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [KitChalk, KitDialog, KitPocket, KitTape],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="confirm" [appSheet]="danger() ? 'redcard' : 'note'" aria-labelledby="confirm-title" (cancel)="onCancel($event)" (close)="closedByBrowser()">
      <h2 id="confirm-title">{{ title() }}</h2>
      <p>{{ message() }}</p>
      <div class="kit-actions">
        <button type="button" appChalk [attr.autofocus]="danger() ? '' : null" (click)="cancelled.emit()"><span>{{ cancelLabel() }}</span></button>
        <!-- The question is the first press, so the card is drawn from the start; but nobody shall give up a match by pressing twice. -->
        @if (danger()) { <button type="button" appPocket [armLabel]="confirmLabel()" [held]="true" (confirmed)="confirmed.emit()"></button> }
        @else { <button type="button" appTape (click)="confirmed.emit()" autofocus><span>{{ confirmLabel() }}</span></button> }
      </div>
    </dialog>
  `,
  styles: '.confirm p { font-size: 16px; }',
})
export class ConfirmDialogComponent {
  readonly open = input(false);
  readonly title = input('');
  readonly message = input('');
  readonly confirmLabel = input('OK');
  readonly cancelLabel = input('Abbrechen');
  readonly danger = input(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    // After rendering: opened any sooner, the focus would land on a button that is being replaced.
    afterRenderEffect(() => {
      const element = this.dialog().nativeElement;
      if (this.open() && !element.open) element.showModal?.();
      else if (!this.open() && element.open) element.close();
    });
  }

  protected onCancel(event: Event): void {
    event.preventDefault();
    this.cancelled.emit();
  }

  protected closedByBrowser(): void {
    if (this.open()) this.cancelled.emit();
  }
}
