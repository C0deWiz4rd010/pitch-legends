/**
 * The player file keeps this stage of round 3 until it moves to tmp/b1/port/title as well; the title itself no longer uses it.
 * The living part of the title (and of the player file): men between two rendered pictures, lit by what Blender wrote down.
 * Grew out of tmp/b1/stage.ts; new are the comic men of lane A (frozen in snap/), breath, glances, reactions, waving flags and dust.
 */
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { createPlayerVisualIdentity } from '../../../../../src/app/core/visual-identity';
import { createPlayerLook } from '../../../../../src/app/core/player-appearance';
import type { ProceduralFootballer } from '../../../../../src/app/features/match/three-player.factory';
import { createBallMesh, paintBall } from '../../../../../src/app/features/match/ball-mesh';
import type { KitDesign } from '../../../../../src/app/models/visual.model';
import { parseFigureAssets } from '../../../../b1/title/men-2251/rt/figure-assets';
import { createModelledFootballer } from '../../../../b1/title/men-2251/rt/modelled-footballer';
import { setFootballerRim } from '../../../../b1/title/men-2251/rt/player-material';
import { ComicMan, MEN } from '../../../../b1/title/men-2251/rt/men';
import { Placed, Stance, takeStances } from '../../../../b1/title/men-2251/stance';
import { ANSWERS, Answer, Format, Part, PARTS } from './player-cast';

interface Options { format: Format; canvas: HTMLCanvasElement; layers: Record<string, string> & { data: any }; figures: Record<string, string>; men: string[]; shirt: string; second: string; trim: string; calm?: boolean; scale?: number; moods?: Record<string, 'calm' | 'joy'>; plain?: boolean; turn?: number; keeperKit?: any; band?: boolean; pattern?: string; stance?: any; patch?: any }
type V3 = [number, number, number];
const bytes = (text: string): ArrayBuffer => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
/** The coach borrows the veteran's skull; hair, skin and moustache are his own. */
const COACH: Partial<ComicMan> = { name: 'Alex Coach', skin: '#dba98a', hair: '#e4e0d8', brow: '#cfc9be', whiskers: { moustache: { wide: .034, thick: .0068, droop: .010 }, stubble: .12 } } as Partial<ComicMan>;
const manOf = (id: string): ComicMan => id === 'coach' ? { ...MEN.find((one) => one.id === 'veteran')!, ...COACH } : MEN.find((one) => one.id === id)!;
const wave = (t: number, seconds: number, phase = 0) => Math.sin(t / seconds * Math.PI * 2 + phase);
/** One short movement: up, a moment, down. */
const bump = (t: number, length: number) => t < 0 || t > length ? 0 : Math.sin(Math.PI * t / length) ** 2;

/** The captain's armband: broad, lime, stitched, with its letter to the outside. The main button of the game is this very thing. */
function armband(size: number): THREE.Mesh {
  const sheet = document.createElement('canvas'), ink = sheet.getContext('2d')!; sheet.width = 1024; sheet.height = 224;
  ink.fillStyle = '#c8fc67'; ink.fillRect(0, 0, 1024, 224); ink.fillStyle = '#9fd63f'; ink.fillRect(0, 0, 1024, 16); ink.fillRect(0, 208, 1024, 16);
  ink.strokeStyle = '#4f7a22'; ink.lineWidth = 5; ink.setLineDash([16, 11]); for (const y of [27, 197]) { ink.beginPath(); ink.moveTo(0, y); ink.lineTo(1024, y); ink.stroke(); }
  ink.fillStyle = '#12231a'; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.font = '170px "Choreo PL", "Bahnschrift", sans-serif'; ink.fillText('C', 512, 124);
  const map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const rows = [[-1, .955], [-1, 1], [-.9, 1.035], [0, 1.05], [.9, 1.035], [1, 1], [1, .955]], around = 40, place: number[] = [], uv: number[] = [], index: number[] = [];
  rows.forEach(([h, out], r) => { for (let i = 0; i <= around; i++) { const a = i / around * Math.PI * 2, wide = BAND.wide * out * (1 - .05 * h); place.push(-Math.cos(a) * wide * 1.02 + BAND.at[0], h * BAND.high + BAND.at[1], Math.sin(a) * wide * 1.06 + BAND.at[2]); uv.push(i / around, (h + 1) / 2); if (r && i) { const n = around + 1, b = r * n + i; index.push(b - n - 1, b - n, b, b - n - 1, b, b - 1); } } });
  const form = new THREE.BufferGeometry(); form.setAttribute('position', new THREE.Float32BufferAttribute(place, 3)); form.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); form.setIndex(index); form.computeVertexNormals();
  const band = new THREE.Mesh(form, new THREE.MeshStandardMaterial({ map, roughness: .6, side: THREE.DoubleSide })); band.scale.setScalar(size); band.position.set(.065, -.277, 0).multiplyScalar(.47); band.rotation.set(0, -.30, .23, 'ZYX'); band.castShadow = band.receiveShadow = true; return band;
}
const BAND = { at: [0, 0, 0], wide: .108, high: .054 };

