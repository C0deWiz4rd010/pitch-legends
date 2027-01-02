import * as THREE from 'three';
import { calmStyle, dealIdentity, factsOf, PlayerFacts } from '../../../core/player-casting';
import { Player } from '../../../models/player.model';
import { KitDesign, PLAYER_HAIR_STYLES, PlayerLook, PlayerVisualIdentity } from '../../../models/visual.model';
import { acquirePrint, createFootballerMaterial, KIT_PATTERN_ID, setBibColor, ShirtCrest, Surface } from '../player-material';
import { createAppearanceRecipe, createPlayerFootballer, createProceduralFootballer, FootballerDetail, PlayerAppearanceRecipe, ProceduralFootballer } from '../three-player.factory';
import { availableDetail, FigureAssets, figureAssets, FigureLevel } from './figure-assets';
import { composeComic, gearPartsOf } from './figure-shape';
import { headForm } from './head-spots';
import type { ArmWear } from './opening';
import { Expression, HEAD, measuresOf, mouthShape, toHead } from './face-features';
import { aroundLips, greyOf, PAINT_ON, setFacePaint } from './face-paint';
import type { ComicMan } from './men';
import { castPlayer } from './casting';
import { HELPER_BONES, HelperBones, poseHelperBones } from './helper-bones';
import { setSkinMarks } from './skin-marks';

/** What a corner of the model is made of; the order is the one of SLOTS in the Blender script. */
const enum Slot { Skin, Shirt, Shorts, Sock, Trim, Boot, Sole, Hair, White, Iris, Pupil, Lip, Lace, Fade, Mouth, Brow, Beard, Gear, Accent, Under, Glove, Strap, Knit }
const SLOT_COUNT = 23;
const SHIRT_HALF = 0.186, SHIRT_LOW = 0.90, SHIRT_HEIGHT = 0.56;
const GLOVE_COLORS = ['#f5f1d7', '#e1ff70', '#4ccbd4', '#4ccbd4', '#f5f1d7', '#e1ff70'];

export interface FigureOptions {
  identity: PlayerVisualIdentity;
  kit: KitDesign;
  kitNumber?: number;
  goalkeeper?: boolean;
  leftFooted?: boolean;
  backName?: string;
  look?: PlayerLook;
  equipmentLook?: string;
  captain?: boolean;
  detail?: FootballerDetail;
  crest?: ShirtCrest;
  /** Colour of a tracksuit: long sleeves, long trousers and flat shoes (the coach). */
  trousers?: string;
  /** The referee: a folded collar and nothing of what only players stick or wind on themselves. */
  referee?: boolean;
  /** One of the written men; everybody else is cast from his identity and `facts`. */
  man?: ComicMan;
  facts?: PlayerFacts;
  mood?: Expression;
  bald?: boolean;
  /** All colours black: only the outline counts. */
  black?: boolean;
  /** Every part of the mouth in a colour of its own, for the test that looks for splinters. */
  ids?: boolean;
  /** Size of the head against the pilot's 5.75 heads. */
  headScale?: number;
}

