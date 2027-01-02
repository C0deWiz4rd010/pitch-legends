/**
 * Page side of tools/pose-film.mjs: plays a list of actions tick by tick with the real figure and the real poses and draws
 * chosen ticks next to each other. Not part of the game.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ACTION_CONTACT_TICKS, ACTION_DURATION_TICKS } from '../src/app/core/football/action-timing';
import { createPlayerVisualIdentity } from '../src/app/core/visual-identity';
import { loadClipSet, setClipsEnabled } from '../src/app/features/match/animation/clip-store';
import { loadFigureAssets } from '../src/app/features/match/footballer/figure-assets';
import { createModelledFootballer } from '../src/app/features/match/footballer/modelled-footballer';
import { createProceduralFootballer, poseFootballer, ProceduralFootballer } from '../src/app/features/match/three-player.factory';
import { FootballContact, PlayerActionState, PlayerRuntimeSnapshot } from '../src/app/models/match.model';
import { KitDesign } from '../src/app/models/visual.model';

export interface FilmStep { action: PlayerActionState; ticks?: number; speed?: number }
export interface FilmSpec {
  title: string; steps: FilmStep[]; views: string[]; frames: number; columns: number; size: number; from?: number; to?: number; lead: number; zoom: number;
  speed?: number; dir: number; turn: number; foot: 'left' | 'right'; contact?: FootballContact['kind'] | 'none'; height?: number; ball?: [number, number]; target?: [number, number, number];
  seed: string; keeper: boolean; footed: 'left' | 'right'; mood?: string; moodat?: [number, number]; cheer?: number; still: boolean; clips: boolean; limp: number; charge: number; lean: number; figure: 'modelled' | 'built';
}

const TICK = 1 / 60;
const kit: KitDesign = { shirt: '#e8eef0', shorts: '#19414a', socks: '#e8eef0', trim: '#19b8a6', secondary: '#19b8a6', number: '#19414a', pattern: 'sash', collar: 'crew', sleeve: 'cuff' };
const SPEEDS: Partial<Record<PlayerActionState, number>> = { jog: 4, sprint: 7.6, carry: 4.5, press: 5, 'support-press': 4, jockey: 1.8, 'keeper-rush': 6, slide: 5, 'standing-tackle': 3, stumble: 3, 'knock-on': 5 };

/** Where the ball is met when nothing else is asked for: metres ahead and up, and how it comes and goes (along his line of sight). */
interface Meeting { kind: FootballContact['kind']; ahead: number; up: number; comes: number; leaves: number; side?: number }
const kick = (leaves: number, up = .11, ahead = .42, comes = 0): Meeting => ({ kind: 'foot', ahead, up, comes, leaves });
const MEETINGS: Partial<Record<PlayerActionState, Meeting>> = {
  pass: kick(16), 'through-pass': kick(18), lob: kick(18), shot: kick(28), 'low-shot': kick(28), 'finesse-shot': kick(24), 'chip-shot': kick(14), 'keeper-kick': kick(26), 'knock-on': kick(9), nutmeg: kick(8), 'flick-up': kick(6),
  volley: kick(26, .65, .5, -10), 'side-volley': kick(26, 1.0, .5, -10), 'bicycle-kick': kick(-24, 1.85, .1, -8), receive: kick(0, .11, .4, -14), 'heavy-touch': kick(4, .11, .4, -14),
  'close-control': kick(0), 'ball-roll': kick(0), 'drag-back': kick(0), 'standing-tackle': kick(5, .11, .7), slide: kick(6, .11, .95),
  header: { kind: 'head', ahead: .25, up: 2.15, comes: -12, leaves: 14 }, 'flying-header': { kind: 'head', ahead: .75, up: 1.0, comes: -10, leaves: 18 },
  'keeper-catch': { kind: 'hand', ahead: .5, up: 1.45, comes: -18, leaves: 0 }, 'keeper-parry': { kind: 'hand', ahead: .5, up: 1.7, side: .4, comes: -22, leaves: 9 },
  'keeper-dive': { kind: 'hand', ahead: .35, up: .9, side: 1.5, comes: -24, leaves: 8 }, 'keeper-punch': { kind: 'hand', ahead: .4, up: 2.3, comes: -14, leaves: 14 }, 'keeper-smother': { kind: 'hand', ahead: .7, up: .11, comes: -5, leaves: 0 },
};

