import * as THREE from 'three';
import type { TitleData } from './title-picture';
import type { TitleLight } from './title-light';

/** Two points for every boot: heel and tip with their height over the ground; w is how much of it there is. */
export class Soles {
  static readonly COUNT = 14;
  readonly heels = Array.from({ length: Soles.COUNT }, () => new THREE.Vector4(0, 9, 0, 0)); readonly tips = Array.from({ length: Soles.COUNT }, () => new THREE.Vector4(0, 9, 0, 0));
  private used = 0;
  begin(): void { this.used = 0; }
  add(heel: THREE.Vector3, tip: THREE.Vector3, ground: number, much = 1): void { if (this.used === Soles.COUNT) return; this.heels[this.used].set(heel.x, Math.max(0, heel.y - ground), heel.z, much); this.tips[this.used++].set(tip.x, Math.max(0, tip.y - ground), tip.z, much); }
  end(): void { for (let i = this.used; i < Soles.COUNT; i++) this.heels[i].w = 0; }
}

/** What changes with the window: one pixel of it, how large a pixel of the picture is in it, and which part of the picture it shows (from and to, y upwards). */
export interface Screen { pixel: THREE.IUniform<THREE.Vector2>; unit: THREE.IUniform<number>; part: THREE.IUniform<THREE.Vector4> }
export const createScreen = (): Screen => ({ pixel: { value: new THREE.Vector2(1, 1) }, unit: { value: 1 }, part: { value: new THREE.Vector4(0, 0, 1, 1) } });

const premultiplied = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

