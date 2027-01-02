/** Poses the men at the table, hands their shape to Blender and photographs their plain colours from the same camera. */
import * as THREE from 'three';
import { createPlayerVisualIdentity } from '../../../../src/app/core/visual-identity';
import { createPlayerLook } from '../../../../src/app/core/player-appearance';
import type { KitDesign } from '../../../../src/app/models/visual.model';
import { installClipSet } from '../../../../src/app/features/match/animation/clip-store';
import clipIndex from '../../../../public/assets/anim/clips.json';
import { parseFigureAssets } from '../../../b1/title/men-2251/rt/figure-assets';
import { createModelledFootballer } from '../../../b1/title/men-2251/rt/modelled-footballer';
import { MEN } from '../../../b1/title/men-2251/rt/men';
import { RESTING, takeStances, Placed, Stance } from '../../../b1/title/men-2251/stance';

const KITS: Record<string, KitDesign> = {
  home: { shirt: '#2f6fb5', shorts: '#1c3f77', socks: '#2f6fb5', trim: '#f4efe2', secondary: '#1c3f77', number: '#ffffff', pattern: 'sash', collar: 'crew', sleeve: 'cuff' } as KitDesign,
  keeper: { shirt: '#f0aa22', shorts: '#2a2118', socks: '#f0aa22', trim: '#2a2118', secondary: '#c87a0c', number: '#2a2118', pattern: 'solid', collar: 'crew', sleeve: 'cuff' } as KitDesign,
  rival: { shirt: '#a8283c', shorts: '#1d1f24', socks: '#a8283c', trim: '#1d1f24', secondary: '#1d1f24', number: '#f0c060', pattern: 'solid', collar: 'crew', sleeve: 'cuff' } as KitDesign,
};
interface Who { man: string; patch?: object; kit: string; mood?: string; stance?: Stance; at?: [number, number, number]; turn?: number }
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.toneMapping = THREE.NoToneMapping; document.body.append(renderer.domElement);
const load = async (url: string) => (await fetch(url)).arrayBuffer();
let assets: Awaited<ReturnType<typeof parseFigureAssets>>;
function make(who: Who) {
  const base = MEN.find((one) => one.id === who.man)!, man = { ...base, ...who.patch, gear: { ...base.gear, ...(who.patch as { gear?: object })?.gear } } as typeof base, g = man.gear;
  const identity = { ...createPlayerVisualIdentity(`modell-${man.id}`), bodyBuild: 'average' as const }, own = createPlayerLook(identity);
  const look = { ...own, face: { ...own.face }, hair: { style: 0, color: 0, beard: 0 }, body: { frame: 'balanced' as const, heightCm: man.heightCm }, gear: { ...own.gear, shirt: g.shirt, socks: g.socks, longSleeves: !!g.longSleeves, underShorts: false, headwear: 'none' as const, tape: g.tape ?? 'none' as const, boot: g.boot, bootColor: g.bootColor, facewear: 'none' as const, gloves: 1 } };
  return createModelledFootballer(assets, { identity, look, man, kit: KITS[who.kit], kitNumber: man.number, goalkeeper: !!g.keeper, backName: man.name.split(' ')[1].toUpperCase(), captain: g.captain, detail: 'near', mood: who.mood } as never);
}
/** Only the colours of cloth, skin and eyes: light comes from Blender. */
function plainColours(material: THREE.Material): void {
  const old = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, r) => { old(shader, r); shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor = vec4(diffuseColor.rgb + totalEmissiveRadiance, 1.0);'); };
  material.customProgramCacheKey = () => key() + '-plain'; material.needsUpdate = true;
}
Object.assign(window, {
  async ready() { installClipSet(clipIndex, await load('http://men.test/clips.bin')); assets = await parseFigureAssets(Object.fromEntries(await Promise.all((['near', 'medium', 'far'] as const).map(async (level) => { const s = level === 'medium' ? 'game' : level, [body, heads, gear] = await Promise.all(['footballer', 'heads', 'gear'].map((kind) => load(`http://men.test/comic/${kind}-${s}.glb`))); return [level, { body, heads, gear }]; }))) as never); },
  /** World: x right, y up, z to the viewer. */
  pose(all: Who[], cams: { size: [number, number]; at: number[]; to: number[]; fov: number }[], scale: number) {
    const scene = new THREE.Scene(), models = all.map(make);
    all.forEach((who, i) => { const { mesh } = models[i]; mesh.position.set(...(who.at ?? [0, 0, 0])); mesh.rotation.y = who.turn ?? 0; mesh.frustumCulled = false; scene.add(mesh); (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((one) => plainColours(one as THREE.Material)); });
    scene.add(new THREE.AmbientLight('#fff', 1)); scene.updateMatrixWorld(true);
    takeStances(all.map((who, i): Placed => ({ id: who.man, model: models[i], stance: who.stance ?? RESTING[who.man], scale: models[i].recipe.height / 1.82 })));
    scene.updateMatrixWorld(true);
    const shapes = models.map(({ mesh }) => { mesh.skeleton.update(); const n = mesh.geometry.getAttribute('position').count, out = new Float32Array(n * 3), p = new THREE.Vector3(), idx = mesh.geometry.index!; for (let i = 0; i < n; i++) { mesh.getVertexPosition(i, p); mesh.localToWorld(p); out.set([p.x, p.y, p.z], i * 3); } const s = (a: ArrayBufferView) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(t); }; return { at: s(out), index: s(Uint32Array.from(idx.array)), joints: Object.fromEntries(Object.entries(models[0].joints).map(([k]) => [k, [0, 0, 0]])) }; });
    shapes.forEach((one, i) => { for (const [k, j] of Object.entries(models[i].joints)) one.joints[k] = (j as THREE.Object3D).getWorldPosition(new THREE.Vector3()).toArray(); });
    const pictures = cams.map((cam) => { const [w, h] = cam.size, camera = new THREE.PerspectiveCamera(cam.fov, w / h, .05, 60); camera.position.fromArray(cam.at); camera.lookAt(new THREE.Vector3().fromArray(cam.to)); renderer.setPixelRatio(1); renderer.setSize(Math.round(w * scale), Math.round(h * scale)); renderer.setClearColor('#000', 0); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); });
    return { shapes, pictures };
  },
  /** A lit cut-out on nothing, for the card figures. */
  cutout(who: Who, size: [number, number], eye: number[], to: number[], fov: number) {
    const scene = new THREE.Scene(), model = make(who); scene.add(model.mesh); model.mesh.rotation.y = who.turn ?? 0; model.mesh.frustumCulled = false; scene.updateMatrixWorld(true); takeStances([{ id: who.man, model, stance: who.stance ?? RESTING[who.man], scale: model.recipe.height / 1.82 }]);
    scene.add(new THREE.HemisphereLight('#f3f2ee', '#8a7560', 2.6)); const sun = (c: string, p: number, x: number, y: number, z: number) => { const l = new THREE.DirectionalLight(c, p); l.position.set(x, y, z); scene.add(l); }; sun('#fff0da', 2.6, -3, 4, 5); sun('#bcd9ef', 1.3, 4, 3, -2);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; const camera = new THREE.PerspectiveCamera(fov, size[0] / size[1], .05, 60); camera.position.fromArray(eye); camera.lookAt(new THREE.Vector3().fromArray(to)); renderer.setPixelRatio(1); renderer.setSize(...size); renderer.setClearColor('#000', 0); renderer.render(scene, camera); const url = renderer.domElement.toDataURL('image/png'); renderer.toneMapping = THREE.NoToneMapping; return url;
  },
});
