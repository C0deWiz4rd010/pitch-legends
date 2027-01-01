import { DestroyRef, Directive, ElementRef, HostAttributeToken, afterNextRender, computed, contentChildren, forwardRef, inject, input } from '@angular/core';
import { EnamelService } from './enamel';
import { pressed } from './press';

/**
 * An enamel plate. On a rail with `role="tablist"` it is a tab: give it `role="tab"` and `selected`. As a link it hangs in front as long as
 * it says `aria-current`, for example through `ariaCurrentWhenActive` of `routerLinkActive`.
 */
@Directive({
  selector: 'button[appPlate], a[appPlate]',
  host: { class: 'kit-thing kit-plate', 'data-kit': 'plate', '[attr.aria-selected]': 'tab ? selected() : null', '[attr.tabindex]': 'reach()' },
})
export class KitPlate {
  readonly selected = input(false);
  protected readonly tab = inject(new HostAttributeToken('role'), { optional: true }) === 'tab';
  private readonly rail = inject(forwardRef(() => KitRail), { optional: true });
  /** Tab walks past the rail in one step, the arrow keys go from plate to plate. */
  protected readonly reach = computed(() => (this.tab && this.rail ? (this.rail.front() === this ? 0 : -1) : null));
  constructor() { pressed(); inject(EnamelService); }
}

/** The pipe the plates hang on. It scrolls sideways where it is too long, keeps the chosen plate in view and knows the arrow keys. */
@Directive({ selector: '[appRail]', host: { class: 'kit-rail', 'data-kit': 'rail', '(keydown)': 'walk($event)', '(scroll)': 'look()' } })
export class KitRail {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly plates = contentChildren(KitPlate, { descendants: true });
  readonly front = computed(() => this.plates().find((plate) => plate.selected()) ?? this.plates()[0]);

  constructor() {
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      const changed = new MutationObserver(() => this.centre());
      changed.observe(this.element, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected', 'aria-current'] });
      destroyed.onDestroy(() => changed.disconnect());
      if (typeof ResizeObserver !== 'undefined') {
        const resized = new ResizeObserver(() => this.centre());
        resized.observe(this.element);
        destroyed.onDestroy(() => resized.disconnect());
      }
      this.centre();
    });
  }

  protected walk(event: KeyboardEvent): void {
    const tabs = [...this.element.querySelectorAll<HTMLElement>('[role="tab"]:not(:disabled, [aria-disabled="true"])')];
    const at = tabs.indexOf((event.target as HTMLElement).closest<HTMLElement>('[role="tab"]')!);
    if (at < 0) return;
    const to = ({ ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 } as Record<string, number>)[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    next.focus({ preventScroll: true });
    next.click();
  }

  /** Moves only the rail: `scrollIntoView` would also push the page. */
  private centre(): void {
    const chosen = this.element.querySelector<HTMLElement>('[aria-selected="true"], [aria-current]');
    if (chosen) this.element.scrollLeft = chosen.offsetLeft - (this.element.clientWidth - chosen.offsetWidth) / 2;
    this.look();
  }

  protected look(): void {
    const { element } = this, last = element.lastElementChild as HTMLElement | null, length = last ? last.offsetLeft + last.offsetWidth + 10 : 0;
    element.style.setProperty('--rail-length', `${length}px`);
    element.classList.toggle('kit-more-left', element.scrollLeft > 4);
    element.classList.toggle('kit-more-right', element.scrollLeft + element.clientWidth < length - 4);
  }
}