/** Shadow, contact and mirror image of the men on the painted floor. */
export function createFloor(data: TitleData, light: TitleLight, painted: THREE.Texture, mirror: THREE.Texture, soles: Soles, whole: THREE.Matrix4, screen: Screen, small: boolean): THREE.Group {
  const fall = new THREE.Vector2(-data.floods[0].towards[0], -data.floods[0].towards[2]).normalize(), group = new THREE.Group();
  const material = new THREE.ShaderMaterial({
    ...premultiplied, defines: { SOLES: Soles.COUNT, TAPS: small ? 12 : 26, WIDE: small ? 0 : 1 },
    uniforms: { ...light.uniforms, painted: { value: painted }, mirror: { value: mirror }, heels: { value: soles.heels }, tips: { value: soles.tips }, fall: { value: fall }, pixel: screen.pixel, unit: screen.unit, taken: { value: whole } },
    vertexShader: 'varying vec3 at; void main() { vec4 p = modelMatrix * vec4(position, 1.0); at = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */ `
      #include <common>
      varying vec3 at; uniform sampler2D painted, mirror; uniform vec4 heels[SOLES], tips[SOLES]; uniform vec2 fall, pixel; uniform mat4 taken; uniform float unit;
      ${light.glsl}
      // The bank is as wide as a goal: the shadow is sharp where the boot stands, soft and pale where the head falls.
      float away() { float sum = 0.0, all = 0.0; for (int i = 0; i < SOLES; i++) { if (heels[i].w < 0.5) continue; vec2 d = at.xz - heels[i].xz; float along = dot(d, fall), across = dot(d, vec2(-fall.y, fall.x)) / (0.26 + 0.10 * max(along, 0.0)), w = exp(-across * across) * smoothstep(-0.4, -0.1, along) / (0.12 + along * along) + 1e-6; sum += w * max(along, 0.0); all += w; } return all < 1e-4 ? 1.2 : sum / all; }
      float thrown(float far) {
        vec3 c = (stageBack * vec4(at, 1.0)).xyz; float r = (0.005 + 0.0135 * far) / 8.8, sum = 0.0, phi = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
        for (int i = 0; i < TAPS; i++) { float s = sqrt((float(i) + 0.5) / float(TAPS)), a = float(i) * 2.399963 + phi; sum += texture(stageHidden, vec3(c.xy + vec2(cos(a), sin(a)) * s * r, c.z - 0.0005)); }
        return (1.0 - sum / float(TAPS)) * mix(1.0, 0.55, smoothstep(0.4, 5.0, far));
      }
      void main() {
        vec4 was = taken * vec4(at, 1.0); vec4 ground = texture2D(painted, was.xy / was.w * 0.5 + 0.5);
        // One strength for hall and mat; the picture only says where its own things already keep the light away.
        vec3 flood = normalize(stageMasts[0] - at); float lit = 0.74 * stageOpen(at, flood) * smoothstep(0.0, 0.10, ground.r), shade = lit * thrown(away());
        float contact = 0.0;
        for (int i = 0; i < SOLES; i++) { if (heels[i].w == 0.0) continue; vec2 a = heels[i].xz, ab = tips[i].xz - a, p = at.xz - a; float q = length(p - ab * clamp(dot(p, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0)), up = heels[i].y;
          contact = 1.0 - (1.0 - contact) * (1.0 - heels[i].w * (0.80 * exp(-q * q / 0.0042) * exp(-up * 26.0) + 0.34 * exp(-q * q / 0.030) * exp(-up * 7.0) + 0.16 * exp(-q * q / 0.16) * exp(-up * 2.5))); }
        contact = min(contact, 0.86);
        float rough = 1.0 - ground.g, all = 0.0; vec4 seen = vec4(0.0); vec2 here = gl_FragCoord.xy * pixel; here.x = 1.0 - here.x;
        for (int i = -4; i <= 4; i++) for (int k = -WIDE; k <= WIDE; k++) { float w = exp(-float(i * i) / 6.5 - float(k * k)); vec4 one = texture2D(mirror, here + vec2(float(k) * 5.0, float(i) * 16.0) * unit * pixel * (rough * 1.5 + 0.04)); if (one.r + one.g + one.b < 60.0) seen += one * w; all += w; }
        seen /= all;
        vec3 eye = normalize(cameraPosition - at); float fresnel = 0.04 + 0.96 * pow(1.0 - eye.y, 5.0), gloss = (0.42 + 0.58 * smoothstep(0.1, 0.95, ground.g)) * step(0.01, ground.g), covered = seen.a * gloss * clamp(fresnel * 2.8 + 0.10, 0.0, 0.75);
        float whole = 1.0 - (1.0 - shade) * (1.0 - contact) * (1.0 - covered);
        vec3 mirrored = pow(max(seen.rgb, 0.0) * clamp(fresnel * 1.5 + 0.06, 0.0, 0.6), vec3(1.0 / 2.2)) * gloss * covered * 1.5;
        vec3 warmth = vec3(0.150, 0.082, 0.064) * shade * (1.0 - contact) * (1.0 - covered);
        gl_FragColor = vec4(min(mirrored * (1.0 - contact) + warmth, vec3(whole)), whole);
      }`,
  });
  const { mat } = data;
  for (const [x, y, w, from, to] of [[-2, 0, 12, mat.near, data.camera.position[2] - 1.1], [0, mat.top, mat.half * 2, mat.far, mat.near]]) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, to - from), material); floor.rotation.x = -Math.PI / 2; floor.position.set(x, y, (from + to) / 2); floor.renderOrder = -1; group.add(floor);
  }
  return group;
}

/** Heights of crowd and roof flags where the stand is, and of the bunting on the wall: small shifts of the painted picture make them move, like cloth and never in steps. */
const CROWD = [1.5, 7.3], FLAGS = [7.3, 9.3], STRINGS = [2.86, 3.46];
export function createAir(data: TitleData, back: THREE.Texture, club: THREE.Texture, shirt: string, clock: THREE.IUniform<number>, screen: Screen): THREE.Mesh {
  const { camera: { position, yaw, frustum: f }, mouth, out, size } = data;
  const air = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    ...premultiplied, depthFunc: THREE.LessEqualDepth,
    uniforms: { back: { value: back }, club: { value: club }, time: clock, part: screen.part, size: { value: new THREE.Vector2(...size) }, colour: { value: new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(shirt.slice(i, i + 2), 16) / 255) as [number, number, number]) },
      from: { value: new THREE.Vector3(...position) }, turn: { value: new THREE.Vector2(Math.cos(yaw), Math.sin(yaw)) }, slopes: { value: new THREE.Vector4(f.left, f.right, f.bottom, f.top) }, gate: { value: new THREE.Vector4(mouth.half - mouth.portal, mouth.spring, mouth.rise - mouth.portal, mouth.depth) }, stand: { value: out.stand },
      crowd: { value: new THREE.Vector2(...CROWD) }, flags: { value: new THREE.Vector2(...FLAGS) }, strings: { value: new THREE.Vector2(...STRINGS) } },
    vertexShader: 'varying vec2 at; uniform vec4 part; void main() { at = mix(part.xy, part.zw, uv); gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 at; uniform sampler2D back, club; uniform float time, stand; uniform vec2 size, turn, crowd, flags, strings; uniform vec3 colour, from; uniform vec4 slopes, gate;
      vec3 meet(vec3 ray, float z) { return from + ray * ((z - from.z) / ray.z); }
      float band(float y, vec2 a, float soft) { return smoothstep(a.x, a.x + soft, y) * smoothstep(a.y, a.y - soft, y); }
      void main() {
        vec3 local = vec3(mix(slopes.x, slopes.y, at.x), mix(slopes.z, slopes.w, at.y), -1.0);
        vec3 ray = vec3(turn.x * local.x + turn.y * local.z, local.y, -turn.y * local.x + turn.x * local.z), q = meet(ray, -gate.w), far = meet(ray, stand), wall = meet(ray, 0.08);
        float k = clamp(q.x / gate.x, -1.0, 1.0), open = smoothstep(0.03, 0.10, min(gate.x - abs(q.x), gate.y + gate.z * sqrt(1.0 - k * k) - q.y));
        float flying = open * band(far.y, flags, 0.25), people = open * band(far.y, crowd, 0.4), strung = band(wall.y, strings, 0.05) * smoothstep(2.3, 2.2, abs(wall.x));
        vec2 px = vec2(at.x, 1.0 - at.y) * size; float s = size.x / (slopes.y - slopes.x) / 1967.0; vec2 move = vec2(0.0);
        vec2 p = px / s;
        move.y += flying * 1.8 * s * sin(p.x * 0.11 - time * 4.6 + 0.6 * sin(p.y * 0.07));
        // Long waves that run into each other: a cloth billows, the crowd sways, and two neighbours never part.
        move.y += people * s * (1.7 * sin(p.x * 0.050 - time * 2.3 + 0.9 * sin(p.y * 0.031 + time * 0.5)) + 1.1 * sin(p.x * 0.023 + p.y * 0.040 + time * 1.7));
        move.x += people * s * 1.3 * sin(p.y * 0.055 - time * 1.9 + 0.7 * sin(p.x * 0.019));
        move.x += strung * s * 3.0 * sin(time * 1.1 + px.x / s * 0.018) * (strings.y - wall.y) / (strings.y - strings.x);
        float shown = max(max(flying, people), strung); if (shown < 0.004) discard;
        vec2 was = (px + move) / size; was.y = 1.0 - was.y; gl_FragColor = vec4(texture2D(back, was).rgb * mix(vec3(1.0), colour, texture2D(club, was).r), 1.0) * shown;
      }`,
  }));
  air.frustumCulled = false; air.renderOrder = -3; return air;
}

