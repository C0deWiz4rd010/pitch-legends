import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import type { FootballerDetail } from '../../match/three-player.factory';
import type { TitleCast } from './title-cast';
import type { TitleFigure } from './title-figure';
import { Format, TitleData, View, walkAt } from './title-picture';
import { TitleLight } from './title-light';
import { createAir, createConfetti, createDust, createFloor, createScreen, Soles, tintConfetti } from './title-scenery';

export interface StageOptions {
  canvas: HTMLCanvasElement; format: Format; data: TitleData;
  /** The painted picture, its club mask, and what only living men need: the floor (red is the share of the floodlight, green the smoothness) and the light of the room. */
  pictures: { back: string; club: string; floor: string; probe: string };
  /** Whoever stands in title-parts.ts under his id takes his place. Nobody at all: the page shows men of its own and the stage only moves the air. */
  figures: TitleFigure[]; shirt: string;
  /** Plainer bodies, fewer samples, no second shadow. */
  small?: boolean;
}
/** The part of the picture the window shows, in its own pixels. */
export interface Part { x: number; y: number; w: number; h: number }

/** What lives between two rendered pictures: paper in the air, cloth in the wind, dust, and the men if they are models. */
export class TitleStage {
  readonly info = { calls: 0, triangles: 0 };
  private readonly renderer: THREE.WebGLRenderer; private readonly scene = new THREE.Scene(); private readonly camera = new THREE.PerspectiveCamera(); private readonly below = new THREE.PerspectiveCamera();
  private readonly light: TitleLight; private cast?: TitleCast; private readonly soles = new Soles(); private mirror?: THREE.WebGLRenderTarget; private readonly clock = { value: 0 }; private readonly screen = createScreen(); private readonly tall = { value: 1 };
  private readonly scenery = new THREE.Group(); private readonly own: { dispose(): void }[] = []; private readonly air: THREE.Object3D; private readonly paper: THREE.Points; private frame = 0; private idle?: Generator<void>; private zero = performance.now();
  private part: Part; private step = 0;

  static async create(options: StageOptions): Promise<TitleStage> {
    const load = (src: string) => new THREE.TextureLoader().loadAsync(src), { pictures, figures } = options;
    const [back, club] = await Promise.all([load(pictures.back), load(pictures.club)]), stage = new TitleStage(options, back, club);
    if (figures.length) {
      const [floor, probe, { TitleCast }] = await Promise.all([load(pictures.floor), fetch(pictures.probe).then((answer) => answer.arrayBuffer()), import('./title-cast')]);
      stage.invite(TitleCast, floor, probe);
    }
    return stage;
  }