const HIGH: ReadonlySet<PlayerActionState> = new Set(['header', 'volley', 'side-volley', 'bicycle-kick', 'flying-header', 'wall-jump', 'keeper-dive', 'keeper-parry', 'keeper-punch', 'keeper-throw', 'celebrate']);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#22343a');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const sun = new THREE.DirectionalLight('#fff1dc', 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012;
Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5 });
scene.add(sun, sun.target, new THREE.HemisphereLight('#dfeef2', '#31573c', 0.9));
// A grid that stays with the turf: half metres thin, metres thick. Sliding feet show against it.
const tile = document.createElement('canvas'); tile.width = tile.height = 256;
const pen = tile.getContext('2d')!;
pen.fillStyle = '#3b7a48'; pen.fillRect(0, 0, 256, 256);
pen.fillStyle = '#6fa878'; pen.fillRect(127, 0, 2, 256); pen.fillRect(0, 127, 256, 2);
pen.fillStyle = '#d6ecd6'; pen.fillRect(0, 0, 4, 256); pen.fillRect(0, 0, 256, 4);
const turf = new THREE.CanvasTexture(tile);
turf.colorSpace = THREE.SRGBColorSpace; turf.wrapS = turf.wrapT = THREE.RepeatWrapping; turf.repeat.set(200, 200); turf.anisotropy = 8;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ map: turf, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
const ball = new THREE.Mesh(new THREE.SphereGeometry(.11, 24, 16), new THREE.MeshStandardMaterial({ color: '#ffb52e', roughness: .5 }));
ball.castShadow = true;
scene.add(ground, ball);
const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 80);

interface Played { step: FilmStep; started: number; ticks: number; contactTick: number; contact?: FootballContact; target?: { x: number; y: number; z: number }; meeting?: Meeting; vx: number; vy: number; fx: number; fy: number }
interface Body { x: number; y: number; vx: number; vy: number; face: number; distance: number }

/** Speed follows the wanted one like a real player's, at most 9 m/s per second. */
function walk(spec: FilmSpec, body: Body, wanted: number): void {
  const speed = Math.hypot(body.vx, body.vy), next = speed + Math.max(-9 * TICK, Math.min(9 * TICK, wanted - speed));
  body.face += spec.turn * Math.PI / 180 * TICK;
  const heading = body.face + spec.dir * Math.PI / 180;
  body.vx = Math.sin(heading) * next; body.vy = Math.cos(heading) * next;
  body.x += body.vx * TICK; body.y += body.vy * TICK; body.distance += next * TICK;
}

