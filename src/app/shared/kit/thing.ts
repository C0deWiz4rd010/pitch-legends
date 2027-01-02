import { Directive, input } from '@angular/core';
import { pressed } from './press';

/** Third rank: a word in chalk on the wall. */
@Directive({ selector: 'button[appChalk], a[appChalk]', host: { class: 'kit-thing kit-chalk', 'data-kit': 'chalk' } })
export class KitChalk {
  constructor() { pressed(); }
}

/** One of a few choices side by side; the chosen word gets a chalk swipe. Put them into a `role="group"` with the class `kit-picks`. */
@Directive({ selector: 'button[appPick]', host: { class: 'kit-thing kit-pick', 'data-kit': 'pick', '[attr.aria-pressed]': 'chosen()' } })
export class KitPick {
  readonly chosen = input(false);
  constructor() { pressed(); }
}

/** A snip of tape with a sign instead of a word. It needs an `aria-label`. */
@Directive({ selector: 'button[appSnip]', host: { class: 'kit-snip', 'data-kit': 'snip', '[attr.data-sign]': 'appSnip()' } })
export class KitSnip {
  readonly appSnip = input.required<'less' | 'more' | 'close' | 'back' | 'next'>();
  constructor() { pressed(); }
}

/**
 * The way out: an object the page draws itself, a shirt, a magnet, a card. The kit gives it press, ring and the smallest size.
 * `chosen` is for things that stay chosen; leave it out where a press only opens something.
 */
@Directive({
  selector: 'button[appThing], a[appThing]',
  host: { class: 'kit-thing kit-object', 'data-kit': 'thing', '[class.kit-row]': 'appThing() === "row"', '[class.kit-card]': 'appThing() === "card"', '[attr.aria-pressed]': 'chosen() ?? null', '[class.kit-armed]': 'armed()' },
})
export class KitThing {
  /** Row: a line of a list on a board or on paper, chalk lies over the chosen one. Card: a loose card with something on it. Empty: the page draws it. */
  readonly appThing = input<'' | 'row' | 'card'>('');
  readonly chosen = input<boolean>();
  /** Taken in the hand and waiting for the place where it goes. */
  readonly armed = input(false);
  constructor() { pressed(); }
}