const chance = (i: number, k: number) => { const x = Math.sin(i * 57.3 + k * 19.7) * 43758.5; return x - Math.floor(x); };

/** Dust in the light that falls through the door. */
export function createDust(clock: THREE.IUniform<number>, big: THREE.IUniform<number>, count: number): THREE.Points {
  const at = new Float32Array(count * 3), seeds = new Float32Array(count), form = new THREE.BufferGeometry();
  for (let i = 0; i < count; i++) { at.set([-2.6 + 4.6 * chance(i, 1), .3 + 2.6 * chance(i, 2), .2 + 4.6 * chance(i, 3)], i * 3); seeds[i] = chance(i, 4); }
  form.setAttribute('position', new THREE.BufferAttribute(at, 3)); form.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const dust = new THREE.Points(form, new THREE.ShaderMaterial({ ...premultiplied, uniforms: { time: clock, big },
    vertexShader: 'attribute float seed; uniform float time, big; varying float glow; void main() { vec3 p = position; p.x += .25 * sin(time * .13 + seed * 40.); p.y += mod(time * .018 * (.4 + seed) + seed, 1.) * .5; p.z += .2 * cos(time * .1 + seed * 30.); glow = (.10 + .22 * seed) * (.55 + .45 * sin(time * (.5 + seed) + seed * 50.)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = big * (3. + 5. * seed * seed); }',
    fragmentShader: 'varying float glow; void main() { float a = glow * smoothstep(1., .1, length(gl_PointCoord - .5) * 2.); gl_FragColor = vec4(vec3(1., .95, .84) * a, a * .15); }' }));
  dust.frustumCulled = false; return dust;
}

