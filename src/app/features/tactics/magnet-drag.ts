import { DestroyRef, Directive, ElementRef, NgZone, inject, output } from '@angular/core';
import type { Held } from './shape';

/** Where something was let go: on a place, on the bench, or somewhere on the pitch (as shares of it, seen from the upper left corner). */
export interface Drop { held: Held; slot?: string; bench: boolean; at?: { left: number; top: number } }

const SLACK = { mouse: 5, touch: 9 };

/**
 * Magnets that are pushed with mouse, pen or finger. Inside it, `data-slot` is a place, `data-player` a man on the bench, `data-pitch` the
 * pitch and `data-bench` the bench. A list keeps its scrolling through `touch-action`: what the browser takes for scrolling never gets here.
 */
@Directive({ selector: '[appMagnets]', host: { '(dragstart)': '$event.preventDefault()' } })
export class MagnetDrag {
  /** Something has left its place, or nothing is in the hand any more. */
  readonly lifted = output<Held | null>();
  readonly dropped = output<Drop>();
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private source: HTMLElement | null = null;
  private ghost: HTMLElement | null = null;
  private pointer = -1;
  private start = { x: 0, y: 0 };
  private grip = { x: 0, y: 0 };
  private held: Held | null = null;

  constructor() {
    const off = new AbortController(), on = (name: string, listen: (event: PointerEvent) => void) => this.root.addEventListener(name, listen as EventListener, { signal: off.signal });
    this.zone.runOutsideAngular(() => {
      on('pointerdown', (event) => this.down(event));
      on('pointermove', (event) => this.move(event));
      on('pointerup', (event) => { if (event.pointerId === this.pointer) this.end(event); });
      on('pointercancel', (event) => { if (event.pointerId === this.pointer) this.end(null); });
      this.root.addEventListener('keydown', (event) => { if (event.key === 'Escape' && this.ghost) { event.preventDefault(); event.stopPropagation(); this.end(null); } }, { signal: off.signal, capture: true });
    });
    inject(DestroyRef).onDestroy(() => { off.abort(); this.ghost?.remove(); });
  }

  private down(event: PointerEvent): void {
    if (this.pointer >= 0 || event.button !== 0) return;
    const source = (event.target as Element).closest<HTMLElement>('[data-slot], [data-player]');
    if (!source || source.dataset['empty'] !== undefined) return;
    this.source = source; this.pointer = event.pointerId; this.start = { x: event.clientX, y: event.clientY };
  }

  private move(event: PointerEvent): void {
    if (event.pointerId !== this.pointer || !this.source) return;
    if (!this.ghost) {
      if (Math.hypot(event.clientX - this.start.x, event.clientY - this.start.y) < (event.pointerType === 'mouse' ? SLACK.mouse : SLACK.touch)) return;
      this.lift(event);
    }
    this.follow(event);
  }

  private lift(event: PointerEvent): void {
    const source = this.source!, { slot, player } = source.dataset, box = source.getBoundingClientRect(), zoom = this.zoom();
    this.held = slot ? { slot } : { player: player! };
    const ghost = this.ghost = source.cloneNode(true) as HTMLElement;
    for (const name of ['id', 'data-slot', 'data-player']) ghost.removeAttribute(name);
    ghost.setAttribute('aria-hidden', 'true'); ghost.setAttribute('tabindex', '-1'); ghost.dataset['ghost'] = '';
    Object.assign(ghost.style, { left: '0', top: '0', right: 'auto', bottom: 'auto', margin: '0', width: `${box.width / zoom}px`, height: `${box.height / zoom}px` });
    this.grip = { x: this.start.x - box.left, y: this.start.y - box.top };
    source.dataset['lifted'] = '';
    this.root.append(ghost);
    this.root.setPointerCapture(event.pointerId);
    this.zone.run(() => this.lifted.emit(this.held));
  }

  private follow(event: PointerEvent): void {
    const box = this.root.getBoundingClientRect(), zoom = this.zoom();
    this.ghost!.style.translate = `${(event.clientX - this.grip.x - box.left) / zoom}px ${(event.clientY - this.grip.y - box.top) / zoom}px`;
    const over = this.find(event)?.place;
    for (const place of this.root.querySelectorAll<HTMLElement>('[data-over]')) if (place !== over) delete place.dataset['over'];
    if (over) over.dataset['over'] = '';
  }

  private end(event: PointerEvent | null): void {
    const { held, ghost, source } = this;
    this.pointer = -1; this.source = this.ghost = this.held = null;
    if (!ghost || !held) return;
    const found = event ? this.find(event) : null, pitch = this.root.querySelector<HTMLElement>('[data-pitch]')?.getBoundingClientRect();
    ghost.remove();
    delete source?.dataset['lifted'];
    for (const place of this.root.querySelectorAll<HTMLElement>('[data-over]')) delete place.dataset['over'];
    // The press that ends a push is not a press on what lies underneath.
    const swallow = (click: Event) => { click.stopPropagation(); click.preventDefault(); };
    this.root.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => this.root.removeEventListener('click', swallow, { capture: true }));
    this.zone.run(() => {
      this.lifted.emit(null);
      if (!event) return;
      const middle = this.middle(event, ghost);
      const inside = pitch && middle.x > pitch.left && middle.x < pitch.right && middle.y > pitch.top && middle.y < pitch.bottom;
      this.dropped.emit({ held, slot: found?.place.dataset['slot'], bench: !!found?.bench, at: inside ? { left: (middle.x - pitch.left) / pitch.width, top: (middle.y - pitch.top) / pitch.height } : undefined });
    });
  }

  /** The place under the finger, or the nearest one it is almost on. */
  private find(event: PointerEvent): { place: HTMLElement; bench: boolean } | null {
    const under = document.elementsFromPoint(event.clientX, event.clientY).find((element) => this.root.contains(element) && !element.closest('[data-ghost]'));
    const exact = under?.closest<HTMLElement>('[data-slot]');
    if (exact && exact !== this.source) return { place: exact, bench: false };
    const bench = under?.closest<HTMLElement>('[data-bench]');
    if (bench) return { place: bench, bench: true };
    let best: HTMLElement | null = null, least = Infinity;
    for (const place of this.root.querySelectorAll<HTMLElement>('[data-slot]')) {
      if (place === this.source) continue;
      const box = place.getBoundingClientRect(), far = Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2);
      if (far < least && far < box.width * 0.62) { least = far; best = place; }
    }
    return best && { place: best, bench: false };
  }

  /** Where the disc is, not where the finger holds it. */
  private middle(event: PointerEvent, ghost: HTMLElement): { x: number; y: number } {
    const zoom = this.zoom();
    return { x: event.clientX - this.grip.x + (parseFloat(ghost.style.width) * zoom) / 2, y: event.clientY - this.grip.y + (parseFloat(ghost.style.height) * zoom) / 2 };
  }

  private zoom(): number { return this.root.offsetWidth ? this.root.getBoundingClientRect().width / this.root.offsetWidth : 1; }
}
