import { Directive, effect, input } from '@angular/core';
import { pressed } from './press';

/** The captain's armband: THE next step. One on a screen, one more in an open dialog. */
@Directive({
  selector: 'button[appBand], a[appBand]',
  host: { class: 'kit-thing kit-band', 'data-kit': 'band', '[class.kit-small]': 'appBand() === "small"', '[attr.aria-busy]': 'busy() || null' },
})
export class KitBand {
  readonly appBand = input<'' | 'small'>('');
  /** Something is being worked on: a ball rolls and a press does nothing. */
  readonly busy = input(false);
  constructor() { rolling(pressed(), this.busy); }
}

/** A strip of sports tape: everything that is not the next step. Chosen with `aria-pressed` it is white. */
@Directive({
  selector: 'button[appTape], a[appTape]',
  host: { class: 'kit-thing kit-tape', 'data-kit': 'tape', '[class.kit-small]': 'appTape() === "small"', '[attr.aria-busy]': 'busy() || null' },
})
export class KitTape {
  readonly appTape = input<'' | 'small'>('');
  readonly busy = input(false);
  constructor() { rolling(pressed(), this.busy); }
}

function rolling(element: HTMLElement, busy: () => boolean): void {
  let ball: HTMLElement | undefined;
  effect(() => {
    ball?.remove();
    ball = undefined;
    if (!busy()) return;
    ball = element.ownerDocument.createElement('span');
    ball.className = 'kit-rolling';
    ball.setAttribute('aria-hidden', 'true');
    element.prepend(ball);
  });
}
