/**
 * Side by side: the current procedural footballer and the Blender pilot in the poses of the match.
 * Built by tools/pilot-viewer.mjs into one self-contained page; not part of the game.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createPlayerVisualIdentity } from '../src/app/core/visual-identity';
import { ACTION_CONTACT_TICKS } from '../src/app/core/football/action-timing';
import { acquirePrint, createFootballerMaterial, KIT_PATTERN_ID, Surface } from '../src/app/features/match/player-material';
import { createProceduralFootballer, poseFootballer, ProceduralFootballer } from '../src/app/features/match/three-player.factory';
import { HELPER_BONES, HelperBones, poseHelperBones } from '../src/app/features/match/footballer/helper-bones';
import { checkPose, checkWeights } from '../src/app/features/match/animation/rig-check';
import { installClipSet } from '../src/app/features/match/animation/clip-store';
import clipIndex from '../public/assets/anim/clips.json';
import { PlayerActionState, PlayerRuntimeSnapshot } from '../src/app/models/match.model';
import { KitDesign, PLAYER_HAIR_STYLES, PlayerLook, PlayerVisualIdentity } from '../src/app/models/visual.model';
import { createPlayerLook } from '../src/app/core/player-appearance';

declare const PILOT_NEAR: string, PILOT_GAME: string, CLIP_DATA: string;

const kit: KitDesign = { shirt: '#19b8a6', shorts: '#0d4f4a', socks: '#19b8a6', trim: '#f4f7f5', secondary: '#0d4f4a', number: '#ffffff', pattern: 'sash', collar: 'crew', sleeve: 'cuff' };
const SKIN = '#c98d68', HAIR = '#2b1a12';
const SLOT_COLORS = [SKIN, kit.shirt, kit.shorts, kit.socks, kit.trim, '#f2542d', '#1c2226', HAIR, '#f3f1ec', '#4a6b3a', '#0b0a0a', '#b5705a', '#fdf6ea', '#6d4733', '#54231d'];
const SURFACE = [Surface.Skin, Surface.Fabric, Surface.Fabric, Surface.Fabric, Surface.Fabric, 0, 0, 0, 0, 0, 0, Surface.Skin, 0, Surface.Skin, 0];

const bytes = (text: string): ArrayBuffer => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;

/** The pilot on a skeleton with the names the existing poses use, coloured like any other player of the kit. */
async function loadPilot(data: string, reference: ProceduralFootballer): Promise<ProceduralFootballer> {
  const gltf = await new GLTFLoader().parseAsync(bytes(data), '');
  let source!: THREE.SkinnedMesh;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((node) => { if ((node as THREE.SkinnedMesh).isSkinnedMesh) source = node as THREE.SkinnedMesh; });
  const geometry = source.geometry;
  const joints = {} as ProceduralFootballer['joints'], bones: THREE.Bone[] = [];
  const world = new Map(source.skeleton.bones.map((bone) => [bone.name, bone.getWorldPosition(new THREE.Vector3())]));
  for (const from of source.skeleton.bones) {
    const bone = new THREE.Bone();
    bone.name = from.name;
    bones.push(bone);
    (joints as Record<string, THREE.Bone>)[from.name] = bone;
  }
  for (const from of source.skeleton.bones) {
    const bone = (joints as Record<string, THREE.Bone>)[from.name], parent = from.parent && (joints as Record<string, THREE.Bone>)[from.parent.name];
    bone.position.copy(world.get(from.name)!);
    if (parent) { bone.position.sub(world.get(from.parent!.name)!); parent.add(bone); }
  }
  const count = geometry.getAttribute('position').count, position = geometry.getAttribute('position');
  const slots = geometry.getAttribute('_slot'), shades = geometry.getAttribute('_shade');
  const color = new Float32Array(count * 3), kitA = new Float32Array(count * 4), kitB = new Float32Array(count * 3), print = new Float32Array(count * 4).fill(-1);
  const palette = SLOT_COLORS.map((value) => new THREE.Color(value)), second = new THREE.Color(kit.secondary), warm = new THREE.Color('#b5523c');
  const cell = acquirePrint(kit, 10, 'PILOT');
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const slot = Math.round(slots.getX(i)), shade = shades.getX(i), x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    c.copy(palette[slot]);
    if (slot === 0 && y > 1.56) {
      // A little blood in cheeks, nose and ears.
      const cheek = Math.exp(-(((Math.abs(x) - .050) / .02) ** 2 + ((y - 1.652) / .018) ** 2)) * (z > .03 ? 1 : 0);
      const nose = Math.exp(-((x / .012) ** 2 + ((y - 1.652) / .012) ** 2)) * (z > .09 ? 1 : 0), ear = Math.abs(x) > .093 ? .6 : 0;
      c.lerp(warm, Math.min(.34, .26 * cheek + .30 * nose + .3 * ear));
    }
    // Shaded skin stays warm instead of turning grey.
    const deep = 1 - shade, skin = slot === 0 || slot === 11;
    color.set([c.r * (1 - deep * (skin ? .55 : .8)), c.g * (1 - deep * (skin ? .78 : .8)), c.b * (1 - deep * (skin ? .85 : .8))], i * 3);
    const shirt = slot === 1;
    kitA.set([shirt ? x / .186 : 0, shirt ? (y - .90) / .56 : 0, shirt ? KIT_PATTERN_ID[kit.pattern] ?? 0 : 0, SURFACE[slot]], i * 4);
    kitB.set([second.r, second.g, second.b], i * 3);
    if (shirt && cell && Math.abs(x) < .16) print.set(cell.uv, i * 4);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setAttribute('kitA', new THREE.BufferAttribute(kitA, 4));
  geometry.setAttribute('kitB', new THREE.BufferAttribute(kitB, 3));
  geometry.setAttribute('printUv', new THREE.BufferAttribute(print, 4));
  geometry.setAttribute('faceMotion', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  geometry.deleteAttribute('_slot'); geometry.deleteAttribute('_shade');
  const own = createFootballerMaterial();
  own.material.roughness = 0.7;
  const mesh = new THREE.SkinnedMesh(geometry, own.material);
  mesh.add(joints.hips);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true; mesh.frustumCulled = false;
  const all = joints as unknown as Record<string, THREE.Bone>, helpers = {} as HelperBones;
  // Poses reset and remember every bone in `joints`; the helpers are kept apart.
  for (const name of HELPER_BONES) { helpers[name] = all[name]; delete all[name]; }
  const pilot: ProceduralFootballer = { ...reference, mesh, joints, hipHeight: joints.hips.position.y, thighLength: -joints.leftShin.position.y, shinLength: -joints.leftFoot.position.y,
    setDetail() {}, setTraces() {}, setExpression() {}, destroy() {} };
  helpersOf.set(pilot, helpers);
  return pilot;
}

interface Pose { label: string; action: PlayerActionState; ticks: number; speed?: number; distance?: number; ball?: { x: number; y: number; z?: number } }
const contact = (action: PlayerActionState) => ACTION_CONTACT_TICKS[action] ?? 0;
const POSES: Record<string, Pose> = {
  stand: { label: 'Stehen', action: 'idle', ticks: 30 },
  sprint: { label: 'Sprint', action: 'sprint', ticks: 30, speed: 8, distance: 10.45 },
  sprint2: { label: 'Sprint (Gegenphase)', action: 'sprint', ticks: 30, speed: 8, distance: 11.05 },
  shot: { label: 'Schuss: Ausholen', action: 'shot', ticks: 2, ball: { x: -.16, y: .42 } },
  strike: { label: 'Schuss: Ausschwung', action: 'shot', ticks: contact('shot') + 5, ball: { x: -.3, y: 2.5 } },
  tackle: { label: 'Tackling', action: 'standing-tackle', ticks: contact('standing-tackle') + 1, ball: { x: -.15, y: .75 } },
  slide: { label: 'Grätsche', action: 'slide', ticks: contact('slide') + 5, ball: { x: -.15, y: .95 } },
  header: { label: 'Kopfball', action: 'header', ticks: 9, ball: { x: 0, y: .5, z: 2 } },
  cheer: { label: 'Jubel', action: 'celebrate', ticks: 60 },
  dive: { label: 'Hechtsprung', action: 'keeper-dive', ticks: 16, ball: { x: 1.4, y: .4, z: 1.2 } },
  throw: { label: 'Einwurf', action: 'keeper-throw', ticks: 8 },
  bicycle: { label: 'Fallrückzieher', action: 'bicycle-kick', ticks: 12, ball: { x: 0, y: .3, z: 1.8 } },
};

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#1b2a2c');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;
const key = new THREE.DirectionalLight('#fff1dc', 2.7);
key.position.set(2.6, 4.6, 3.4); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012;
Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -1 });
const rim = new THREE.DirectionalLight('#9fd6ff', 1.6);
rim.position.set(-3, 3, -3.5);
scene.add(key, rim, new THREE.HemisphereLight('#dfeef2', '#31573c', 0.7));
const ground = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshStandardMaterial({ color: '#3b7a48', roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
scene.add(ground);
const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 60);
const controls = new OrbitControls(camera, renderer.domElement);

// The same person as far as today's options allow: average build, quiff, dark hair, orange boots, nothing on the face.
const identity: PlayerVisualIdentity = { ...createPlayerVisualIdentity('pilot-reference'), bodyBuild: 'average' };
const base = createPlayerLook(identity);
const look: PlayerLook = {
  ...base, face: { ...base.face, skin: 2 }, hair: { ...base.hair, style: PLAYER_HAIR_STYLES.indexOf('quiff'), color: 1, beard: 0 }, body: { frame: 'balanced', heightCm: 182 },
  gear: { ...base.gear, shirt: 'loose', socks: 'high', longSleeves: false, underShorts: false, headwear: 'none', tape: 'none', boot: 'stripes', bootColor: '#f2542d', facewear: 'none' },
};
const current = createProceduralFootballer(identity, kit, 10, false, false, false, 'HEUTE', look);
const helpersOf = new Map<ProceduralFootballer, HelperBones>();
let time = 0, helpersOn = true;

function show(model: ProceduralFootballer, pose: Pose): void {
  const speed = pose.speed ?? 0;
  const state = { id: model.mesh.name || 'pilot', side: 'home', x: 0, y: 0, homeX: 0, homeY: 0, vx: 0, vy: speed, facingX: 0, facingY: 1, fitness: 100, active: true, card: 'none',
    action: pose.action, actionStartedTick: 1000 - pose.ticks, animationDistance: pose.distance ?? 0 } as unknown as PlayerRuntimeSnapshot;
  // Two frames far apart settle the cross-fade between poses.
  time += 10; poseFootballer(model, state, 1000, time, true, 0, pose.ball);
  time += 1; poseFootballer(model, state, 1000, time, true, 0, pose.ball);
  const helpers = helpersOf.get(model);
  if (!helpers) return;
  const fist = pose.action === 'celebrate' ? .95 : speed > 5 ? .7 : pose.action.startsWith('keeper-') ? 0 : .3;
  poseHelperBones(model.joints, helpers, { leftGrip: fist, rightGrip: fist, mouth: pose.action === 'celebrate' ? .8 : pose.action === 'shot' ? .25 : 0,
    gaze: pose.ball && { x: pose.ball.x, y: pose.ball.z ?? .11, z: pose.ball.y } });
  // For comparison: the figure as it moves with the 16 known bones only.
  if (!helpersOn) for (const bone of Object.values(helpers)) bone.quaternion.identity();
}

function worstEdges(model: ProceduralFootballer, pose: Pose): string[] {
  const geometry = model.mesh.geometry, rest = geometry.getAttribute('position'), index = geometry.getIndex()!;
  show(model, pose);
  model.mesh.updateMatrixWorld(true); model.mesh.skeleton.update();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), rows: { ratio: number; text: string }[] = [];
  for (let i = 0; i < index.count; i++) {
    const p = index.getX(i), q = index.getX(i % 3 === 2 ? i - 2 : i + 1);
    a.fromBufferAttribute(rest, p); b.fromBufferAttribute(rest, q);
    const before = a.distanceTo(b), text = a.clone().add(b).multiplyScalar(.5).toArray().map((n) => n.toFixed(2)).join(' ');
    if (before < .02) continue;
    model.mesh.getVertexPosition(p, a); model.mesh.getVertexPosition(q, b);
    rows.push({ ratio: a.distanceTo(b) / before, text });
  }
  rows.sort((x, y) => y.ratio - x.ratio);
  const seen = new Set<string>();
  return rows.filter((row) => row.ratio > 2 && !seen.has(row.text) && seen.add(row.text)).slice(0, 8).map((row) => `${row.ratio.toFixed(1)} @ ${row.text}`).concat(`>2: ${rows.filter((row) => row.ratio > 2).length}`);
}

