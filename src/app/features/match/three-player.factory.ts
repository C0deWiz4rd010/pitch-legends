import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { PlayerLook, PlayerVisualIdentity, KitDesign } from '../../models/visual.model';
import { Player } from '../../models/player.model';
import { HAIR_COLORS, SKIN_COLORS, resolvePlayerLook } from '../../core/player-appearance';
import type { HeadForm } from './footballer/head-spots';
import type { ComicMan } from './footballer/men';
import { formOf } from '../../core/player-casting';
import { hash32 } from '../../core/visual-identity';
import { blendJointSkin } from './joint-skinning';
import { buildHead } from './player-head';
import { buildBody } from './player-body';
import { PlayerStyle, createPlayerStyle } from '../../core/player-style';
import { KIT_PATTERN_ID, PlayerTraces, PrintCell, ShirtCrest, Surface, acquirePrint, createCompactFootballerMaterial, createFootballerMaterial, setBibColor } from './player-material';

/** Size of the head on the body; the head module models it at full size. */
export const HEAD_SCALE = 0.87;

/** A separate visual seed never advances the match's random number generator. */
export interface PlayerAppearanceRecipe {
  version: 2;
  seed: number;
  height: number;
  shoulderWidth: number;
  headWidth: number;
  headDepth: number;
  skin: string;
  hair: string;
  identity: PlayerVisualIdentity;
  look: PlayerLook;
  /** How he wears his kit and what he adds to it (see player-style). */
  style: PlayerStyle;
}

export function createAppearanceRecipe(identity: PlayerVisualIdentity, override?: PlayerLook, equipmentLook?: string): PlayerAppearanceRecipe {
  const seed = hash32(`${identity.seed}|footballer-3d-v1`);
  const build = identity.bodyBuild === 'strong' ? 1.12 : identity.bodyBuild === 'slim' ? 0.90 : 1;
  const look = resolvePlayerLook(identity, override, equipmentLook);
  const faceWidths = [.224, .260, .251, .248, .241, .245, .238, .258];
  const faceDepths = [.246, .242, .245, .247, .240, .264, .242, .248];
  const style = createPlayerStyle(identity);
  return {
    version: 2, seed, look,
    height: look.body.heightCm / 100,
    shoulderWidth: (0.405 + ((seed >>> 8) % 8) / 1000) * build,
    headWidth: faceWidths[formOf(look.face.shape)],
    headDepth: faceDepths[formOf(look.face.shape)],
    skin: SKIN_COLORS[look.face.skin],
    hair: HAIR_COLORS[look.hair.color],
    identity: { ...identity },
    style: {
      ...style, frame: look.body.frame, shirt: look.gear.shirt, socks: look.gear.socks, boots: look.gear.boot,
      face: look.gear.facewear, baseLayer: look.gear.longSleeves ? 'none' : style.baseLayer, underShorts: look.gear.underShorts,
      wrist: look.gear.tape !== 'none' ? 'none' : style.wrist,
    },
  };
}

export type FootballerDetail = 'near' | 'medium' | 'far';

export type Joint = 'hips' | 'spine' | 'chest' | 'head' | 'leftThigh' | 'leftShin' | 'leftFoot' |
  'rightThigh' | 'rightShin' | 'rightFoot' | 'leftArm' | 'leftForearm' | 'leftHand' |
  'rightArm' | 'rightForearm' | 'rightHand';

