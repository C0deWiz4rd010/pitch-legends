import * as THREE from 'three';
import type { FootballerDetail, ProceduralFootballer } from '../../match/three-player.factory';

export type Joint = keyof ProceduralFootballer['joints'];
export type Face = 'calm' | 'joy' | 'blink';

/** All the title knows about a man. Whoever builds new figures only has to fill this in; nothing else here has to change. */
export interface TitleFigure {
  readonly id: string;
  readonly mesh: THREE.SkinnedMesh;
  readonly joints: Record<Joint, THREE.Bone>;
  /** Height in metres and the height of the hips when he stands straight. */
  readonly height: number;
  readonly hipHeight: number;
  /** Shows a face in a level of detail. A face that is not built yet is the calm one. */
  show(face: Face, level: FootballerDetail): void;
  /** Builds the other faces; expensive, so not before the first picture. */
  prepare(level: FootballerDetail): void;
  /** Eyes and fingers; `gaze` in his own space, grips from 0 (open) to 1 (fist). */
  finish(gaze: THREE.Vector3, leftGrip: number, rightGrip: number): void;
  dispose(): void;
}

type Finish = (action: string, speed: number, gaze?: { x: number; y: number; z: number }, celebrationGrip?: number, hands?: { left: number; right: number }) => void;

/** The footballers of the game as men of the title. The other faces are models of their own that only lend their skin to the same bones. */
export function figureOf(id: string, make: (face: Face) => ProceduralFootballer): TitleFigure {
  const own = make('calm'), faces: Partial<Record<Face, ProceduralFootballer>> = { calm: own };
  return {
    id, mesh: own.mesh, joints: own.joints, height: own.recipe.height, hipHeight: own.hipHeight,
    show(face, level) { const from = faces[face] ?? own; from.setDetail(level); own.mesh.geometry = from.mesh.geometry; },
    prepare(level) { const shown = own.mesh.geometry; for (const face of ['joy', 'blink'] as const) (faces[face] ??= make(face)).setDetail(level); own.mesh.geometry = shown; },
    finish(gaze, left, right) { (own.finishPose as Finish | undefined)?.('idle', 0, gaze, undefined, { left, right }); },
    dispose() { for (const model of Object.values(faces)) model.destroy(); },
  };
}
