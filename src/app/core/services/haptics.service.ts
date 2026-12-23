import { Injectable, inject } from '@angular/core';
import { HudPrefsService } from './hud-prefs.service';

export type HapticKind = 'tap' | 'kick' | 'tackle' | 'foul' | 'post' | 'goal';
export type HapticDevice = 'touch' | 'gamepad' | 'keyboard';

interface HapticPattern {
  /** Phone: vibration and pause in turns, ms. */
  phone: number[];
  /** Gamepad: length in ms, heavy and light motor 0 to 1. */
  duration: number;
  strong: number;
  weak: number;
  /** A stronger pulse may interrupt a weaker one, never the other way round. */
  rank: number;
}

const PATTERNS: Record<HapticKind, HapticPattern> = {
  tap: { phone: [10], duration: 25, strong: 0, weak: 0.25, rank: 0 },
  kick: { phone: [18], duration: 60, strong: 0.15, weak: 0.45, rank: 1 },
  tackle: { phone: [35], duration: 110, strong: 0.5, weak: 0.4, rank: 2 },
  post: { phone: [25, 30, 25], duration: 160, strong: 0.6, weak: 0.7, rank: 3 },
  foul: { phone: [40, 40, 60], duration: 200, strong: 0.8, weak: 0.5, rank: 4 },
  goal: { phone: [90, 60, 140], duration: 420, strong: 1, weak: 0.8, rank: 5 },
};
const MIN_GAP_MS = 60;

/** Short vibrations of the phone or the gamepad. Purely decorative, so every failure is swallowed. */
@Injectable({ providedIn: 'root' })
export class HapticsService {
  private readonly hud = inject(HudPrefsService);
  private busyUntil = -Infinity;
  private rank = 0;

  pulse(kind: HapticKind, device: HapticDevice = 'touch'): void {
    if (device === 'keyboard' || !this.hud.prefs().vibration || typeof navigator === 'undefined') return;
    const pattern = PATTERNS[kind];
    const now = performance.now();
    if (now < this.busyUntil && pattern.rank <= this.rank) return;
    const length = device === 'gamepad' ? pattern.duration : pattern.phone.reduce((sum, part) => sum + part, 0);
    this.busyUntil = now + Math.max(MIN_GAP_MS, length);
    this.rank = pattern.rank;
    try {
      if (device === 'touch') navigator.vibrate?.(pattern.phone);
      else this.rumble(pattern);
    } catch {
      // Blocked by the browser or a permissions policy.
    }
  }

  private rumble({ duration, strong, weak }: HapticPattern): void {
    const pad = navigator.getGamepads?.().find((candidate) => !!candidate?.vibrationActuator);
    const effect = pad?.vibrationActuator?.playEffect?.('dual-rumble', {
      duration, strongMagnitude: strong, weakMagnitude: weak,
    });
    void Promise.resolve(effect).catch(() => undefined);
  }
}
