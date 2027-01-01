/** Below this deflection the aim stick is at rest and the kick follows the movement stick, as on the keyboard. */
export const AIM_STICK_THRESHOLD = 0.35;
const CURL_DEADZONE = 0.15;

export interface AimInput { aimX: number; aimY: number; curl: number; /** The aim stick is in use: it does not pick a team-mate now. */ aiming: boolean }

/**
 * A second stick that is held while a kick is charged aims the kick on its own; the movement stick then bends the ball
 * towards the side it points to (the cross product of the two directions). Without it the kick is aimed by the movement: two keys at once are
 * a diagonal like that of a stick, not a longer one that puts every second shot past the post.
 */
export function aimFromSticks(charging: boolean, aimStickX: number, aimStickY: number, moveX: number, moveY: number): AimInput {
  const length = Math.hypot(aimStickX, aimStickY);
  if (!charging || length < AIM_STICK_THRESHOLD) {
    const reach = Math.max(1, Math.hypot(moveX, moveY));
    return { aimX: moveX / reach, aimY: moveY / reach, curl: 0, aiming: false };
  }
  const aimX = aimStickX / length, aimY = aimStickY / length;
  const bend = aimX * moveY - aimY * moveX;
  return { aimX, aimY, curl: Math.abs(bend) > CURL_DEADZONE ? Math.max(-1, Math.min(1, bend)) : 0, aiming: true };
}

/** How long a direction still counts after the stick or the keys were let go (ms). */
const AIM_MEMORY_MS = 120;

/** One of the two keys of a diagonal has been let go: fingers never leave them at exactly the same time. */
const oneKeyLess = (last: AimInput, aim: AimInput): boolean => !aim.aiming && !last.aiming
  && (aim.aimX === 0) !== (aim.aimY === 0) && last.aimX !== 0 && last.aimY !== 0 && (aim.aimX ? aim.aimX * last.aimX > 0 : aim.aimY * last.aimY > 0);

/** The stick is springing back: it gives less and less of the direction it was held in. */
const easing = (last: AimInput, aim: AimInput): boolean => !aim.aiming && !last.aiming
  && aim.aimX * last.aimX + aim.aimY * last.aimY > 0 && Math.hypot(aim.aimX, aim.aimY) < Math.hypot(last.aimX, last.aimY) * 0.6;

/**
 * Thumbs leave stick and button together, and a kick is struck when the button is let go: without this it would go straight on. The last
 * direction held while charging counts for a moment longer. An aim stick at rest must not hand the kick to the movement stick either.
 */
export class AimMemory {
  private last: AimInput | null = null;
  /** Since when less than `last` is held. */
  private goneAt: number | null = null;

  hold(charging: boolean, aim: AimInput, now: number): AimInput {
    const { last } = this, resting = Math.abs(aim.aimX) + Math.abs(aim.aimY) <= 0.1;
    if (charging && last && (resting || (last.aiming && !aim.aiming) || oneKeyLess(last, aim) || easing(last, aim))) {
      this.goneAt ??= now;
      if (now - this.goneAt <= AIM_MEMORY_MS) return last;
    }
    this.last = charging && !resting ? aim : null;
    this.goneAt = null;
    return aim;
  }

  clear(): void {
    this.last = this.goneAt = null;
  }
}