/** All body parts share one draw call and one skeleton; no per-part materials. */
export interface ProceduralFootballer {
  mesh: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial | THREE.MeshLambertMaterial>;
  joints: Record<Joint, THREE.Bone>;
  recipe: PlayerAppearanceRecipe;
  hipHeight: number;
  thighLength: number;
  shinLength: number;
  footedness: 1 | -1;
  /** Where things are on his head (modelled figures only; the heads built in code are all alike). */
  headForm?: HeadForm;
  /** Who he is (modelled figures only). */
  man?: ComicMan;
  /** Goalkeepers use the keeper poses; outfield players use the same action names for throw-ins. */
  goalkeeper: boolean;
  /** A cheer chosen by the player (Legends Path): the celebration number this figure always uses. */
  cheer?: number;
  /** The level he is drawn in now. The only record of it: pitch and touchline hand the same model to each other. */
  readonly detail: FootballerDetail;
  /** Switches between the full figure and the simplified one for the distance. */
  setDetail(level: FootballerDetail | boolean): void;
  /** What the match has left on him: mud, soaked cloth, sweat. Only drawn. */
  setTraces(traces: PlayerTraces): void;
  setExpression(jaw: number, brows: number): void;
  /** A bib over the shirt for a substitute who warms up, `share` of it while he puts it on; not in software rendering. */
  setBib(color: string | null, share?: number): void;
  /** Bones that follow from the finished pose (modelled figures only); `gaze` is the ball in the space of the figure, the grip 0 (open) to 1 (fist). */
  finishPose?(action: string, speed: number, gaze?: { x: number; y: number; z: number }, celebrationGrip?: number, hands?: { left: number; right: number }): void;
  destroy(): void;
}

/** Extra data of the vertices of one primitive: what it is made of, where it lies on the shirt, and the print it carries. */
interface VertexExtra {
  surface?: Surface;
  /** The shirt's frame: pattern id, secondary colour, half width, lower edge and height of the torso. */
  torso?: { id: number; colorB: string; half: number; y0: number; height: number };
  /** Cell of the print atlas this primitive shows (left, bottom, right, top). */
  print?: [number, number, number, number];
  faceOrigin?: THREE.Vector3;
}

/** Merge rigid/smooth-skinned primitives into one geometry without material groups. */
class SkinGeometry {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private skinIndices: number[] = [];
  private skinWeights: number[] = [];
  private kitA: number[] = [];
  private kitB: number[] = [];
  private printUv: number[] = [];
  private faceMotion: number[] = [];

  add(geometry: THREE.BufferGeometry, color: string, bone: number, position?: THREE.Vector3, scale?: THREE.Vector3, rotation?: THREE.Euler, extra?: VertexExtra): void {
    if (position) {
      const matrix = new THREE.Matrix4().compose(position, new THREE.Quaternion().setFromEuler(rotation ?? new THREE.Euler()), scale ?? new THREE.Vector3(1, 1, 1));
      geometry.applyMatrix4(matrix);
    }
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const p = flat.getAttribute('position');
    const n = flat.getAttribute('normal');
    const indices = flat.getAttribute('skinIndex'), weights = flat.getAttribute('skinWeight');
    const shade = new THREE.Color(color);
    const torso = extra?.torso, second = torso ? new THREE.Color(torso.colorB) : null;
    const print = extra?.print, faceOrigin = extra?.faceOrigin;
    for (let i = 0; i < p.count; i++) {
      this.kitA.push(torso ? p.getX(i) / torso.half : 0, torso ? (p.getY(i) - torso.y0) / torso.height : 0, torso ? torso.id : 0, extra?.surface ?? Surface.Other);
      this.kitB.push(second?.r ?? 0, second?.g ?? 0, second?.b ?? 0);
      if (print) this.printUv.push(...print);
      else this.printUv.push(-1, -1, -1, -1);
      if (faceOrigin) {
        const x = Math.abs(p.getX(i) - faceOrigin.x), y = p.getY(i) - faceOrigin.y, z = p.getZ(i) - faceOrigin.z;
        const front = THREE.MathUtils.smoothstep(z, .055, .094);
        const chin = THREE.MathUtils.smoothstep(-y, .054, .105) * (1 - THREE.MathUtils.smoothstep(x, .038, .087));
        const brows = THREE.MathUtils.smoothstep(y, .011, .031) * (1 - THREE.MathUtils.smoothstep(y, .047, .074));
        this.faceMotion.push(front * chin, front * brows);
      } else this.faceMotion.push(0, 0);
      this.positions.push(p.getX(i), p.getY(i), p.getZ(i));
      this.normals.push(n.getX(i), n.getY(i), n.getZ(i));
      this.colors.push(shade.r, shade.g, shade.b);
      this.skinIndices.push(indices ? indices.getX(i) : bone, indices ? indices.getY(i) : 0, 0, 0);
      this.skinWeights.push(weights ? weights.getX(i) : 1, weights ? weights.getY(i) : 0, 0, 0);
    }
    flat.dispose();
    if (flat !== geometry) geometry.dispose();
  }

