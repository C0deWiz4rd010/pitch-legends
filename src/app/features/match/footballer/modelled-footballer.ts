import * as THREE from 'three';
import { EYE_COLORS } from '../../../data/player-look-catalog';
import { Player } from '../../../models/player.model';
import { KitDesign, PLAYER_HAIR_STYLES, PlayerLook, PlayerVisualIdentity } from '../../../models/visual.model';
import { acquirePrint, createFootballerMaterial, KIT_PATTERN_ID, setBibColor, ShirtCrest, Surface } from '../player-material';
import { createAppearanceRecipe, createPlayerFootballer, createProceduralFootballer, FootballerDetail, PlayerAppearanceRecipe, ProceduralFootballer } from '../three-player.factory';
import { availableDetail, FigureAssets, figureAssets, FigureLevel } from './figure-assets';
import { composeFigure, gearPartsOf, wearTrousers } from './figure-shape';
import { HELPER_BONES, HelperBones, poseHelperBones } from './helper-bones';
import { setSkinMarks } from './skin-marks';

/** What a corner of the model is made of; the order is the one of SLOTS in the Blender script. */
const enum Slot { Skin, Shirt, Shorts, Sock, Trim, Boot, Sole, Hair, White, Iris, Pupil, Lip, Lace, Fade, Mouth, Brow, Beard, Gear, Accent, Under, Glove, Strap, Knit }
const SLOT_COUNT = 23;
const SHIRT_HALF = 0.186, SHIRT_LOW = 0.90, SHIRT_HEIGHT = 0.56;
const GLOVE_COLORS = ['#f5f1d7', '#e1ff70', '#4ccbd4', '#4ccbd4', '#f5f1d7', '#e1ff70'];
const ARMBAND = '#ffd23f';
/** What lies under long trousers, or becomes part of them. */
const TROUSER_LEG: ReadonlySet<number> = new Set([Slot.Skin, Slot.Sock, Slot.Trim, Slot.Under, Slot.Lace, Slot.White]);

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
  /** Colour of a tracksuit: long sleeves and long trousers over boots and socks (the coach). */
  trousers?: string;
}

/** Shirt coordinates, pattern and the kind of surface of every corner. */
function kitCoordinates(level: FigureLevel, pattern: number, longSleeves: boolean, gloved: boolean, trousers: boolean): THREE.BufferAttribute {
  const { slot, position } = level, data = new Float32Array(slot.length * 4);
  for (let i = 0; i < slot.length; i++) {
    const kind = slot[i], x = position[i * 3], y = position[i * 3 + 1];
    const arm = kind === Slot.Skin && Math.abs(x) > 0.18 && y < 1.32;
    let surface: Surface = Surface.Other;
    if (kind === Slot.Shirt || kind === Slot.Shorts || kind === Slot.Sock || kind === Slot.Trim || kind === Slot.Under || kind === Slot.Knit) surface = Surface.Fabric;
    else if (kind === Slot.Skin || kind === Slot.Lip || kind === Slot.Fade) surface = arm && y < HAND_TOP ? gloved ? Surface.Other : Surface.Skin : arm && longSleeves ? Surface.Fabric : Surface.Skin;
    if (trousers && kind === Slot.Skin && y < 0.9 && Math.abs(x) < 0.23) surface = Surface.Fabric;
    else if (kind === Slot.Boot || kind === Slot.Glove || kind === Slot.Accent && y < BOOT_TOP) surface = Surface.Leather;
    if (kind === Slot.Shirt) { data[i * 4] = x / SHIRT_HALF; data[i * 4 + 1] = (y - SHIRT_LOW) / SHIRT_HEIGHT; data[i * 4 + 2] = pattern; }
    data[i * 4 + 3] = surface;
  }
  return new THREE.BufferAttribute(data, 4);
}
const HAND_TOP = 0.955;
/** The ear stud has the accent colour of the boots, but it is no leather. */
const BOOT_TOP = 0.3;

/** What covers the forearms: a long shirt sleeve, always for keepers, or the sleeve of a base layer; null for bare skin. */
function sleeveColor(recipe: PlayerAppearanceRecipe, kit: KitDesign, goalkeeper: boolean): string | null {
  if (recipe.look.gear.longSleeves || goalkeeper) return kit.shirt;
  return { none: null, black: '#15191f', white: '#eef1ee', trim: kit.trim }[recipe.style.baseLayer];
}

