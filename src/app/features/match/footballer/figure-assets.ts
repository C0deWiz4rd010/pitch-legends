import * as THREE from 'three';
import type { FootballerDetail } from '../three-player.factory';
import { FACES } from '../../../core/player-casting';
import { surfaceTexture } from './surface-texture';

/** The body, or one exchangeable part, as it comes out of tools/blender/build_footballer.py. */
export interface FigureLevel {
  position: Float32Array;
  normal: Float32Array;
  skinIndex: Uint8Array;
  skinWeight: Float32Array;
  index: Uint16Array | Uint32Array;
  /** What each corner is made of (see Slot) and how much light reaches it, 0 to 1. */
  slot: Uint8Array;
  shade: Float32Array;
  tint?: Float32Array;
  /** Places before the head was bent: what is painted on a face belongs to the face as it was carved. */
  paint?: Float32Array;
}

export interface FigureAssets {
  /** Only the levels that somebody asked for. */
  levels: Partial<Record<FootballerDetail, FigureLevel>>;
  /** Hairstyles, beards, headgear and kit variants by name. */
  parts: Partial<Record<FootballerDetail, Map<string, FigureLevel>>>;
  /** Bones in skinning order with their parent and rest position in metres. */
  bones: { name: string; parent: number; rest: THREE.Vector3 }[];
}

export interface FigureFiles { body: ArrayBuffer; heads: ArrayBuffer; gear: ArrayBuffer }

const LEVELS = ['near', 'medium', 'far'] as const;
const SUFFIX: Record<FootballerDetail, string> = { near: 'near', medium: 'game', far: 'far' };

/** Order of the parts in the head files: HEAD_PARTS in the Blender script, with the styles in the order of PLAYER_HAIR_STYLES; `buzz` is painted (see face-paint.ts). */
export const HEAD_PARTS = [
  ...FACES.map((face) => `face-${face}`),
  'crop', 'afro', 'quiff', 'bun', 'mohawk', 'curls', 'side-part', 'ponytail', 'flat-top', 'dreads', 'spikes', 'long', 'slick-back', 'cornrows',
  'curtains', 'band', 'curl-fade', 'undercut', 'short-locs', 'twin-braids', 'low-bun', 'waves', 'textured-crop', 'rope-twists', 'swept-fringe',
  'double-buns', 'braided-ponytail', 'mane', 'beard-full', 'beard-short', 'goatee', 'tache-full', 'tache-short', 'tache-curl',
  'headband', 'protective-cap', 'cap-strap', 'goggles', 'hair-band', 'hair-tie', 'braid-ties',
  // Added later, behind the end: the numbers of the others stay.
  'spikes-hook', 'tache-trim',
];

/** Order of the parts in the gear files: GEAR_PARTS in the Blender script. */
export const GEAR_PARTS = [
  'shirt-loose', 'shirt-tucked', 'socks-high', 'socks-low', 'socks-over-knee', 'under-shorts', 'boot-laces', 'boot-classic', 'boot-stripes',
  'boot-collar', 'glove-slim', 'glove-wide', 'glove-long', 'snood', 'earring', 'ankle-tape', 'armband', 'trousers', 'trainers', 'collar-polo',
] as const;

let current: FigureAssets | null = null;
const loading: Partial<Record<FootballerDetail, Promise<void>>> = {};

/** The loaded model, or null: then the figures built in code stay in use. */
export function figureAssets(): FigureAssets | null { return current; }

/** One mesh of a file in metres and shares of 1, whether it was packed by tools/pack-figures.mjs or comes straight from Blender. */
function readMesh(source: THREE.SkinnedMesh): { whole: FigureLevel; part: ArrayLike<number> | null } {
  const { geometry, skeleton } = source;
  const values = (name: string): Float32Array | null => {
    const attribute = geometry.getAttribute(name);
    if (!attribute) return null;
    const { itemSize, count } = attribute, result = new Float32Array(count * itemSize);
    for (let i = 0; i < count; i++) for (let k = 0; k < itemSize; k++) result[i * itemSize + k] = attribute.getComponent(i, k);
    return result;
  };
  const needed = (name: string): Float32Array => {
    const result = values(name);
    if (!result) throw new Error(`The model of the footballer lacks ${name}`);
    return result;
  };
  if (!geometry.index) throw new Error('The model of the footballer has no index');
  const position = needed('position'), normal = needed('normal'), marks = values('_marks');
  // Packed positions are steps on a grid; the way back to metres is part of every inverse bind matrix.
  const metres = new THREE.Matrix4().multiplyMatrices(skeleton.bones[0].matrixWorld, skeleton.boneInverses[0]), grid = metres.elements[0];
  if (Math.abs(grid - 1) > 1e-5) {
    const [x, y, z] = metres.elements.slice(12), middle = [x, y, z];
    for (let i = 0; i < position.length; i++) position[i] = position[i] * grid + middle[i % 3];
    for (let i = 0; i < normal.length; i += 3) {
      const length = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1;
      normal[i] /= length; normal[i + 1] /= length; normal[i + 2] /= length;
    }
  }
  const column = (k: number): Uint8Array => { const result = new Uint8Array(marks!.length / 4); for (let i = 0; i < result.length; i++) result[i] = marks![i * 4 + k]; return result; };
  return { part: marks ? column(2) : values('_part'), whole: {
    position, normal, skinIndex: Uint8Array.from(needed('skinIndex')), skinWeight: needed('skinWeight'), index: geometry.index.array as Uint16Array | Uint32Array,
    slot: marks ? column(0) : Uint8Array.from(needed('_slot'), Math.round), shade: marks ? Float32Array.from(column(1), (value) => value / 255) : needed('_shade'),
  } };
}

