import * as THREE from 'three';
import { createBallMesh, paintBall } from '../../match/ball-mesh';
import type { FootballerDetail } from '../../match/three-player.factory';
import { TitleBody } from './title-body';
import type { Face, TitleFigure } from './title-figure';
import type { Format, TitleData } from './title-picture';
import type { TitleLight } from './title-light';
import { Answer, ANSWERS, ManId, Part, PARTS, Spot } from './title-parts';
import { BALL, between, Posture, settle, takePosture, V3 } from './title-pose';
import type { Soles } from './title-scenery';

interface Man {
  id: ManId; figure: TitleFigure; body: TitleBody; part: Part; spot: Spot; seat?: number;
  rest: Posture; now: Posture; from: Posture; here: Spot; left: Spot; face: Face;
  answers: Map<string, Posture>; ball?: THREE.Mesh; gaze: THREE.Vector3; phase: number; blink: number;
}
const wave = (t: number, seconds: number, phase = 0) => Math.sin(t / seconds * Math.PI * 2 + phase);
/** One short movement: up, a moment, down. */
const bump = (t: number, length: number) => t < 0 || t > length ? 0 : Math.sin(Math.PI * t / length) ** 2;
const ease = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
const plus = (base: V3, x: number, y: number, z: number): V3 => [base[0] + x, base[1] + y, base[2] + z];

/** The captain's armband: broad, lime, stitched, with its letter to the outside. The main button of the game is this very thing. */
function armband({ at, low, high, length }: TitleBody['sleeve']): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const sheet = document.createElement('canvas'), ink = sheet.getContext('2d')!; sheet.width = 1024; sheet.height = 224;
  ink.fillStyle = '#c8fc67'; ink.fillRect(0, 0, 1024, 224); ink.fillStyle = '#9fd63f'; ink.fillRect(0, 0, 1024, 16); ink.fillRect(0, 208, 1024, 16);
  ink.strokeStyle = '#4f7a22'; ink.lineWidth = 5; ink.setLineDash([16, 11]); for (const y of [27, 197]) { ink.beginPath(); ink.moveTo(0, y); ink.lineTo(1024, y); ink.stroke(); }
  ink.fillStyle = '#12231a'; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.font = '170px "Choreo PL", "Bahnschrift", sans-serif'; ink.fillText('C', 512, 124);
  const map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const rows = [[-1, .96], [-1, 1.02], [-.9, 1.05], [0, 1.06], [.9, 1.05], [1, 1.02], [1, .96]], around = 40, half = length * .20, place: number[] = [], uv: number[] = [], index: number[] = [];
  rows.forEach(([h, out], r) => { for (let i = 0; i <= around; i++) { const a = i / around * Math.PI * 2, wide = THREE.MathUtils.lerp(low, high, .5 + h / 2) * out; place.push(-Math.cos(a) * wide, h * half, Math.sin(a) * wide); uv.push(i / around, (h + 1) / 2); if (r && i) { const n = around + 1, b = r * n + i; index.push(b - n - 1, b - n, b, b - n - 1, b, b - 1); } } });
  const form = new THREE.BufferGeometry(); form.setAttribute('position', new THREE.Float32BufferAttribute(place, 3)); form.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); form.setIndex(index); form.computeVertexNormals();
  const band = new THREE.Mesh(form, new THREE.MeshStandardMaterial({ map, roughness: .6, side: THREE.DoubleSide })); band.position.copy(at); band.castShadow = band.receiveShadow = true; return band;
}

