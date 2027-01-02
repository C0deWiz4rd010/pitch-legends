import { Impact } from '../../core/football/impact';

/** Metres the picture is pushed by a soft, firm and full hit between bodies. A firm one is about half a percent of the picture. */
const PUSH = [0.03, 0.09, 0.16] as const;
const DECAY = 11, SWING = 26;

interface Point { x: number; z: number }

/** A short nudge of the picture in the direction of a hit: it jumps with it, swings back once and stands. */
export class CameraKick {
  private dirX = 0;
  private dirZ = 0;
  private size = 0;
  private age = 0;

  hit({ step }: Impact, dirX: number, dirZ: number): void {
    const size = PUSH[step - 1];
    // A weaker one does not take the place of one that still swings.
    if (size < Math.abs(this.offset())) return;
    this.dirX = dirX; this.dirZ = dirZ; this.size = size; this.age = 0;
  }

  /** Moves the camera together with the point it looks at: the whole picture jolts and does not turn. */
  apply(position: Point, look: Point, dt: number): void {
    if (!this.size) return;
    const offset = this.offset(), x = this.dirX * offset, z = this.dirZ * offset;
    position.x += x; position.z += z;
    look.x += x; look.z += z;
    this.age += dt;
    if (this.age > 0.5) this.size = 0;
  }

  clear(): void { this.size = 0; }

  private offset(): number { return this.size * Math.exp(-DECAY * this.age) * Math.cos(SWING * this.age); }
}
