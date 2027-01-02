/** Stellt einen Mann aus dem Bestand hin, belichtet ihn wie den Tisch und gibt Bild und Haltung (für den Schatten in Blender) zurück. */
import * as THREE from 'three';
import { createPlayerVisualIdentity } from '../../../../../src/app/core/visual-identity';
import { createPlayerLook } from '../../../../../src/app/core/player-appearance';
import type { ProceduralFootballer } from '../../../../../src/app/features/match/three-player.factory';
import type { KitDesign } from '../../../../../src/app/models/visual.model';
import { parseFigureAssets } from '../../../../b1/title/men-2251/rt/figure-assets';
import { ComicMan, MEN } from '../../../../b1/title/men-2251/rt/men';
import { createModelledFootballer } from '../../../../b1/title/men-2251/rt/modelled-footballer';
import { setFootballerRim } from '../../../../b1/title/men-2251/rt/player-material';
import { Stance, takeStances } from '../../../../b1/title/men-2251/stance';

type V3 = [number, number, number];
export interface Shot { man: string; change?: Partial<ComicMan>; mood?: string; kit?: Partial<KitDesign>; gloves?: boolean; stance: Stance; at: V3; turn: number; scale: number; camera: { at: V3; to: V3; up: V3; half: number }; size: [number, number]; sun: V3; sunPower: number; sky?: number; clip?: boolean; exposure?: number; table?: boolean; band?: boolean; farbe?: boolean }
const bytes = (text: string): ArrayBuffer => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
let assets: unknown;
async function shoot(files: Record<string, Record<string, string>>, shot: Shot): Promise<{ place: number[]; index: number[]; head: number[] }> {
  assets ??= await parseFigureAssets(Object.fromEntries(Object.entries(files).map(([l, p]) => [l, Object.fromEntries(Object.entries(p).map(([k, t]) => [k, bytes(t)]))])) as never);
  setFootballerRim('#ffffff', 0);
  const own: KitDesign = { shirt: '#1f5fae', shorts: '#16324f', socks: '#1f5fae', trim: '#f4efe2', secondary: '#16324f', number: '#ffffff', pattern: 'sash', collar: 'crew', sleeve: 'cuff', ...shot.kit } as KitDesign;
  const man = { ...MEN.find((m) => m.id === shot.man)!, ...shot.change } as ComicMan, g = man.gear, identity = { ...createPlayerVisualIdentity(`pilot-${man.id}`), bodyBuild: 'average' as const }, look0 = createPlayerLook(identity);
  const look = { ...look0, face: { ...look0.face }, hair: { style: 0, color: 0, beard: 0 }, body: { frame: 'balanced' as const, heightCm: man.heightCm }, gear: { ...look0.gear, shirt: g.shirt, socks: g.socks, longSleeves: !!g.longSleeves, underShorts: false, headwear: 'none' as const, tape: g.tape ?? 'none' as const, boot: g.boot, bootColor: g.bootColor, facewear: 'none' as const, gloves: 1 } };
  const model = createModelledFootballer(assets as never, { identity, kit: own, kitNumber: man.number, goalkeeper: !!shot.gloves, backName: man.name.split(' ')[1].toUpperCase(), captain: !!shot.band, detail: 'near', look, mood: shot.mood ?? 'calm', man } as never) as unknown as ProceduralFootballer;
  model.setDetail('near');
  const [W, H] = shot.size, canvas = document.querySelector('canvas')!, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false); renderer.setClearColor(0, 0); renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = shot.exposure ?? 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), group = new THREE.Group(); group.position.set(...shot.at); group.rotation.y = shot.turn; group.scale.setScalar(shot.scale); group.add(model.mesh); scene.add(group); group.updateMatrixWorld(true);
  const at = new THREE.Vector3(...shot.camera.at), placed = { id: man.id, model, stance: shot.stance, scale: 1 };
  if (!shot.stance.look) shot.stance.look = group.worldToLocal(at.clone()).toArray() as V3;
  takeStances([placed as never]); scene.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(2 * Math.atan(shot.camera.half * H / W) * 180 / Math.PI, W / H, .5, 400); camera.position.copy(at); camera.up.set(...shot.camera.up); camera.lookAt(...shot.camera.to);
  const sun = new THREE.DirectionalLight('#ffd9a0', shot.sunPower), mid = new THREE.Vector3(...shot.at); mid.y = 0; sun.position.copy(mid).addScaledVector(new THREE.Vector3(...shot.sun).normalize(), 30); sun.target.position.copy(mid); sun.castShadow = true; sun.shadow.mapSize.setScalar(4096); sun.shadow.radius = 3; sun.shadow.bias = -.0008; sun.shadow.normalBias = .02 * shot.scale * .3; const r = shot.scale * 1.3; Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 70 });
  scene.add(sun, sun.target, new THREE.HemisphereLight('#dfeaf2', '#c9975c', shot.sky ?? 1.5)); const fill = new THREE.DirectionalLight('#cfe2f2', .55); fill.position.set(0, 20, 8); scene.add(fill);
  const mesh = model.mesh; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  if (shot.farbe) { // Nur die Farbe der Haut und des Stoffs, ohne Licht: beleuchtet wird er in Blender.
    renderer.toneMapping = THREE.NoToneMapping;
    for (const m of [mesh.material].flat() as THREE.Material[]) { const old = m.onBeforeCompile; m.onBeforeCompile = function (s, r) { old.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor = vec4(diffuseColor.rgb, 1.0);'); }; m.customProgramCacheKey = () => 'farbe'; m.needsUpdate = true; }
  } else if (shot.table) { // Die Tischplatte verdeckt, was darunter ist, ohne selbst im Bild zu sein.
    const top = new THREE.Mesh(new THREE.BoxGeometry(60, 1, 60), new THREE.MeshBasicMaterial({ colorWrite: false })); top.position.set((shot as unknown as { edge: number }).edge - 30, -.5, 0); top.renderOrder = -1; scene.add(top); }
  renderer.render(scene, camera); renderer.render(scene, camera);
  const p = new THREE.Vector3(), count = mesh.geometry.getAttribute('position').count, place: number[] = []; for (let i = 0; i < count; i++) { mesh.getVertexPosition(i, p); mesh.localToWorld(p); place.push(+p.x.toFixed(4), +(-p.z).toFixed(4), +p.y.toFixed(4)); }
  const index = mesh.geometry.index ? [...mesh.geometry.index.array] : Array.from({ length: count }, (_, i) => i), head = model.joints.head.getWorldPosition(new THREE.Vector3()).project(camera);
  return { place, index, head: [(head.x + 1) / 2 * W, (1 - head.y) / 2 * H] };
}
Object.assign(window, { shoot });
