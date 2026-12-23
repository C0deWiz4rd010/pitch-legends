import * as THREE from 'three';
import type { PlayerRuntimeSnapshot } from '../../../models/match.model';
import type { ProceduralFootballer } from '../three-player.factory';
import { Emotion, emotionTime } from './clips-emotion';
import { SEATED, STANDS_ALONE } from './clips-touchline';
import { mirrored, playEmotion } from './emotion-pose';
import { poseFootballer } from './pose-footballer';
import { hypot } from './pose-math';

/** Seconds from one thing he does to the next. */
const FADE = 0.38;
/** Below this speed he stands (m/s). */
const STANDING = 0.12;
/** The front of the dugout: a bib is put on and taken off there, in so many seconds. */
const BIB_FROM = -37.2, BIB_SECONDS = 0.6;
const REST: PlayerRuntimeSnapshot = {
  id: 'touchline', side: 'home', x: 0, y: 0, homeX: 0, homeY: 0, vx: 0, vy: 0, facingX: 0, facingY: 1, fitness: 100, active: true,
  card: 'none', action: 'idle', actionStartedTick: 0, decisionCooldown: 0, skillCooldown: 0, tackleCooldown: 0, intentX: 0, intentY: 0, animationDistance: 0,
};

/**
 * One person beside the pitch: a way to go, something to do there, and the pose that comes of it. Everything is in scene space
 * (metres from the centre spot), like the referee.
 */
export class TouchFigure {
  x = 0; z = 0; vx = 0; vz = 0;
  /** Direction he looks: 0 towards the camera side, positive to scene +x. */
  yaw = 0;
  emotion: Emotion | null = null;
  /** Tick of the touchline's own clock since when. */
  since = 0;
  flip = false;
  limp = 0;
  /** Colour of the bib he wears outside the dugout, and which of the places for warming up is his. */
  bib: string | null = null;
  lane = 0;
  /** Hand in hand or arm in arm with somebody: called at the end of every pose. */
  touch: ((figure: TouchFigure, tick: number) => void) | null = null;
  readonly way: { x: number; z: number }[] = [];
  private step = 0;
  private pace = 1.4;
  /** Looks this way whatever way he goes (side steps, a few steps back). */
  private front: number | null = null;
  private hold = 0;
  private bibShown = 0;
  private distance = 0;
  private readonly state: PlayerRuntimeSnapshot = { ...REST };
  private readonly from: THREE.Quaternion[];
  private readonly fromHips = new THREE.Vector3();
  private readonly joints: THREE.Bone[];
  private fade = 1;
  private shownEmotion: Emotion | null = null;
  private shownStanding = true;
  private posedAt = -1;
  private unposed = Infinity;
  private asleep = false;
  private readonly look = { x: 0, y: 0, z: 0.11 };

  constructor(readonly id: string, readonly side: 'home' | 'away', readonly model: ProceduralFootballer) {
    this.joints = Object.values(model.joints);
    this.from = this.joints.map(() => new THREE.Quaternion());
    this.state.id = id;
    model.setDetail('medium');
    model.mesh.castShadow = false;
    // A man on the bench is posed a few times a second: in between his bones need neither the matrices nor the upload.
    const { mesh } = model, { skeleton } = mesh, figure = this;
    mesh.updateMatrixWorld = function (force) { if (!figure.asleep) THREE.SkinnedMesh.prototype.updateMatrixWorld.call(this, force); };
    skeleton.update = function () { if (!figure.asleep) THREE.Skeleton.prototype.update.call(this); };
  }

  /** Hands the model back the way it was: on the pitch it belongs to the match. */
  release(): void {
    const { mesh } = this.model;
    delete (mesh as Partial<THREE.SkinnedMesh>).updateMatrixWorld;
    delete (mesh.skeleton as Partial<THREE.Skeleton>).update;
    mesh.castShadow = true;
    mesh.visible = false;
    this.model.setBib(null);
  }

  get speed(): number { return hypot(this.vx, this.vz); }
  get arrived(): boolean { return this.step >= this.way.length; }

  place(x: number, z: number, yaw = 0): void {
    this.x = x; this.z = z; this.vx = this.vz = 0; this.yaw = yaw;
    this.way.length = this.step = 0; this.hold = 0; this.fade = 1; this.unposed = Infinity;
    this.wearBib(1);
  }

