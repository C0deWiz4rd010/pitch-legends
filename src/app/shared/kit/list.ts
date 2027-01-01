import { ChangeDetectionStrategy, Component, Directive, ViewEncapsulation } from '@angular/core';
import { pressed, withSheet } from './press';

@Component({ selector: 'app-kit-list-sheet', template: '', styleUrl: './list.scss', encapsulation: ViewEncapsulation.None, changeDetection: ChangeDetectionStrategy.OnPush })
class ListSheet {}

/**
 * A list: the chosen card stands on a shelf, the others look out behind it. The native `select` wears the card itself and keeps text, label
 * and keys. It has to lie in `<span class="kit-list">`, which draws shelf and back cards.
 */
@Directive({ selector: 'select[appList]', host: { class: 'kit-list-card', 'data-kit': 'list' } })
export class KitList {
  constructor() {
    withSheet(ListSheet);
    const element = pressed();
    element.addEventListener('change', () => turn(element));
  }
}

/** Lets a part show that it has just changed; the class starts a short animation in its sheet. */
export function turn(element: HTMLElement): void {
  element.classList.remove('kit-turned');
  void element.offsetWidth; // Without a new layout the same animation would not start again.
  element.classList.add('kit-turned');
}