/** Shirt coordinates, pattern and the kind of surface of every corner. */
function kitCoordinates(level: FigureLevel, pattern: number, longSleeves: boolean, gloved: boolean, trousers: boolean, twoTone: boolean): THREE.BufferAttribute {
  const { slot, position } = level, data = new Float32Array(slot.length * 4);
  for (let i = 0; i < slot.length; i++) {
    const kind = slot[i], x = position[i * 3], y = position[i * 3 + 1];
    const arm = kind === Slot.Skin && Math.abs(x) > 0.18 && y < 1.32 && y > ARM_LOW;
    let surface: number = Surface.Other;
    if (kind === Slot.Shirt || kind === Slot.Shorts || kind === Slot.Sock || kind === Slot.Trim || kind === Slot.Under || kind === Slot.Knit) surface = Surface.Fabric;
    else if (kind === Slot.Skin || kind === Slot.Lip) surface = arm && y < HAND_TOP ? gloved ? Surface.Other : Surface.Skin : arm && longSleeves ? Surface.Fabric : Surface.Skin;
    if (trousers && kind === Slot.Skin && y < 0.9 && Math.abs(x) < (y > 0.69 ? 0.17 : 0.23)) surface = Surface.Fabric;
    else if (kind === Slot.Boot || kind === Slot.Glove || kind === Slot.Accent && y < BOOT_TOP) surface = Surface.Leather;
    if (kind === Slot.Shirt) { data[i * 4] = x / SHIRT_HALF; data[i * 4 + 1] = (y - SHIRT_LOW) / SHIRT_HEIGHT; data[i * 4 + 2] = pattern; }
    // The head is painted by the pixel (see face-paint.ts). What is sewn in, lids and lips, has its own colours.
    if (y > 1.45 && (kind === Slot.Skin && Math.abs(x) < 0.25 && !(level.tint && level.tint[i * 3] >= 0) || kind === Slot.Hair || kind === Slot.Beard)) data[i * 4] = kind === Slot.Skin ? PAINT_ON.skin : kind === Slot.Hair ? PAINT_ON.hair : PAINT_ON.beard;
    if (kind === Slot.Boot && twoTone) { data[i * 4] = position[i * 3 + 2]; data[i * 4 + 1] = y; data[i * 4 + 2] = TOE_CAP; }
    if (kind === Slot.Shorts && !trousers) { data[i * 4] = position[i * 3 + 2]; data[i * 4 + 1] = -Math.abs(x); data[i * 4 + 2] = SHORTS_STRIPE; }
    // Brows are matte: no cold light along their edge.
    if (kind === Slot.Brow) surface = MATTE;
    data[i * 4 + 3] = surface;
  }
  return new THREE.BufferAttribute(data, 4);
}
/** Mask of the material that draws the stripe on the shorts in the trim colour. */
const SHORTS_STRIPE = 8;
/** Mask of the material that gives a boot its second colour. */
const TOE_CAP = 9;
/** Between nothing and cloth: the material leaves the rim light away. */
const MATTE = 0.25;
const HAND_TOP = 0.955, BAND_TOP = 0.995;
/** Below it lies the thigh of a broad man. */
const ARM_LOW = 0.69;
/** The ear stud has the accent colour of the boots, but it is no leather. */
const BOOT_TOP = 0.3;