  /** What he does from now on; the same again changes nothing. */
  act(emotion: Emotion | null, tick: number, flip = emotion ? mirrored(this.model, emotion) : false): void {
    if (this.emotion === emotion) return;
    // He gets up before he walks off.
    if (this.emotion && SEATED.has(this.emotion) && !(emotion && SEATED.has(emotion))) this.hold = 0.45;
    this.emotion = emotion; this.since = tick; this.flip = flip;
  }

  walk(points: readonly (readonly [x: number, z: number])[], pace: number, front: number | null = null): void {
    this.way.length = 0;
    for (const [x, z] of points) this.way.push({ x, z });
    this.step = 0; this.pace = pace; this.front = front;
  }

  /** He lets this much time pass before he goes on. */
  wait(seconds: number): void { this.hold = Math.max(this.hold, seconds); }

  /** Puts the bib on or takes it off, by as much as this step allows. */
  private wearBib(step: number): void {
    const shown = THREE.MathUtils.clamp(this.bibShown + (this.bib && this.z > BIB_FROM ? step : -step), 0, 1);
    if (shown === this.bibShown) return;
    this.bibShown = shown;
    this.model.setBib(shown > 0 ? this.bib : null, shown);
  }

  stop(): void { this.way.length = this.step = 0; }

  /** Takes him along his way; `towards` is where he looks when he stands. */
  move(seconds: number, towardsX: number, towardsZ: number): void {
    if (seconds <= 0) return;
    this.hold = Math.max(0, this.hold - seconds);
    let wantedX = 0, wantedZ = 0;
    if (!this.arrived && this.hold <= 0) {
      const target = this.way[this.step], dx = target.x - this.x, dz = target.z - this.z, gap = hypot(dx, dz);
      const last = this.step === this.way.length - 1;
      if (gap < (last ? 0.05 : 0.35)) {
        this.step++;
        if (last) { this.x = target.x; this.z = target.z; this.vx = this.vz = 0; }
      } else {
        const speed = last ? Math.min(this.pace, 0.25 + gap * 2.4) : this.pace;
        wantedX = dx / gap * speed; wantedZ = dz / gap * speed;
      }
    }
    const blend = Math.min(1, seconds * (this.arrived ? 9 : 6));
    this.vx += (wantedX - this.vx) * blend; this.vz += (wantedZ - this.vz) * blend;
    if (this.arrived && this.speed < 0.08) this.vx = this.vz = 0;
    this.x += this.vx * seconds; this.z += this.vz * seconds;
    this.distance += this.speed * seconds;
    this.wearBib(seconds / BIB_SECONDS);
    const goes = this.speed > 0.4;
    const yaw = goes ? this.front ?? Math.atan2(this.vx, this.vz) : hypot(towardsX, towardsZ) > 0.01 ? Math.atan2(towardsX, towardsZ) : this.yaw;
    const turn = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    this.yaw += THREE.MathUtils.clamp(turn * Math.min(1, seconds * 8), -7 * seconds, 7 * seconds);
  }

  /** Turns to somebody while he stands with him, or past him by `aside` to his left. */
  turn(x: number, z: number, seconds: number, aside = 0): void {
    const yaw = Math.atan2(x, z) + aside, turn = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    this.yaw += turn * Math.min(1, seconds * 14);
  }

  /** Not in the picture. */
  hide(): void { this.model.mesh.visible = false; this.asleep = true; this.unposed = Infinity; }

