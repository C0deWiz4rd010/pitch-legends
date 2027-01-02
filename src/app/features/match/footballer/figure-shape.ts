import * as THREE from 'three';
import { PLAYER_HAIR_STYLES, PlayerLook } from '../../../models/visual.model';
import { FigureAssets, FigureLevel } from './figure-assets';
import type { FootballerDetail } from '../three-player.factory';
import type { PlayerStyle } from '../../../core/player-style';

type Point = [x: number, y: number, z: number];
export type Warp = (p: Point) => void;

const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));
const smooth = THREE.MathUtils.smoothstep;

/** The parts of the head file one player wears: hairstyle, beard and what sits on his head. */
export function headPartsOf(look: PlayerLook): string[] {
  const parts: string[] = [], style = PLAYER_HAIR_STYLES[look.hair.style];
  // The padded cap covers the hair.
  if (look.gear.headwear === 'protective-cap') parts.push('protective-cap');
  else {
    if (style !== 'bald') parts.push(style);
    if (style === 'band') parts.push('hair-band');
    else if (look.gear.headwear === 'headband') parts.push('headband');
    if (style === 'ponytail' || style === 'braided-ponytail') parts.push('hair-tie');
    if (style === 'twin-braids') parts.push('braid-ties');
  }
  // Stubble (1) is colour on the skin.
  const beard = ['', '', 'moustache', 'goatee', 'short-beard', 'full-beard'][look.hair.beard];
  if (beard) parts.push(beard);
  if (look.gear.facewear !== 'none') parts.push(look.gear.facewear);
  return parts;
}

/** The parts of the gear file: how he wears the kit, his boots and, for keepers, the gloves. */
export function gearPartsOf(style: PlayerStyle, look: PlayerLook, goalkeeper: boolean): string[] {
  const parts = [`shirt-${style.shirt}`, `socks-${style.socks}`];
  if (style.underShorts) parts.push('under-shorts');
  // Sock boots have no laces; the neon sole is only a colour.
  if (style.boots !== 'collar') parts.push('boot-laces');
  if (style.ankleTape && style.boots !== 'collar') parts.push('ankle-tape');
  if (style.boots !== 'neon-sole') parts.push(`boot-${style.boots}`);
  if (goalkeeper) parts.push(['glove-slim', 'glove-wide', 'glove-long'][look.gear.gloves % 3]);
  if (style.snood) parts.push('snood');
  if (style.earring) parts.push('earring');
  return parts;
}

/** jaw and cheek: width; temple: width of the upper skull; long: length of the lower face; chin: how far it comes forward. */
const FACE_SHAPES = [
  { jaw: -.05, cheek: -.03, temple: -.03, long: .0050, chin: .001 },
  { jaw: .05, cheek: .08, temple: .02, long: -.0030, chin: -.002 },
  { jaw: .15, cheek: .02, temple: .01, long: .0010, chin: .002 },
  { jaw: -.05, cheek: .10, temple: -.03, long: .0010, chin: 0 },
  { jaw: -.03, cheek: -.01, temple: .05, long: .0025, chin: -.001 },
  { jaw: .09, cheek: -.01, temple: -.04, long: .0030, chin: .006 },
  { jaw: -.13, cheek: .03, temple: 0, long: .0005, chin: .001 },
  { jaw: .06, cheek: 0, temple: .03, long: -.0055, chin: -.001 },
] as const;
const NOSES = [{ wide: -.18, out: -.0045, long: -.0030 }, { wide: .04, out: 0, long: 0 }, { wide: .34, out: -.0010, long: .0010 }, { wide: .20, out: .0060, long: .0045 }] as const;
const EYES = [{ apart: -.0016, open: -.06, tilt: .02 }, { apart: 0, open: .14, tilt: 0 }, { apart: .0018, open: .02, tilt: .10 }, { apart: .0008, open: -.20, tilt: .07 }] as const;

