/** Cut-out pictures of the comic men (read only from tmp/b1/title/men-2251) seen from a slant above, for the miniature city. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createPlayerVisualIdentity } from '../../../../src/app/core/visual-identity';
import { createPlayerLook } from '../../../../src/app/core/player-appearance';
import { createBallMesh, paintBall } from '../../../../src/app/features/match/ball-mesh';
import type { KitDesign } from '../../../../src/app/models/visual.model';
import { parseFigureAssets } from '../../../b1/title/men-2251/rt/figure-assets';
import { createModelledFootballer } from '../../../b1/title/men-2251/rt/modelled-footballer';
import { setFootballerRim } from '../../../b1/title/men-2251/rt/player-material';
import { ComicMan, MEN } from '../../../b1/title/men-2251/rt/men';
import { RESTING, Stance, takeStances } from '../../../b1/title/men-2251/stance';
import { PARTS } from '../../../b1/title/player-cast';

type V3 = [number, number, number];
interface Shot { man: string; pose: string; kit: [string, string, string, string?]; yaw: number; height: number; mood?: string; band?: boolean; white?: number; ball?: boolean; patch?: Partial<ComicMan>; tilt?: number; plain?: boolean }
const bytes = (text: string): ArrayBuffer => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
const hand = (x: number, y: number, z: number, elbow: V3, grip = .6, fingers?: V3, palm?: V3) => ({ at: [x, y, z] as V3, elbow, grip, ...(fingers ? { fingers, palm } : {}) });
/** Left foot in front, `k` is the length of the step; the arms go against the legs. */
const stride = (k: number, flip = false, run = 0): Stance => {
  const s = flip ? -1 : 1, front = { at: [s * .075, .26 * k] as [number, number], yaw: s * .06, pitch: -.22, lift: .02, knee: [0, .3, 1] as V3 }, back = { at: [-s * .075, -.30 * k] as [number, number], yaw: -s * .06, pitch: .62 + run * .5, lift: .09 + run * .26, knee: [0, 0, 1] as V3 };
  const swing = (side: number, z: number) => hand(side * (.30 - run * .03), 1.0 + Math.abs(z) * .25 + run * .16, z, [side * .5, -.3, -1], .8);
  return { hips: [0, -.05 - .03 * k, 0], spine: [.06 + run * .12, 0, 0], chest: [.03, -s * .14, 0], head: [-.05, 0, 0], left: flip ? back : front, right: flip ? front : back, leftHand: swing(1, flip ? .24 : -.20), rightHand: swing(-1, flip ? -.20 : .24) };
};
const both = (x: number, y: number, z: number, elbow: V3, grip: number, fingers?: V3, palm?: V3) => ({ leftHand: hand(x, y, z, elbow, grip, fingers, palm), rightHand: hand(-x, y, z, [-elbow[0], elbow[1], elbow[2]], grip, fingers && [-fingers[0], fingers[1], fingers[2]], palm && [-palm[0], palm[1], palm[2]]) });
const POSES: Record<string, Stance> = {
  walk: stride(1), walk2: stride(1, true), stroll: stride(.6), stroll2: stride(.6, true), run: stride(1.5, false, 1), run2: stride(1.5, true, 1),
  cheer: { hips: [0, .0, 0], chest: [-.14, 0, 0], head: [-.12, 0, .04], left: { at: [.15, .02], yaw: .25 }, right: { at: [-.15, 0], yaw: -.25 }, ...both(.40, 1.94, .04, [1, -.2, .1], .9, [.15, 1, .1], [0, 0, 1]) },
  wave: { ...RESTING['newcomer'], rightHand: hand(-.42, 1.86, .10, [-1, -.3, 0], .1, [-.1, 1, .1], [0, 0, 1]) },
  point: { ...RESTING['captain'], rightHand: hand(-.66, 1.52, .16, [-.2, -1, .2], .12, [-1, .10, .2], [0, .25, 1]) },
  folded: { ...PARTS['captain'].stance, right: { at: [-.16, .05], yaw: -.28 }, left: { at: [.16, 0], yaw: .28 } },
  sit: PARTS['keeper'].stance,
  exam: { ...PARTS['keeper'].stance, head: [-.05, 0, .12], leftHand: hand(.19, 1.02, .40, [1, -.4, 0], .5, [-.6, 1, -.3], [-.4, 0, -1]), rightHand: hand(-.14, .76, .52, [-1, -.2, -.1], .8, [.3, -.3, 1], [0, -1, 0]) },
  shoot: { hips: [0, -.03, 0], hipTurn: [-.12, .35, 0], spine: [.05, -.2, 0], chest: [0, -.25, .05], head: [.12, 0, 0], left: { at: [.07, .03], yaw: .25 }, right: { at: [-.12, .56], yaw: 0, lift: .36, pitch: -.35, knee: [0, .4, 1] }, leftHand: hand(.52, 1.28, .22, [1, -.4, -.3], .3), rightHand: hand(-.46, 1.12, -.26, [-.8, -.2, -1], .4) },
  guard: { hips: [0, -.10, -.02], spine: [.10, 0, 0], chest: [-.04, 0, 0], head: [-.42, 0, .05], left: { at: [.30, .04], yaw: .45 }, right: { at: [-.30, .04], yaw: -.45 }, ...both(.80, 1.42, .16, [.3, -1, -.1], .05, [1, .25, .15], [0, 0, 1]) },
  ready: { hips: [0, -.17, -.06], spine: [.28, 0, 0], chest: [.10, 0, 0], head: [-.32, 0, 0], left: { at: [.27, .06], yaw: .35 }, right: { at: [-.27, .06], yaw: -.35 }, ...both(.50, 1.02, .34, [1, -.3, -.4], .15, [.3, .2, 1], [-.5, -.4, .7]) },
};
for (const id of Object.keys(RESTING)) POSES[`rest-${id}`] = RESTING[id];