  /**
   * Draws him; `interval` is the time between two poses, `clock` the seconds of the touchline's own time. A man who stands still
   * keeps his bones until the next pose.
   */
  show(tick: number, clock: number, interval: number, ballX: number, ballZ: number, reduced: boolean): void {
    const { mesh } = this.model;
    this.model.mesh.visible = true;
    mesh.position.set(this.x, 0, this.z);
    mesh.rotation.y = this.yaw;
    const standing = this.speed < STANDING, first = this.unposed === Infinity;
    this.unposed += Math.max(0, clock - this.posedAt);
    if (!first && clock <= this.posedAt || this.unposed + 0.001 < interval) { this.asleep = standing; if (clock > this.posedAt) this.posedAt = clock; return; }
    this.asleep = false;
    const elapsed = first ? 0 : this.unposed;
    // People who came into the picture together do not all move in the same frame.
    this.unposed = first ? this.model.recipe.seed % 8 / 8 * interval : 0; this.posedAt = clock;
    if (this.emotion !== this.shownEmotion || standing !== this.shownStanding) {
      if (!first) { this.joints.forEach((joint, i) => this.from[i].copy(joint.quaternion)); this.fromHips.copy(this.model.joints.hips.position); this.fade = 0; }
      this.shownEmotion = this.emotion; this.shownStanding = standing;
    }
    if (first) this.fade = 1;
    this.pose(tick, clock, standing, ballX, ballZ, reduced);
    this.touch?.(this, tick);
    if (this.fade < 1) {
      this.fade = Math.min(1, this.fade + elapsed / FADE);
      const share = this.fade * this.fade * (3 - 2 * this.fade);
      for (let i = 0; i < this.joints.length; i++) this.joints[i].quaternion.copy(TURN.copy(this.from[i]).slerp(this.joints[i].quaternion, share));
      const hips = this.model.joints.hips.position;
      hips.lerpVectors(this.fromHips, hips, share);
    }
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), dx = ballX - this.x, dz = ballZ - this.z;
    GAZE.x = dx * cos - dz * sin; GAZE.z = dx * sin + dz * cos;
    this.model.setExpression(reduced || !this.emotion ? 0 : 0.008 * this.emotion.roar * (0.62 + 0.38 * Math.sin(clock * 5.3 + this.model.recipe.seed % 7)), 0);
    // A hand that lies on somebody is neither spread nor a fist.
    this.model.finishPose?.(this.touch ? 'celebrate' : 'idle', this.speed, GAZE, 0.42);
  }

  private pose(tick: number, clock: number, standing: boolean, ballX: number, ballZ: number, reduced: boolean): void {
    const { model, emotion, state } = this;
    // What he does on the spot from head to foot needs no gait underneath.
    if (emotion && standing && STANDS_ALONE.has(emotion)) {
      for (const joint of this.joints) joint.quaternion.identity();
      model.joints.hips.position.set(0, model.hipHeight, 0);
    } else {
      state.x = this.x; state.y = this.z; state.vx = this.vx; state.vy = this.vz;
      state.facingX = Math.sin(this.yaw); state.facingY = Math.cos(this.yaw);
      state.animationDistance = this.distance;
      state.action = this.speed > 5 ? 'sprint' : this.speed > 0.3 ? 'jog' : 'idle';
      this.look.x = ballX; this.look.y = ballZ;
      poseFootballer(model, state, tick, clock, reduced, 0, emotion ? undefined : this.look, this.limp);
    }
    if (!emotion) return;
    playEmotion(model, emotion, Math.max(0, tick - this.since), 1, standing ? 1 : 0, reduced, this.flip);
    if (emotion.gaze <= 0) return;
    // Trunk and head turn to the ball as far as what he does leaves them to.
    const ahead = Math.sin(this.yaw) * (ballX - this.x) + Math.cos(this.yaw) * (ballZ - this.z), left = Math.cos(this.yaw) * (ballX - this.x) - Math.sin(this.yaw) * (ballZ - this.z);
    let yaw = THREE.MathUtils.clamp(Math.atan2(left, ahead), -1.1, 1.1) * emotion.gaze;
    // A word with the neighbour: then the clip has the head turned, and it stays there.
    if (SEATED.has(emotion) && !reduced) yaw *= listening(emotionTime(emotion, Math.max(0, tick - this.since)));
    model.joints.chest.quaternion.premultiply(TURN.setFromAxisAngle(UP, yaw * 0.25));
    model.joints.head.quaternion.premultiply(TURN.setFromAxisAngle(UP, yaw * 0.65));
  }
}

/** While they talk (see SIT) nobody watches the ball. */
function listening(time: number): number { return 1 - THREE.MathUtils.smoothstep(time, 380, 410) * (1 - THREE.MathUtils.smoothstep(time, 510, 556)); }

const TURN = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), GAZE = { x: 0, y: 0.11, z: 0 };
