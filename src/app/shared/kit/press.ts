import { ApplicationRef, ComponentRef, ElementRef, EnvironmentInjector, Type, createComponent, inject } from '@angular/core';

/**
 * The element of a part. While it says `aria-disabled` or `aria-busy` a press does nothing, neither for a click handler of the page nor
 * for a link, but it stays in the order of the Tab key and can say why it waits.
 */
export function pressed(): HTMLElement {
  const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  element.addEventListener('click', (event) => {
    if (element.getAttribute('aria-disabled') !== 'true' && element.getAttribute('aria-busy') !== 'true') return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  return element;
}

const sheets = new WeakMap<ApplicationRef, Map<Type<unknown>, ComponentRef<unknown>>>();

/** A directive has no sheet of its own. This puts the one of its part into the page as soon as the first of its kind appears. */
export function withSheet(sheet: Type<unknown>): void {
  const app = inject(ApplicationRef), environmentInjector = inject(EnvironmentInjector);
  let loaded = sheets.get(app);
  if (!loaded) {
    sheets.set(app, loaded = new Map());
    const all = loaded;
    app.onDestroy(() => { all.forEach((one) => one.destroy()); all.clear(); });
  }
  // Made with the injector of the whole app: one of a page would take the sheet away again with its page.
  if (!loaded.has(sheet)) loaded.set(sheet, createComponent(sheet, { environmentInjector: app.injector ?? environmentInjector }));
}