/** Bends the face of the model into the one of this player. Everything on the head goes through it, so hair and beard keep fitting. */
export function faceWarp(face: PlayerLook['face']): Warp {
  const shape = FACE_SHAPES[face.shape % 8], nose = NOSES[face.nose % 4], eye = EYES[face.eyes % 4], seed = face.detailSeed >>> 0;
  const lips = ((seed >>> 18) % 5 - 1.6) * .0009, mouth = ((seed >>> 21) % 5 - 2) * .035, ears = ((seed >>> 9) % 5 - 2) * .0016;
  const brow = (face.brows - 1.5) * .0011, bridge = ((seed >>> 13) % 5 - 2) * .0009;
  return (p) => {
    const [x, y, z] = p;
    const on = smooth(y, 1.555, 1.600);
    if (!on) return;
    const side = Math.abs(x), front = smooth(z, .0, .06);
    let px = x, py = y, pz = z;
    px += x * on * (shape.jaw * bell(y - 1.612, .034) + shape.cheek * bell(y - 1.668, .030) + shape.temple * bell(y - 1.775, .055));
    py -= shape.long * on * (1 - smooth(y, 1.610, 1.700)) * smooth(z, -.03, .04) + shape.long * .8 * on * (1 - smooth(y, 1.610, 1.690)) * smooth(z, -.03, .04);
    pz += shape.chin * bell(y - 1.592, .020) * front;
    // Nose: width and length at the tip, height of the bridge.
    const tip = bell(y - 1.660, .013) * bell(x, .022) * smooth(z, .085, .100);
    px += x * nose.wide * tip;
    pz += nose.out * tip + bridge * bell(y - 1.690, .012) * bell(x, .010) * smooth(z, .07, .09);
    py -= nose.long * tip;
    // Eyes: apart, open and slanted; balls, lids and lashes move together.
    const socket = bell(side - .0345, .022) * bell(y - 1.693, .015) * front;
    px += Math.sign(x) * eye.apart * socket;
    py += ((y - 1.693) * eye.open + (side - .0345) * eye.tilt) * socket;
    const ridge = bell(y - 1.720, .010) * bell(side - .036, .028) * front;
    pz += brow * 1.6 * ridge; py -= brow * ridge;
    // Mouth.
    const lip = bell(y - 1.621, .010) * bell(x, .030) * smooth(z, .06, .08);
    px += x * mouth * lip; pz += lips * lip; py += (y - 1.621) * lips * 130 * lip;
    px += Math.sign(x) * ears * smooth(side, .088, .102) * bell(y - 1.69, .035) * bell(z + .012, .030);
    p[0] = px; p[1] = py; p[2] = pz;
  };
}

/** thigh, calf, arm: thickness; waist: width and depth; chest: depth. The skeleton stays as it is. */
const BUILDS = {
  lean: { thigh: -.10, calf: -.08, arm: -.14, waist: -.08, chest: -.08 },
  balanced: { thigh: 0, calf: 0, arm: 0, waist: 0, chest: 0 },
  compact: { thigh: .10, calf: .13, arm: .08, waist: .11, chest: .05 },
  powerful: { thigh: .12, calf: .09, arm: .22, waist: .02, chest: .15 },
} as const;

/** Muscles and waist. It bends the space around body and cloth alike, so nothing pokes through that did not before. */
export function buildWarp(frame: PlayerLook['body']['frame']): Warp | null {
  if (frame === 'balanced') return null;
  const b = BUILDS[frame];
  return (p) => {
    const [x, y, z] = p, side = Math.abs(x), sign = x < 0 ? -1 : 1;
    if (y > 1.56 || y < .13) return;
    if (y < .90) {
      // Around the axis of the leg; fades towards the hips, where both legs meet.
      const grow = (b.thigh * bell(y - .70, .13) + b.calf * bell(y - .385, .10)) * (1 - smooth(y, .82, .90)) * smooth(side, .01, .05);
      // Hands hang beside the thighs and stay as they are.
      const leg = 1 - smooth(side, .222, .245);
      p[0] += sign * (side - .108) * grow * leg; p[2] += z * grow * leg;
      return;
    }
    // The hanging arm runs from (.185, 1.448) over (.248, 1.178) to (.284, .940).
    const axis = y > 1.178 ? .185 + (1.448 - y) * .233 : .248 + (1.178 - y) * .151;
    // Wide hand-over between trunk and sleeve: a narrow one would crease the armpit.
    const arm = smooth(side, axis - .085, axis - .005) * smooth(y, .96, 1.02) * (1 - smooth(y, 1.32, 1.44));
    const flesh = b.arm * (bell(y - 1.30, .10) + .6 * bell(y - 1.10, .07)) * arm;
    p[0] += sign * (side - axis) * flesh; p[2] += (z + .006) * flesh;
    const trunk = (1 - arm) * smooth(y, .90, .99) * (b.waist * bell(y - 1.06, .13) + b.chest * bell(y - 1.33, .09));
    p[2] += z * trunk; p[0] += x * trunk * .5 * (1 - smooth(side, .10, .19));
  };
}

/** Applies the warps to positions and turns the normals along with the surface. */
export function applyWarps(position: Float32Array, normal: Float32Array, warps: readonly Warp[]): void {
  const h = .0008, a: Point = [0, 0, 0], moved: Point[] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < position.length; i += 3) for (const warp of warps) {
    const x = position[i], y = position[i + 1], z = position[i + 2];
    a[0] = x; a[1] = y; a[2] = z; warp(a);
    if (a[0] === x && a[1] === y && a[2] === z) continue;
    // Columns of the Jacobian; its cofactors carry a normal.
    for (let k = 0; k < 3; k++) { const m = moved[k]; m[0] = x; m[1] = y; m[2] = z; m[k] += h; warp(m); m[0] -= a[0]; m[1] -= a[1]; m[2] -= a[2]; }
    const [u, v, w] = moved, nx = normal[i], ny = normal[i + 1], nz = normal[i + 2];
    const cx = (v[1] * w[2] - v[2] * w[1]) * nx + (w[1] * u[2] - w[2] * u[1]) * ny + (u[1] * v[2] - u[2] * v[1]) * nz;
    const cy = (v[2] * w[0] - v[0] * w[2]) * nx + (w[2] * u[0] - w[0] * u[2]) * ny + (u[2] * v[0] - u[0] * v[2]) * nz;
    const cz = (v[0] * w[1] - v[1] * w[0]) * nx + (w[0] * u[1] - w[1] * u[0]) * ny + (u[0] * v[1] - u[1] * v[0]) * nz;
    const length = Math.hypot(cx, cy, cz) || 1;
    normal[i] = cx / length; normal[i + 1] = cy / length; normal[i + 2] = cz / length;
    position[i] = a[0]; position[i + 1] = a[1]; position[i + 2] = a[2];
  }
}

