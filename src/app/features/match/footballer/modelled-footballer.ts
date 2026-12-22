import * as THREE from 'three';
import { Player } from '../../../models/player.model';
import { KitDesign, PLAYER_HAIR_STYLES, PlayerLook, PlayerVisualIdentity } from '../../../models/visual.model';
import { acquirePrint, createFootballerMaterial, KIT_PATTERN_ID, ShirtCrest, Surface } from '../player-material';
import { createAppearanceRecipe, createPlayerFootballer, createProceduralFootballer, FootballerDetail, PlayerAppearanceRecipe, ProceduralFootballer } from '../three-player.factory';
import { FigureAssets, figureAssets, FigureLevel } from './figure-assets';
import { HELPER_BONES, HelperBones, poseHelperBones } from './helper-bones';

/** What a corner of the model is made of; the order is the one of SLOTS in the Blender script. */
const enum Slot { Skin, Shirt, Shorts, Sock, Trim, Boot, Sole, Hair, White, Iris, Pupil, Lip, Lace, Fade, Mouth }
const SLOT_COUNT = 15;
const SHIRT_HALF = 0.186, SHIRT_LOW = 0.90, SHIRT_HEIGHT = 0.56;
const IRIS_COLORS = ['#4a3020', '#5b6f8a', '#4a6b3a', '#6b4a28'];
const GLOVE_COLORS = ['#f5f1d7', '#e1ff70', '#4ccbd4', '#4ccbd4', '#f5f1d7', '#e1ff70'];
const ARMBAND = '#ffd23f';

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
}

/** Shirt coordinates and surface kinds depend on the pattern only and are shared by a whole team. */
const KIT_ATTRIBUTES = new WeakMap<FigureLevel, Map<string, THREE.BufferAttribute>>();

function kitCoordinates(level: FigureLevel, pattern: number, longSleeves: boolean, goalkeeper: boolean): THREE.BufferAttribute {
  let store = KIT_ATTRIBUTES.get(level);
  if (!store) KIT_ATTRIBUTES.set(level, store = new Map());
  const key = `${pattern}|${longSleeves}|${goalkeeper}`;
  let attribute = store.get(key);
  if (attribute) return attribute;
  const { slot } = level, position = level.attributes.position, data = new Float32Array(slot.length * 4);
  for (let i = 0; i < slot.length; i++) {
    const kind = slot[i], x = position.getX(i), y = position.getY(i);
    const arm = kind === Slot.Skin && Math.abs(x) > 0.18 && y < 1.32;
    let surface: Surface = Surface.Other;
    if (kind === Slot.Shirt || kind === Slot.Shorts || kind === Slot.Sock || kind === Slot.Trim) surface = Surface.Fabric;
    else if (kind === Slot.Skin || kind === Slot.Lip || kind === Slot.Fade) surface = arm && y < HAND_TOP ? goalkeeper ? Surface.Other : Surface.Skin : arm && longSleeves ? Surface.Fabric : Surface.Skin;
    if (kind === Slot.Shirt) { data[i * 4] = x / SHIRT_HALF; data[i * 4 + 1] = (y - SHIRT_LOW) / SHIRT_HEIGHT; data[i * 4 + 2] = pattern; }
    data[i * 4 + 3] = surface;
  }
  attribute = new THREE.BufferAttribute(data, 4);
  store.set(key, attribute);
  return attribute;
}
const HAND_TOP = 0.955;

