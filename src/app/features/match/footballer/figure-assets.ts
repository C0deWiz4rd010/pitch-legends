import * as THREE from 'three';
import type { FootballerDetail } from '../three-player.factory';
import { surfaceTexture } from './surface-texture';

/** The body, or one exchangeable part, as it comes out of tools/blender/build_footballer.py. */
export interface FigureLevel {
  position: Float32Array;
  normal: Float32Array;
  skinIndex: Uint8Array;
  skinWeight: Float32Array;
  index: Uint16Array;
  /** What each corner is made of (see Slot) and how much light reaches it, 0 to 1. */
  slot: Uint8Array;
  shade: Float32Array;
}

export interface FigureAssets {
  levels: Record<FootballerDetail, FigureLevel>;
  /** Hairstyles, beards, headgear and kit variants by name. */
  parts: Record<FootballerDetail, Map<string, FigureLevel>>;
  /** Bones in skinning order with their parent and rest position in metres. */
  bones: { name: string; parent: number; rest: THREE.Vector3 }[];
}

export interface FigureFiles { body: ArrayBuffer; heads: ArrayBuffer; gear: ArrayBuffer }

const LEVELS = ['near', 'medium', 'far'] as const;
const SUFFIX: Record<FootballerDetail, string> = { near: 'near', medium: 'game', far: 'far' };

/** Order of the parts in the head files: HEAD_PARTS in the Blender script. */
export const HEAD_PARTS = [
  'buzz', 'crop', 'afro', 'quiff', 'bun', 'mohawk', 'curls', 'side-part', 'ponytail', 'flat-top', 'dreads', 'spikes', 'long', 'slick-back', 'cornrows',
  'curtains', 'band', 'curl-fade', 'undercut', 'short-locs', 'twin-braids', 'low-bun', 'waves', 'textured-crop', 'rope-twists', 'swept-fringe',
  'double-buns', 'braided-ponytail', 'moustache', 'goatee', 'short-beard', 'full-beard', 'headband', 'protective-cap', 'goggles', 'nose-strip',
  'eye-black', 'hair-band', 'hair-tie', 'braid-ties',
] as const;

/** Order of the parts in the gear files: GEAR_PARTS in the Blender script. */
export const GEAR_PARTS = [
  'shirt-loose', 'shirt-tucked', 'socks-high', 'socks-low', 'socks-over-knee', 'under-shorts', 'boot-laces', 'boot-classic', 'boot-stripes',
  'boot-two-tone', 'boot-collar', 'glove-slim', 'glove-wide', 'glove-long', 'snood', 'earring', 'ankle-tape',
] as const;

let current: FigureAssets | null = null;
let loading: Promise<FigureAssets | null> | null = null;

/** The loaded model, or null: then the figures built in code stay in use. */
export function figureAssets(): FigureAssets | null { return current; }

export async function parseFigureAssets(files: Record<FootballerDetail, FigureFiles>): Promise<FigureAssets> {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  let bones: FigureAssets['bones'] | null = null;
  const read = async (data: ArrayBuffer): Promise<{ whole: FigureLevel; part: ArrayLike<number> | null }> => {
    const gltf = await new GLTFLoader().parseAsync(data, '');
    gltf.scene.updateMatrixWorld(true);
    let source: THREE.SkinnedMesh | undefined;
    gltf.scene.traverse((node) => { if ((node as THREE.SkinnedMesh).isSkinnedMesh) source = node as THREE.SkinnedMesh; });
    if (!source) throw new Error('No skinned mesh in the model of the footballer');
    const own = source.skeleton.bones;
    const list = own.map((bone) => ({ name: bone.name, parent: own.indexOf(bone.parent as THREE.Bone), rest: bone.getWorldPosition(new THREE.Vector3()) }));
    if (bones && list.some((bone, i) => bone.name !== bones![i]?.name)) throw new Error('The models have different skeletons');
    bones ??= list;
    const geometry = source.geometry;
    const values = (name: string, optional = false): Float32Array => {
      const attribute = geometry.getAttribute(name);
      if (!attribute) { if (optional) return new Float32Array(); throw new Error(`The model of the footballer lacks ${name}`); }
      const { itemSize, count } = attribute, result = new Float32Array(count * itemSize);
      for (let i = 0; i < count; i++) for (let k = 0; k < itemSize; k++) result[i * itemSize + k] = attribute.getComponent(i, k);
      return result;
    };
    if (!geometry.index) throw new Error('The model of the footballer has no index');
    const part = values('_part', true);
    return { part: part.length ? part : null, whole: {
      position: values('position'), normal: values('normal'), skinIndex: Uint8Array.from(values('skinIndex')), skinWeight: values('skinWeight'),
      index: Uint16Array.from(geometry.index.array), slot: Uint8Array.from(values('_slot'), Math.round), shade: values('_shade'),
    } };
  };
  const levels = {} as FigureAssets['levels'], parts = {} as FigureAssets['parts'];
  for (const level of LEVELS) {
    levels[level] = (await read(files[level].body)).whole;
    parts[level] = new Map();
    for (const [file, names] of [['heads', HEAD_PARTS], ['gear', GEAR_PARTS]] as const) {
      const { whole, part } = await read(files[level][file]);
      if (!part) throw new Error('The parts of the footballer are not numbered');
      for (const [name, piece] of splitParts(whole, part, names)) parts[level].set(name, piece);
    }
  }
  return { levels, parts, bones: bones! };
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

/** Loads the model once. A failure is not an error of the match: the next match tries again, this one uses the old figures. */
export function loadFigureAssets(baseUrl?: string): Promise<FigureAssets | null> {
  if (current) return Promise.resolve(current);
  return loading ??= (async () => {
    try {
      const base = baseUrl ?? new URL('assets/figures/', document.baseURI).href;
      const load = async (file: string) => {
        const response = await fetch(`${base}${file}.glb`);
        if (!response.ok) throw new Error(`${response.status} ${file}`);
        return response.arrayBuffer();
      };
      const both = async (level: FootballerDetail): Promise<FigureFiles> => {
        const [body, heads, gear] = await Promise.all(['footballer', 'heads', 'gear'].map((kind) => load(`${kind}-${SUFFIX[level]}`)));
        return { body, heads, gear };
      };
      const [near, medium, far] = await Promise.all(LEVELS.map(both));
      // Made here, while everybody waits anyway, instead of in the first picture that shows a figure.
      surfaceTexture();
      return current = await parseFigureAssets({ near, medium, far });
    } catch (error) {
      console.warn('Modelled footballers unavailable, using the built-in figures.', error);
      return null;
    } finally { loading = null; }
  })();
}
