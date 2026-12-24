/**
 * Side by side: the current procedural footballer and the Blender pilot in the poses of the match.
 * Built by tools/pilot-viewer.mjs into one self-contained page; not part of the game.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createPlayerVisualIdentity } from '../src/app/core/visual-identity';
import { ACTION_CONTACT_TICKS } from '../src/app/core/football/action-timing';
import { parseFigureAssets } from '../src/app/features/match/footballer/figure-assets';
import { createModelledFootballer } from '../src/app/features/match/footballer/modelled-footballer';
import { createProceduralFootballer, poseFootballer, ProceduralFootballer } from '../src/app/features/match/three-player.factory';
import { checkPose, checkWeights } from '../src/app/features/match/animation/rig-check';
import { installClipSet } from '../src/app/features/match/animation/clip-store';
import clipIndex from '../public/assets/anim/clips.json';
import { PlayerActionState, PlayerRuntimeSnapshot } from '../src/app/models/match.model';
import { KitDesign, PLAYER_HAIR_STYLES, PlayerLook, PlayerVisualIdentity } from '../src/app/models/visual.model';
import { createPlayerLook } from '../src/app/core/player-appearance';
import { createPlayerStyle, PlayerStyle, showsThighTape } from '../src/app/core/player-style';

declare const PILOT_NEAR: string, PILOT_GAME: string, PILOT_FAR: string, HEADS_NEAR: string, HEADS_GAME: string, HEADS_FAR: string, GEAR_NEAR: string, GEAR_GAME: string, GEAR_FAR: string, CLIP_DATA: string;

const kit: KitDesign = { shirt: '#19b8a6', shorts: '#0d4f4a', socks: '#19b8a6', trim: '#f4f7f5', secondary: '#0d4f4a', number: '#ffffff', pattern: 'sash', collar: 'crew', sleeve: 'cuff' };
const bytes = (text: string): ArrayBuffer => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;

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
let time = 0;

function show(model: ProceduralFootballer, pose: Pose): void {
  const speed = pose.speed ?? 0;
  const state = { id: model.mesh.name || 'pilot', side: 'home', x: 0, y: 0, homeX: 0, homeY: 0, vx: 0, vy: speed, facingX: 0, facingY: 1, fitness: 100, active: true, card: 'none',
    action: pose.action, actionStartedTick: 1000 - pose.ticks, animationDistance: pose.distance ?? 0 } as unknown as PlayerRuntimeSnapshot;
  // Two frames far apart settle the cross-fade between poses.
  time += 10; poseFootballer(model, state, 1000, time, true, 0, pose.ball);
  time += 1; poseFootballer(model, state, 1000, time, true, 0, pose.ball && { x: pose.ball.x, y: pose.ball.y, z: (pose.ball.z ?? .11) - .11 });
}

/** The first player who has this trait and shows it: bare arms for a tattoo, bare thighs for tape. */
function playerWith(trait: Partial<PlayerStyle>): string {
  for (let i = 0; i < 20_000; i++) {
    const who = createPlayerVisualIdentity(`trait-${i}`), style = createPlayerStyle(who);
    if (Object.entries(trait).some(([key, value]) => style[key as keyof PlayerStyle] !== value)) continue;
    if (trait.tattoo && (who.longSleeves || style.baseLayer !== 'none') || trait.thighTape && !showsThighTape(style)) continue;
    return `trait-${i}`;
  }
  throw new Error(`Nobody has ${JSON.stringify(trait)}`);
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
  const assets = await parseFigureAssets({
    near: { body: bytes(PILOT_NEAR), heads: bytes(HEADS_NEAR), gear: bytes(GEAR_NEAR) }, medium: { body: bytes(PILOT_GAME), heads: bytes(HEADS_GAME), gear: bytes(GEAR_GAME) }, far: { body: bytes(PILOT_FAR), heads: bytes(HEADS_FAR), gear: bytes(GEAR_FAR) },
  });
  const make = (detail: 'near' | 'medium') => createModelledFootballer(assets, { identity, kit, kitNumber: 10, backName: 'PILOT', look, detail });
  const pilots = { near: make('near'), game: make('medium') };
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
  Object.assign(window, { pilot: { set(options: { pose?: string; turn?: number; view?: string; level?: 'near' | 'game' }) {
    pose = options.pose ?? pose; turn = options.turn ?? turn; level = options.level ?? level; apply(); view(options.view ?? 'body'); renderer.render(scene, camera);
  }, gallery(cells: { look?: { face?: object; hair?: object; body?: object; gear?: object }; seed?: string; back?: boolean; close?: boolean; detail?: 'near' | 'medium' | 'far'; body?: boolean; at?: 'legs' | 'boots' | 'hands' | 'arms'; keeper?: boolean; pose?: string; trait?: Partial<PlayerStyle>; turn?: number }[], size = 300) {
    // One picture per cell: heads (or whole bodies) of different players.
    current.mesh.visible = pilots.near.mesh.visible = pilots.game.mesh.visible = false;
    renderer.setPixelRatio(1); renderer.setSize(size, size); camera.aspect = 1;
    const pictures = cells.map((cell) => {
      const seed = cell.trait ? playerWith(cell.trait) : cell.seed, who = seed ? createPlayerVisualIdentity(seed) : identity, own = seed ? createPlayerLook(who) : look;
      const model = createModelledFootballer(assets, { identity: who, kit, kitNumber: 10, detail: cell.detail ?? 'near', goalkeeper: cell.keeper, look: {
        ...own, face: { ...own.face, ...cell.look?.face }, hair: { ...own.hair, ...cell.look?.hair }, body: { ...own.body, ...cell.look?.body }, gear: { ...own.gear, ...cell.look?.gear } } });
      scene.add(model.mesh); show(model, POSES[cell.pose ?? 'stand']);
      if (!cell.pose) for (const joint of ['spine', 'chest', 'head'] as const) model.joints[joint].rotation.set(0, 0, 0);
      model.mesh.position.set(0, 0, 0); model.mesh.rotation.y = cell.turn ?? (cell.back ? 2.5 : -.55);
      const eye = model.joints.head.getWorldPosition(new THREE.Vector3()).y + .085;
      if (cell.at === 'legs') { camera.position.set(0, .9, 5); controls.target.set(0, .62, 0); camera.fov = 14; }
      else if (cell.at === 'boots') { camera.position.set(0, .7, 2.2); controls.target.set(0, .10, .04); camera.fov = 11; }
      else if (cell.at === 'hands') { const hand = model.joints.leftHand.getWorldPosition(new THREE.Vector3()); camera.position.set(hand.x, hand.y + .2, 2.2); controls.target.copy(hand).setY(hand.y - .04); camera.fov = 10; }
      else if (cell.at === 'arms') { camera.position.set(0, 1.25, 5); controls.target.set(0, 1.08, 0); camera.fov = 8; }
      else if (cell.body) { camera.position.set(0, 1.1, 6); controls.target.set(0, .95, 0); camera.fov = 21; }
      else { camera.position.set(0, eye + .10, 2.2); controls.target.set(0, eye, 0); camera.fov = cell.close ? 5 : 12; }
      camera.updateProjectionMatrix(); controls.update(); renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/jpeg', .9);
      scene.remove(model.mesh); model.destroy();
      return url;
    });
    current.mesh.visible = true; resize(); apply();
    return pictures;
  }, check() {
    // Stretch of the skin in every pose.
    const report: Record<string, unknown> = {};
    for (const [name, model] of Object.entries(pilots)) {
      const rows: Record<string, string> = {};
      for (const [key, entry] of Object.entries(POSES)) {
        rows[key] = checkPose(model, () => show(model, entry)).maxStretch.toFixed(2);
      }
      report[name] = { ...checkWeights(model), bones: model.mesh.skeleton.bones.length, stretch: rows };
    }
    const today: Record<string, string> = {};
    for (const [key, entry] of Object.entries(POSES)) today[key] = checkPose(current, () => show(current, entry)).maxStretch.toFixed(2);
    report['today'] = today;
    // Where the worst edges are: rest position of their middle.
    for (const key of ['cheer', 'throw', 'dive', 'slide', 'stand']) report[`worst ${key}`] = worstEdges(pilots.near, POSES[key]);
    apply();
    return report;
  } } });
  renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
}
void start();