/** Reads the three files of one detail level. */
async function parseLevel(files: FigureFiles): Promise<{ body: FigureLevel; parts: Map<string, FigureLevel>; bones: FigureAssets['bones'] }> {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  let bones: FigureAssets['bones'] | null = null;
  // A file with more corners than 16 bits can count comes as several meshes.
  const read = async (data: ArrayBuffer) => {
    const gltf = await new GLTFLoader().parseAsync(data, '');
    gltf.scene.updateMatrixWorld(true);
    const sources: THREE.SkinnedMesh[] = [];
    gltf.scene.traverse((node) => { if ((node as THREE.SkinnedMesh).isSkinnedMesh) sources.push(node as THREE.SkinnedMesh); });
    if (!sources.length) throw new Error('No skinned mesh in the model of the footballer');
    const own = sources[0].skeleton.bones;
    const list = own.map((bone) => ({ name: bone.name, parent: own.indexOf(bone.parent as THREE.Bone), rest: bone.getWorldPosition(new THREE.Vector3()) }));
    if (bones) checkBones(bones, list);
    bones ??= list;
    return sources.map(readMesh);
  };
  const body = await read(files.body), parts = new Map<string, FigureLevel>();
  if (body.length > 1) throw new Error('The body of the footballer has too many corners');
  for (const [file, names] of [['heads', HEAD_PARTS], ['gear', GEAR_PARTS]] as const) {
    for (const { whole, part } of await read(files[file])) {
      if (!part) throw new Error('The parts of the footballer are not numbered');
      for (const [name, piece] of splitParts(whole, part, names)) parts.set(name, piece);
    }
  }
  return { body: body[0].whole, parts, bones: bones! };
}

function checkBones(bones: FigureAssets['bones'], other: FigureAssets['bones']): void {
  if (other.some((bone, i) => bone.name !== bones[i]?.name)) throw new Error('The models have different skeletons');
}

/** Puts one more level into what is already there, so that figures built before can use it too. */
function addLevel(assets: FigureAssets | null, level: FootballerDetail, { body, parts, bones }: Awaited<ReturnType<typeof parseLevel>>): FigureAssets {
  if (assets) checkBones(assets.bones, bones);
  assets ??= { levels: {}, parts: {}, bones };
  assets.levels[level] = body; assets.parts[level] = parts;
  return assets;
}

export async function parseFigureAssets(files: Partial<Record<FootballerDetail, FigureFiles>>): Promise<FigureAssets> {
  let assets: FigureAssets | null = null;
  for (const level of LEVELS) { const own = files[level]; if (own) assets = addLevel(assets, level, await parseLevel(own)); }
  if (!assets) throw new Error('No files of the footballer');
  return assets;
}

/** The level a figure is drawn with: the wanted one, or the next best while that one is not loaded. */
export function availableDetail(assets: FigureAssets, wanted: FootballerDetail): FootballerDetail {
  return ([wanted, 'medium', 'near', 'far'] as const).find((level) => assets.levels[level])!;
}

function splitParts(whole: FigureLevel, part: ArrayLike<number>, names: readonly string[]): Map<string, FigureLevel> {
  const corners: number[][] = names.map(() => []), faces: number[][] = names.map(() => []), local = new Uint16Array(part.length);
  for (let i = 0; i < part.length; i++) local[i] = corners[Math.round(part[i])].push(i) - 1;
  for (const corner of whole.index) faces[Math.round(part[corner])].push(local[corner]);
  const pick = <T extends Float32Array | Uint8Array>(from: T, list: number[], size: number): T => {
    const to = new (from.constructor as new (length: number) => T)(list.length * size);
    list.forEach((corner, i) => { for (let k = 0; k < size; k++) to[i * size + k] = from[corner * size + k]; });
    return to;
  };
  return new Map(names.flatMap((name, i) => !corners[i].length ? [] : [[name, {
    position: pick(whole.position, corners[i], 3), normal: pick(whole.normal, corners[i], 3), skinIndex: pick(whole.skinIndex, corners[i], 4),
    skinWeight: pick(whole.skinWeight, corners[i], 4), slot: pick(whole.slot, corners[i], 1), shade: pick(whole.shade, corners[i], 1), index: Uint16Array.from(faces[i]),
  }] as const]));
}

export function installFigureAssets(assets: FigureAssets | null): void { current = assets; }

/**
 * Loads the wanted detail levels, each of them once for the whole game: menu, portraits and match share them. A failure is not an
 * error of the match: the next one tries again, this one uses the levels that are there, or the old figures without any.
 */
export async function loadFigureAssets(wanted: readonly FootballerDetail[] = LEVELS, baseUrl?: string): Promise<FigureAssets | null> {
  await Promise.all(wanted.map((level) => current?.levels[level] ? null : loading[level] ??= loadLevel(level, baseUrl).finally(() => { delete loading[level]; })));
  return current;
}

async function loadLevel(level: FootballerDetail, baseUrl = new URL('assets/figures/', document.baseURI).href): Promise<void> {
  try {
    const [body, heads, gear] = await Promise.all(['footballer', 'heads', 'gear'].map(async (kind) => {
      const file = `${kind}-${SUFFIX[level]}`, response = await fetch(`${baseUrl}${file}.glb`);
      if (!response.ok) throw new Error(`${response.status} ${file}`);
      return response.arrayBuffer();
    }));
    // Made here, while everybody waits anyway, instead of in the first picture that shows a figure.
    surfaceTexture();
    const parsed = await parseLevel({ body, heads, gear });
    current = addLevel(current, level, parsed);
  } catch (error) {
    console.warn(`Modelled footballers (${level}) unavailable.`, error);
  }
}