function armband(size: number, face = '#c8fc67', glow = '#7fb02a'): THREE.Mesh {
  const sheet = document.createElement('canvas'), ink = sheet.getContext('2d')!; sheet.width = 512; sheet.height = 112; ink.fillStyle = face; ink.fillRect(0, 0, 512, 112);
  ink.fillStyle = '#12231a'; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.font = 'bold 88px sans-serif'; for (const x of [128, 256, 384]) ink.fillText('C', x, 60);
  const map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.112, .114, .11, 28, 1, true), new THREE.MeshStandardMaterial({ map, roughness: .7, side: THREE.DoubleSide, emissive: glow, emissiveIntensity: .35 })); band.scale.setScalar(size); band.position.set(.065, -.277, 0).multiplyScalar(.47); band.rotation.set(0, Math.PI, .23, 'ZYX'); return band;
}

let assets: Awaited<ReturnType<typeof parseFigureAssets>>;
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
async function setup(files: Record<string, string>): Promise<string[]> {
  const near = { body: bytes(files['footballer']), heads: bytes(files['heads']), gear: bytes(files['gear']) }; assets = await parseFigureAssets({ near, medium: near, far: near });
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor(0, 0);
  return MEN.map((one) => one.id);
}
/** The light of the city: a low sun from the left, sky from everywhere. */
const SUN: V3 = [-.86, .47, .30];
function shoot(s: Shot): { url: string; foot: [number, number]; size: [number, number]; metre: number } {
  const base = MEN.find((one) => one.id === s.man)!, man = { ...base, ...s.patch, gear: { ...base.gear, keeper: base.gear.keeper && !s.plain, captain: false, ...(s.patch?.gear ?? {}) } } as ComicMan, g = man.gear;
  const kit: KitDesign = { shirt: s.kit[0], shorts: s.kit[1], socks: s.kit[3] ?? s.kit[0], trim: s.kit[2], secondary: s.kit[1], number: s.kit[2], pattern: s.plain ? 'solid' : 'sash', collar: 'crew', sleeve: 'cuff' } as KitDesign;
  const identity = { ...createPlayerVisualIdentity(`pilot-${man.id}`), bodyBuild: 'average' as const }, own = createPlayerLook(identity);
  const look = { ...own, face: { ...own.face }, hair: { style: 0, color: 0, beard: 0 }, body: { frame: 'balanced' as const, heightCm: man.heightCm }, gear: { ...own.gear, shirt: g.shirt, socks: g.socks, longSleeves: !!g.longSleeves, underShorts: false, headwear: 'none' as const, tape: g.tape ?? 'none' as const, boot: g.boot === 'stripes' ? 'two-tone' as const : g.boot, bootColor: g.bootColor, facewear: 'none' as const, gloves: s.white ? 0 : 1 } };
  setFootballerRim('#ffd9a0', .30);
  const model = createModelledFootballer(assets, { identity, kit, kitNumber: man.number, goalkeeper: !!g.keeper, backName: man.name.split(' ')[1].toUpperCase(), captain: false, detail: 'near', look, man, mood: s.mood ?? 'calm' } as never) as any;
  const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .05).texture; scene.environmentIntensity = .42;
  scene.add(new THREE.HemisphereLight('#cfe0ff', '#b08a6a', 1.15)); const sun = new THREE.DirectionalLight('#ffe3b8', 2.0); sun.position.set(...SUN).multiplyScalar(10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .015; Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -2.5, near: .1, far: 30 }); scene.add(sun);
  const mesh = model.mesh as THREE.Mesh; mesh.castShadow = mesh.receiveShadow = true; mesh.rotation.y = s.yaw; scene.add(mesh);
  const scale = model.recipe.height / 1.82, stance = POSES[s.pose]; takeStances([{ id: 'x', model, stance: { ...stance, look: stance.look && undefined }, scale }] as never);
  if (s.band) model.joints.leftArm.add(s.white ? armband(scale, '#f6f1e4', '#6b6558') : armband(scale));
  let ball: THREE.Mesh | undefined;
  if (s.ball) { const form = createBallMesh(.13); paintBall(form, '#16323a', '#f3efe2'); ball = new THREE.Mesh(form.geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 })); const at = new THREE.Vector3(stance.ball ? .305 : -.12, stance.ball ? 1.01 : .13, stance.ball ? .065 : .62); ball.position.copy(at.applyAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw)); ball.castShadow = true; scene.add(ball); }
  mesh.updateMatrixWorld(true); const p = new THREE.Vector3(), n = mesh.geometry.getAttribute('position').count; let low = 9; for (let i = 0; i < n; i += 3) { mesh.getVertexPosition(i, p); low = Math.min(low, mesh.localToWorld(p).y); }
  const tilt = s.tilt ?? .60, half = 1.45, size = Math.round(s.height * 2 * half / 1.9), cam = new THREE.OrthographicCamera(-half, half, half, -half, .1, 40);
  cam.position.set(0, Math.sin(tilt) * 12 + .95, Math.cos(tilt) * 12); cam.lookAt(0, .95, 0); cam.updateMatrixWorld(true); renderer.setPixelRatio(1); renderer.setSize(size, size, false); renderer.render(scene, cam); renderer.render(scene, cam);
  const gl = renderer.domElement, copy = document.createElement('canvas'); copy.width = copy.height = size; const ink = copy.getContext('2d', { willReadFrequently: true })!; ink.drawImage(gl, 0, 0); const d = ink.getImageData(0, 0, size, size).data; let x0 = size, x1 = 0, y0 = size, y1 = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (d[(y * size + x) * 4 + 3] > 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(size - 1, x1 + 2); y1 = Math.min(size - 1, y1 + 2); const cut = document.createElement('canvas'); cut.width = x1 - x0 + 1; cut.height = y1 - y0 + 1; cut.getContext('2d')!.drawImage(copy, -x0, -y0);
  const ground = new THREE.Vector3(0, low, 0).project(cam), fx = (ground.x * .5 + .5) * size, fy = (.5 - ground.y * .5) * size; model.destroy?.();
  return { url: cut.toDataURL('image/png'), foot: [(fx - x0) / cut.width, (fy - y0) / cut.height], size: [cut.width, cut.height], metre: size / (2 * half) };
}
Object.assign(window, { Men: { setup, shoot, poses: Object.keys(POSES) } });