/** Colours of one player: his kit, skin and hair, darkened where the model has creases and cover. */
function playerColors(level: FigureLevel, recipe: PlayerAppearanceRecipe, options: FigureOptions, far: boolean): THREE.BufferAttribute {
  const { kit } = options, { look, style: worn } = recipe;
  const skin = new THREE.Color(recipe.skin), hair = new THREE.Color(recipe.hair), warm = new THREE.Color('#b5523c');
  const style = PLAYER_HAIR_STYLES[look.hair.style];
  const palette: THREE.Color[] = new Array(SLOT_COUNT);
  palette[Slot.Skin] = skin;
  palette[Slot.Shirt] = new THREE.Color(kit.shirt); palette[Slot.Shorts] = new THREE.Color(kit.shorts);
  palette[Slot.Sock] = new THREE.Color(kit.socks); palette[Slot.Trim] = new THREE.Color(kit.trim);
  palette[Slot.Boot] = new THREE.Color(look.gear.bootColor); palette[Slot.Sole] = new THREE.Color(worn.boots !== 'neon-sole' ? '#1c2226' : worn.accent === '#101820' ? '#c8ff3e' : worn.accent);
  // An accent in the colour of the boot would disappear.
  palette[Slot.Accent] = new THREE.Color(worn.accent === look.gear.bootColor ? '#f4f5ee' : worn.accent); palette[Slot.Knit] = palette[Slot.Boot].clone().multiplyScalar(0.6);
  palette[Slot.Under] = new THREE.Color(kit.shorts).lerp(new THREE.Color(kit.trim), 0.17);
  palette[Slot.Hair] = hair; palette[Slot.White] = far ? skin.clone().multiplyScalar(0.3) : new THREE.Color('#f3f1ec');
  // Far away the model has no iris: a dark eye reads better than a white one.
  palette[Slot.Iris] = new THREE.Color(EYE_COLORS[look.face.detailSeed % EYE_COLORS.length]); palette[Slot.Pupil] = new THREE.Color('#0b0a0a');
  palette[Slot.Lip] = skin.clone().lerp(new THREE.Color('#9c4a42'), 0.38); palette[Slot.Lace] = new THREE.Color('#fdf6ea');
  palette[Slot.Fade] = skin.clone().lerp(hair, style === 'buzz' ? 0.66 : 0.55); palette[Slot.Gear] = new THREE.Color('#1c2733'); palette[Slot.Mouth] = new THREE.Color('#54231d');
  const glove = options.goalkeeper ? new THREE.Color(GLOVE_COLORS[look.gear.gloves % GLOVE_COLORS.length]) : worn.gloves ? new THREE.Color('#171b22') : null;
  palette[Slot.Glove] = glove ?? skin; palette[Slot.Strap] = palette[Slot.Glove].clone().lerp(new THREE.Color('#111d28'), 0.54);
  const sweatband = options.trousers || worn.wrist === 'none' ? 'none' : worn.wrist === 'double-sweatband' ? 'both' : recipe.seed % 2 === 0 ? 'left' : 'right';
  const band = options.captain ? new THREE.Color(ARMBAND) : null;
  // Beards and brows grow darker than the hair and let the skin through; bleached hair does not bleach them.
  const beard = [0, 0.32, 0.08, 0.14, 0.4, 0.5][look.hair.beard];
  const whiskers = hair.r > skin.r ? skin.clone().multiplyScalar(0.35) : hair.clone().lerp(skin.clone().multiplyScalar(0.35), 0.45);
  palette[Slot.Brow] = hair.clone().lerp(whiskers, hair.r > skin.r ? 0.85 : 0.4); palette[Slot.Beard] = hair.clone().lerp(whiskers, hair.r > skin.r ? 0.8 : 0.35);
  // A short beard lets the skin through.
  if (look.hair.beard === 4) palette[Slot.Beard].lerp(skin, 0.28);
  const tape = look.gear.tape, covered = sleeveColor(recipe, kit, !!options.goalkeeper), sleeve = covered ? new THREE.Color(covered) : null;
  // Dark skin has little left to lose in the creases.
  const depth = 0.45 + 0.55 * Math.min(1, Math.max(skin.r, skin.g, skin.b) / 0.6);
  const cloth = options.trousers ? new THREE.Color(options.trousers) : null;
  if (cloth) palette[Slot.Accent] = palette[Slot.Boot].clone().multiplyScalar(1.6);
  const { slot, shade, position } = level, data = new Uint16Array(slot.length * 3), c = new THREE.Color();
  for (let i = 0; i < slot.length; i++) {
    const kind = slot[i], x = Math.abs(position[i * 3]), y = position[i * 3 + 1], z = position[i * 3 + 2];
    let flesh = kind === Slot.Skin || kind === Slot.Lip;
    c.copy(palette[kind]);
    if (cloth && (kind === Slot.Skin && y < 0.9 && x < 0.23 || kind === Slot.Under || kind === Slot.Knit || kind === Slot.White && y < 1 || kind === Slot.Lace && y > 0.1 || kind === Slot.Strap)) { c.copy(cloth); flesh = false; }
    // Only the collar keeps the club's colour; cuffs and the tops of the socks go with what they are on.
    else if (cloth && kind === Slot.Trim) { if (y < 0.95) c.copy(cloth); else if (x > 0.13) c.copy(palette[Slot.Shirt]); }
    else if (kind === Slot.Skin) {
      if (x > 0.18 && y < 1.32) {
        if (y < HAND_TOP) { if (glove) { c.copy(glove); flesh = false; } }
        else if (y < 1.0 && (tape === 'both' || tape === (position[i * 3] > 0 ? 'left' : 'right'))) { c.set('#f2efe6'); flesh = false; }
        else if (y < 1.0 && !options.goalkeeper && (sweatband === 'both' || sweatband === (position[i * 3] > 0 ? 'left' : 'right'))) { c.set(worn.accent); flesh = false; }
        else if (sleeve) { c.copy(sleeve); flesh = false; }
      } else if (y > 1.56) {
        const cheek = z > 0.03 ? Math.exp(-(((x - 0.05) / 0.02) ** 2 + ((y - 1.652) / 0.018) ** 2)) : 0;
        const nose = z > 0.09 ? Math.exp(-((x / 0.012) ** 2 + ((y - 1.652) / 0.012) ** 2)) : 0;
        c.lerp(warm, Math.min(0.34, 0.26 * cheek + 0.3 * nose + (x > 0.093 ? 0.18 : 0)) * 0.8);
        if (beard) {
          const jaw = THREE.MathUtils.smoothstep(z, -0.01, 0.03) * (1 - THREE.MathUtils.smoothstep(y - x * 0.55, 1.612, 1.634)) * THREE.MathUtils.smoothstep(y, 1.562, 1.576);
          const moustache = z > 0.08 && x < 0.034 ? THREE.MathUtils.smoothstep(y, 1.626, 1.631) * (1 - THREE.MathUtils.smoothstep(y, 1.636, 1.642)) : 0;
          c.lerp(whiskers, beard * Math.max(jaw, moustache));
        }
      }
    }
    if (band && kind === Slot.Trim && position[i * 3] > 0.15 && y > 1.15 && y < 1.3) c.copy(band);
    // Shaded skin stays warm instead of turning grey.
    const deep = 1 - shade[i];
    data[i * 3] = Math.round(65535 * Math.max(0, c.r * (1 - deep * (flesh ? 0.55 * depth : 0.8))));
    data[i * 3 + 1] = Math.round(65535 * Math.max(0, c.g * (1 - deep * (flesh ? 0.78 * depth : 0.8))));
    data[i * 3 + 2] = Math.round(65535 * Math.max(0, c.b * (1 - deep * (flesh ? 0.85 * depth : 0.8))));
  }
  return new THREE.BufferAttribute(data, 3, true);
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
function proportions(recipe: PlayerAppearanceRecipe, assets: FigureAssets): THREE.Matrix4[] {
  const rest = new Map(assets.bones.map((bone) => [bone.name, bone.rest]));
  const s = recipe.height / 1.82;
  const frame = { lean: 0.96, balanced: 1, compact: 1.03, powerful: 1.05 }[recipe.look.body.frame];
  const girth = frame * (recipe.identity.bodyBuild === 'strong' ? 1.04 : recipe.identity.bodyBuild === 'slim' ? 0.96 : 1);
  const about = (pivot: THREE.Vector3, target: THREE.Vector3, x: number, y: number, z: number) =>
    new THREE.Matrix4().makeTranslation(target).multiply(new THREE.Matrix4().makeScale(x, y, z)).multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
  const zero = new THREE.Vector3(), trunk = about(zero, zero, s * girth, s, s * girth);
  const headPivot = rest.get('head')!, headAt = headPivot.clone().applyMatrix4(trunk);
  const head = about(headPivot, headAt, s * recipe.headWidth / 0.246, s, s * recipe.headDepth / 0.245);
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
    if (/Thigh|Shin/.test(name)) return about(joint, joint.clone().setY(joint.y * s), s * girth, s, s * girth);
    return trunk;
  });
}

