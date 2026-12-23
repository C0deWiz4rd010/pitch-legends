import { Injectable, inject } from '@angular/core';
import { HudPrefsService } from './hud-prefs.service';

export type HapticKind = 'tap' | 'kick' | 'shot' | 'tackle' | 'save' | 'foul' | 'post' | 'goal';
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
  shot: { phone: [28], duration: 100, strong: 0.45, weak: 0.55, rank: 2 },
  tackle: { phone: [35], duration: 110, strong: 0.5, weak: 0.4, rank: 2 },
  save: { phone: [32], duration: 130, strong: 0.6, weak: 0.35, rank: 3 },
  post: { phone: [25, 30, 25], duration: 160, strong: 0.6, weak: 0.7, rank: 3 },
  foul: { phone: [40, 40, 60], duration: 200, strong: 0.8, weak: 0.5, rank: 4 },
  goal: { phone: [90, 60, 140], duration: 420, strong: 1, weak: 0.8, rank: 5 },
};
const MIN_GAP_MS = 60;
/** A firm hit (two thirds) feels as listed above; a soft one is weaker and shorter, a full one stronger and longer. */
const FIRM = 2 / 3;
const CALM = 0.55;

/** Short vibrations of the phone or the gamepad. Purely decorative, so every failure is swallowed. */
@Injectable({ providedIn: 'root' })
export class HapticsService {
  private readonly hud = inject(HudPrefsService);
  private busyUntil = -Infinity;
  private rank = 0;

  /** `strength` 0 to 1 is the force of the hit; `calm` (reduced motion) leaves one short, soft pulse of everything. */
  pulse(kind: HapticKind, device: HapticDevice = 'touch', strength = FIRM, calm = false): void {
    if (device === 'keyboard' || !this.hud.prefs().vibration || typeof navigator === 'undefined') return;
    const pattern = scaled(PATTERNS[kind], (0.5 + strength * 0.75) * (calm ? CALM : 1), calm);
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
    const pads = (navigator.getGamepads?.() ?? []) as (RumblePad | null)[];
    const pad = pads.find((candidate) => !!candidate?.vibrationActuator?.playEffect) ?? pads.find((candidate) => !!candidate?.hapticActuators?.[0]);
    // Firefox and older browsers know one motor only.
    const effect = pad?.vibrationActuator?.playEffect
      ? pad.vibrationActuator.playEffect('dual-rumble', { duration, strongMagnitude: strong, weakMagnitude: weak })
      : pad?.hapticActuators?.[0]?.pulse?.(Math.max(strong, weak * 0.6), duration);
    void Promise.resolve(effect).catch(() => undefined);
  }
}

interface RumblePad {
  vibrationActuator?: { playEffect?(type: 'dual-rumble', options: { duration: number; strongMagnitude: number; weakMagnitude: number }): Promise<unknown> } | null;
  hapticActuators?: readonly { pulse?(value: number, duration: number): Promise<unknown> }[];
}

function scaled({ phone, duration, strong, weak, rank }: HapticPattern, factor: number, single: boolean): HapticPattern {
  const motor = (value: number) => Math.min(1, Math.round(value * factor * 100) / 100);
  const beats = single ? phone.slice(0, 1) : phone;
  // Only the beats get longer or shorter, the pauses between them keep the rhythm.
  return { phone: beats.map((part, index) => index % 2 ? part : Math.max(5, Math.round(part * factor))), duration: Math.round(duration * factor), strong: motor(strong), weak: motor(weak), rank };
}