  finish(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skinIndices, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.skinWeights, 4));
    geometry.setAttribute('kitA', new THREE.Float32BufferAttribute(this.kitA, 4));
    geometry.setAttribute('kitB', new THREE.Float32BufferAttribute(this.kitB, 3));
    geometry.setAttribute('printUv', new THREE.Float32BufferAttribute(this.printUv, 4));
    geometry.setAttribute('faceMotion', new THREE.Float32BufferAttribute(this.faceMotion, 2));
    // Smooth-shaded primitives (head, hair, eyes) repeat vertices once per triangle; indexing shares them and cuts skinning work.
    const indexed = mergeVertices(geometry, 1e-4);
    geometry.dispose();
    indexed.computeBoundingSphere();
    return indexed;
  }
}

/** The software renderer draws every player with one plain material; the full renderer gives each his own (see player-material). */
let compactMaterial: THREE.MeshLambertMaterial | null = null;

export function createPlayerFootballer(player: Player, kit: KitDesign, compact = false, captain = false, detail?: FootballerDetail, crest?: ShirtCrest): ProceduralFootballer {
  return createProceduralFootballer(player.visuals, kit, player.kitNumber, player.positionGroup === 'GK', player.foot === 'Left',
    compact, player.lastName || player.firstName, player.appearanceOverride, player.equipment?.look, captain, detail, crest);
}