function plan(spec: FilmSpec): { played: Played[]; bodies: Body[]; start: number } {
  const steps = spec.steps.slice();
  const speedOf = (step: FilmStep) => step.speed ?? spec.speed ?? SPEEDS[step.action];
  // One action alone is led in and out by whatever goes with its speed, so the fades can be judged.
  const single = steps.length === 1 && spec.lead > 0;
  if (single) {
    const speed = speedOf(steps[0]) ?? 0, calm: PlayerActionState = spec.keeper ? 'keeper-ready' : speed > 5.5 ? 'sprint' : speed > .3 ? 'jog' : 'idle';
    steps.unshift({ action: calm, ticks: spec.lead, speed }); steps.push({ action: calm, ticks: 10, speed });
  }
  const played: Played[] = [], bodies: Body[] = [];
  const first = speedOf(steps[0]) ?? 0, heading = spec.dir * Math.PI / 180;
  const body: Body = { x: 0, y: 0, vx: Math.sin(heading) * first, vy: Math.cos(heading) * first, face: 0, distance: 0 };
  let wanted = first;
  for (const step of steps) {
    const started = bodies.length, ticks = step.ticks ?? ACTION_DURATION_TICKS[step.action] ?? (step.action === 'celebrate' ? 150 : 48);
    wanted = speedOf(step) ?? (step.action === 'idle' || step.action === 'fall' || step.action === 'injured' || step.action === 'celebrate' ? 0 : wanted);
    const contactTick = started + (ACTION_CONTACT_TICKS[step.action] ?? (step.action === 'keeper-dive' ? 14 : step.action === 'keeper-punch' ? 7 : 0));
    played.push({ step, started, ticks, contactTick, vx: 0, vy: 0, fx: 0, fy: 1 });
    for (let i = 0; i < ticks; i++) { bodies.push({ ...body }); walk(spec, body, wanted); }
  }
  bodies.push({ ...body });
  // An asked-for contact belongs to the actions that meet the ball anyway; only without any to the one the film is about.
  const asked = played.some(({ step }) => MEETINGS[step.action]) ? undefined : played[Math.min(1, played.length - 1)];
  for (const entry of played) {
    const at = bodies[Math.min(entry.contactTick, bodies.length - 1)], begin = bodies[entry.started], base = MEETINGS[entry.step.action];
    const fx = Math.sin(at.face), fy = Math.cos(at.face), sign = spec.foot === 'left' ? 1 : -1;
    Object.assign(entry, { fx, fy, vx: at.vx, vy: at.vy });
    const place = (from: Body, ahead: number, left: number, z: number) => ({ x: from.x + Math.sin(from.face) * ahead + Math.cos(from.face) * left, y: from.y + Math.cos(from.face) * ahead - Math.sin(from.face) * left, z });
    if (spec.target) entry.target = place(begin, ...spec.target);
    if (spec.contact === 'none') continue;
    if (!base && !(spec.contact && entry === asked)) continue;
    const kind = spec.contact ?? base!.kind, usual = { foot: .11, thigh: .8, chest: 1.3, head: 2.15, hand: 1.3 }[kind];
    const meeting: Meeting = { ahead: kind === 'foot' ? .42 : .3, comes: -10, leaves: 0, ...base, kind, up: spec.height ?? (spec.contact && spec.contact !== base?.kind ? usual : base?.up ?? usual) };
    const [ahead, left] = spec.ball ?? [meeting.ahead, meeting.side ?? (kind === 'foot' || kind === 'thigh' ? sign * .13 : 0)];
    entry.meeting = meeting;
    entry.contact = { tick: entry.contactTick, ...place(at, ahead, left, meeting.up), kind, foot: spec.foot };
    if (kind === 'hand' && !entry.target) entry.target = { x: entry.contact.x, y: entry.contact.y, z: entry.contact.z };
  }
  return { played, bodies, start: single ? played[1].started : 0 };
}

/** The ball belongs to the action whose contact is nearest in time. */
function ballAt(played: Played[], tick: number, model: ProceduralFootballer, out: THREE.Vector3): Played | undefined {
  let near: Played | undefined;
  for (const entry of played) if (entry.contact && (!near || tick >= entry.started - 14)) near = entry;
  if (!near) return undefined;
  const { contact, meeting } = near, dt = (tick - near.contactTick) * TICK, along = dt < 0 ? meeting!.comes : meeting!.leaves;
  if (dt > 0 && contact!.kind === 'hand' && !meeting!.leaves) {
    model.mesh.updateMatrixWorld(true);
    out.copy(model.joints.leftHand.getWorldPosition(new THREE.Vector3())).add(model.joints.rightHand.getWorldPosition(new THREE.Vector3())).multiplyScalar(.5);
    return near;
  }
  const lift = dt > 0 && ['lob', 'chip-shot', 'flick-up'].includes(near.step.action) ? 7 : dt > 0 && near.step.action === 'shot' ? 3 : 0;
  out.set(contact!.x + (near.vx + near.fx * along) * dt, Math.max(.11, contact!.z + lift * dt - (contact!.z > .2 || lift ? 4.9 * dt * dt * Math.sign(dt || 1) : 0)), contact!.y + (near.vy + near.fy * along) * dt);
  return near;
}