/** Every number of a posture, so that two postures can be mixed. */
const whole = (s: Stance): Stance => {
  const foot = (f: Stance['left']) => ({ yaw: 0, lift: 0, pitch: 0, roll: 0, knee: [Math.sin(f.yaw ?? 0), 0, Math.cos(f.yaw ?? 0)] as V3, ...f });
  const hand = (h: Stance['leftHand'], side: number) => ({ fingers: [0, -1, .05] as V3, palm: [-side, 0, 0] as V3, grip: .5, ...h });
  return { hips: [0, 0, 0], hipTurn: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], ...s, left: foot(s.left), right: foot(s.right), leftHand: hand(s.leftHand, 1), rightHand: hand(s.rightHand, -1) };
};
const between = (a: any, b: any, k: number): any => typeof a === 'number' ? a + (b - a) * k : Array.isArray(a) ? a.map((one, i) => between(one, b[i], k)) : typeof a === 'object' && a ? Object.fromEntries(Object.keys(a).map((key) => [key, b?.[key] === undefined ? a[key] : between(a[key], b[key], k)])) : a;
const ease = (k: number) => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);

interface Man { id: string; rest: Stance; from: Stance; now: Stance; spot: V3; spotFrom: V3; spotNow: V3; ground: number; sole: number; part: Part; model: ProceduralFootballer; faces: Record<string, THREE.BufferGeometry>; gaze: THREE.Vector3; phase: number; blink: number; ball?: THREE.Mesh; mood: 'calm' | 'joy' }