/** Somebody up there has been throwing paper since half past seven. It falls outside: what the gate hides is not drawn. */
export function createConfetti(data: TitleData, clock: THREE.IUniform<number>, shirt: string, tall: THREE.IUniform<number>, count: number): THREE.Points {
  const at = new Float32Array(count * 3), seeds = new Float32Array(count * 2), { half, spring, rise, depth, portal } = data.mouth;
  for (let i = 0; i < count; i++) { at.set([-6 + 15 * chance(i, 1), 6.5 * chance(i, 2), -depth - 1 - 15 * chance(i, 3)], i * 3); seeds.set([chance(i, 4), chance(i, 5)], i * 2); }
  const form = new THREE.BufferGeometry(); form.setAttribute('position', new THREE.BufferAttribute(at, 3)); form.setAttribute('seed', new THREE.BufferAttribute(seeds, 2)); form.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const bits = new THREE.Points(form, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { time: clock, tall, gate: { value: new THREE.Vector4(half, spring, rise, depth) }, portal: { value: portal } },
    vertexShader: `attribute vec2 seed; attribute vec3 tint; uniform float time, tall, portal; uniform vec4 gate; varying vec3 colour; varying float shown, turn;
      float open(vec3 p, float z, float less) { if (cameraPosition.z < z + .05) return 1.; vec3 q = mix(cameraPosition, p, (cameraPosition.z - z) / (cameraPosition.z - p.z)); float wide = gate.x - less - .03; return step(abs(q.x), wide) * step(q.y, gate.y + (gate.z - less) * sqrt(max(0., 1. - q.x * q.x / wide / wide)) - .03); }
      void main() { vec3 p = position; p.y = mod(p.y - time * (.22 + .25 * seed.x), 6.5); p.x += .45 * sin(time * (.5 + seed.y) + seed.x * 40.); turn = time * (1.5 + 3. * seed.y) + seed.x * 30.;
        shown = open(p, 0., 0.) * open(p, -gate.w, portal) * (.55 + .45 * abs(sin(turn))); colour = tint; vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = max(2., .085 * tall / -v.z); }`,
    fragmentShader: 'varying vec3 colour; varying float shown, turn; void main() { vec2 d = gl_PointCoord - .5; float c = cos(turn), s = sin(turn); d = vec2(c * d.x - s * d.y, s * d.x + c * d.y); float a = shown * smoothstep(.46, .36, abs(d.x)) * smoothstep(.26, .16, abs(d.y)); if (a < .01) discard; gl_FragColor = vec4(colour * (.82 + .25 * sin(turn * 1.7)), a * .92); }' }));
  bits.frustumCulled = false; bits.renderOrder = -2; tintConfetti(bits, shirt); return bits;
}

/** Two of five pieces are cut from the club's paper. */
export function tintConfetti(bits: THREE.Points, shirt: string): void {
  const tint = bits.geometry.getAttribute('tint') as THREE.BufferAttribute, own = new THREE.Color(shirt).convertLinearToSRGB(), pale = new THREE.Color('#fff8e6').convertLinearToSRGB();
  for (let i = 0; i < tint.count; i++) (i % 5 < 2 ? own : pale).toArray(tint.array, i * 3);
  tint.needsUpdate = true;
}