export function createModelledFootballer(assets: FigureAssets, options: FigureOptions): ProceduralFootballer {
  const { kit, goalkeeper = false } = options;
  const recipe = createAppearanceRecipe(options.identity, options.look, options.equipmentLook);
  const shapes = proportions(recipe, assets);
  const at = assets.bones.map((bone, i) => bone.rest.clone().applyMatrix4(shapes[i]));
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
    const level = composeFigure(assets, detail, recipe.look, gearPartsOf(recipe.style, recipe.look, goalkeeper)), count = level.slot.length;
    if (options.trousers) wearTrousers(level, (i) => level.slot[i] === Slot.Shorts ? 'top' : TROUSER_LEG.has(level.slot[i]) ? 'leg' : null);
    geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(level.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(level.normal, 3));
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(level.skinIndex, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(level.skinWeight, 4));
    geometry.setAttribute('faceMotion', new THREE.BufferAttribute(new Uint8Array(count * 2), 2));
    geometry.setIndex(new THREE.BufferAttribute(level.index, 1));
    geometry.setAttribute('color', playerColors(level, recipe, options, detail === 'far'));
    geometry.setAttribute('kitA', kitCoordinates(level, KIT_PATTERN_ID[kit.pattern] ?? 0, sleeveColor(recipe, kit, goalkeeper) !== null, goalkeeper || recipe.style.gloves, !!options.trousers));
    geometry.setAttribute('kitB', constant(count, [second.r, second.g, second.b]));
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
  setSkinMarks(own.marks, recipe, cover, shown);
  return {
    mesh, joints, recipe, hipHeight: joints.hips.position.y, thighLength: -joints.leftShin.position.y, shinLength: -joints.leftFoot.position.y,
    footedness: options.leftFooted ? -1 : 1, goalkeeper,
    get detail() { return shown; },
    setDetail(level) { shown = typeof level === 'boolean' ? level ? 'near' : 'far' : level; mesh.geometry = build(shown); setSkinMarks(own.marks, recipe, cover, shown); },
    setTraces(traces) { own.traces.set(traces.mud, traces.wet, traces.sweat, traces.seed); },
    setExpression(jaw) { mouth = jaw * 110; },
    setBib(color, share) { setBibColor(own.bib, color, share); },
    finishPose(action, speed, gaze, celebrationGrip = 0.9) {
      const grip = goalkeeper && action.startsWith('keeper-') ? action === 'keeper-punch' ? 1 : 0.05
        : action === 'celebrate' ? celebrationGrip : action === 'keeper-throw' || action === 'keeper-roll' ? 0.1 : 0.3 + 0.4 * THREE.MathUtils.smoothstep(speed, 3, 7);
      poseHelperBones(joints, helpers, { leftGrip: grip, rightGrip: grip, mouth, gaze });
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
    backName: player.lastName || player.firstName, look: player.appearanceOverride, equipmentLook: player.equipment?.look, captain, detail, crest,
  });
}