export async function start(options: Options) {
  const { format, layers, canvas } = options, { data } = layers, [width, height] = data.size as [number, number], room = format === 'locker' || format === 'bust' || format === 'full';
  const near = { body: bytes(options.figures['footballer']), heads: bytes(options.figures['heads']), gear: bytes(options.figures['gear']) };
  const assets = await parseFigureAssets({ near, medium: near, far: near });
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(options.scale ?? 1); renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = data.exposure;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = room ? THREE.VSMShadowMap : THREE.PCFShadowMap; renderer.setClearColor(0, 0); renderer.info.autoReset = false;
  const pixels = renderer.getDrawingBufferSize(new THREE.Vector2());
  const scene = new THREE.Scene(), probe = new HDRLoader().parse(bytes(layers.probe)) as any;
  const sphere = new THREE.DataTexture(probe.data, probe.width, probe.height, THREE.RGBAFormat, probe.type);
  Object.assign(sphere, { mapping: THREE.EquirectangularReflectionMapping, colorSpace: THREE.LinearSRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, flipY: true, needsUpdate: true });
  scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(sphere).texture;
  scene.environmentIntensity = room ? 1.15 : 1;

  const { frustum, position, yaw } = data.camera, camera = new THREE.PerspectiveCamera(), n = .2, f = 60;
  camera.position.fromArray(position); camera.rotation.y = yaw; camera.near = n; camera.far = f; camera.updateProjectionMatrix = () => undefined;
  camera.projectionMatrix.makePerspective(frustum.left * n, frustum.right * n, frustum.top * n, frustum.bottom * n, n, f);
  camera.updateMatrixWorld(true); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

  const lamp = (color: number[], intensity: number, towards: number[]) => { const one = new THREE.DirectionalLight(new THREE.Color().fromArray(color), intensity); one.position.fromArray(towards).multiplyScalar(14); scene.add(one, one.target); return one; };
  const backView = (room ? new THREE.Vector3(.9, .45, -.55) : new THREE.Vector3().fromArray(data.floods[0].towards)).transformDirection(camera.matrixWorldInverse);
  const throws = (one: THREE.DirectionalLight, radius: number) => { one.castShadow = true; one.shadow.mapSize.set(room ? 2048 : 4096, room ? 2048 : 4096); one.shadow.bias = -0.0004; one.shadow.normalBias = 0.012; one.shadow.radius = radius; one.shadow.blurSamples = 20; Object.assign(one.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 40 }); return one; };
  /** What lights a man at his place: the floodlight over the gate, and the wall lamps on his side of the hall. */
  const lightsOf = (x: number, z: number) => {
    const turn = camera.matrixWorldInverse, gate = new THREE.Vector3(.6 - x, 2.6, -6 - z).normalize(), lamp = x > 1.6 ? new THREE.Vector3(2.5 - x, 2.2, .5 - z) : x < .2 ? new THREE.Vector3(-3.6 - x, 2.2, 3.2 - z) : new THREE.Vector3(2.6 - x, 2.0, 4.4 - z);
    return { back: gate.transformDirection(turn), lamp: lamp.normalize().transformDirection(turn) };
  };
  const floods = room ? [] : data.floods.map((one: any) => throws(lamp(one.color, one.intensity * 1.25, one.towards), 2)) as THREE.DirectionalLight[];
  if (room) { throws(lamp([1, .93, .82], 2.3, [-.45, .62, .75]), 9); lamp([.62, .80, 1], 1.5, [.9, .45, -.55]); lamp([1, .72, .45], .8, [-.9, .5, -.3]); }
  else lamp(data.key.color, data.key.intensity * .62, data.key.towards);

  if (!room) {
    // The wall only throws its shadow: whoever steps out of the light shaft is not lit by the floodlight either.
    const { half, spring, rise, depth, wall, ceiling } = data.mouth;
    const shape = new THREE.Shape([[wall[0], 0], [wall[0], ceiling], [wall[1], ceiling], [wall[1], 0]].map(([x, y]) => new THREE.Vector2(x, y))), hole = new THREE.Path();
    hole.moveTo(-half, 0); hole.lineTo(half, 0); hole.lineTo(half, spring); hole.absellipse(0, spring, half, rise, 0, Math.PI, false); hole.lineTo(-half, 0); shape.holes.push(hole);
    for (const z of [0, -depth]) { const blind = new THREE.Mesh(new THREE.ShapeGeometry(shape, 32), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); blind.position.z = z; blind.castShadow = true; scene.add(blind); }
  }

  const kit: KitDesign = { shirt: options.shirt, shorts: options.second, socks: options.shirt, trim: options.trim, secondary: options.second, number: '#ffffff', pattern: (options.pattern ?? (options.plain ? 'solid' : 'sash')) as any, collar: 'crew', sleeve: 'cuff' };
  const gloves: KitDesign = { ...kit, shirt: '#f0a81e', shorts: '#2a2118', socks: '#f0a81e', secondary: '#c87a0c', trim: '#2a2118', pattern: 'solid', number: '#2a2118', ...(options.keeperKit ?? {}) };
  setFootballerRim(room ? '#e4efff' : '#cfe4ff', room ? .22 : 0);
  const cast = new THREE.Group(), people: Man[] = [], point = new THREE.Vector3(); scene.add(cast);
  const leather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 });
  const make = (man: ComicMan, mood: 'calm' | 'effort' | 'joy') => {
    const g = man.gear, identity = { ...createPlayerVisualIdentity(`pilot-${man.id}`), bodyBuild: 'average' as const }, own = createPlayerLook(identity);
    const look = { ...own, face: { ...own.face }, hair: { style: 0, color: 0, beard: 0 }, body: { frame: 'balanced' as const, heightCm: man.heightCm }, gear: { ...own.gear, shirt: g.shirt, socks: g.socks, longSleeves: !!g.longSleeves, underShorts: false, headwear: 'none' as const, tape: g.tape ?? 'none' as const, boot: g.boot, bootColor: g.bootColor, facewear: 'none' as const, gloves: 0 } };
    return createModelledFootballer(assets, { identity, kit: g.keeper ? gloves : kit, kitNumber: man.number, goalkeeper: !!g.keeper, backName: man.name.split(' ')[1].toUpperCase(), captain: false, detail: 'near', look, man, mood } as never) as unknown as ProceduralFootballer;
  };
  for (const [i, id] of options.men.entries()) {
    const part0 = PARTS[id === 'coach' ? 'veteran' : id], part = options.stance ? { ...part0, ball: options.stance.ball, stance: typeof options.stance.stance === 'string' ? PARTS[options.stance.stance].stance : options.stance.stance } : part0, spot = part.at[format] ?? (format === 'bust' || format === 'full' ? [0, 0, options.turn ?? 0] as V3 : undefined);
    if (!spot) continue;
    const man = { ...manOf(id), ...(options.patch ?? {}) } as ComicMan, mood = options.moods?.[id] ?? part.mood ?? 'calm', model = make(man, 'calm'), faces: Man['faces'] = { calm: model.mesh.geometry as THREE.BufferGeometry };
    model.mesh.receiveShadow = true; const ground = !room && spot[1] < .33 ? .021 : 0; model.mesh.position.set(spot[0], ground, spot[1]); model.mesh.rotation.y = spot[2]; cast.add(model.mesh); const rest = whole(part.stance);
    const one: Man = { id, rest, from: rest, now: rest, spot, spotFrom: spot, spotNow: spot, ground, sole: 0, part, model, faces, gaze: new THREE.Vector3(0, 1.6, 8), phase: i * 1.7 + .4, blink: 1.5 + i * 1.3, mood };
    if (part.ball) { const form = createBallMesh(.11); paintBall(form, '#16323a', '#f3efe2'); one.ball = new THREE.Mesh(form.geometry, leather); one.ball.rotation.set(.4, .7, .2); one.ball.castShadow = one.ball.receiveShadow = true; cast.add(one.ball); }
    const stage = (model.mesh.material as THREE.Material).userData['stage'];
    if (stage) { stage.light.set(...((room ? undefined : part.light) ?? (room ? [1, .55, .35, .42] : [.9, 1, .4, .5])) as [number, number, number, number]); if (room) { stage.back.copy(backView); stage.lamp.set(-.45, .5, .74); } else { const lit = lightsOf(spot[0], spot[1]); stage.back.copy(lit.back); stage.lamp.copy(lit.lamp); } }
    if (options.band) model.joints.leftArm.add(armband(model.recipe.height / 1.82));
    people.push(one);
  }
  /** The other faces of a man are only meshes for the same bones: laughing, and eyes closed. */
  const face = (one: Man, name: 'joy' | 'blink') => {
    const man = { ...manOf(one.id), ...(options.patch ?? {}) } as ComicMan, grin = man.mouth.grin ?? 0;
    const shut = { browIn: 0, browOut: 0, squeeze: 0, cock: 0, top: .06, low: .30, arch: 0, wink: 0, cheek: 0, drop: 0, corner: 0, smirk: 0, wide: 1, open: grin, lean: man.mouth.lean ?? 0, teeth: grin ? 'row' : 'none', tongue: false };
    one.faces[name] ??= make(name === 'joy' ? man : { ...man, moods: { effort: shut } } as ComicMan, name === 'joy' ? 'joy' : 'effort').mesh.geometry as THREE.BufferGeometry;
  };
  for (const one of people) { if (one.mood === 'joy') face(one, 'joy'); else one.faces[one.mood] ??= make({ ...manOf(one.id), ...(options.patch ?? {}) } as ComicMan, one.mood).mesh.geometry as THREE.BufferGeometry; one.model.mesh.geometry = one.faces[one.mood]; }

  const SOLES = 14, heels = Array.from({ length: SOLES }, () => new THREE.Vector4(0, 9, 0, 0)), toes = Array.from({ length: SOLES }, () => new THREE.Vector4(0, 9, 0, 0));
  /** What the menu asks for: everybody who has an answer to this entry leaves his posture, holds the answer and comes back. */
  const act: { answer: Partial<Record<string, Answer>>; since: number; held: number } = { answer: {}, since: -99, held: 3.6 };
  const target = (one: Man, t: number, out: THREE.Vector3) => {
    const pace = 3.4 * (one.part.slow ?? 1), turn = Math.floor((t + one.phase * 3) / pace), eyes = one.part.eyes;
    let goal = format === 'bust' ? 'you' : options.calm ? eyes[0] : eyes[((turn * 7 + Math.floor(turn / eyes.length)) % eyes.length + eyes.length) % eyes.length];
    const asked = act.answer[one.id]; if (asked && t - act.since < act.held) goal = asked.look ?? 'you';
    if (goal === 'you') return out.set(room ? -.3 : format === 'upright' ? -.1 : -1.5, 1.62, 9);
    if (typeof goal === 'string') { const other = people.find((entry) => entry.id === goal); return other ? other.model.joints.head.getWorldPosition(out).add(new THREE.Vector3(0, .12, 0)) : out.set(-1, 1.6, 9); }
    return out.fromArray(goal);
  };
  /** Everybody at a moment: breath, weight from one leg to the other, a look around, and what the menu asks of him. */
  let last = 0;
  function place(t: number): void {
    const step = Math.min(.5, Math.max(0, t - last)); last = t;
    const since = t - act.since;
    const placed: Placed[] = people.map((one) => {
      const p = one.phase, slow = one.part.slow ?? 1, b = options.calm ? 0 : wave(t, 3.7 / slow, p), sway = options.calm ? 0 : wave(t, 9.5 / slow, p * 2);
      const add = (base: V3 | undefined, x: number, y: number, z: number): V3 => [(base?.[0] ?? 0) + x, (base?.[1] ?? 0) + y, (base?.[2] ?? 0) + z];
      const asked = act.answer[one.id], begin = asked?.wait ?? 0, going = options.calm ? (since < act.held ? 1 : 0) : ease((since - begin) / (asked?.quick ?? .34)) * (1 - ease((since - act.held) / .6));
      // Whoever is called away in the middle of an answer starts from where he is.
      const back = options.calm ? 1 : ease(since / .45), base: Stance = back < 1 ? between(one.from, one.rest, back) : one.rest, stand: V3 = back < 1 ? between(one.spotFrom, one.spot, back) : one.spot;
      const stance: Stance = asked?.stance && going ? between(base, whole({ ...one.rest, ...asked.stance }), going) : base; one.now = stance;
      one.spotNow = asked?.at && going ? between(stand, asked.at, going) : stand; one.model.mesh.position.set(one.spotNow[0], one.ground - one.sole, one.spotNow[1]); one.model.mesh.rotation.y = one.spotNow[2];
      const beat = asked?.beat && going && !options.calm ? .5 - .5 * Math.cos(Math.max(0, since - begin) * Math.PI * 2 / asked.beat) : 0, nod = asked && !options.calm ? bump(since - .35, .45) + .6 * bump(since - .8, .4) : 0, kick = asked?.ball && !options.calm ? bump(since - .12, .5) : 0;
      // Now and then the veteran rises on his toes: he wants to be out there.
      const toe = one.part.tiptoe && !options.calm && !going ? Math.max(0, wave(t, 5.2, p)) ** 3 : 0;
      const live: Stance = { ...stance, hips: add(stance.hips, .010 * sway, -.0028 * b - .012 * nod + .045 * toe + (asked?.hop ?? 0) * beat, 0), hipTurn: add(stance.hipTurn, 0, .012 * sway, .016 * sway), spine: add(stance.spine, .006 * b, 0, -.012 * sway), chest: add(stance.chest, -.020 * b, .012 * sway, -.008 * sway), head: add(stance.head, .014 * b + .20 * nod, 0, .018 * sway),
        left: toe ? { ...stance.left, pitch: (stance.left.pitch ?? 0) + .42 * toe, lift: (stance.left.lift ?? 0) + .045 * toe } : stance.left,
        right: kick || toe ? { ...stance.right, lift: (stance.right.lift ?? 0) + .16 * kick + .045 * toe, pitch: (stance.right.pitch ?? 0) + .42 * toe } : stance.right,
        leftHand: { ...stance.leftHand, at: add(stance.leftHand.at, (asked?.swing?.[0] ?? 0) * beat, .006 * b + (asked?.swing?.[1] ?? 0) * beat, 0) }, rightHand: { ...stance.rightHand, at: add(stance.rightHand.at, -(asked?.swing?.[0] ?? 0) * beat, .006 * b + (asked?.swing?.[1] ?? 0) * beat, 0) } };
      const scale = one.model.recipe.height / 1.82, goal = target(one, t, new THREE.Vector3());
      if (step === 0) one.gaze.copy(goal); else one.gaze.lerp(goal, 1 - Math.exp(-step * 6));
      one.model.mesh.updateMatrixWorld(true); live.look = one.model.mesh.worldToLocal(one.gaze.clone()).divideScalar(scale).toArray() as V3; live.lookShare = .55;
      const close = !options.calm && one.faces['blink'] && ((t + p * 5) % (one.blink + 2.6)) < .11, laugh = asked?.joy !== false && asked && since < act.held && one.faces['joy'];
      one.model.mesh.geometry = laugh ? one.faces['joy'] : close ? one.faces['blink'] : one.faces[one.mood];
      return { id: one.id, model: one.model, stance: live, scale };
    });
    takeStances(placed);
    let k = 0;
    const sole = (joint: THREE.Object3D, one: Man) => { joint.getWorldPosition(point); const up = Math.max(0, point.y - .11 - one.ground); joint.localToWorld(point.set(0, 0, -.055)); heels[k].set(point.x, up, point.z, 1); joint.localToWorld(point.set(0, 0, .135)); toes[k++].set(point.x, up, point.z, 1); };
    for (const one of people) {
      const { mesh, joints } = one.model; mesh.updateMatrixWorld(true); sole(joints.leftFoot, one); sole(joints.rightFoot, one);
      if (!one.ball) continue;
      const flies = act.answer[one.id]?.ball, run = since - .36;
      if (one.part.ball === 'boot') {
        const home = joints.rightFoot.localToWorld(new THREE.Vector3(0, .075, .155)), ball = one.ball.position; ball.copy(home); one.ball.rotation.x = .4;
        if (flies === 'up' && !options.calm && run > 0 && run < 1.1) { ball.y += 1.05 * Math.sin(Math.PI * run / 1.1); one.ball.rotation.x = .4 - 9 * run; }
        // Through the gate onto the grass; a moment later the next one drops out of the light.
        if (flies === 'gate' && !options.calm && run > 0 && run < 2.6) { const f = Math.min(1, run / 1.25); if (run < 1.5) { ball.lerpVectors(home, new THREE.Vector3(-.9, .11, -19), f); ball.y += 3.0 * Math.sin(Math.PI * f) * (1 - .35 * f); } else { const g = (run - 1.5) / 1.1; ball.y += 2.6 * (1 - g * g) + .22 * Math.abs(Math.sin(g * Math.PI)) * 0; } one.ball.rotation.x = .4 - 12 * run; }
      } else { joints.rightFoot.getWorldPosition(point); const way = new THREE.Vector3(0, 0, .07).applyQuaternion(mesh.quaternion); one.ball.position.set(point.x + way.x, .11, point.z + way.z); }
      heels[k].set(one.ball.position.x, Math.max(0, one.ball.position.y - .11), one.ball.position.z, .7); toes[k].copy(heels[k]); k++;
    }
    while (k < SOLES) heels[k++].w = 0;
  }
  // Nobody hovers: the lowest stud of each man, measured on his skin in his own posture, is put on the ground under him.
  place(0); for (const one of people) { let low = 9; const count = one.model.mesh.geometry.getAttribute('position').count; for (let i = 0; i < count; i++) { (one.model.mesh as unknown as THREE.Mesh).getVertexPosition(i, point); low = Math.min(low, one.model.mesh.localToWorld(point).y); } one.sole = low - one.ground + .006; }

  const still: { air?: THREE.Mesh } = {};
  /** Somebody up there has been throwing paper since half past seven. It falls outside: what the gate hides is not drawn. */
  function confetti(): void {
    const count = 150, r = (i: number, k: number) => { const x = Math.sin(i * 57.3 + k * 19.7) * 43758.5; return x - Math.floor(x); }, spots = new Float32Array(count * 3), seeds = new Float32Array(count * 2), colours = new Float32Array(count * 3), own = new THREE.Color(options.shirt).convertLinearToSRGB(), pale = new THREE.Color('#fff8e6').convertLinearToSRGB();
    for (let i = 0; i < count; i++) { spots.set([-5 + 13 * r(i, 1), 6.5 * r(i, 2), -3.6 - 15 * r(i, 3)], i * 3); seeds.set([r(i, 4), r(i, 5)], i * 2); (i % 5 < 2 ? own : pale).toArray(colours, i * 3); }
    const form = new THREE.BufferGeometry(); form.setAttribute('position', new THREE.BufferAttribute(spots, 3)); form.setAttribute('seed', new THREE.BufferAttribute(seeds, 2)); form.setAttribute('tint', new THREE.BufferAttribute(colours, 3));
    const { half, spring, rise, depth } = data.mouth, bits = new THREE.Points(form, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { time: clock, tall: { value: pixels.y / (data.camera.frustum.top - data.camera.frustum.bottom) }, gate: { value: new THREE.Vector4(half, spring, rise, depth) } },
      vertexShader: `attribute vec2 seed; attribute vec3 tint; uniform float time, tall; uniform vec4 gate; varying vec3 colour; varying float shown, turn;
        float open(vec3 p, float z) { vec3 q = mix(cameraPosition, p, (cameraPosition.z - z) / (cameraPosition.z - p.z)); return step(abs(q.x), gate.x - .03) * step(q.y, gate.y + gate.z * sqrt(max(0., 1. - q.x * q.x / gate.x / gate.x)) - .03); }
        void main() { vec3 p = position; p.y = mod(p.y - time * (.22 + .25 * seed.x), 6.5); p.x += .45 * sin(time * (.5 + seed.y) + seed.x * 40.); turn = time * (1.5 + 3. * seed.y) + seed.x * 30.;
          shown = open(p, 0.) * open(p, -gate.w) * (.55 + .45 * abs(sin(turn))); colour = tint; vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = max(2., .085 * tall / -v.z); }`,
      fragmentShader: 'varying vec3 colour; varying float shown, turn; void main() { vec2 d = gl_PointCoord - .5; float c = cos(turn), s = sin(turn); d = vec2(c * d.x - s * d.y, s * d.x + c * d.y); float a = shown * smoothstep(.46, .36, abs(d.x)) * smoothstep(.26, .16, abs(d.y)); if (a < .01) discard; gl_FragColor = vec4(colour * (.82 + .25 * sin(turn * 1.7)), a * .92); }' }));
    bits.frustumCulled = false; bits.renderOrder = -2; scene.add(bits);
  }
  // The mirror image: the cast upside down, in light, later laid over the wet places of the floor.
  const mirror = new THREE.WebGLRenderTarget(pixels.x / 2, pixels.y / 2, { type: THREE.HalfFloatType, samples: 4 });
  const clock = { value: 0 }, picture = (src: string) => new THREE.TextureLoader().loadAsync(src);
  if (!room) {
    const floorMap = await picture(layers.floor), ground = new THREE.ShadowMaterial({ transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false });
    const painted = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), falls = data.floods.map((one: any) => new THREE.Vector3(-one.towards[0], 0, -one.towards[2]).normalize());
    ground.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { floorMap: { value: floorMap }, mirrorMap: { value: mirror.texture }, heels: { value: heels }, toes: { value: toes }, painted: { value: painted }, falls: { value: falls }, pixel: { value: new THREE.Vector2(1 / pixels.x, 1 / pixels.y) } });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFloor;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vFloor = (modelMatrix * vec4(position, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFloor; uniform sampler2D floorMap, mirrorMap; uniform vec4 feet[12]; uniform vec2 pixel;')
        .replace('void main() {', `
          uniform vec4 heels[${SOLES}], toes[${SOLES}]; uniform mat4 painted; uniform vec3 falls[2];
          // The lamp is as wide as a goal: sharp where the boot stands, soft and pale where the head falls.
          float away(vec3 fall) { float sum = .0, all = .0; for (int i = 0; i < ${SOLES}; i++) { if (heels[i].w < .5) continue; vec2 d = vFloor.xz - heels[i].xz; float along = dot(d, fall.xz), across = dot(d, vec2(-fall.z, fall.x)) / (.26 + .10 * max(along, 0.)), w = exp(-across * across) * smoothstep(-.4, -.1, along) / (.12 + along * along) + 1e-6; sum += w * max(along, 0.); all += w; } return all < 1e-4 ? 1.2 : sum / all; }
          float thrown(sampler2DShadow map, vec4 coord, float bias, float far) { vec3 c = coord.xyz / coord.w; c.z += bias; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 0.0;
            float r = (.005 + .0135 * far) / 10.0, sum = 0.0, phi = interleavedGradientNoise(gl_FragCoord.xy) * 6.2832; for (int i = 0; i < 28; i++) sum += texture(map, vec3(c.xy + vogelDiskSample(i, 28, phi) * r, c.z)); return (1.0 - sum / 28.0) * mix(1.0, .50, smoothstep(.2, 4.8, far)); }
          void main() {`)
        .replace(/gl_FragColor = [^;]+;/, `
          vec2 at = gl_FragCoord.xy * pixel; vec4 was = painted * vec4(vFloor, 1.0); vec4 floorAt = texture2D(floorMap, was.xy / was.w * .5 + .5);
          float shade = 1.0 - (1.0 - floorAt.r * thrown(directionalShadowMap[0], vDirectionalShadowCoord[0], -.0004, away(falls[0]))) * (1.0 - floorAt.b * thrown(directionalShadowMap[1], vDirectionalShadowCoord[1], -.0004, away(falls[1])));
          float contact = 0.0;
          for (int i = 0; i < ${SOLES}; i++) { if (heels[i].w == 0.0) continue; vec2 a = heels[i].xz, ab = toes[i].xz - a, p = vFloor.xz - a; float q = length(p - ab * clamp(dot(p, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0)), up = heels[i].y;
            contact = 1.0 - (1.0 - contact) * (1.0 - heels[i].w * (.82 * exp(-q * q / .0042) * exp(-up * 26.0) + .34 * exp(-q * q / .030) * exp(-up * 7.0) + .16 * exp(-q * q / .16) * exp(-up * 2.5))); }
          contact = min(contact, 0.86);
          float rough = 1.0 - floorAt.g; vec4 seen = vec4(0.0);
          for (int i = -6; i <= 6; i++) for (int k = -1; k <= 1; k++) { float w = exp(-float(i * i) / 14.0 - float(k * k)); seen += texture2D(mirrorMap, at + vec2(float(k) * 5.0, float(i) * 11.0) * pixel * (rough * 1.5 + 0.04)) * w; }
          seen /= 11.55;
          vec3 eye = normalize(cameraPosition - vFloor); float fresnel = 0.04 + 0.96 * pow(1.0 - eye.y, 5.0), gloss = (0.42 + 0.58 * smoothstep(0.1, 0.95, floorAt.g)) * step(0.01, floorAt.g), covered = seen.a * gloss * clamp(fresnel * 2.8 + 0.10, 0.0, 0.75);
          float dark = 1.0 - (1.0 - shade) * (1.0 - contact);
          vec3 mirrored = pow(max(seen.rgb, 0.0) * clamp(fresnel * 1.5 + 0.06, 0.0, 0.6), vec3(1.0 / 2.2)) * gloss * covered * 1.5;
          float whole = 1.0 - (1.0 - dark) * (1.0 - covered);
          vec3 warmth = vec3(0.200, 0.098, 0.060) * shade * (1.0 - contact) * (1.0 - covered);
          gl_FragColor = vec4(min(mirrored * (1.0 - contact) + warmth, vec3(whole)), whole);`)
        .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '').replace('#include <fog_fragment>', '');
    };
    // The hall's floor, and the mat in the gate, which lies two centimetres higher.
    for (const [x, y, w, from, to] of [[-2, 0, 12, .34, 8.9], [0, .021, data.mouth.half * 2 - .24, -2.72, .34]]) { const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, to - from), ground); floor.rotation.x = -Math.PI / 2; floor.position.set(x, y, (from + to) / 2); floor.receiveShadow = true; floor.renderOrder = -1; scene.add(floor); }
    // Flags wave, the stand does not sit still, the bunting swings: small shifts of the rendered picture itself.
    const [back, club] = await Promise.all([picture(layers.back), picture(layers.club)]), areas = (data.moving as number[][]).map((a) => new THREE.Vector4(...a as [number, number, number, number]));
    const air = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: true, depthFunc: THREE.LessEqualDepth, depthWrite: false, transparent: true, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { back: { value: back }, club: { value: club }, time: clock, size: { value: new THREE.Vector2(width, height) }, areas: { value: areas }, colour: { value: new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(options.shirt.slice(i, i + 2), 16) / 255)) } },
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: `varying vec2 at; uniform sampler2D back, club; uniform float time; uniform vec2 size; uniform vec4 areas[3]; uniform vec3 colour;
        float inside(vec2 p, vec4 a, float soft) { vec2 lo = smoothstep(a.xy, a.xy + soft / size, p), hi = smoothstep(a.zw, a.zw - soft / size, p); return lo.x * lo.y * hi.x * hi.y; }
        void main() {
          vec2 p = vec2(at.x, 1.0 - at.y), px = p * size; float s = size.x / 1920.0; vec2 move = vec2(0.0);
          float flags = inside(p, areas[0], 8.0), crowd = inside(p, areas[1], 6.0), strings = inside(p, areas[2], 6.0);
          move.y += flags * 1.9 * s * sin(px.x / s * 0.16 - time * 5.2);
          vec2 cell = floor(px / (11.0 * s)); float pick = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5);
          move.y += crowd * s * (2.2 * step(0.55, pick) * abs(sin(time * (1.6 + 2.2 * pick) + pick * 40.0)) + 2.6 * sin(px.x / s * 0.045 - time * 3.4) * smoothstep(0.0, 1.0, sin(px.x / s * 0.012 + 1.0)));
          move.x += strings * s * 3.0 * sin(time * 1.1 + px.x / s * 0.018) * (p.y - areas[2].y) / (areas[2].w - areas[2].y);
          float shown = max(max(flags, crowd), strings); if (shown < 0.004) discard;
          vec2 from = (px + move) / size; from.y = 1.0 - from.y; vec3 c = texture2D(back, from).rgb; float m = texture2D(club, from).r;
          gl_FragColor = vec4(c * mix(vec3(1.0), colour, m), 1.0) * shown; }` }));
    air.frustumCulled = false; air.renderOrder = -3; if (!options.calm) scene.add(air); still.air = air;
    // Dust in the light that falls through the door.
    const count = 70, spots = new Float32Array(count * 3), seeds = new Float32Array(count); for (let i = 0; i < count; i++) { const r = (k: number) => { const x = Math.sin(i * 91.7 + k * 47.3) * 43758.5; return x - Math.floor(x); }; spots.set([-2.6 + 4.6 * r(1), .3 + 2.6 * r(2), .2 + 4.6 * r(3)], i * 3); seeds[i] = r(4); }
    const dustForm = new THREE.BufferGeometry(); dustForm.setAttribute('position', new THREE.BufferAttribute(spots, 3)); dustForm.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
    const dust = new THREE.Points(dustForm, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { time: clock, big: { value: pixels.x / 1920 } },
      vertexShader: 'attribute float seed; uniform float time, big; varying float glow; void main() { vec3 p = position; p.x += .25 * sin(time * .13 + seed * 40.); p.y += mod(time * .018 * (.4 + seed) + seed, 1.) * .5; p.z += .2 * cos(time * .1 + seed * 30.); glow = (.10 + .22 * seed) * (.55 + .45 * sin(time * (.5 + seed) + seed * 50.)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = big * (3. + 5. * seed * seed); }',
      fragmentShader: 'varying float glow; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = glow * smoothstep(1., .1, d); gl_FragColor = vec4(vec3(1., .93, .78) * a, a * .15); }' }));
    dust.frustumCulled = false; if (!options.calm) scene.add(dust); confetti();
  } else if (format === 'locker' || format === 'full') {
    if (data.bench) {
      const wood = new THREE.MeshStandardMaterial({ color: '#a8743f', roughness: .55 }), steel = new THREE.MeshStandardMaterial({ color: '#2a3236', roughness: .5 });
      const put = (x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material) => { const one = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); one.position.set(x, y, z); one.castShadow = one.receiveShadow = true; scene.add(one); };
      for (const z of [-.16, -.02, .12]) put(0, data.bench, z, 1.25, .035, .12, wood);
      for (const x of [-.5, .5]) { put(x, data.bench / 2, -.14, .035, data.bench, .035, steel); put(x, data.bench / 2, .10, .035, data.bench, .035, steel); }
    }
    // Soft shadow on the floor and on the steel doors behind him.
    const shade = new THREE.ShadowMaterial({ opacity: .25 }), soil = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), shade), doors = new THREE.Mesh(new THREE.PlaneGeometry(9, 2), shade);
    soil.rotation.x = -Math.PI / 2; soil.position.set(0, .002, format === 'full' ? 0 : 3.0); doors.position.set(0, 1.09, .505); soil.receiveShadow = doors.receiveShadow = true; if (format !== 'full') scene.add(soil); if (format === 'locker') scene.add(doors);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { feet: { value: heels } }, vertexShader: 'varying vec3 w; void main() { w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
      fragmentShader: 'varying vec3 w; uniform vec4 feet[14]; void main() { float c = 0.; for (int i = 0; i < 14; i++) { vec2 d = w.xz - feet[i].xz; c += feet[i].w * (exp(-dot(d, d) / .020) * .6 + exp(-dot(d, d) / .16) * .22); } gl_FragColor = vec4(0., 0., 0., min(.75, c)); }' }));
    blob.rotation.copy(soil.rotation); blob.position.copy(soil.position).setY(.004); if (format !== 'full') scene.add(blob);
  }

  const info = { calls: 0, triangles: 0 };
  function draw(t: number): void {
    clock.value = t; place(t); renderer.info.reset();
    if (!room) {
      cast.scale.y = -1; const hidden = scene.children.filter((one) => one !== cast && !(one as THREE.Light).isLight && !(one as any).target && one.visible); hidden.forEach((one) => { one.visible = false; });
      for (const flood of floods) flood.castShadow = false;
      renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
      cast.scale.y = 1; hidden.forEach((one) => { one.visible = true; }); for (const flood of floods) flood.castShadow = true;
      cast.updateMatrixWorld(true);
    }
    renderer.render(scene, camera); Object.assign(info, { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles });
  }
  draw(0);
  const heads = () => Object.fromEntries(people.map((one) => { one.model.joints.head.getWorldPosition(point).project(camera); return [one.id, [(point.x + 1) / 2, (1 - point.y) / 2].map((v) => +v.toFixed(3))]; }));
  return {
    draw, info, heads, people,
    faces() { for (const one of people) { face(one, 'joy'); face(one, 'blink'); } },
    /** `entry` is a word of the menu; who answers and how stands in cast.ts. */
    react(entry: string, t: number, held = 3.6) { for (const one of people) { one.from = one.now; one.spotFrom = one.spotNow; } act.answer = ANSWERS[entry] ?? {}; act.since = t; act.held = held; },
    /** The walk through the gate: 0 is the title, 1 stands on the grass. Returns how much nearer the wall is. */
    walk(k: number) { const from = position as number[], z = from[2] + (2.35 - from[2]) * k; camera.position.set(from[0] * (1 - k), from[1], z); camera.rotation.y = yaw * (1 - k); camera.updateMatrixWorld(true); if (still.air) still.air.visible = k === 0; return from[2] / z; },
    run() {
      const zero = performance.now(); let stop = false;
      const loop = (now: number) => { if (stop) return; draw((now - zero) / 1000); requestAnimationFrame(loop); };
      requestAnimationFrame(loop); return { now: () => (performance.now() - zero) / 1000, stop: () => { stop = true; } };
    },
  };
}
Object.assign(window, { LiveStage: { start } });