/** Colours elastic tape is sold in. Black would look like a crack in the skin and red like a wound. */
const TAPES = ['#f5d042', '#35a7ff', '#ff6fae', '#8f7bff', '#4be3c1', '#f6f1df'] as const;
/** How far two colours are apart for the eye, 0 to about 1 (black and white). */
export function apart(a: THREE.Color, b: THREE.Color): number {
  const lab = (c: THREE.Color) => { const l = Math.cbrt(0.4122 * c.r + 0.5363 * c.g + 0.0514 * c.b), m = Math.cbrt(0.2119 * c.r + 0.6807 * c.g + 0.1074 * c.b), s = Math.cbrt(0.0883 * c.r + 0.2817 * c.g + 0.6300 * c.b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 2 * (1.9780 * l - 2.4286 * m + 0.4506 * s), 2 * (0.0259 * l + 0.7828 * m - 0.8087 * s)]; };
  const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
/** His own accent colour where it stands out from skin and kit; otherwise the tape that does so best. */
export function tapeColor(accent: string, skin: THREE.Color, kit: KitDesign): THREE.Color {
  const around = [skin, ...[kit.shirt, kit.shorts, kit.socks].map((hex) => new THREE.Color(hex))], stands = (hex: string) => Math.min(...around.map((one) => apart(one, new THREE.Color(hex))));
  const own = (TAPES as readonly string[]).includes(accent) && stands(accent) > 0.24;
  return new THREE.Color(own ? accent : TAPES.reduce((best, hex) => stands(hex) > stands(best) ? hex : best));
}

/** What covers the forearms: a long shirt sleeve, always for keepers, or the sleeve of a base layer; null for bare skin. */
function sleeveColor(recipe: PlayerAppearanceRecipe, kit: KitDesign, goalkeeper: boolean): string | null {
  if (recipe.look.gear.longSleeves || goalkeeper) return kit.shirt;
  return { none: null, black: '#15191f', white: '#eef1ee', trim: kit.trim }[recipe.style.baseLayer];
}

/** The cloth on his arms from the hand up, with the edges where it ends. */
function armWear(recipe: PlayerAppearanceRecipe, options: FigureOptions): ArmWear[] | undefined {
  const { tape } = recipe.look.gear, { wrist, gloves } = recipe.style, sleeve = sleeveColor(recipe, options.kit, !!options.goalkeeper) ? 0.0024 : 0;
  const band = tape !== 'none' ? 0.0014 : wrist !== 'none' && !options.goalkeeper && !options.trousers ? 0.0040 : 0, glove = gloves && !options.goalkeeper ? 0.0020 : 0;
  if (!sleeve && !band && !glove) return undefined;
  return [{ from: 0, thick: glove }, ...(band ? [{ from: HAND_TOP, thick: band + sleeve }, { from: BAND_TOP, thick: sleeve }] : [{ from: HAND_TOP, thick: sleeve }])];
}

/** Colours of one player: his kit, skin and hair, darkened where the model has creases and cover. */
function playerColors(level: FigureLevel, recipe: PlayerAppearanceRecipe, options: FigureOptions, man: ComicMan, far: boolean): THREE.BufferAttribute {
  const { kit } = options, { look, style: worn } = recipe;
  const skin = new THREE.Color(recipe.skin), hair = new THREE.Color(recipe.hair), warm = new THREE.Color('#b5523c'), face = measuresOf(man.face);
  const style = PLAYER_HAIR_STYLES[look.hair.style];
  const palette: THREE.Color[] = new Array(SLOT_COUNT);
  palette[Slot.Skin] = skin;
  palette[Slot.Shirt] = new THREE.Color(kit.shirt); palette[Slot.Shorts] = new THREE.Color(kit.shorts);
  palette[Slot.Sock] = new THREE.Color(kit.socks); palette[Slot.Trim] = new THREE.Color(kit.trim);
  palette[Slot.Boot] = new THREE.Color(look.gear.bootColor); palette[Slot.Sole] = new THREE.Color(worn.boots !== 'neon-sole' ? '#1c2226' : worn.accent === '#101820' ? '#c8ff3e' : worn.accent);
  palette[Slot.Accent] = accentOf(recipe); palette[Slot.Knit] = palette[Slot.Boot].clone().multiplyScalar(0.86);
  // Tights are a plain dark cloth, or white under dark shorts: they shall look chosen, not washed out.
  palette[Slot.Under] = new THREE.Color(new THREE.Color(kit.shorts).getHSL({ h: 0, s: 0, l: 0 }).l > 0.30 || look.gear.socks === 'over-knee' ? '#1b2026' : kit.trim).lerp(new THREE.Color(kit.shorts), 0.25);
  palette[Slot.Hair] = hair; palette[Slot.White] = far ? skin.clone().multiplyScalar(0.3) : new THREE.Color('#f3f1ec');
  // Far away the model has no iris: a dark eye reads better than a white one.
  palette[Slot.Iris] = new THREE.Color(man.eyes.iris); palette[Slot.Pupil] = new THREE.Color('#0b0a0a');
  palette[Slot.Lip] = lipOf(skin); palette[Slot.Lace] = new THREE.Color('#fdf6ea');
  palette[Slot.Fade] = skin.clone().lerp(hair, 0.42); palette[Slot.Gear] = new THREE.Color('#1c2733'); palette[Slot.Mouth] = new THREE.Color('#54231d');
  const glove = options.goalkeeper ? new THREE.Color(GLOVE_COLORS[look.gear.gloves % GLOVE_COLORS.length]) : worn.gloves ? new THREE.Color('#171b22') : null;
  palette[Slot.Glove] = glove ?? skin; palette[Slot.Strap] = options.goalkeeper ? new THREE.Color('#1f2c36') : palette[Slot.Glove].clone().lerp(new THREE.Color('#111d28'), 0.54);
  const sweatband = options.trousers || worn.wrist === 'none' ? 'none' : worn.wrist === 'double-sweatband' ? 'both' : recipe.seed % 2 === 0 ? 'left' : 'right';
  palette[Slot.Brow] = browOf(man); palette[Slot.Beard] = man.beard ? new THREE.Color(man.beard) : hair.clone().multiplyScalar(0.94);
  const tape = look.gear.tape, covered = sleeveColor(recipe, kit, !!options.goalkeeper), sleeve = covered ? new THREE.Color(covered) : null;
  // Dark skin has little left to lose in the creases.
  const depth = 0.45 + 0.55 * Math.min(1, Math.max(skin.r, skin.g, skin.b) / 0.6);
  const cloth = options.trousers ? new THREE.Color(options.trousers) : null;
  if (cloth) palette[Slot.Accent] = palette[Slot.Boot].clone().multiplyScalar(1.6);
  const { slot, shade, normal, tint } = level, position = level.paint ?? level.position, data = new Uint16Array(slot.length * 3), c = new THREE.Color();
  // The darker skin or hair, the more the painted light between its planes counts.
  const dark = (tone: THREE.Color) => 1 - THREE.MathUtils.smoothstep(Math.max(tone.r, tone.g, tone.b), 0.05, 0.55), skinDark = dark(skin), hairDark = dark(hair), sheen = hair.clone().multiplyScalar(1.5).lerp(new THREE.Color('#8a7768'), 0.10 + 0.14 * hairDark), glowTone = skin.clone().multiplyScalar(1.30).lerp(new THREE.Color('#d08a5c'), 0.05 + 0.14 * skinDark);
  const bearded = man.whiskers?.beard && !options.bald ? mouthShape(man, options.mood ?? 'calm') : null;
  const roots = man.sides ? new THREE.Color(man.sides) : null;
  for (let i = 0; i < slot.length; i++) {
    const kind = slot[i], x = Math.abs(position[i * 3]), y = position[i * 3 + 1], z = position[i * 3 + 2];
    let flesh = kind === Slot.Skin || kind === Slot.Lip;
    c.copy(palette[kind]);
    if (cloth && (kind === Slot.Skin && y < 0.9 && x < (y > 0.69 ? 0.17 : 0.23) || kind === Slot.Under || kind === Slot.Knit || kind === Slot.White && y < 1 || kind === Slot.Lace && y > 0.1 || kind === Slot.Strap)) { c.copy(cloth); flesh = false; }
    // Only the collar keeps the club's colour; cuffs and the tops of the socks go with what they are on.
    else if (cloth && kind === Slot.Trim) { if (y < 0.95) c.copy(cloth); else if (x > 0.13) c.copy(palette[Slot.Shirt]); }
    else if (kind === Slot.Skin) {
      if (x > 0.18 && y < 1.32 && y > ARM_LOW) {
        if (y < HAND_TOP) { if (glove) { c.copy(glove); flesh = false; } }
        else if (y < BAND_TOP && (tape === 'both' || tape === (position[i * 3] > 0 ? 'left' : 'right'))) { c.set('#f2efe6'); flesh = false; }
        else if (y < BAND_TOP && !options.goalkeeper && (sweatband === 'both' || sweatband === (position[i * 3] > 0 ? 'left' : 'right'))) { c.set(worn.accent); flesh = false; }
        else if (sleeve) { c.copy(sleeve); flesh = false; }
      } else if (y > 1.56) {
        // Flat, clean skin: a breath of warmth on nose, ears and cheeks, darker hollows around the eyes. Hair and lines are painted by the pixel.
        const [hx, hy, hz] = toHead([x, y, z]), at = (px: number, py: number, w: number, h: number) => Math.exp(-(((hx - px) / w) ** 2 + ((hy - py) / h) ** 2));
        const glow = 0.55 * at(0, face.nose.tip[0], 0.014, 0.012) * (hz > 0.09 ? 1 : 0) + 0.40 * at(face.cheek.at[0], face.cheek.at[1] - 0.006, 0.020, 0.014) * (hz > 0.03 ? 1 : 0) + (hx > face.skull[0] + 0.004 ? 0.45 : 0);
        c.lerp(warm, (0.05 + 0.21 * THREE.MathUtils.smoothstep(skin.g, 0.06, 0.35)) * Math.min(1, glow));
        c.multiplyScalar(1 - 0.17 * at(face.eye.at[0] - 0.003, face.eye.at[1] + 0.013, 0.024, 0.015) * (hz > 0.03 ? 1 : 0));
        // Planes that look up and forward are lighter than those that look down or aside.
        const nx = Math.abs(normal[i * 3]), ny = normal[i * 3 + 1], nz = normal[i * 3 + 2], lit = THREE.MathUtils.clamp(0.55 * nz + 0.65 * ny - 0.25 * nx, -1, 1), paint = 0.30 + 0.34 * skinDark;
        if (lit > 0.25) c.lerp(glowTone, Math.min(1, (lit - 0.25) * 1.3) * paint); else c.multiplyScalar(1 - Math.min(1, (0.25 - lit) * 0.9) * 0.24);
      }
    }
    if (kind === Slot.Hair || kind === Slot.Beard) {
      const [hx, hy, hz] = toHead([x, y, z]), ny = normal[i * 3 + 1];
      if (ny > 0.1) c.lerp(sheen, Math.min(1, (ny - 0.1) * 1.2) * (0.35 + 0.45 * hairDark)); else c.multiplyScalar(1 - 0.30 * Math.min(1, 0.1 - ny));
      // Bleached hair is dark where it grows.
      if (roots && kind === Slot.Hair) { const d = Math.hypot(hx / face.skull[0], (hy - face.skullY) / face.skull[1], (hz + 0.016) / face.skull[2]) - 1; c.lerp(roots, 0.9 * (1 - THREE.MathUtils.smoothstep(d, 0.02, 0.16)) * (1 - THREE.MathUtils.smoothstep(hy, 1.762, 1.790))); }
    }
    if (man.gear.earring && kind === Slot.Accent && y > 1.5) c.set('#f2c14e');
    if (tint && tint[i * 3] >= 0) { c.setRGB(tint[i * 3], tint[i * 3 + 1], tint[i * 3 + 2], THREE.LinearSRGBColorSpace); flesh = true; }
    // A long sleeve runs on under the cuff: there it is no stripe.
    if ((options.goalkeeper || look.gear.longSleeves) && kind === Slot.Trim && x > 0.15 && y > 1.15 && y < 1.3) c.copy(palette[Slot.Shirt]).multiplyScalar(0.92);
    // The beard lies deepest at the lip: no bright ledge under the mouth.
    if (bearded && kind === Slot.Beard) { const [hx, hy, hz] = toHead([position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]); if (hz > 0.03 && Math.abs(hx) < 0.06) c.multiplyScalar(0.66 + 0.34 * THREE.MathUtils.smoothstep(-bearded.inside(hx, hy), 0.005, 0.024)); }
    if (options.black) c.setRGB(0, 0, 0);
    if (options.ids) { const white = tint && tint[i * 3 + 2] > 0.35, red = tint && !white && tint[i * 3] > 0.25; c.setRGB(...(kind === Slot.Mouth ? white ? [0, 0, 1] : red ? [0, 1, 1] : [0, 1, 0] : kind === Slot.Lip ? [1, 1, 0] : kind === Slot.Beard ? [1, 0, 1] : kind === Slot.Skin ? [1, 0, 0] : [0, 0, 0]) as [number, number, number]); }
    // Shaded skin stays warm instead of turning grey.
    const deep = options.ids ? 0 : 1 - shade[i];
    data[i * 3] = Math.round(65535 * Math.max(0, c.r * (1 - deep * (flesh ? 0.55 * depth : 0.8))));
    data[i * 3 + 1] = Math.round(65535 * Math.max(0, c.g * (1 - deep * (flesh ? 0.78 * depth : 0.8))));
    data[i * 3 + 2] = Math.round(65535 * Math.max(0, c.b * (1 - deep * (flesh ? 0.85 * depth : 0.8))));
  }
  return new THREE.BufferAttribute(data, 3, true);
}

const lerpTo = THREE.MathUtils.lerp;

/** Colour of tape, boots and bands; one in the colour of the boot would disappear. */
const accentOf = ({ style, look }: PlayerAppearanceRecipe): THREE.Color => new THREE.Color(style.accent === look.gear.bootColor ? '#f4f5ee' : style.accent);
/** Brows turn grey together with hair and beard; they stay a little darker, or the face would lose its frame. */
export const browOf = (man: ComicMan): THREE.Color => { const brow = new THREE.Color(man.brow); return man.grey ? brow.lerp(greyOf(brow, man.grey).multiplyScalar(0.72), 0.94 * THREE.MathUtils.smoothstep(man.grey, 0.08, 0.72)) : brow; };
/** Lips are a deeper tone of the same skin, not paint. */
export const lipOf = (skin: THREE.Color): THREE.Color => { const light = THREE.MathUtils.smoothstep(skin.g, 0.04, 0.35); return skin.clone().multiplyScalar(lerpTo(1.12, 0.84, light)).lerp(new THREE.Color('#b0604c'), lerpTo(0.10, 0.28, light)); };

/** Second colour of the cloth: pattern on the shirt, stripe on the shorts, toe cap of the boot. */
function secondColor({ slot }: FigureLevel, shirt: THREE.Color, stripe: THREE.Color, boot: THREE.Color): THREE.BufferAttribute {
  const data = new Float32Array(slot.length * 3);
  for (let i = 0; i < slot.length; i++) (slot[i] === Slot.Shorts ? stripe : slot[i] === Slot.Boot ? boot : shirt).toArray(data, i * 3);
  return new THREE.BufferAttribute(data, 3);
}

/** A vertex attribute that has the same value everywhere (secondary colour) or on the shirt only (print cell, else -1). */
function constant(count: number, values: readonly number[], where?: (i: number) => boolean): THREE.BufferAttribute {
  const data = new Float32Array(count * values.length).fill(-1);
  for (let i = 0; i < count; i++) if (!where || where(i)) data.set(values, i * values.length);
  return new THREE.BufferAttribute(data, values.length);
}

/**
 * Where a point of the model lies on a player of this height and build, seen from one bone. The factors go into the inverse
 * bind matrices, so size costs nothing while drawing. Muscles and faces are bent into the mesh once (see figure-shape.ts).
 */
function proportions(recipe: PlayerAppearanceRecipe, assets: FigureAssets, man: ComicMan, headScale: number): THREE.Matrix4[] {
  const rest = new Map(assets.bones.map((bone) => [bone.name, bone.rest]));
  const s = recipe.height / 1.82;
  const shoulder = man.build.shoulder, girth = Math.sqrt(shoulder * man.build.depth), headSize = man.head * headScale;
  const about = (pivot: THREE.Vector3, target: THREE.Vector3, x: number, y: number, z: number) =>
    new THREE.Matrix4().makeTranslation(target).multiply(new THREE.Matrix4().makeScale(x, y, z)).multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
  // Long legs under a short trunk or the other way round: neck and ankle stay where they are, the hip between them moves.
  const leg = man.build.leg ?? 1, hip = rest.get('hips')!.y, neck = HEAD.base - HEAD.drop, ankle = rest.get('leftFoot')!.y, lifted = ankle + (hip - ankle) * leg, squeeze = (neck - lifted) / (neck - hip), high = (y: number) => y > hip ? lifted + (y - hip) * squeeze : y > ankle ? ankle + (y - ankle) * leg : y;
  const zero = new THREE.Vector3(), trunk = about(new THREE.Vector3(0, hip, 0), zero.clone().setY(lifted * s), s * shoulder, s * squeeze, s * man.build.depth);
  const headPivot = new THREE.Vector3(0, HEAD.base - HEAD.drop, -0.012), headAt = headPivot.clone().applyMatrix4(trunk);
  const head = about(headPivot, headAt.clone().setY(headAt.y + (man.neck ?? 0) * s), s * headSize, s * headSize, s * headSize);
  return assets.bones.map(({ name, rest: joint }) => {
    if (name === 'head' || name === 'jaw' || name.endsWith('Eye')) return head;
    if (/Arm|Forearm|Hand|Finger|Thumb/.test(name)) {
      const pivot = rest.get(name.startsWith('left') ? 'leftArm' : 'rightArm')!;
      const at = pivot.clone().applyMatrix4(trunk).add(joint.clone().sub(pivot).multiplyScalar(s));
      const wide = /Hand|Finger|Thumb/.test(name) ? s : s * girth;
      return about(joint, at, wide, s, wide);
    }
    // The poses set the ankle at 11 cm for everybody, so boots keep their height above the turf.
    if (/Foot|Toes/.test(name)) { const ankle = rest.get(name.startsWith('left') ? 'leftFoot' : 'rightFoot')!; return about(ankle, ankle.clone().setY(ankle.y * s), 1, 1, 1); }
    if (/Thigh|Shin/.test(name)) return about(joint, joint.clone().setY(high(joint.y) * s), s * girth, s * leg, s * girth);
    return trunk;
  });
}

export function createModelledFootballer(assets: FigureAssets, options: FigureOptions): ProceduralFootballer {
  const { kit, goalkeeper = false } = options;
  const recipe = createAppearanceRecipe(options.identity, options.look, options.equipmentLook);
  const cast = options.man ?? castPlayer(options.identity, options.facts, options.look, options.equipmentLook), glasses = cast.worn?.face === 'goggles';
  // Referee and coach may wear glasses, but no strip on the nose and no paint under the eyes.
  const man = (options.trousers || options.referee) && cast.worn ? { ...cast, worn: glasses ? { face: 'goggles' as const } : undefined } : cast, skinTone = new THREE.Color(man.skin);
  recipe.skin = man.skin; recipe.hair = man.hair; recipe.height = man.heightCm / 100;
  if (!options.man) Object.assign(recipe.style, calmStyle(recipe.style, recipe.look, !!options.look));
  if (options.trousers || options.referee) Object.assign(recipe.style, { baseLayer: 'none', gloves: false, snood: false, wrist: 'none', ankleTape: false, thighTape: 'none', underShorts: false, earring: false, boots: 'neon-sole', accent: '#101820' });
  // Nothing by chance: the pilot says what he wears.
  if (options.man) Object.assign(recipe.style, { baseLayer: 'none', gloves: false, snood: false, wrist: 'none', ankleTape: false, thighTape: 'none', tattoo: man.tattoo ?? 'none', scar: 'none', earring: !!man.gear.earring, accent: man.accent });
  const shapes = proportions(recipe, assets, man, options.headScale ?? 1);
  // A longer neck lifts the skin of the head, not the joint the poses turn it about.
  const at = assets.bones.map((bone, i) => { const spot = bone.rest.clone().applyMatrix4(shapes[i]); if (bone.name === 'head') spot.y -= (man.neck ?? 0) * recipe.height / 1.82; return spot; });
  const bones = assets.bones.map(({ name }) => { const bone = new THREE.Bone(); bone.name = name; return bone; });
  const reset = () => assets.bones.forEach(({ parent }, i) => {
    bones[i].position.copy(at[i]); bones[i].quaternion.identity(); bones[i].scale.setScalar(1);
    if (parent >= 0) bones[i].position.sub(at[parent]);
  });
  assets.bones.forEach(({ parent }, i) => { if (parent >= 0) bones[parent].add(bones[i]); });
  reset();
  const named = Object.fromEntries(bones.map((bone) => [bone.name, bone])) as Record<string, THREE.Bone>;
  const helpers = {} as HelperBones;
  // Poses reset and remember every bone in `joints`; the helpers are kept apart.
  for (const name of HELPER_BONES) { helpers[name] = named[name]; delete named[name]; }
  const joints = named as unknown as ProceduralFootballer['joints'];

  const print = options.backName ? acquirePrint(kit, options.kitNumber ?? 10, options.backName, options.crest) : null;
  const second = new THREE.Color(kit.secondary);
  const geometries = new Map<FootballerDetail, THREE.BufferGeometry>();
  const build = (wanted: FootballerDetail): THREE.BufferGeometry => {
    const detail = availableDetail(assets, wanted);
    let geometry = geometries.get(detail);
    if (geometry) return geometry;
    const level = composeComic(assets, detail, man, [...gearPartsOf(recipe.style, recipe.look, goalkeeper), ...(options.captain ? ['armband'] : []), ...(options.trousers ? ['trousers', 'trainers'] : []), ...(options.trousers || options.referee ? ['collar-polo'] : [])], options.mood ?? 'calm', { skin: skinTone, brow: browOf(man), lip: lipOf(skinTone), around: options.bald ? undefined : aroundLips(man) }, { ...options, sleeved: goalkeeper || recipe.look.gear.longSleeves, arms: armWear(recipe, options) }), count = level.slot.length;
    geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(level.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(level.normal, 3));
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(level.skinIndex, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(level.skinWeight, 4));
    geometry.setAttribute('faceMotion', new THREE.BufferAttribute(new Uint8Array(count * 2), 2));
    geometry.setIndex(new THREE.BufferAttribute(level.index, 1));
    geometry.setAttribute('color', playerColors(level, recipe, options, man, detail === 'far'));
    geometry.setAttribute('kitA', kitCoordinates(level, KIT_PATTERN_ID[kit.pattern] ?? 0, sleeveColor(recipe, kit, goalkeeper) !== null, goalkeeper || recipe.style.gloves, !!options.trousers, recipe.style.boots === 'two-tone'));
    geometry.setAttribute('kitB', secondColor(level, second, new THREE.Color(kit.trim), accentOf(recipe)));
    geometry.setAttribute('printUv', constant(count, print?.uv ?? [-1, -1, -1, -1], (i) => level.slot[i] === Slot.Shirt));
    geometries.set(detail, geometry);
    return geometry;
  };

  const own = createFootballerMaterial(true);
  own.material.roughness = 0.72;
  own.traces.set(0, 0, 0, (recipe.seed % 997) / 997);
  const mesh = new THREE.SkinnedMesh(build(options.detail ?? 'near'), own.material);
  mesh.name = `footballer-${recipe.seed}`;
  mesh.add(joints.hips);
  const skeleton = new THREE.Skeleton(bones, shapes.map((shape, i) => new THREE.Matrix4().makeTranslation(-at[i].x, -at[i].y, -at[i].z).multiply(shape)));
  // The inverse matrices carry the build of the player, so the rest pose cannot be read back from them.
  skeleton.pose = reset;
  mesh.bind(skeleton, new THREE.Matrix4());
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  let mouth = 0, shown = options.detail ?? 'near';
  const cover = { armsCovered: sleeveColor(recipe, kit, goalkeeper) !== null, trousers: !!options.trousers };
  const mark = () => { setSkinMarks(own.marks, recipe, cover, shown, man.face); if (own.marks.tape.w) { const c = tapeColor(recipe.style.accent, skinTone, kit); own.marks.tape.set(c.r, c.g, c.b, own.marks.tape.w); } };
  mark(); setFacePaint(own.paint, man, options.mood ?? 'calm', !!options.bald);
  if (options.black || options.ids) own.paint[0].w = own.paint[3].w = own.paint[6].x = own.paint[7].w = 0;
  return {
    mesh, joints, recipe, hipHeight: joints.hips.position.y, thighLength: -joints.leftShin.position.y, shinLength: -joints.leftFoot.position.y,
    footedness: options.leftFooted ? -1 : 1, goalkeeper, man, headForm: headForm(assets, man, at[assets.bones.findIndex((bone) => bone.name === 'head')].y),
    get detail() { return shown; },
    setDetail(level) { shown = typeof level === 'boolean' ? level ? 'near' : 'far' : level; mesh.geometry = build(shown); mark(); },
    setTraces(traces) { own.traces.set(traces.mud, traces.wet, traces.sweat, traces.seed); },
    setExpression(jaw) { mouth = jaw * 110; },
    setBib(color, share) { setBibColor(own.bib, color, share); },
    finishPose(action: string, speed: number, gaze?: { x: number; y: number; z: number }, celebrationGrip = 0.9, hands?: { left: number; right: number }) {
      const grip = goalkeeper && action.startsWith('keeper-') ? action === 'keeper-punch' ? 1 : 0.05
        : action === 'celebrate' ? celebrationGrip : action === 'keeper-throw' || action === 'keeper-roll' ? 0.1 : 0.5 + 0.35 * THREE.MathUtils.smoothstep(speed, 3, 7);
      poseHelperBones(joints, helpers, { leftGrip: hands?.left ?? grip, rightGrip: hands?.right ?? grip, mouth, gaze });
    },
    destroy() {
      for (const geometry of geometries.values()) geometry.dispose();
      geometries.clear(); skeleton.dispose(); mesh.removeFromParent();
      own.material.dispose();
      print?.release();
    },
  };
}

/** The figure of a player in the match: the modelled one when it is loaded and wanted, otherwise the one built in code. */
export function createMatchFootballer(player: Player, kit: KitDesign, modelled: boolean, compact: boolean, captain: boolean, detail: FootballerDetail, crest?: ShirtCrest): ProceduralFootballer {
  const assets = modelled && !compact ? figureAssets() : null;
  if (!assets) return createPlayerFootballer(player, kit, compact, captain, detail, crest);
  return createModelledFootballer(assets, {
    identity: player.visuals, kit, kitNumber: player.kitNumber, goalkeeper: player.positionGroup === 'GK', leftFooted: player.foot === 'Left',
    backName: player.lastName || player.firstName, look: player.appearanceOverride, equipmentLook: player.equipment?.look, captain, detail, crest, facts: factsOf(player),
  });
}

/** Referee and coach are grown men with a sober haircut; everything follows from the seed. */
const official = (identity: PlayerVisualIdentity): PlayerVisualIdentity => ({
  ...dealIdentity({ ...identity, headAccessory: 'none', longSleeves: false, wristTape: 'none' }, { age: 34 + identity.seed % 12, physical: 50, personality: 'professional' }, []), hairStyle: SOBER_HAIR[identity.seed % SOBER_HAIR.length], facialHair: [0, 1, 1, 4, 2][identity.seed % 5],
});
const SOBER_HAIR = ['crop', 'side-part', 'slick-back', 'buzz', 'bald', 'textured-crop'].map((style) => PLAYER_HAIR_STYLES.indexOf(style as (typeof PLAYER_HAIR_STYLES)[number]));

export function createRefereeFigure(identity: PlayerVisualIdentity, kit: KitDesign, modelled: boolean): ProceduralFootballer {
  const assets = modelled ? figureAssets() : null;
  return assets ? createModelledFootballer(assets, { identity: { ...official(identity), bootColor: '#1b1e23' }, facts: { age: 34 + identity.seed % 12 }, kit, kitNumber: 0, detail: 'medium', referee: true }) : createProceduralFootballer(identity, kit, 0);
}

/** The coach: a figure of the same factory in a dark tracksuit with a touch of his club's colour. */
export function createCoachFigure(identity: PlayerVisualIdentity, clubKit: KitDesign, modelled: boolean): ProceduralFootballer {
  const jacket = `#${new THREE.Color(clubKit.shirt).lerp(new THREE.Color('#0d1117'), 0.72).getHexString()}`, trousers = '#14181e';
  const kit: KitDesign = { ...clubKit, pattern: 'solid', shirt: jacket, secondary: jacket, shorts: trousers, socks: trousers, number: jacket, trim: clubKit.shirt };
  const dressed: PlayerVisualIdentity = { ...identity, longSleeves: true, wristTape: 'none', headAccessory: 'none', bootColor: '#1b1e23', hairStyle: [1, 2, 8, 14][identity.seed % 4], hairColor: identity.hairColor % 4, facialHair: identity.facialHair % 4 };
  const assets = modelled ? figureAssets() : null;
  return assets ? createModelledFootballer(assets, { identity: { ...dressed, headShape: official(identity).headShape, hairStyle: official(identity).hairStyle }, facts: { age: 42 + identity.seed % 16, physical: 45, pace: 40 }, kit, kitNumber: 0, detail: 'medium', trousers }) : createProceduralFootballer(dressed, kit, 0, false, false, false, '', undefined, undefined, false, 'medium', undefined, trousers);
}
