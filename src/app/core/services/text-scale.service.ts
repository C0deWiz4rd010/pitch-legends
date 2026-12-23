import { DOCUMENT, Injectable, inject } from '@angular/core';

const VIEWPORT_UNIT = /\d[dsl]?v(?:h|w|min|max)\b/;

/** Pixel lengths of a media query for a page that is zoomed by `scale`. */
export function scaleMedia(text: string, scale: number): string {
  return text.replace(/(\d*\.?\d+)px/g, (_, value: string) => `${+(Number(value) * scale).toFixed(2)}px`);
}

/** Viewport units grow with CSS zoom although the window does not; this takes the zoom out again. */
export function unscaleViewportUnits(text: string, scale: number): string {
  return text.replace(/(?<![\w.#-])(-?\d*\.?\d+)([dsl]?v(?:h|w|min|max))\b/g, (_, value: string, unit: string) => `${+(Number(value) / scale).toFixed(4)}${unit}`);
}

/**
 * Text size of the menus. Font sizes are fixed pixels, so the whole app is zoomed (see `_accessibility.scss`).
 * CSS zoom leaves media queries and viewport units alone, which would squeeze desktop layouts and push dialogs
 * out of the window. Both are therefore adapted in the loaded stylesheets, so that the pages behave exactly as
 * with the browser's own zoom. The live match is not zoomed and gets the original rules back.
 */
@Injectable({ providedIn: 'root' })
export class TextScaleService {
  private readonly document = inject(DOCUMENT);
  private readonly originals = new WeakMap<CSSRule, Map<string, string>>();
  private scale = 1;
  private applied = 1;
  private watching = false;

  set(scale: number): void {
    this.scale = scale;
    if (scale !== 1) this.watch();
    this.apply();
  }

  private watch(): void {
    if (this.watching || typeof MutationObserver === 'undefined') return;
    this.watching = true;
    // Pages bring their styles along when they are opened.
    new MutationObserver(() => this.apply(true)).observe(this.document.head, { childList: true });
    this.document.head.addEventListener('load', () => this.apply(true), true);
    new MutationObserver(() => this.apply()).observe(this.document.body, { attributes: true, attributeFilter: ['class'] });
  }

  private apply(newSheets = false): void {
    const scale = this.document.body.classList.contains('match-immersive') ? 1 : this.scale;
    if (scale === this.applied && (!newSheets || scale === 1)) return;
    this.applied = scale;
    for (const sheet of Array.from(this.document.styleSheets)) {
      try {
        this.adapt(sheet.cssRules, scale);
      } catch { /* A stylesheet that is still loading or belongs to an extension cannot be read. */ }
    }
  }

  private adapt(rules: CSSRuleList, scale: number): void {
    for (const rule of Array.from(rules)) {
      if ('media' in rule && 'cssRules' in rule) {
        const media = (rule as CSSMediaRule).media;
        this.rewrite(rule, 'media', media.mediaText, (text) => scaleMedia(text, scale), (text) => (media.mediaText = text));
      } else if ('style' in rule) {
        this.adaptStyle(rule, (rule as CSSStyleRule).style, scale);
      }
      if ('cssRules' in rule) this.adapt((rule as CSSGroupingRule).cssRules, scale);
    }
  }

  /** Property by property: writing a whole rule back would lose shorthands that contain variables. */
  private adaptStyle(rule: CSSRule, style: CSSStyleDeclaration, scale: number): void {
    if (!this.originals.has(rule) && !VIEWPORT_UNIT.test(style.cssText)) return;
    for (const name of new Set([...Array.from(style), 'font'])) {
      const value = style.getPropertyValue(name);
      if (value) this.rewrite(rule, name, value, (text) => unscaleViewportUnits(text, scale), (text) => style.setProperty(name, text, style.getPropertyPriority(name)));
    }
  }

  private rewrite(rule: CSSRule, key: string, current: string, change: (text: string) => string, write: (text: string) => void): void {
    const known = this.originals.get(rule);
    const original = known?.get(key) ?? current;
    const next = change(original);
    if (next === current) return;
    this.originals.set(rule, (known ?? new Map<string, string>()).set(key, original));
    write(next);
  }
}