/** The men of the title: who stands where, breathes, looks around, and answers what is chosen in the menu. */
export class TitleCast {
  readonly group = new THREE.Group();
  private readonly men: Man[] = []; private readonly leather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }); private band?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private answer: Partial<Record<ManId, Answer>> = {}; private name = ''; private since = -99; private held = 3.6; private last = 0;
  private readonly point = new THREE.Vector3(); private readonly other = new THREE.Vector3();

  constructor(figures: TitleFigure[], private readonly data: TitleData, private readonly format: Format, light: TitleLight, private readonly calm: boolean, private readonly level: (id: string) => FootballerDetail, small: boolean) {
    light.light(this.leather);
    for (const figure of figures) {
      const id = figure.id as ManId, part = PARTS[id], spot = part?.at[format]; if (!spot) continue;
      const { mesh } = figure; figure.show('calm', level(id)); mesh.receiveShadow = true; mesh.frustumCulled = false;
      // Who sits beside the beam throws nothing into it.
      mesh.castShadow = !(small && part.sits); light.light(mesh.material as THREE.Material);
      const body = new TitleBody(figure), seat = part.sits ? data.spots.bench.seat : undefined, rest = settle(figure, body, part.stance, seat), i = this.men.length;
      const man: Man = { id, figure, body, part, spot, seat, rest, now: rest, from: rest, here: spot, left: spot, face: 'calm', answers: new Map(), gaze: new THREE.Vector3(0, 1.6, 8), phase: i * 1.7 + .4, blink: 1.5 + i * 1.3 };
      if (part.ball) { const form = createBallMesh(BALL); paintBall(form, '#16323a', '#f3efe2'); man.ball = new THREE.Mesh(form.geometry, this.leather); man.ball.castShadow = true; this.group.add(man.ball); }
      if (id === 'captain') { this.band = armband(body.sleeve); light.light(this.band.material); figure.joints.leftArm.add(this.band); }
      this.group.add(mesh); this.men.push(man);
    }
  }

  /** What would make the first choice stutter: laughing and blinking faces, and every answer measured on its man. One man a call. */
  *prepare(): Generator<void> {
    for (const man of this.men) { man.figure.prepare(this.level(man.id)); yield; for (const entry of Object.keys(ANSWERS)) { this.posture(man, entry); yield; } }
  }

  private posture(man: Man, entry: string): Posture {
    const known = man.answers.get(entry); if (known) return known;
    const wanted = ANSWERS[entry]?.[man.id]?.stance, made = wanted ? settle(man.figure, man.body, { ...man.part.stance, ...wanted }, man.seat) : man.rest; man.answers.set(entry, made); return made;
  }

  /** `entry` is a word of the menu. */
  react(entry: string, t: number, held = 3.6): void {
    for (const man of this.men) { man.from = man.now; man.left = man.here; }
    this.answer = ANSWERS[entry] ?? {}; this.name = entry; this.since = t; this.held = held;
  }

  private target(man: Man, t: number, out: THREE.Vector3): THREE.Vector3 {
    const { eyes, slow = 1 } = man.part, turn = Math.floor((t + man.phase * 3) / (3.4 * slow)), asked = this.answer[man.id], n = eyes.length;
    let goal = this.calm ? eyes[0] : eyes[((turn * 7 + Math.floor(turn / n)) % n + n) % n]; if (asked && t - this.since < this.held) goal = asked.look ?? 'you';
    if (Array.isArray(goal)) return out.fromArray(goal);
    const other = this.men.find((one) => one.id === goal); if (other) return other.figure.joints.head.getWorldPosition(out).add(this.point.set(0, .12, 0));
    const [x, y, z] = this.data.camera.position; return out.set(x, y + .1, z);
  }

  private ground(x: number, z: number): number { const { mat } = this.data; return z < mat.near && Math.abs(x) < mat.half ? mat.top : 0; }

  /** Everybody at a moment: breath, weight from one leg to the other, a look around, and what the menu asks of him. */
  place(t: number, soles: Soles): void {
    const step = Math.min(.5, Math.max(0, t - this.last)), since = t - this.since, { calm } = this; this.last = t; soles.begin();
    for (const man of this.men) {
      const { figure, body, part, phase: p } = man, { slow = 1 } = part, { mesh, joints } = figure, scale = figure.height / 1.82;
      const asked = this.answer[man.id], begin = asked?.wait ?? 0, come = (since - begin) / (asked?.quick ?? .34), leave = (since - this.held) / .6, going = calm ? +(since < this.held) : ease(come) * (1 - ease(leave));
      // Whoever is called away in the middle of an answer starts from where he is.
      const back = calm ? 1 : ease(since / .45), base = back < 1 ? between(man.from, man.rest, back) : man.rest, stand = back < 1 ? between(man.left, man.spot, back) : man.spot;
      const s = asked?.stance && going ? between(base, this.posture(man, this.name), going) : base, here = man.here = asked?.at && going ? between(stand, asked.at, going) : stand; man.now = s;
      const breath = calm ? 0 : wave(t, 3.7 / slow, p), sway = calm ? 0 : wave(t, 9.5 / slow, p * 2), beat = asked?.beat && going && !calm ? .5 - .5 * Math.cos(Math.max(0, since - begin) * Math.PI * 2 / asked.beat) : 0;
      const nod = asked && !calm ? bump(since - .35, .45) + .6 * bump(since - .8, .4) : 0, kick = asked?.ball && !calm ? bump(since - .12, .5) : 0;
      const toe = part.tiptoe && !calm && !going ? Math.max(0, wave(t, 5.2, p)) ** 3 : 0;
      // Nobody slides: who changes his place lifts one foot after the other.
      const moves = asked?.at && !calm ? leave > 0 ? leave : come : 9, stride = (from: number) => .09 * bump(moves - from, .5), hands = [(asked?.swing?.[0] ?? 0) * beat, .006 * breath + (asked?.swing?.[1] ?? 0) * beat];
      const live: Posture = {
        ...s, hips: plus(s.hips, .010 * sway, -.0028 * breath - .012 * nod + .045 * toe + (asked?.hop ?? 0) * beat, 0), hipTurn: plus(s.hipTurn, 0, .012 * sway, .016 * sway), spine: plus(s.spine, .006 * breath, 0, -.012 * sway), chest: plus(s.chest, -.020 * breath, .012 * sway, -.008 * sway), head: plus(s.head, .014 * breath + .20 * nod, 0, .018 * sway),
        left: { ...s.left, pitch: s.left.pitch + .42 * toe, lift: s.left.lift - .011 * toe + (asked?.hop ?? 0) * beat * .8 + stride(.05) }, right: { ...s.right, lift: s.right.lift - .011 * toe + .16 * kick + (asked?.hop ?? 0) * beat * .8 + stride(.45), pitch: s.right.pitch + .42 * toe },
        leftHand: { ...s.leftHand, at: plus(s.leftHand.at, hands[0], hands[1], 0) }, rightHand: { ...s.rightHand, at: plus(s.rightHand.at, -hands[0], hands[1], 0) },
      };
      const ground = this.ground(here[0], here[1]); mesh.position.set(here[0], ground, here[1]); mesh.rotation.y = here[2]; mesh.updateMatrixWorld(true);
      const goal = this.target(man, t, this.other); if (step) man.gaze.lerp(goal, 1 - Math.exp(-step * 6)); else man.gaze.copy(goal);
      takePosture(figure, body, live, mesh.worldToLocal(this.point.copy(man.gaze)).clone());
      man.face = asked && asked.joy !== false && since < this.held ? 'joy' : !calm && (t + p * 5) % (man.blink + 2.6) < .11 ? 'blink' : 'calm';
      mesh.updateMatrixWorld(true);
      for (const side of ['left', 'right'] as const) { const boot = body[side], joint = joints[`${side}Foot`]; soles.add(joint.localToWorld(this.point.set(boot.x, boot.low, boot.heel + .03)), joint.localToWorld(this.other.set(boot.x, boot.low, boot.tip - .06)), ground); }
      if (man.ball) { this.roll(man, man.ball, scale, asked, since); this.point.copy(man.ball.position).y -= BALL; soles.add(this.point, this.point, ground, .7); }
    }
    soles.end();
  }

  private roll({ figure, body, part, now }: Man, ball: THREE.Mesh, scale: number, asked: Answer | undefined, since: number): void {
    const { mesh, joints } = figure, run = since - .36; ball.rotation.set(.4, .7, .2);
    if (part.ball === 'sole') {
      // It lies where the sole finds it; when he lets go of it, it stays beside him.
      const free = Math.min(1, Math.max(0, 1 - now.right.lift / .12)), home = body.right.below(BALL).applyQuaternion(joints.rightFoot.getWorldQuaternion(new THREE.Quaternion())).add(joints.rightFoot.getWorldPosition(this.point));
      ball.position.set(home.x, mesh.position.y + BALL, home.z).lerp(mesh.localToWorld(this.point.set(-.34 * scale, BALL, .30 * scale)), free); return;
    }
    const home = joints.rightFoot.localToWorld(body.right.above(BALL)); ball.position.copy(home); if (this.calm || run <= 0) return;
    // Past his shoulder and never in front of his face: he wants to be seen as well.
    if (asked?.ball === 'up' && run < 1.1) { const high = Math.sin(Math.PI * run / 1.1); ball.position.add(this.point.set(-.34 * high, 1.05 * high, .10 * high).applyQuaternion(mesh.quaternion)); ball.rotation.x = .4 - 9 * run; }
    // Through the gate onto the grass; a moment later the next one drops out of the light.
    if (asked?.ball === 'gate' && run < 2.6) {
      const f = Math.min(1, run / 1.25); if (run < 1.5) { ball.position.lerp(this.point.set(-.9, BALL, -19), f); ball.position.y += 3.0 * Math.sin(Math.PI * f) * (1 - .35 * f); ball.position.x += .5 * Math.sin(Math.PI * f); } else { const left = 1 - ((run - 1.5) / 1.1) ** 2; ball.position.add(this.point.set(-.5 * left, 2.6 * left, 0)); }
      ball.rotation.x = .4 - 12 * run;
    }
  }

  /** The faces in front, in the level the picture needs; shadow and mirror get a plainer body. */
  show(pass: 'picture' | 'mirror'): void { for (const man of this.men) man.figure.show(pass === 'picture' ? man.face : 'calm', pass === 'picture' ? this.level(man.id) : this.level('mirror')); }

  /** Where the heads are in the picture, for the pages that test it. */
  heads(camera: THREE.Camera): Record<string, [number, number]> { return Object.fromEntries(this.men.map((man) => { man.figure.joints.head.getWorldPosition(this.point).project(camera); return [man.id, [+((this.point.x + 1) / 2).toFixed(3), +((1 - this.point.y) / 2).toFixed(3)]]; })); }

  dispose(): void { for (const man of this.men) { man.figure.dispose(); man.ball?.geometry.dispose(); } this.leather.dispose(); this.band?.geometry.dispose(); this.band?.material.map?.dispose(); this.band?.material.dispose(); this.group.clear(); this.men.length = 0; }
}
