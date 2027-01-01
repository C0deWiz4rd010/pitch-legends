import { Directive, ElementRef, afterNextRender, inject } from '@angular/core';

/** For so long a press still belongs to play (ms): the last goal of a lesson comes while the shoot button is being tapped. */
const SETTLE_MS = 400;

/**
 * Around the buttons of a result that appears in the middle of play. The next step gets the focus, and what was still held or tapped for the
 * match presses nothing here. The controller arrives as clicks and an Escape of `GamepadMenuService`.
 */
@Directive({ selector: '[appResultFocus]', host: { '(keydown)': 'down($event)', '(keyup.space)': 'up($event)' } })
export class ResultFocusDirective {
  private readonly shownAt = performance.now();
  /** Space went down here and not on the pitch: a button reacts when it comes up. */
  private space = false;

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // Before the button or link sees it. A click with the mouse is always meant.
    element.addEventListener('click', (event) => { if (!event.detail && this.early()) { event.preventDefault(); event.stopImmediatePropagation(); } }, true);
    afterNextRender(() => element.querySelector<HTMLElement>('.btn--primary')?.focus({ preventScroll: true }));
  }

  protected down(event: KeyboardEvent): void {
    if (!['Enter', 'NumpadEnter', 'Space', 'Escape'].includes(event.code)) return;
    if (event.repeat || this.early()) event.preventDefault();
    else if (event.code === 'Space') this.space = true;
  }

  protected up(event: Event): void {
    if (!this.space) event.preventDefault();
    this.space = false;
  }

  private early(): boolean {
    return performance.now() - this.shownAt < SETTLE_MS;
  }
}
