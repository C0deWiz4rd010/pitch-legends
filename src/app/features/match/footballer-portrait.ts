import * as THREE from 'three';
import { Player } from '../../models/player.model';
import { KitDesign } from '../../models/visual.model';
import { standAtEase } from './animation/stance-pose';
import { loadFigureAssets } from './footballer/figure-assets';
import { createMatchFootballer } from './footballer/modelled-footballer';
import { usesSoftwareGraphics } from './graphics-capabilities';
import { rasterFigure } from './portrait-still';
import type { ProceduralFootballer } from './three-player.factory';

/** `small` is a face for a list, `large` one to look at, `full` the whole man on a clear ground. */
export type PortraitFrame = 'small' | 'large' | 'full';
/** Edge of the picture, in pixels: twice the size it is shown in. */
const EDGE: Record<PortraitFrame, number> = { small: 144, large: 320, full: 384 };
const BACKDROP = '#203c4c';
/** Half the height of the picture in metres. Heads are of many sizes, and stay so. */
const HALF = 0.272;

let renderer: THREE.WebGLRenderer | null = null;
/** The man drawn last. He stays until the next one is drawn, or the shader all men share would be built again for every picture. */
let last: ProceduralFootballer | null = null;
/** Without WebGL now; asked again with the next pictures after a while. */
let blindUntil = 0;
let releaseTimer: ReturnType<typeof setTimeout> | undefined;
let pending: Promise<unknown> = Promise.resolve();

/**
 * One temporary GPU context services every portrait. Always the modelled man, also in software rendering and with the classic figures
 * chosen for the match: a picture is drawn once and kept.
 */
export function footballerPortrait(player: Player, kit: KitDesign, frame: PortraitFrame, needed: () => boolean = () => true): Promise<string> {
  const job = pending.then(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    // Unmounted menus must not keep building models and reading GPU pixels during a match.
    if (!needed()) return '';
    const full = frame === 'full', detail = frame === 'large' ? 'near' : 'medium';
    await loadFigureAssets([detail]);
    if (!needed()) return '';
    clearTimeout(releaseTimer);
    const model = createMatchFootballer(player, kit, true, false, false, detail);
    try {
      if (full) standAtEase(model);
      else if (model.man?.carry) { const [nod, turn, tilt] = model.man.carry; model.joints.head.rotation.set(nod, turn, tilt); model.finishPose?.('idle', 0); }
      model.mesh.rotation.y = full ? -.3 : .28;
      model.mesh.updateMatrixWorld(true);
      // The head joint of the modelled figure sits at the top of the neck, the one of the figure built in code higher up.
      const half = full ? 1.07 : HALF, centre = full ? model.recipe.height * 0.50 : model.joints.head.getWorldPosition(new THREE.Vector3()).y + (model.man ? 0.138 : -0.055);
      const canvas = shoot(model, EDGE[frame], centre, half, full) ?? still(model, EDGE[frame], centre, half, full);
      // Small: a squad of faces must not weigh more than a photograph. Browsers without WebP write a PNG instead.
      const image = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.9));
      if (!needed()) return '';
      if (!image) throw new Error('Portrait capture failed');
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(image);
      });
    } finally {
      if (last) last.destroy();
      last = model;
      releaseTimer = setTimeout(disposePortraitRenderer, 15_000);
    }
  });
  pending = job.catch(() => undefined);
  return job;
}

function shoot(model: ProceduralFootballer, size: number, centre: number, half: number, clear: boolean): HTMLCanvasElement | null {
  // A processor that plays graphics card needs several times as long as the still.
  if (usesSoftwareGraphics() || !renderer && performance.now() < blindUntil) return null;
  try {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
    }
    const scene = new THREE.Scene();
    if (!clear) scene.background = new THREE.Color(BACKDROP);
    scene.add(new THREE.HemisphereLight('#e9f5ff', '#574939', 2.5));
    const key = new THREE.DirectionalLight('#fff0da', 3);
    key.position.set(-2, 4, 5);
    const rim = new THREE.DirectionalLight('#86dbef', 1.8);
    rim.position.set(3, 2, -2);
    scene.add(key, rim, model.mesh);
    const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 20);
    camera.position.set(0, centre, 5);
    if (renderer.domElement.width !== size) renderer.setSize(size, size, false);
    renderer.render(scene, camera);
    if (renderer.getContext().isContextLost()) throw new Error('No graphics context');
    return renderer.domElement;
  } catch {
    disposePortraitRenderer();
    blindUntil = performance.now() + 60_000;
    return null;
  }
}

/** The good still of a device without WebGL. */
function still(model: ProceduralFootballer, size: number, centre: number, half: number, clear: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!, man = document.createElement('canvas');
  canvas.width = canvas.height = man.width = man.height = size;
  const image = ctx.createImageData(size, size);
  image.data.set(rasterFigure(model, size, centre, half));
  man.getContext('2d')!.putImageData(image, 0, 0);
  if (!clear) { ctx.fillStyle = BACKDROP; ctx.fillRect(0, 0, size, size); }
  ctx.drawImage(man, 0, 0);
  return canvas;
}

export function disposePortraitRenderer(): void {
  clearTimeout(releaseTimer);
  last?.destroy();
  last = null;
  renderer?.dispose();
  renderer?.forceContextLoss();
  renderer = null;
}