/** Colours of one player: his kit, skin and hair, darkened where the model has creases and cover. */
function playerColors(level: FigureLevel, recipe: PlayerAppearanceRecipe, options: FigureOptions): THREE.BufferAttribute {
  const { kit } = options, { look } = recipe;
  const skin = new THREE.Color(recipe.skin), hair = new THREE.Color(recipe.hair), warm = new THREE.Color('#b5523c');
  const style = PLAYER_HAIR_STYLES[look.hair.style];
  // Until every hairstyle has a model of its own, bald and shaved heads show as skin and stubble.
  const top = style === 'bald' ? skin.clone() : style === 'buzz' ? skin.clone().lerp(hair, 0.62) : hair;
  const palette: THREE.Color[] = new Array(SLOT_COUNT);
  palette[Slot.Skin] = skin;
  palette[Slot.Shirt] = new THREE.Color(kit.shirt); palette[Slot.Shorts] = new THREE.Color(kit.shorts);
  palette[Slot.Sock] = new THREE.Color(kit.socks); palette[Slot.Trim] = new THREE.Color(kit.trim);
  palette[Slot.Boot] = new THREE.Color(look.gear.bootColor); palette[Slot.Sole] = new THREE.Color('#1c2226');
  palette[Slot.Hair] = top; palette[Slot.White] = new THREE.Color('#f3f1ec');
  palette[Slot.Iris] = new THREE.Color(IRIS_COLORS[look.face.eyes % IRIS_COLORS.length]); palette[Slot.Pupil] = new THREE.Color('#0b0a0a');
  palette[Slot.Lip] = skin.clone().lerp(new THREE.Color('#9c4a42'), 0.38); palette[Slot.Lace] = new THREE.Color('#fdf6ea');
  palette[Slot.Fade] = style === 'bald' ? skin : skin.clone().lerp(hair, 0.55); palette[Slot.Mouth] = new THREE.Color('#54231d');
  const glove = options.goalkeeper ? new THREE.Color(GLOVE_COLORS[look.gear.gloves % GLOVE_COLORS.length]) : null;
  const band = options.captain ? new THREE.Color(ARMBAND) : null;
  // Beards and brows grow darker than the hair and let the skin through; bleached hair does not bleach them.
  const beard = look.hair.beard === 0 ? 0 : look.hair.beard === 1 ? 0.25 : 0.5;
  const whiskers = hair.r > skin.r ? skin.clone().multiplyScalar(0.35) : hair.clone().lerp(skin.clone().multiplyScalar(0.35), 0.45);
  // Dark skin has little left to lose in the creases.
  const depth = 0.45 + 0.55 * Math.min(1, Math.max(skin.r, skin.g, skin.b) / 0.6);
  const { slot, shade } = level, position = level.attributes.position, data = new Uint16Array(slot.length * 3), c = new THREE.Color();
  for (let i = 0; i < slot.length; i++) {
    const kind = slot[i], x = Math.abs(position.getX(i)), y = position.getY(i), z = position.getZ(i);
    let flesh = kind === Slot.Skin || kind === Slot.Lip;
    c.copy(palette[kind]);
    // Brows and lashes share the slot of the hair but never go bald.
    if (kind === Slot.Hair && y < 1.735 && z > 0.05) c.copy(hair).lerp(whiskers, hair.r > skin.r ? 0.85 : 0.4);
    if (kind === Slot.Skin) {
      if (x > 0.18 && y < 1.32) {
        if (y < HAND_TOP) { if (glove) { c.copy(glove); flesh = false; } }
        else if (look.gear.longSleeves) { c.copy(palette[Slot.Shirt]); flesh = false; }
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
    if (band && kind === Slot.Trim && position.getX(i) > 0.15 && y > 1.15 && y < 1.3) c.copy(band);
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
 * bind matrices, so all players share one geometry on the GPU and size and build cost nothing while drawing.
 */
function proportions(recipe: PlayerAppearanceRecipe, assets: FigureAssets): THREE.Matrix4[] {
  const rest = new Map(assets.bones.map((bone) => [bone.name, bone.rest]));
  const s = recipe.height / 1.82;
  const frame = { lean: 0.95, balanced: 1, compact: 1.04, powerful: 1.07 }[recipe.look.body.frame];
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
  const build = (detail: FootballerDetail): THREE.BufferGeometry => {
    let geometry = geometries.get(detail);
    if (geometry) return geometry;
    const level = assets.levels[detail], position = level.attributes.position;
    geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(level.attributes)) geometry.setAttribute(name, attribute);
    geometry.setIndex(level.index);
    geometry.setAttribute('color', playerColors(level, recipe, options));
    geometry.setAttribute('kitA', kitCoordinates(level, KIT_PATTERN_ID[kit.pattern] ?? 0, recipe.look.gear.longSleeves, goalkeeper));
    geometry.setAttribute('kitB', constant(level.slot.length, [second.r, second.g, second.b]));
    geometry.setAttribute('printUv', constant(level.slot.length, print?.uv ?? [-1, -1, -1, -1], (i) => level.slot[i] === Slot.Shirt && Math.abs(position.getX(i)) < 0.16));
    geometries.set(detail, geometry);
    return geometry;
  };

  const own = createFootballerMaterial();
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
  let mouth = 0;
  return {
    mesh, joints, recipe, hipHeight: joints.hips.position.y, thighLength: -joints.leftShin.position.y, shinLength: -joints.leftFoot.position.y,
    footedness: options.leftFooted ? -1 : 1, goalkeeper,
    setDetail(level) { mesh.geometry = build(typeof level === 'boolean' ? level ? 'near' : 'far' : level); },
    setTraces(traces) { own.traces.set(traces.mud, traces.wet, traces.sweat, traces.seed); },
    setExpression(jaw) { mouth = jaw * 110; },
    finishPose(action, speed, gaze) {
      const grip = goalkeeper && action.startsWith('keeper-') ? action === 'keeper-punch' ? 1 : 0.05
        : action === 'celebrate' ? 0.9 : action === 'keeper-throw' ? 0.1 : 0.3 + 0.4 * THREE.MathUtils.smoothstep(speed, 3, 7);
      poseHelperBones(joints, helpers, { leftGrip: grip, rightGrip: grip, mouth, gaze });
    },
    destroy() {
      for (const geometry of geometries.values()) {
        // Shape and kit data belong to all players: only what is his own may leave the GPU.
        for (const name of ['position', 'normal', 'skinIndex', 'skinWeight', 'faceMotion', 'kitA']) geometry.deleteAttribute(name);
        geometry.setIndex(null);
        geometry.dispose();
      }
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
