import { Injectable, NgZone, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { connectedGamepad } from '../controls/connected-gamepad';
import { LastDeviceService } from './last-device.service';

const FOCUSABLE = 'a[href], summary, button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export type MenuDirection = 'up' | 'down' | 'left' | 'right';
/** For so long after play has stopped a press still belongs to the match (ms): the thumb was on its way to the button before the whistle. */
const SETTLE_MS = 400;
const ARROW: Record<MenuDirection, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
export interface MenuRect { left: number; top: number; right: number; bottom: number }

/**
 * Index of the nearest rectangle in that direction, or -1. Elements in the same row or column win over
 * closer ones that lie off to the side.
 */
export function nearestInDirection(from: MenuRect, candidates: readonly MenuRect[], direction: MenuDirection): number {
  const vertical = direction === 'up' || direction === 'down';
  const sign = direction === 'down' || direction === 'right' ? 1 : -1;
  const low = vertical ? 'top' : 'left', high = vertical ? 'bottom' : 'right';
  const sideLow = vertical ? 'left' : 'top', sideHigh = vertical ? 'right' : 'bottom';
  const centre = (rect: MenuRect, a: 'top' | 'left', b: 'bottom' | 'right') => (rect[a] + rect[b]) / 2;
  let best = -1, bestScore = Infinity;
  candidates.forEach((rect, index) => {
    if (sign * (centre(rect, low, high) - centre(from, low, high)) <= 1) return;
    const gap = Math.max(0, sign > 0 ? rect[low] - from[high] : from[low] - rect[high]);
    // How far the two are apart across the direction of travel; 0 when they overlap.
    const aside = Math.max(0, rect[sideLow] - from[sideHigh], from[sideLow] - rect[sideHigh]);
    // Overlapping both ways means one lies inside the other's row: that is not "further along".
    if (gap === 0 && aside > 0 && Math.min(rect[high], from[high]) - Math.max(rect[low], from[low]) > 4) return;
    // Rows that only touch are no neighbours sideways, however much wider the other one is.
    if (!vertical && Math.min(rect.bottom, from.bottom) - Math.max(rect.top, from.top) <= 1 && sign * (sign > 0 ? rect[low] - from[high] : rect[high] - from[low]) < 0) return;
    const offset = Math.abs(centre(rect, sideLow, sideHigh) - centre(from, sideLow, sideHigh));
    const score = gap + aside * 4 + offset * 0.05;
    if (score < bestScore) { bestScore = score; best = index; }
  });
  return best;
}

/**
 * Controller navigation for menus: D-pad / left stick move focus, left and right adjust a slider or select,
 * A activates, B goes back or closes, LB/RB change the tab. MENU pauses and resumes the live match.
 * Idle unless a gamepad is connected; the live match reads its other buttons itself.
 */
@Injectable({ providedIn: 'root' })
export class GamepadMenuService {
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly lastDevice = inject(LastDeviceService);
  private frame = 0;
  private previous: boolean[] = [];
  private repeatAt = 0;
  private held: MenuDirection | null = null;
  /** The stick still steers the man on the pitch: it has to come to rest before it moves the focus. */
  private fromPlay = false;
  /** Until then the buttons press nothing: what was meant for the match must not leave the page that follows it. */
  private quietUntil = 0;
  /** Somebody who has gone to another page since then knows what he presses. */
  private quietOn = '';
  private playing = false;

  start(): void {
    const view = this.document.defaultView;
    if (!view || typeof navigator === 'undefined' || !navigator.getGamepads) return;
    view.addEventListener('gamepadconnected', () => this.run());
    view.addEventListener('gamepaddisconnected', () => { if (!this.connected()) this.stop(); });
    if (this.connected()) this.run();
  }

  private connected(): boolean {
    return [...(navigator.getGamepads?.() ?? [])].some(Boolean);
  }

  private run(): void {
    if (this.frame) return;
    this.zone.runOutsideAngular(() => {
      const tick = (time: number) => { this.poll(time); this.frame = requestAnimationFrame(tick); };
      this.frame = requestAnimationFrame(tick);
    });
  }

  private stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private poll(time: number): void {
    const pad = connectedGamepad();
    if (!pad) return;
    const pressed = pad.buttons.map(button => button.pressed);
    const edge = (index: number) => pressed[index] && !this.previous[index];
    const direction = stickDirection(pad.axes[0] ?? 0, pad.axes[1] ?? 0, pressed);
    if (!direction) this.fromPlay = false;
    if ((direction && direction !== this.held) || pressed.some((_, index) => edge(index))) this.lastDevice.note('gamepad');
    // Half-time parks the picture behind a normal page.
    const live = !!this.document.querySelector('.match-shell:not(.match-shell--parked) canvas[aria-label="Live football pitch"]');
    const modal = this.modal(), playing = live && !modal, path = this.document.location.pathname;
    if (this.playing && !playing) { this.quietUntil = time + SETTLE_MS; this.quietOn = path; }
    this.playing = playing;
    if (live && edge(9)) this.zone.run(() => this.back());
    else if (live && !modal) {
      this.fromPlay = !!direction;
      if (edge(0)) this.zone.run(() => this.document.querySelector<HTMLElement>('.intro-skip')?.click());
    } else {
      if (direction && !this.fromPlay && (direction !== this.held || time >= this.repeatAt)) {
        this.zone.run(() => this.step(direction));
        this.repeatAt = time + (direction === this.held ? 120 : 300);
      }
      if (time < this.quietUntil && path === this.quietOn) { /* Still the match. */ }
      else if (edge(0)) this.zone.run(() => (this.document.activeElement as HTMLElement | null)?.click());
      else if (edge(1)) this.zone.run(() => this.back());
      else if (edge(4)) this.zone.run(() => this.changeTab(-1));
      else if (edge(5)) this.zone.run(() => this.changeTab(1));
    }
    this.held = direction;
    this.previous = pressed;
  }

  /** The layer that has the focus: a native dialog lies above everything else, and a closed one is no layer at all. */
  private modal(): HTMLElement | null {
    const dialogs = this.document.querySelectorAll<HTMLElement>('dialog[open]');
    return dialogs[dialogs.length - 1] ?? this.document.querySelector<HTMLElement>('[aria-modal="true"]:not(dialog)');
  }

  private step(direction: MenuDirection): void {
    const active = this.document.activeElement as HTMLElement | null;
    // A thing that is held moves itself; the page says so by taking the arrow key.
    if (active?.hasAttribute('data-held') && !active.dispatchEvent(new KeyboardEvent('keydown', { key: ARROW[direction], bubbles: true, cancelable: true }))) return;
    if ((direction === 'left' || direction === 'right') && adjust(active, direction === 'right' ? 1 : -1)) return;
    const scope = this.modal() ?? this.document.body;
    const items = [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(element =>
      element.offsetParent !== null && getComputedStyle(element).visibility !== 'hidden' && !folded(element));
    if (!items.length) return;
    // The frame around the page has the focus after a page change: the way in is its first control.
    const inside = active?.matches(FOCUSABLE) ? undefined : items.find(element => active?.contains(element));
    const go = (element: HTMLElement | undefined) => {
      element?.focus();
      element?.scrollIntoView({ block: 'nearest' });
    };
    if (inside || !active || !scope.contains(active)) go(inside ?? items[0]);
    else {
      const from = active.getBoundingClientRect(), nearest = (list: HTMLElement[]) => list[nearestInDirection(from, list.map(element => element.getBoundingClientRect()), direction)];
      const list = direction === 'up' || direction === 'down' ? scrolling(active) : null;
      let others = items.filter(element => element !== active);
      // What cannot take the focus, whatever the reason, must not hold up the way to the next one.
      while (this.document.activeElement === active) {
        // A list is walked to its end before a button that stands still beside or below it gets its turn.
        const next = (list && nearest(others.filter(element => list.contains(element)))) ?? nearest(others);
        if (!next) return;
        go(next);
        others = others.filter(element => element !== next);
      }
    }
  }

  private changeTab(offset: 1 | -1): void {
    const tabs = [...(this.modal() ?? this.document.body).querySelectorAll<HTMLElement>('[role="tab"]')].filter(tab => tab.offsetParent !== null);
    const list = tabs[0]?.closest('[role="tablist"]');
    const group = tabs.filter(tab => tab.closest('[role="tablist"]') === list);
    if (!group.length) return;
    const index = group.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
    const next = group[(index + offset + group.length) % group.length];
    next.click();
    next.focus();
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private back(): void {
    const modal = this.modal();
    const active = this.document.activeElement;
    const target = modal && !modal.contains(active) ? modal : active ?? this.document.body;
    const escape = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true });
    if (!target.dispatchEvent(escape)) return;
    // A synthetic key does not close a native dialog, so it gets the event the browser would send.
    if (modal instanceof HTMLDialogElement && modal.open) {
      if (modal.dispatchEvent(new Event('cancel', { cancelable: true }))) modal.close();
      // The title is the first page: behind it lies only what was open before the game. A page marked with data-stay holds a match that is not over.
    } else if (!modal && !this.document.querySelector('app-start, [data-stay]')) this.document.defaultView?.history.back();
  }
}

/** Inside a closed fold, and not its heading: laid out nowhere, but still with an offsetParent. */
function folded(element: HTMLElement): boolean {
  for (let fold = element.closest('details:not([open])'); fold; fold = fold.parentElement?.closest('details:not([open])') ?? null) {
    if (element.closest('summary')?.parentElement !== fold) return true;
  }
  return false;
}

/** The part of the page that scrolls with this element in it. */
function scrolling(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node && node !== node.ownerDocument.body; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return null;
}

function stickDirection(x: number, y: number, pressed: readonly boolean[]): MenuDirection | null {
  if (pressed[12]) return 'up';
  if (pressed[13]) return 'down';
  if (pressed[14]) return 'left';
  if (pressed[15]) return 'right';
  if (Math.max(Math.abs(x), Math.abs(y)) <= 0.6) return null;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
}

/** Moves a slider or select one step; false when the element is neither. */
function adjust(element: HTMLElement | null, offset: 1 | -1): boolean {
  if (element instanceof HTMLInputElement && element.type === 'range') {
    if (offset > 0) element.stepUp(); else element.stepDown();
  } else if (element instanceof HTMLSelectElement) {
    const next = Math.max(0, Math.min(element.options.length - 1, element.selectedIndex + offset));
    if (next === element.selectedIndex) return true;
    element.selectedIndex = next;
  } else return false;
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}
