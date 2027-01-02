import type { FaceId } from '../../../core/player-casting';
import * as THREE from 'three';
import { PlayerStyle, showsThighTape } from '../../../core/player-style';
import { fromHead, measuresOf } from './face-features';
import type { FootballerDetail, PlayerAppearanceRecipe } from '../three-player.factory';
import { TATTOO_MOTIFS } from './surface-texture';

/** What the shader draws on the skin of one player; it reads the place of a point on the model at rest (see player-material). */
export interface SkinMarks {
  /** Kinesio tape on the thigh: its colour, then the side (1 left, -1 right, 0 none). */
  tape: THREE.Vector4;
  /** Tattoo on the forearm: number of the motif (0 none), side, height of its middle in metres, strength. */
  ink: THREE.Vector4;
  /** Scar: place across and up, its slant, half its length (0 none). */
  scar: THREE.Vector4;
}

export interface SkinCover {
  /** Long sleeves, a base layer or keeper kit. */
  armsCovered: boolean;
  trousers: boolean;
}

export const newSkinMarks = (): SkinMarks => ({ tape: new THREE.Vector4(), ink: new THREE.Vector4(), scar: new THREE.Vector4() });

/** The motif in the shader: the cells of the surface texture first, then the bracelet, which is drawn without a picture. */
const INK_ID: Record<PlayerStyle['tattoo'], number> = { none: 0, ...Object.fromEntries(TATTOO_MOTIFS.map((name, i) => [name, i + 1])) as Record<(typeof TATTOO_MOTIFS)[number], number>, band: TATTOO_MOTIFS.length + 1 };
/** Across (outwards from the middle of the body), up, slant, half length; on the face from the middle of the eye. */
const SCARS: Record<Exclude<PlayerStyle['scar'], 'none'>, readonly [number, number, number, number]> = {
  brow: [0.010, 0.034, 1.15, 0.014], cheek: [0.006, -0.040, -0.7, 0.016], knee: [0.112, 0.505, 0.35, 0.02],
};

/** The marks of a player for one level of detail. Everything follows from his seed; nothing is saved. */
export function setSkinMarks(marks: SkinMarks, recipe: PlayerAppearanceRecipe, cover: SkinCover, detail: FootballerDetail, face: FaceId): void {
  const { style, seed } = recipe;
  if (showsThighTape(style) && !cover.trousers) {
    const color = new THREE.Color(style.accent);
    marks.tape.set(color.r, color.g, color.b, style.thighTape === 'left' ? 1 : -1);
  } else marks.tape.setW(0);
  // The motif sits above the wrist, where tape and sweatbands end.
  const ink = cover.armsCovered ? 0 : INK_ID[style.tattoo];
  marks.ink.set(ink, (seed >>> 5) % 2 ? 1 : -1, style.tattoo === 'band' ? 1.115 : 1.086, 0.88);
  const hidden = style.scar === 'none' || detail !== 'near' || style.scar === 'knee' && (cover.trousers || style.socks === 'over-knee');
  if (hidden) { marks.scar.set(0, 0, 0, 0); return; }
  const [x, y, slant, half] = SCARS[style.scar as keyof typeof SCARS], side = (seed >>> 6) % 2 ? 1 : -1, eye = fromHead(measuresOf(face).eye.at);
  if (style.scar === 'knee') marks.scar.set(x * side, y, slant * side, half);
  else marks.scar.set((eye[0] + x) * side, eye[1] + y, slant * side, half);
}
