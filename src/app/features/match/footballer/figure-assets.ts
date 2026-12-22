import * as THREE from 'three';
import type { FootballerDetail } from '../three-player.factory';

/** One detail level of the modelled footballer as it comes out of tools/blender/build_footballer.py. */
export interface FigureLevel {
  /** Shared by every player: shape, normals, skin and index. Colours are added per player. */
  attributes: Record<'position' | 'normal' | 'skinIndex' | 'skinWeight' | 'faceMotion', THREE.BufferAttribute | THREE.InterleavedBufferAttribute>;
  index: THREE.BufferAttribute;
  /** What each corner is made of (see Slot) and how much light reaches it, 0 to 1. */
  slot: Uint8Array;
  shade: Float32Array;
}

export interface FigureAssets {
  levels: Record<FootballerDetail, FigureLevel>;
  /** Bones in skinning order with their parent and rest position in metres. */
  bones: { name: string; parent: number; rest: THREE.Vector3 }[];
}

const FILES: Record<FootballerDetail, string> = { near: 'footballer-near.glb', medium: 'footballer-game.glb', far: 'footballer-far.glb' };

let current: FigureAssets | null = null;
let loading: Promise<FigureAssets | null> | null = null;

/** The loaded model, or null: then the figures built in code stay in use. */
export function figureAssets(): FigureAssets | null { return current; }

export async function parseFigureAssets(files: Record<FootballerDetail, ArrayBuffer>): Promise<FigureAssets> {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const levels = {} as Record<FootballerDetail, FigureLevel>;
  let bones: FigureAssets['bones'] | null = null;
  for (const level of ['near', 'medium', 'far'] as const) {
    const gltf = await new GLTFLoader().parseAsync(files[level], '');
    gltf.scene.updateMatrixWorld(true);
    let source: THREE.SkinnedMesh | undefined;
    gltf.scene.traverse((node) => { if ((node as THREE.SkinnedMesh).isSkinnedMesh) source = node as THREE.SkinnedMesh; });
    if (!source) throw new Error(`No skinned mesh in ${FILES[level]}`);
    const own = source.skeleton.bones;
    const list = own.map((bone) => ({ name: bone.name, parent: own.indexOf(bone.parent as THREE.Bone), rest: bone.getWorldPosition(new THREE.Vector3()) }));
    if (bones && list.some((bone, i) => bone.name !== bones![i]?.name)) throw new Error('The detail levels have different skeletons');
    bones ??= list;
    const geometry = source.geometry, attribute = (name: string) => geometry.getAttribute(name);
    const count = attribute('position').count, slots = attribute('_slot'), shades = attribute('_shade');
    if (!slots || !shades || !geometry.index) throw new Error(`Incomplete model ${FILES[level]}`);
    levels[level] = {
      attributes: { position: attribute('position'), normal: attribute('normal'), skinIndex: attribute('skinIndex'), skinWeight: attribute('skinWeight'),
        faceMotion: new THREE.BufferAttribute(new Uint8Array(count * 2), 2) },
      index: geometry.index,
      slot: Uint8Array.from({ length: count }, (_, i) => Math.round(slots.getX(i))),
      shade: Float32Array.from({ length: count }, (_, i) => shades.getX(i)),
    };
  }
  return { levels, bones: bones! };
}

export function installFigureAssets(assets: FigureAssets | null): void { current = assets; }

/** Loads the model once. A failure is not an error of the match: the next match tries again, this one uses the old figures. */
export function loadFigureAssets(baseUrl?: string): Promise<FigureAssets | null> {
  if (current) return Promise.resolve(current);
  return loading ??= (async () => {
    try {
      const base = baseUrl ?? new URL('assets/figures/', document.baseURI).href;
      const load = async (level: FootballerDetail) => {
        const response = await fetch(base + FILES[level]);
        if (!response.ok) throw new Error(`${response.status} ${FILES[level]}`);
        return response.arrayBuffer();
      };
      const [near, medium, far] = await Promise.all([load('near'), load('medium'), load('far')]);
      return current = await parseFigureAssets({ near, medium, far });
    } catch (error) {
      console.warn('Modelled footballers unavailable, using the built-in figures.', error);
      return null;
    } finally { loading = null; }
  })();
}