export function createRefereeFigure(identity: PlayerVisualIdentity, kit: KitDesign, modelled: boolean): ProceduralFootballer {
  const assets = modelled ? figureAssets() : null;
  return assets ? createModelledFootballer(assets, { identity, kit, kitNumber: 0, detail: 'medium' }) : createProceduralFootballer(identity, kit, 0);
}

/** The coach: a figure of the same factory in a dark tracksuit with a touch of his club's colour. */
export function createCoachFigure(identity: PlayerVisualIdentity, clubKit: KitDesign, modelled: boolean): ProceduralFootballer {
  const jacket = `#${new THREE.Color(clubKit.shirt).lerp(new THREE.Color('#0d1117'), 0.72).getHexString()}`, trousers = '#14181e';
  const kit: KitDesign = { ...clubKit, pattern: 'solid', shirt: jacket, secondary: jacket, shorts: trousers, socks: trousers, number: jacket, trim: clubKit.shirt };
  const dressed: PlayerVisualIdentity = { ...identity, longSleeves: true, wristTape: 'none', headAccessory: 'none', bootColor: '#1b1e23', hairStyle: [1, 2, 8, 14][identity.seed % 4], hairColor: identity.hairColor % 4, facialHair: identity.facialHair % 4 };
  const assets = modelled ? figureAssets() : null;
  return assets ? createModelledFootballer(assets, { identity: dressed, kit, kitNumber: 0, detail: 'medium', trousers }) : createProceduralFootballer(dressed, kit, 0, false, false, false, '', undefined, undefined, false, 'medium', undefined, trousers);
}