/** Body, head and gear of one player joined into a single mesh (one draw call), bent into his face and build. */
export function composeFigure(assets: FigureAssets, detail: FootballerDetail, look: PlayerLook, gear: readonly string[]): FigureLevel {
  const pieces = [assets.levels[detail]!, ...[...headPartsOf(look), ...gear].flatMap((name) => assets.parts[detail]!.get(name) ?? [])];
  const count = pieces.reduce((sum, piece) => sum + piece.slot.length, 0);
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), skinIndex = new Uint8Array(count * 4), skinWeight = new Float32Array(count * 4);
  const slot = new Uint8Array(count), shade = new Float32Array(count), index = new Uint16Array(pieces.reduce((sum, piece) => sum + piece.index.length, 0));
  let corner = 0, at = 0;
  for (const piece of pieces) {
    position.set(piece.position, corner * 3); normal.set(piece.normal, corner * 3);
    skinIndex.set(piece.skinIndex, corner * 4); skinWeight.set(piece.skinWeight, corner * 4);
    slot.set(piece.slot, corner); shade.set(piece.shade, corner);
    for (const value of piece.index) index[at++] = value + corner;
    corner += piece.slot.length;
  }
  const build = buildWarp(look.body.frame);
  applyWarps(position, normal, build ? [faceWarp(look.face), build] : [faceWarp(look.face)]);
  return { position, normal, skinIndex, skinWeight, slot, shade, index };
}

/** Half width and half depth of a trouser leg by height above the turf, and how far behind the knee its middle lies. */
const TROUSER_LEGS = [[0.125, 0.058, 0.063, 0.002], [0.2, 0.063, 0.067, 0.006], [0.37, 0.071, 0.077, 0.012], [0.5, 0.075, 0.08, 0.001], [0.66, 0.084, 0.093, -0.002], [0.86, 0.097, 0.104, 0]] as const;

/**
 * Turns shorts, knees and socks into one long trouser leg: from the hem down everything lies on the same smooth tube, and the
 * shorts narrow towards it. `partOf` says what a corner belongs to; boots and hands stay as they are.
 */
export function wearTrousers({ position, normal, shade }: FigureLevel, partOf: (corner: number) => 'top' | 'leg' | null): void {
  for (let i = 0; i < shade.length; i++) {
    const x = position[i * 3], y = position[i * 3 + 1], side = Math.abs(x), part = partOf(i);
    if (!part || side > 0.23 || y <= TROUSER_LEGS[0][0] || y >= TROUSER_LEGS[5][0]) continue;
    let k = 0;
    while (y > TROUSER_LEGS[k + 1][0]) k++;
    const [low, wide, deep, back] = TROUSER_LEGS[k], next = TROUSER_LEGS[k + 1], t = (y - low) / (next[0] - low);
    const hw = THREE.MathUtils.lerp(wide, next[1], t), hd = THREE.MathUtils.lerp(deep, next[2], t), middle = -THREE.MathUtils.lerp(back, next[3], t);
    const dx = (side - 0.108) / hw, dz = (position[i * 3 + 2] - middle) / hd, away = Math.hypot(dx, dz);
    // Above the hem the leg only has to stay hidden, and the cloth of the shorts goes over into the seat.
    const hidden = part === 'leg' && y > 0.655, to = hidden ? 0.94 : 1, sign = x < 0 ? -1 : 1;
    if (away < 0.05 || hidden && away <= to) continue;
    const share = part === 'top' ? 1 - smooth(y, 0.66, 0.84) : 1;
    position[i * 3] = THREE.MathUtils.lerp(x, sign * (0.108 + dx / away * hw * to), share);
    position[i * 3 + 2] = THREE.MathUtils.lerp(position[i * 3 + 2], middle + dz / away * hd * to, share);
    const nx = sign * dx / away / hw, nz = dz / away / hd, length = Math.hypot(nx, nz);
    normal[i * 3] = THREE.MathUtils.lerp(normal[i * 3], nx / length, share);
    normal[i * 3 + 1] *= 1 - share;
    normal[i * 3 + 2] = THREE.MathUtils.lerp(normal[i * 3 + 2], nz / length, share);
    // No dark ring where a hem or the rim of a sock used to throw its shade.
    shade[i] = THREE.MathUtils.lerp(shade[i], 0.9, share);
  }
}