  private constructor(private readonly options: StageOptions, back: THREE.Texture, club: THREE.Texture) {
    const { canvas, data, shirt, small = false } = options, [w, h] = data.size;
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: options.figures.length > 0, powerPreference: 'low-power' });
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = data.exposure; renderer.setClearColor(0, 0); renderer.info.autoReset = false;
    for (const picture of [back, club]) picture.generateMipmaps = false, picture.minFilter = THREE.LinearFilter;
    this.part = { x: 0, y: 0, w, h }; this.light = new TitleLight(data, !small);
    this.air = createAir(data, back, club, shirt, this.clock, this.screen);
    this.paper = createConfetti(data, this.clock, shirt, this.tall, small ? 90 : 150);
    this.scenery.add(this.air, this.paper, createDust(this.clock, this.screen.unit, small ? 36 : 70));
    this.scene.add(this.scenery); this.own.push(back, club);
  }

  /** Men of flesh and bones: they need light, a shadow, and a floor that mirrors them. */
  private invite(Cast: typeof TitleCast, floor: THREE.Texture, light: ArrayBuffer): void {
    const { renderer, scene, options: { data, format, figures, small = false } } = this;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    const probe = new HDRLoader().parse(light) as unknown as { data: Uint16Array; width: number; height: number; type: THREE.TextureDataType }, sphere = new THREE.DataTexture(probe.data, probe.width, probe.height, THREE.RGBAFormat, probe.type);
    Object.assign(sphere, { mapping: THREE.EquirectangularReflectionMapping, colorSpace: THREE.LinearSRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, flipY: true, needsUpdate: true });
    const maker = new THREE.PMREMGenerator(renderer), environment = maker.fromEquirectangular(sphere); scene.environment = environment.texture; sphere.dispose(); maker.dispose();
    const level = (id: string): FootballerDetail => id === 'mirror' ? 'far' : !small && (id === 'captain' || id === 'joker') ? 'near' : 'medium';
    const cast = this.cast = new Cast(figures, data, format, this.light, false, level, small), mirror = this.mirror = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 0 : 4 });
    this.look(data.camera, { x: 0, y: 0, w: data.size[0], h: data.size[1] });
    const whole = new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.scenery.add(createFloor(data, this.light, floor, mirror.texture, this.soles, whole, this.screen, small));
    scene.add(this.light.group, cast.group); this.own.push(environment, mirror, floor); this.idle = cast.prepare();
  }

  /** The window has another size or shows another part of the picture. `ratio` is how many real pixels one of the page has. */
  fit(width: number, height: number, part: Part, ratio: number): void {
    const { renderer, screen, mirror, options: { data } } = this; this.part = part;
    renderer.setPixelRatio(ratio); renderer.setSize(width, height, false); mirror?.setSize(Math.ceil(width * ratio / 2), Math.ceil(height * ratio / 2));
    const [w, h] = data.size, { frustum: f } = data.camera; screen.pixel.value.set(1 / (width * ratio), 1 / (height * ratio)); screen.unit.value = width * ratio / part.w; this.tall.value = height * ratio / (part.h / h * (f.top - f.bottom));
    screen.part.value.set(part.x / w, 1 - (part.y + part.h) / h, (part.x + part.w) / w, 1 - part.y / h); this.walk(this.step);
  }

  /** The pictures were taken with a shifted lens; the same numbers make the camera here. */
  private look({ position, yaw, frustum: f }: View, { x, y, w, h }: Part): void {
    const { camera, below, options: { data: { size: [W, H] } } } = this, n = .2, far = 60, wide = f.right - f.left, tall = f.top - f.bottom;
    const left = f.left + x / W * wide, right = f.left + (x + w) / W * wide, top = f.top - y / H * tall, bottom = f.top - (y + h) / H * tall;
    for (const [one, a, b] of [[camera, left, right], [below, -right, -left]] as const) { one.near = n; one.far = far; one.projectionMatrix.makePerspective(a * n, b * n, top * n, bottom * n, n, far); one.projectionMatrixInverse.copy(one.projectionMatrix).invert(); }
    camera.position.fromArray(position); camera.rotation.set(0, yaw, 0); camera.updateMatrixWorld(true);
    // The eye under the floor, turned over sideways as well: so everything keeps its front, and the picture is read from right to left.
    below.matrixAutoUpdate = false; below.matrix.copy(camera.matrixWorld).premultiply(FLIP_Y).multiply(FLIP_X); below.updateMatrixWorld(true);
  }

  draw(t: number): void {
    const { renderer, scene, light, cast, scenery, mirror } = this; this.clock.value = t; renderer.info.reset();
    if (cast && mirror) {
      cast.place(t, this.soles); cast.show('mirror'); scenery.visible = false; light.refresh(); renderer.shadowMap.autoUpdate = true; renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, this.below); renderer.setRenderTarget(null);
      cast.show('picture'); scenery.visible = true; light.bind(); renderer.shadowMap.autoUpdate = false;
    }
    renderer.render(scene, this.camera); this.info.calls = renderer.info.render.calls; this.info.triangles = renderer.info.render.triangles;
  }

  react(entry: string, held?: number): void { this.cast?.react(entry, this.now(), held); }
  /** 0 is the title, 1 stands on the sill. The pictures go the same way, see TitlePictures. */
  walk(k: number): void { this.step = k; this.look(walkAt(this.options.data, k), this.part); this.air.visible = k === 0; }

  private now(): number { return (performance.now() - this.zero) / 1000; }
  /** `verdict` hears once whether the device needs too long for all this; then the still picture is the better one. Air alone is drawn thirty times a second. */
  run(verdict: (slow: boolean) => void): void {
    let count = 0, last = 0, begin = 0;
    const pause = this.cast ? 0 : 30;
    const loop = (at: number) => {
      this.frame = requestAnimationFrame(loop);
      if (document.hidden) { last = 0; return; }
      if (last && at - last < pause) return;
      // The first pictures also build the shaders, so the count starts behind them.
      if (!last) count = 0; else if (++count === 4) begin = at; else if (count === 16) { const slow = (at - begin) / 12 > 70; verdict(slow); if (slow) return; }
      last = at; this.draw(this.now()); this.idle?.next();
    };
    this.frame = requestAnimationFrame(loop);
  }

  /** Another club: a colour in two places, nothing is built again. Living men keep their shirts until they are built for the next club. */
  dye(shirt: string): void {
    (this.air as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>).material.uniforms['colour'].value.fromArray([1, 3, 5].map((i) => parseInt(shirt.slice(i, i + 2), 16) / 255));
    tintConfetti(this.paper, shirt);
  }

  dispose(): void {
    cancelAnimationFrame(this.frame); this.cast?.dispose(); this.light.dispose();
    this.scenery.traverse((node) => { const { geometry, material } = node as THREE.Mesh; geometry?.dispose(); (material as THREE.Material | undefined)?.dispose(); });
    for (const one of this.own) one.dispose(); this.renderer.dispose();
  }
}
const FLIP_X = new THREE.Matrix4().makeScale(-1, 1, 1), FLIP_Y = new THREE.Matrix4().makeScale(1, -1, 1);