async function start(): Promise<void> {
  installClipSet(clipIndex, bytes(CLIP_DATA));
  const pilots = { near: await loadPilot(PILOT_NEAR, current), game: await loadPilot(PILOT_GAME, current) };
  scene.add(current.mesh, pilots.near.mesh, pilots.game.mesh);
  let level: 'near' | 'game' = 'near', pose = 'stand', turn = 0;
  const apply = () => {
    pilots.near.mesh.visible = level === 'near'; pilots.game.mesh.visible = level === 'game';
    current.mesh.position.x = -.62; pilots.near.mesh.position.x = pilots.game.mesh.position.x = .62;
    for (const model of [current, pilots[level]]) { show(model, POSES[pose]); model.mesh.rotation.y = turn; }
  };
  const view = (name: string) => {
    // Portraits look straight ahead instead of at the turf.
    if (name.startsWith('face')) for (const model of [current, pilots[level]]) for (const joint of ['spine', 'chest', 'head'] as const) model.joints[joint].rotation.set(0, 0, 0);
    if (name === 'face') { camera.position.set(.62 + .40, 1.70, 1.5); controls.target.set(.62, 1.68, 0); camera.fov = 16; }
    else if (name === 'faceNow') { camera.position.set(-.62 + .40, 1.64, 1.5); controls.target.set(-.62, 1.62, 0); camera.fov = 16; }
    else if (name === 'hand') { camera.position.set(1.9, 1.0, 1.0); controls.target.set(.9, .92, 0); camera.fov = 16; }
    else if (name === 'front') { camera.position.set(.62, 1.9, 3.4); controls.target.set(.62, 1.45, 0); camera.fov = 20; }
    else if (name === 'fist') { const at = pilots[level].joints.leftHand.getWorldPosition(new THREE.Vector3()); camera.position.set(at.x + .3, at.y, 1.6); controls.target.copy(at); camera.fov = 16; }
    else if (name === 'boots') { camera.position.set(1.5, .55, 1.5); controls.target.set(.62, .1, .05); camera.fov = 18; }
    else { camera.position.set(0, 1.25, 5.4); controls.target.set(0, .93, 0); camera.fov = 28; }
    camera.updateProjectionMatrix(); controls.update();
  };
  const resize = () => { renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  const bar = document.querySelector('nav')!;
  const button = (label: string, run: () => void) => { const node = document.createElement('button'); node.textContent = label; node.onclick = run; bar.append(node); };
  for (const [name, entry] of Object.entries(POSES)) button(entry.label, () => { pose = name; apply(); });
  button('Drehen 90°', () => { turn += Math.PI / 2; apply(); });
  for (const [name, label] of [['body', 'Ganzkörper'], ['face', 'Gesicht'], ['hand', 'Hand'], ['boots', 'Schuhe']]) button(label, () => view(name));
  button('Nah- / Spielmodell', () => { level = level === 'near' ? 'game' : 'near'; apply(); });
  apply(); view('body');
  Object.assign(window, { pilot: { set(options: { pose?: string; turn?: number; view?: string; level?: 'near' | 'game'; helpers?: boolean }) {
    helpersOn = options.helpers ?? true;
    pose = options.pose ?? pose; turn = options.turn ?? turn; level = options.level ?? level; apply(); view(options.view ?? 'body'); renderer.render(scene, camera);
  }, check() {
    // Stretch of the skin in every pose, with and without the helpers.
    const report: Record<string, unknown> = {};
    for (const [name, model] of Object.entries(pilots)) {
      const rows: Record<string, string> = {};
      for (const [key, entry] of Object.entries(POSES)) {
        const measure = (on: boolean) => { helpersOn = on; return checkPose(model, () => show(model, entry)).maxStretch.toFixed(2); };
        rows[key] = `${measure(false)} -> ${measure(true)}`;
      }
      report[name] = { ...checkWeights(model), bones: model.mesh.skeleton.bones.length, stretch: rows };
    }
    const today: Record<string, string> = {};
    for (const [key, entry] of Object.entries(POSES)) today[key] = checkPose(current, () => show(current, entry)).maxStretch.toFixed(2);
    report['today'] = today;
    // Where the worst edges are: rest position of their middle.
    for (const key of ['cheer', 'throw', 'dive', 'slide', 'stand']) report[`worst ${key}`] = worstEdges(pilots.near, POSES[key]);
    const helpers = helpersOf.get(pilots.game)!, start = performance.now();
    for (let i = 0; i < 22_000; i++) poseHelperBones(pilots.game.joints, helpers, { leftGrip: .3, rightGrip: .3, mouth: 0, gaze: { x: 1, y: .1, z: 4 } });
    report['helpers of 22 players, ms per frame'] = ((performance.now() - start) / 1000).toFixed(3);
    helpersOn = true; apply();
    return report;
  } } });
  renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
}
void start();
