import * as THREE from 'three';
import { Player } from '../../models/player.model';
import { KitDesign } from '../../models/visual.model';
import { loadFigureAssets } from './footballer/figure-assets';
import { createMatchFootballer } from './footballer/modelled-footballer';
import { standAtEase } from './animation/stance-pose';
import { usesSoftwareGraphics, wantsModelledFigures } from './graphics-capabilities';
import { DEFAULT_GRAPHICS_PREFS, GraphicsPrefs } from '../../core/graphics-prefs';

let renderer: THREE.WebGLRenderer | null = null;
let releaseTimer: ReturnType<typeof setTimeout> | undefined;
let pending: Promise<unknown> = Promise.resolve();

/** One temporary GPU context services every portrait; figures use the match factory. */
export function footballerPortrait(player: Player, kit: KitDesign, full: boolean, needed: () => boolean = () => true,
  prefs: GraphicsPrefs = DEFAULT_GRAPHICS_PREFS): Promise<string> {
  const job = pending.then(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    // Unmounted menus must not keep building models and reading GPU pixels during a match.
    if (!needed()) return '';
    const software = usesSoftwareGraphics(), modelled = wantsModelledFigures(prefs), detail = software || (full && modelled) ? 'medium' : 'near';
    if (modelled) {
      await loadFigureAssets([detail]);
      if (!needed()) return '';
    }
    clearTimeout(releaseTimer);
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !software });
      renderer.setSize(software ? 128 : 256, software ? 128 : 256);
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
    }
    const scene = new THREE.Scene();
    if (!full) scene.background = new THREE.Color('#203c4c');
    scene.add(new THREE.HemisphereLight('#e9f5ff', '#574939', 2.5));
    const key = new THREE.DirectionalLight('#fff0da', 3);
    key.position.set(-2, 4, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#86dbef', 1.8);
    rim.position.set(3, 2, -2);
    scene.add(rim);
    const model = createMatchFootballer(player, kit, modelled, software, false, detail);
    scene.add(model.mesh);
    if (full) standAtEase(model);
    model.mesh.rotation.y = full ? -.3 : .28;
    // The head joint of the modelled figure sits at the top of the neck, the one of the classic figure higher up.
    const joint = model.finishPose ? 0.12 : -0.055, scale = full ? 1.07 : model.finishPose ? .24 : .26;
    const centre = full ? model.recipe.height * 0.50 : model.joints.head.getWorldPosition(new THREE.Vector3()).y + joint;
    const camera = new THREE.OrthographicCamera(-scale, scale, scale, -scale, 0.1, 20);
    camera.position.set(0, centre, 5);
    camera.lookAt(0, centre, 0);
    try {
      renderer.render(scene, camera);
      const canvas = renderer.domElement;
      const image = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!needed()) return '';
      if (!image) throw new Error('Portrait capture failed');
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(image);
      });
    } finally {
      model.destroy();
      releaseTimer = setTimeout(disposePortraitRenderer, 15_000);
    }
  });
  pending = job.catch(() => undefined);
  return job;
}

export function disposePortraitRenderer(): void {
  clearTimeout(releaseTimer);
  renderer?.dispose();
  renderer?.forceContextLoss();
  renderer = null;
}
