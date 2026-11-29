import { len2 } from './match-types';
/** Rotate an orientation through its shortest arc, including an exact half turn. */
export function turnTowards(facingX: number, facingY: number, targetX: number, targetY: number, maxRadians: number): { x: number; y: number } {
  const facing = { facingX, facingY };
  turnFacing(facing, targetX, targetY, maxRadians);
  return { x: facing.facingX, y: facing.facingY };
}

/** In-place form of `turnTowards` for the per-tick movement of every player. */
export function turnFacing(actor: { facingX: number; facingY: number }, targetX: number, targetY: number, maxRadians: number, follow = 1): void {
  const facingX = actor.facingX;
  const facingY = actor.facingY;
  // Works on unit vectors: one atan2 for the signed angle, trigonometry only when the turn is limited.
  const facingLength = len2(facingX, facingY);
  const targetLength = len2(targetX, targetY);
  const cx = facingLength > 0 ? facingX / facingLength : 1;
  const cy = facingLength > 0 ? facingY / facingLength : 0;
  const ux = targetLength > 0 ? targetX / targetLength : 1;
  const uy = targetLength > 0 ? targetY / targetLength : 0;
  const cross = cx * uy - cy * ux;
  const dot = cx * ux + cy * uy;
  // An exact half turn goes counter-clockwise, as before.
  const delta = cross === 0 && dot < 0 ? Math.PI : Math.atan2(cross, dot);
  const remaining = Math.abs(delta);
  if (remaining <= maxRadians && (follow === 1 || remaining < 0.02)) {
    actor.facingX = ux;
    actor.facingY = uy;
    return;
  }
  const step = Math.sign(delta) * Math.min(maxRadians, remaining * follow);
  const cos = Math.cos(step);
  const sin = Math.sin(step);
  actor.facingX = cx * cos - cy * sin;
  actor.facingY = cx * sin + cy * cos;
}

function playerBrakeRate(speed: number, braking: number): number {
  return Math.min(braking * (1 + 0.25 * Math.min(speed / 7, 1)), braking * 0.48 + speed * 15);
}

/**
 * Direct steering has separate budgets for building speed and shedding lateral momentum.
 * It uses only the current tick state so a checkpoint can resume in the middle of a turn.
 */
export function steerPlayerVelocity(
  actor: { vx: number; vy: number }, nx: number, ny: number, targetSpeed: number,
  acceleration: number, braking: number, sprint: boolean, carrying: boolean, dt: number,
): void {
  const speed = len2(actor.vx, actor.vy);
  if (targetSpeed === 0) {
    const keep = speed > 0 ? Math.max(0, 1 - playerBrakeRate(speed, braking) * dt / speed) : 0;
    actor.vx *= keep;
    actor.vy *= keep;
    return;
  }

  const along = actor.vx * nx + actor.vy * ny;
  const across = actor.vy * nx - actor.vx * ny;
  const misalignment = speed > 0.01 ? 1 - Math.min(1, along / speed) : 0;
  const momentum = Math.min(1, speed / Math.max(3, targetSpeed));
  const turnCost = (sprint ? 0.29 : 0.22) + (carrying ? 0.07 : 0);
  const requested = targetSpeed * (1 - turnCost * misalignment * momentum);

  // A hard reverse first plants the foot and loses the old forward momentum.
  let nextAlong: number;
  if (along < 0) nextAlong = Math.min(0, along + playerBrakeRate(-along, braking) * dt);
  else if (along > requested) nextAlong = Math.max(requested, along - playerBrakeRate(along - requested, braking) * dt);
  else {
    const gap = requested - along;
    const launch = 1.34 - 0.32 * Math.min(1, along / Math.max(1, requested));
    const rate = Math.min(acceleration * launch, acceleration * 0.38 + gap * 13);
    nextAlong = Math.min(requested, along + rate * dt);
  }

  const lateralRate = braking * (sprint ? 0.95 : 1.10) * (carrying ? 0.90 : 1);
  const lateral = Math.abs(across);
  const nextAcross = Math.sign(across) * Math.max(0, lateral - Math.min(lateralRate, lateralRate * 0.48 + lateral * 15) * dt);
  // Redirecting speed on two axes must never create extra pace.
  const limit = Math.max(speed, targetSpeed);
  const nextSpeed = len2(nextAlong, nextAcross);
  const scale = nextSpeed > limit ? limit / nextSpeed : 1;
  actor.vx = (nx * nextAlong - ny * nextAcross) * scale;
  actor.vy = (ny * nextAlong + nx * nextAcross) * scale;
}

/** A vector acceleration budget avoids faster acceleration along diagonals. */
export function accelerateTowards(vx: number, vy: number, targetVx: number, targetVy: number, change: number): { x: number; y: number } {
  const dx = targetVx - vx;
  const dy = targetVy - vy;
  const length = len2(dx, dy);
  const scale = length > change ? change / length : 1;
  return { x: vx + dx * scale, y: vy + dy * scale };
}
