import { DOCUMENT, DestroyRef, Injectable, inject, signal } from '@angular/core';
import type { HumanInputDevice } from '../../data/control-bindings';

/**
 * What the player last had his hands on, in the menus as well as on the pitch: the first sentence of a lesson already names the right
 * buttons. A controller that is merely plugged in decides nothing, and a mouse stands for the keyboard beside it.
 */
@Injectable({ providedIn: 'root' })
export class LastDeviceService {
  private readonly used = signal<HumanInputDevice>('keyboard');
  readonly device = this.used.asReadonly();

  constructor() {
    const view = inject(DOCUMENT).defaultView, listening = new AbortController();
    inject(DestroyRef).onDestroy(() => listening.abort());
    const options = { capture: true, passive: true, signal: listening.signal };
    // The controller sends keys of its own to close a layer.
    view?.addEventListener('keydown', (event) => { if (event.isTrusted) this.note('keyboard'); }, options);
    view?.addEventListener('pointerdown', (event) => this.note(event.pointerType === 'touch' || event.pointerType === 'pen' ? 'touch' : 'keyboard'), options);
  }

  note(device: HumanInputDevice): void {
    this.used.set(device);
  }
}