/** Seeded low-poly human, in metres, looking along local +Z. */
export function createProceduralFootballer(baseIdentity: PlayerVisualIdentity, kit: KitDesign, kitNumber = 10, goalkeeper = false,
  leftFooted = false, compact = false, backName = '', override?: PlayerLook, equipmentLook?: string, captain = false,
  initialDetail: FootballerDetail = compact ? 'medium' : 'near', crest?: ShirtCrest, trousers?: string): ProceduralFootballer {
  const recipe = createAppearanceRecipe(baseIdentity, override, equipmentLook);
  const { look } = recipe;
  const identity: PlayerVisualIdentity = {
    ...baseIdentity, headShape: formOf(look.face.shape), skinTone: look.face.skin, hairStyle: look.hair.style,
    hairColor: look.hair.color, facialHair: look.hair.beard, bootColor: look.gear.bootColor,
    longSleeves: look.gear.longSleeves, wristTape: look.gear.tape, headAccessory: look.gear.headwear,
    goalkeeperGloves: look.gear.gloves,
  };
  const scale = recipe.height / 1.82;
  const hip = 0.94 * scale;
  const thigh = 0.425 * scale;
  const shin = 0.405 * scale;
  const shoulder = recipe.shoulderWidth;
  const bones: THREE.Bone[] = [];
  const indices = {} as Record<Joint, number>;
  const joints = {} as Record<Joint, THREE.Bone>;
  const bind = {} as Record<Joint, THREE.Vector3>;
  const bone = (name: Joint, parent: Joint | null, x: number, y: number, z: number) => {
    const joint = new THREE.Bone();
    joint.name = name;
    joint.position.set(x, y, z);
    if (parent) joints[parent].add(joint);
    indices[name] = bones.length;
    bones.push(joint);
    joints[name] = joint;
    bind[name] = new THREE.Vector3(x, y, z).add(parent ? bind[parent] : new THREE.Vector3());
  };
  bone('hips', null, 0, hip, 0);
  bone('spine', 'hips', 0, 0.16 * scale, 0);
  bone('chest', 'spine', 0, 0.20 * scale, 0);
  bone('head', 'chest', 0, 0.295 * scale, 0);
  for (const side of ['left', 'right'] as const) {
    const sign = side === 'left' ? 1 : -1;
    bone(`${side}Thigh`, 'hips', sign * 0.108, 0, 0);
    bone(`${side}Shin`, `${side}Thigh`, 0, -thigh, 0);
    bone(`${side}Foot`, `${side}Shin`, 0, -shin, 0);
    bone(`${side}Arm`, 'chest', sign * shoulder * 0.59, 0.055, 0);
    bone(`${side}Forearm`, `${side}Arm`, sign * 0.055, -0.25 * scale, 0);
    bone(`${side}Hand`, `${side}Forearm`, sign * 0.03, -0.23 * scale, 0);
  }
  // Name and number live in one atlas for the whole match; the print is part of the shirt's own geometry.
  const print: PrintCell | null = compact || !backName ? null : acquirePrint(kit, kitNumber, backName, crest);
  const front = shoulder * 0.347;
  /** The whole figure as one skinned geometry; `simple` leaves out what cannot be seen from afar. */
  const buildSkin = (level: FootballerDetail): THREE.BufferGeometry => {
  const distant = level === 'far';
  const coarse = compact || level !== 'near';
  const data = new SkinGeometry();
  // Pattern and print coordinates live on the weighted cloth surface.
  const torso = { id: KIT_PATTERN_ID[kit.pattern] ?? 0, colorB: kit.secondary, half: shoulder * 0.5, y0: bind.spine.y + 0.095 - 0.385 * scale / 2, height: 0.385 * scale };
  const extraFor = (joint: Joint, color: string): VertexExtra => {
    if (color === recipe.skin) return { surface: Surface.Skin };
    if (joint.endsWith('Foot') || joint.endsWith('Hand') || joint === 'head') return { surface: Surface.Other };
    return { surface: Surface.Fabric, torso: (joint === 'spine' || joint === 'chest') && color === kit.shirt ? torso : undefined };
  };
  const box = (joint: Joint, color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, angle = 0) => {
    data.add(new THREE.BoxGeometry(sx, sy, sz), color, indices[joint], bind[joint].clone().add(new THREE.Vector3(x, y, z)), undefined, new THREE.Euler(0, 0, angle), extraFor(joint, color));
  };
  // Athletic shoulders, tapered jersey and shorts; visible joints are rounded.
  // Torso, shorts, legs, boots, arms and hands: see player-body.
  buildBody({
    part: (geometry, color, joint, x, y, z, partScale, rotation, surface) => data.add(geometry, color, indices[joint], bind[joint].clone().add(new THREE.Vector3(x, y, z)), partScale, rotation, surface === undefined ? extraFor(joint, color) : { surface }),
    skinned: (geometry, color, surface, shirt) => data.add(geometry, color, 0, undefined, undefined, undefined, { surface, torso: shirt ? torso : undefined, print: shirt && !distant ? print?.uv : undefined }),
    bind, index: indices, identity, style: recipe.style, kit, skin: recipe.skin, scale, shoulder, shirtDepth: front, goalkeeper, captain, coarse, simple: coarse, distant, software: compact, trousers,
  });
  // Skull, face, hair and beard: see player-head.
  // Heroic proportions: the head is built at full size and set on the body a little smaller.
  const headScale = HEAD_SCALE;
  buildHead({
    add: (geometry, color, x, y, z, partScale, rotation) => data.add(geometry, color, indices.head, bind.head.clone().add(new THREE.Vector3(x * headScale, (y + 0.02) * headScale - 0.02, z * headScale)),
      (partScale ?? new THREE.Vector3(1, 1, 1)).clone().multiplyScalar(headScale), rotation,
      level === 'near' ? { ...extraFor('head', color), faceOrigin: bind.head } : extraFor('head', color)),
    identity, face: { ...look.face, shape: formOf(look.face.shape) }, distant, style: recipe.style, kit, skin: recipe.skin, hair: recipe.hair, headWidth: recipe.headWidth, headDepth: recipe.headDepth, compact: coarse,
  });

  // The software path and previews without a print retain geometric rear numbers at readable sizes.
  const digits = print || distant ? '' : String(Math.max(0, kitNumber) % 100);
  const segments = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
  for (let i = 0; i < digits.length; i++) {
    const x = (i - (digits.length - 1) / 2) * -0.10;
    const locations: Record<string, number[]> = { a: [0, 0.07, 0.057, 0.016], b: [0.035, 0.035, 0.015, 0.058], c: [0.035, -0.035, 0.015, 0.058], d: [0, -0.07, 0.057, 0.016], e: [-0.035, -0.035, 0.015, 0.058], f: [-0.035, 0.035, 0.015, 0.058], g: [0, 0, 0.057, 0.016] };
    for (const part of segments[Number(digits[i])]) {
      const [dx, dy, w, h] = locations[part];
      box('spine', kit.number, x + dx, 0.085 + dy, -front - 0.015, w, h, 0.012);
    }
  }
  const geometry = data.finish();
  const blend = (parent: Joint, child: Joint, length: number, radius: number, preserveAuthoredPair = false) =>
    blendJointSkin(geometry, indices[parent], indices[child], bind[parent], bind[child], length * scale, radius, preserveAuthoredPair);
  blend('hips', 'spine', .10, shoulder);
  blend('spine', 'chest', .08, shoulder);
  for (const side of ['left', 'right'] as const) {
    // Sewn armholes carry their own transition weights.
    blend('chest', `${side}Arm`, .09, .12, true);
    blend(`${side}Thigh`, `${side}Shin`, .105, .11);
    // The shorts author their own hip-to-thigh weights. Keep thigh motion out of the waistband.
    blend(`${side}Shin`, `${side}Foot`, .05, .08);
  }
  blend('chest', 'head', .06, .1, true);
  return geometry;
  };
  const initial = compact && initialDetail === 'near' ? 'medium' : initialDetail;
  const geometries = new Map<FootballerDetail, THREE.BufferGeometry>();
  const geometry = buildSkin(initial);
  geometries.set(initial, geometry);
  const own = compact ? null : createFootballerMaterial();
  const material = own?.material ?? (compactMaterial ??= createCompactFootballerMaterial());
  own?.traces.set(0, 0, 0, (recipe.seed % 997) / 997);
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = `footballer-${recipe.seed}`;
  mesh.add(joints.hips);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  // Animated bounds can extend beyond the bind pose during diving and jumping.
  mesh.frustumCulled = false;
  let shown = initial;
  return { mesh, joints, recipe, hipHeight: hip, thighLength: thigh, shinLength: shin, footedness: leftFooted ? -1 : 1, goalkeeper,
    get detail() { return shown; },
    setDetail(level) {
      const requested = typeof level === 'boolean' ? level ? 'near' : 'far' : level;
      const detail = compact && requested === 'near' ? 'medium' : requested;
      let wanted = geometries.get(detail);
      if (!wanted) {
        wanted = buildSkin(detail);
        geometries.set(detail, wanted);
      }
      if (mesh.geometry !== wanted) mesh.geometry = wanted;
      shown = detail;
    },
    setTraces(traces) { own?.traces.set(traces.mud, traces.wet, traces.sweat, traces.seed); },
    setExpression(jaw, brows) { own?.expression.set(jaw, brows); },
    setBib(color, share) { if (own) setBibColor(own.bib, color, share); },
    destroy() {
      for (const geometry of geometries.values()) geometry.dispose();
      geometries.clear(); mesh.skeleton.dispose(); mesh.removeFromParent();
      own?.material.dispose();
      print?.release();
    },
  };
}

// The poses live in animation/; everything that ever was exported here still is.
export { celebrationVariant } from './animation/emotion-pose';
export { kickingFoot } from './animation/ball-pose';
export { hurtLeg, placeFoot, solveLeg } from './animation/pose-context';
export type { PoseMood } from './animation/pose-context';
export { measureFootSlide, poseFootballer } from './animation/pose-footballer';
