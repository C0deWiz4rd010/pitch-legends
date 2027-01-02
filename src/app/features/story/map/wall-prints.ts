import { Injectable, OnDestroy } from '@angular/core';
import type { Season, SheetScale } from '../../../core/schoolworld/map/sheet';
import type { PrintMode, WallMap } from '../../../core/schoolworld/map/wall';
import { remarksFor, wallMap } from '../../../core/schoolworld/map/wall-maps';
import { schoolWorld } from '../../../core/schoolworld/world';

import type { Plate } from './pen';
import { Lang, printWall } from './print';
import { WallPins, pinsOf } from './slips';

export interface WallOrder {
  word: string; sheet: SheetScale; season: Season; mode: PrintMode; lang: Lang;
  /** Year x 4 + season, from 0: decides which remarks stand at the edge. */
  term: number;
  /** Width of the picture in device pixels. */
  wide: number;
}
export interface PrintAsk extends Omit<WallOrder, 'wide'> { id: number; scale: number; fonts: { family: string; url: string; weight: string }[] }
/** Either the picture, or the map for the page to print itself. Times in milliseconds. */
export interface PrintAnswer { id: number; pins: WallPins; image?: ImageBitmap; map?: WallMap; laid: number; printed?: number }
export interface WallPicture { pins: WallPins; image: ImageBitmap | HTMLCanvasElement; /** Milliseconds for laying out and for printing, and who printed. */ took: { laid: number; printed: number; by: 'worker' | 'page' } }

/** Widths that are printed. A window being dragged must not order a new map for every pixel. */
export const PRINT_WIDTHS: readonly number[] = [1200, 1560, 1920, 2400, 3000, 3600];
export const printWidth = (wide: number): number => PRINT_WIDTHS.find((w) => w >= wide) ?? PRINT_WIDTHS[PRINT_WIDTHS.length - 1];
/** Kept pictures, as pixels: four sheets of the room, or one close up and two of the room. */
const KEEP_PIXELS = 12_000_000;

/** Prints the school wall maps in the background and keeps the last ones. */
@Injectable({ providedIn: 'root' })
export class WallPrints implements OnDestroy {
  private readonly kept = new Map<string, Promise<WallPicture>>();
  private readonly sizes = new Map<string, number>();
  private readonly open = new Map<number, (answer: PrintAnswer | null) => void>();
  private worker: Worker | null = null;
  private broken = false;
  private count = 0;
  /** The painter holds one sheet at a time: on the page they queue up. */
  private queue: Promise<unknown> = Promise.resolve();

  /** Same order, same picture. Do not close the bitmap: it is shared. */
  print(order: WallOrder): Promise<WallPicture> {
    const wide = printWidth(order.wide), key = [order.word, order.sheet, order.season, order.mode, order.lang, order.term, wide].join('|'), known = this.kept.get(key);
    if (known) { this.kept.delete(key); this.kept.set(key, known); return known; }
    const job = this.make({ ...order, wide });
    this.kept.set(key, job); this.sizes.set(key, (wide * wide * 2) / 3);
    job.catch(() => { this.kept.delete(key); this.sizes.delete(key); });
    let sum = [...this.sizes.values()].reduce((a, b) => a + b, 0);
    // Forgotten pictures are left to the collector: the page may still show one.
    for (const old of [...this.kept.keys()]) { if (sum <= KEEP_PIXELS || old === key) continue; sum -= this.sizes.get(old) ?? 0; this.kept.delete(old); this.sizes.delete(old); }
    return job;
  }

  ngOnDestroy(): void { this.worker?.terminate(); this.worker = null; this.fail(); }

  private async make(order: WallOrder): Promise<WallPicture> {
    const scale = order.wide / 3000, answer = await this.ask({ word: order.word, sheet: order.sheet, season: order.season, mode: order.mode, lang: order.lang, term: order.term, scale, id: ++this.count, fonts: fontFiles() });
    if (answer?.image) return { pins: answer.pins, image: answer.image, took: { laid: answer.laid, printed: answer.printed ?? 0, by: 'worker' } };
    const mine = this.queue.then(() => this.printHere(order, scale, answer));
    this.queue = mine.catch(() => undefined);
    return mine;
  }

  private async printHere(order: WallOrder, scale: number, answer: PrintAnswer | null): Promise<WallPicture> {
    const start = performance.now(), map = answer?.map ?? wallMap(schoolWorld(order.word), order.sheet), laid = answer?.laid ?? performance.now() - start;
    await Promise.all(["20px 'Choreo PL'", "20px 'Kabine PL'", "700 20px 'Kabine PL'"].map((font) => document.fonts?.load(font).catch(() => []) ?? []));
    const from = performance.now(), run = printWall({ map, season: order.season, mode: order.mode, scale, lang: order.lang, remarks: remarksFor(map, order.term).map((r) => r && r[order.lang]) }, pagePlate);
    let step = run.next(), since = performance.now();
    while (!step.done) { if (performance.now() - since > 7) { await new Promise((next) => setTimeout(next)); since = performance.now(); } step = run.next(); }
    return { pins: pinsOf(map), image: step.value as HTMLCanvasElement, took: { laid, printed: performance.now() - from, by: 'page' } };
  }

  private ask(ask: PrintAsk): Promise<PrintAnswer | null> {
    if (this.broken || typeof Worker === 'undefined') return Promise.resolve(null);
    if (!this.worker) {
      try { this.worker = new Worker(new URL('./wall-print.worker', import.meta.url), { type: 'module' }); } catch { this.broken = true; return Promise.resolve(null); }
      this.worker.onmessage = ({ data }: MessageEvent<PrintAnswer>) => { this.open.get(data.id)?.(data); this.open.delete(data.id); };
      this.worker.onerror = () => { this.broken = true; this.worker?.terminate(); this.worker = null; this.fail(); };
    }
    return new Promise((resolve) => { this.open.set(ask.id, resolve); this.worker!.postMessage(ask); });
  }
  private fail(): void { for (const done of this.open.values()) done(null); this.open.clear(); }
}

function pagePlate(w: number, h: number): Plate { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true })!; }

/** Where the page has its fonts from, for the worker. */
function fontFiles(): PrintAsk['fonts'] {
  const out: PrintAsk['fonts'] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList; try { rules = sheet.cssRules; } catch { continue; }
    for (const rule of Array.from(rules)) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const family = rule.style.getPropertyValue('font-family').replace(/["']/g, '').trim(), url = /url\(["']?([^"')]+)/.exec(rule.style.getPropertyValue('src'))?.[1];
      if (url && (family === 'Choreo PL' || family === 'Kabine PL')) out.push({ family, url: new URL(url, sheet.href ?? document.baseURI).href, weight: rule.style.getPropertyValue('font-weight') || 'normal' });
    }
  }
  return out;
}