/** Height of the lowest point of the skin over the turf, in metres. */
function lowest(model: ProceduralFootballer): number {
  const count = model.mesh.geometry.getAttribute('position').count, point = new THREE.Vector3();
  let low = Infinity;
  for (let i = 0; i < count; i += 5) low = Math.min(low, model.mesh.getVertexPosition(i, point).applyMatrix4(model.mesh.matrixWorld).y);
  return low;
}

let ready: Promise<Awaited<ReturnType<typeof loadFigureAssets>>> | null = null;

async function film(spec: FilmSpec): Promise<{ image: string; notes: string[] }> {
  const assets = await (ready ??= loadClipSet(`${location.origin}/assets/anim/`).then(() => loadFigureAssets(['medium'], `${location.origin}/assets/figures/`)));
  setClipsEnabled(spec.clips);
  const identity = createPlayerVisualIdentity(spec.seed), leftFooted = spec.footed === 'left';
  if (spec.figure === 'modelled' && !assets) throw new Error('The modelled figure could not be loaded');
  const model = spec.figure === 'modelled' ? createModelledFootballer(assets!, { identity, kit, kitNumber: 10, goalkeeper: spec.keeper, leftFooted, detail: 'medium' })
    : createProceduralFootballer(identity, kit, 10, spec.keeper, leftFooted);
  model.cheer = spec.cheer;
  scene.add(model.mesh);
  const { played, bodies, start } = plan(spec);
  const main = played.length === 3 && spec.steps.length === 1 ? played[1] : undefined;
  const from = Math.max(0, start + (spec.from ?? 0)), to = Math.min(bodies.length - 1, spec.to !== undefined ? start + spec.to : main ? main.started + main.ticks + 3 : bodies.length - 1);
  // Evenly spread, but every contact in between is always one of the pictures.
  const wanted = Array.from({ length: spec.frames }, (_, i) => Math.round(from + (to - from) * i / Math.max(1, spec.frames - 1)));
  for (const { contact, contactTick } of played) if (contact && contactTick >= from && contactTick <= to) {
    wanted[wanted.reduce((best, tick, i) => Math.abs(tick - contactTick) < Math.abs(wanted[best] - contactTick) ? i : best, 0)] = contactTick;
  }
  const picks = [...new Set(wanted)].sort((a, b) => a - b), notes: string[] = [];
  const width = spec.size, height = Math.round(spec.size * 1.2), label = 17, columns = Math.min(spec.columns, picks.length), bands = Math.ceil(picks.length / columns);
  const sheet = document.createElement('canvas');
  sheet.width = columns * width; sheet.height = 24 + bands * (spec.views.length * height + label);
  const draw = sheet.getContext('2d')!;
  draw.fillStyle = '#101a1d'; draw.fillRect(0, 0, sheet.width, sheet.height);
  draw.fillStyle = '#fff'; draw.font = '600 14px sans-serif'; draw.fillText(spec.title, 6, 17);
  renderer.setPixelRatio(1); renderer.setSize(width, height); camera.aspect = width / height;
  // Leaps and flying balls need room above, everything else is shown larger.
  const high = spec.steps.some(({ action }) => HIGH.has(action));
  camera.fov = (spec.steps.some(({ action }) => action === 'keeper-dive') ? 27 : high ? 21 : 16.5) / spec.zoom; camera.updateProjectionMatrix();
  const center = new THREE.Vector3(), side = spec.foot === 'left' ? 1 : -1, watched = new THREE.Vector3();
  const first = 1000; // Ticks of a match in progress.
  for (let tick = 0; tick <= to; tick++) {
    const body = bodies[tick], entry = played.findLast((candidate) => candidate.started <= tick)!;
    const near = ballAt(played, tick, model, ball.position);
    ball.visible = !!near;
    const contact = [...played].reverse().find((candidate) => candidate.contact && candidate.contactTick <= tick)?.contact;
    const state: PlayerRuntimeSnapshot = {
      id: 'film', side: 'home', x: body.x, y: body.y, homeX: 0, homeY: 0, vx: body.vx, vy: body.vy, facingX: Math.sin(body.face), facingY: Math.cos(body.face), fitness: 100, active: true, card: 'none',
      action: entry.step.action, actionStartedTick: first + entry.started, decisionCooldown: 0, skillCooldown: 0, tackleCooldown: 0, intentX: 0, intentY: 0, animationDistance: body.distance,
      contact: contact && { ...contact, tick: first + contact.tick }, actionTarget: entry.target, lean: spec.lean || undefined,
    };
    model.mesh.position.set(body.x, 0, body.y); model.mesh.rotation.y = body.face;
    // What he watches is where the renderer says it is: height over the turf without the radius of the ball.
    const lookAt = near ? { x: ball.position.x, y: ball.position.z, z: ball.position.y - .11 } : undefined;
    poseFootballer(model, state, first + tick, 10 + tick * TICK, spec.still, spec.charge, lookAt, spec.limp,
      spec.mood ? { kind: spec.mood, since: first + start, x: spec.moodat && body.x + spec.moodat[1], y: spec.moodat && body.y + spec.moodat[0] } : undefined);
    if (near) ballAt(played, tick, model, ball.position);
    const cell = picks.indexOf(tick);
    if (cell < 0) continue;
    model.mesh.updateMatrixWorld(true); model.joints.hips.updateWorldMatrix(true, true); model.mesh.skeleton.update();
    const x = cell % columns * width, y = 24 + Math.floor(cell / columns) * (spec.views.length * height + label);
    // The camera travels with the body, not with the hips: jumps and dives stay visible.
    center.set(body.x, high ? 1.2 : .93, body.y);
    sun.position.set(center.x + side * 2.2, 5, center.z + 2.6); sun.target.position.copy(center); sun.target.updateMatrixWorld();
    spec.views.forEach((view, row) => {
      const [angle, up] = ({ side: [90, 1.0], other: [-90, 1.0], front: [38, 1.5], ahead: [0, 1.2], back: [150, 1.5], top: [90, 7] } as Record<string, [number, number]>)[view] ?? [Number(view) || 0, 1.2];
      const turn = side * angle * Math.PI / 180, far = view === 'top' ? 3 : 7.6;
      camera.position.set(center.x + Math.sin(turn) * far, up, center.z + Math.cos(turn) * far); camera.lookAt(center);
      renderer.render(scene, camera);
      draw.drawImage(renderer.domElement, x, y + row * height);
    });
    const low = lowest(model) * 100, own = tick - entry.started, met = entry.contact && entry.contactTick === tick;
    const limb = met ? entry.contact!.kind === 'foot' ? `${entry.contact!.foot}Foot` as const : entry.contact!.kind === 'head' ? 'head' : entry.contact!.kind === 'hand' ? 'rightHand' : entry.contact!.kind === 'chest' ? 'chest' : `${entry.contact!.foot}Shin` as const : null;
    if (limb) notes.push(`${entry.step.action} contact at tick ${own}: ${limb} joint ${(model.joints[limb].getWorldPosition(watched).distanceTo(ball.position) * 100).toFixed(0)} cm from the centre of the ball`);
    if (low < -2) notes.push(`${entry.step.action} tick ${own}: ${(-low).toFixed(1)} cm below the turf`);
    draw.strokeStyle = '#101a1d'; draw.strokeRect(x + .5, y + .5, width, spec.views.length * height);
    draw.font = met ? '600 12px sans-serif' : '12px sans-serif'; draw.fillStyle = met ? '#ffb52e' : '#dce8ea';
    draw.fillText(`${own} ${entry === main ? '' : entry.step.action}${met ? ' CONTACT' : ''}`, x + 4, y + spec.views.length * height + 13);
    if (low < -2) { draw.fillStyle = '#ff7a6b'; draw.fillText(`${low.toFixed(0)} cm`, x + width - 42, y + spec.views.length * height + 13); }
  }
  scene.remove(model.mesh); model.destroy();
  return { image: sheet.toDataURL('image/jpeg', .9), notes };
}
const info = renderer.getContext().getExtension('WEBGL_debug_renderer_info');
Object.assign(window, { film: Object.assign(film, { gpu: info ? renderer.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown' }) });
