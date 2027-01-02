import { Injectable, inject, signal } from '@angular/core';
import { DEFAULT_HUD_PREFS, HUD_PREFS_KEY, HudPrefs, sanitizeHudPrefs } from '../hud-prefs';
import { PersistentStore } from '../storage/persistent-store';

/** Match display and accessibility choices of this device. Every mode uses them, with or without a career. */
@Injectable({ providedIn: 'root' })
export class HudPrefsService {
  private readonly store = inject(PersistentStore);
  readonly prefs = signal<HudPrefs>(this.load());

  update(patch: Partial<HudPrefs>): void {
    const next = sanitizeHudPrefs({ ...this.prefs(), ...patch });
    this.prefs.set(next);
    void this.store.set(HUD_PREFS_KEY, JSON.stringify(next));
  }

  /** The display only: who keeps goal, what opens first and the camera have their own places in the settings. */
  reset(): void {
    const { keeperByHand, titleFirst, cameraView, cameraZoom } = this.prefs();
    this.update({ ...DEFAULT_HUD_PREFS, keeperByHand, titleFirst, cameraView, cameraZoom });
  }

  private load(): HudPrefs {
    try {
      return sanitizeHudPrefs(JSON.parse(this.store.get(HUD_PREFS_KEY) ?? 'null'));
    } catch {
      return { ...DEFAULT_HUD_PREFS };
    }
  }
}
