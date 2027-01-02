import * as THREE from 'three';
import type { TitleData } from './title-picture';

/** One light for everybody: two banks of floodlights behind the gate, warm lamps on the wall. Where a man stands decides what he gets of it. */
const VERTEX = 'varying vec3 vStage;\n', SHARED = /* glsl */ `
uniform vec3 stageMasts[2]; uniform vec3 stageCool; uniform vec4 stageGate; uniform vec4 stageTune; uniform vec3 stageAir; uniform mat4 stageBack; uniform sampler2DShadow stageHidden;
/** Does the light of a bank reach this place? The gate and the outer frame of the passage cut it off; the edge is soft, because the banks are wide. */
float stageOpen(vec3 p, vec3 l) {
  float open = 1.0;
  for (int i = 0; i < 2; i++) {
    float plane = i == 0 ? 0.0 : -stageGate.w, t = (plane - p.z) / l.z; if (t < 0.0) continue;
    vec3 q = p + l * t; float half_ = stageGate.x - (i == 0 ? 0.0 : stageTune.w), k = clamp(q.x / half_, -1.0, 1.0);
    open *= smoothstep(-0.34, 0.16, min(half_ - abs(q.x), stageGate.y + stageGate.z * sqrt(1.0 - k * k) - q.y));
  }
  return open;
}
`;
const LIT = /* glsl */ `
  {
    // The plainest bodies have a few corners without a direction; one of them would blacken the mirror.
    vec3 n = dot(normal, normal) > 0.5 ? inverseTransformDirection(normal, viewMatrix) : vec3(0.0, 1.0, 0.0);
    if (!(abs(dot(outgoingLight, vec3(1.0))) < 60.0)) outgoingLight = vec3(0.0);
    float facing = saturate(dot(n, normalize(cameraPosition - vStage)));
    // Only the angle decides: whatever asks the neighbouring pixels how near the outline is shows their stairs.
    float edge = pow(1.0 - facing, 2.4) * smoothstep(0.80, 0.45, facing);
    float inGate = smoothstep(1.3, -1.1, vStage.z);
    outgoingLight *= mix(stageTune.x, stageTune.y, inGate);
    // Light that comes from behind him cannot reach an arm in front of his own chest.
    vec4 at = stageBack * vec4(vStage + n * 0.034, 1.0); float free = 0.0;
    for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, i % 2 == 0 ? -1.0 : 1.0) * 0.0011; free += texture(stageHidden, vec3(at.xy + o, at.z - 0.0015)); }
    free *= 0.25;
    float cool = 0.0;
    for (int i = 0; i < 2; i++) {
      vec3 l = normalize(stageMasts[i] - vStage); float meets = dot(n, l);
      cool += stageOpen(vStage, l) * (edge * smoothstep(-0.50, 0.10, meets) + 0.55 * max(0.0, meets + 0.08));
    }
    outgoingLight += stageCool * stageTune.z * min(cool, 1.35) * free * (0.40 + 0.70 * sqrt(diffuseColor.rgb));
    // The air in the gate lies between him and the eye as well.
    outgoingLight = clamp(mix(outgoingLight, stageAir, 0.16 * inGate), 0.0, 8.0);
  }
`;

/** Share of the light from inside that is left on a man in the hall and in the gate, and the brightness of the cool edge. */
const HALL = .86, GATE = .56, EDGE = 1.9;

export class TitleLight {
  readonly group = new THREE.Group();
  /** Throws everybody's shadow into the hall; the men get its light through the material, because they see the banks and not one direction. */
  readonly flood = new THREE.DirectionalLight('#ffffff', 1e-4);
  readonly key: THREE.SpotLight;
  /** For the floor as well: whatever is lit here is lit by the same gate. */
  readonly uniforms: Record<string, THREE.IUniform>; readonly glsl = SHARED;

  /** Until the first shadow is drawn nothing is hidden; the sampler wants a depth picture even then. */
  private readonly nothing = Object.assign(new THREE.DepthTexture(1, 1), { compareFunction: THREE.LessEqualCompare, needsUpdate: true });

  constructor(data: TitleData, private readonly full: boolean) {
    const { mouth, floods, lamps, masts } = data, area = { left: -4.2, right: 4.2, top: 4.6, bottom: -4.6, near: 1, far: 34 };
    this.flood.position.fromArray(floods[0].towards).multiplyScalar(16).add(new THREE.Vector3(0, 0, 1)); this.flood.target.position.set(0, 0, 1);
    this.flood.castShadow = true; this.flood.shadow.mapSize.setScalar(full ? 2048 : 1024); Object.assign(this.flood.shadow.camera, area); this.flood.shadow.autoUpdate = false;
    const [first, ...wall] = lamps; this.key = new THREE.SpotLight(new THREE.Color().fromArray(first.color), 62 * first.power, 0, .62, .8, 2);
    this.key.position.fromArray(first.at); this.key.target.position.set(.2, .9, 2.2);
    if (full) { this.key.castShadow = true; this.key.shadow.mapSize.setScalar(2048); this.key.shadow.bias = -.0006; this.key.shadow.normalBias = .018; this.key.shadow.radius = 3; Object.assign(this.key.shadow.camera, { near: 2, far: 14 }); this.key.shadow.autoUpdate = false; }
    this.group.add(this.flood, this.flood.target, this.key, this.key.target);
    for (const one of wall.filter(({ at }) => Math.hypot(at[0], at[2] - 2) < 5.2)) { const lamp = new THREE.PointLight(new THREE.Color().fromArray(one.color), 7.5 * one.power, 0, 2); lamp.position.fromArray(one.at); this.group.add(lamp); }
    this.uniforms = {
      stageMasts: { value: masts.at.map((at) => new THREE.Vector3(...at)) }, stageCool: { value: new THREE.Vector3(.62, .82, 1) }, stageGate: { value: new THREE.Vector4(mouth.half, mouth.spring, mouth.rise, mouth.depth) },
      stageTune: { value: new THREE.Vector4(HALL, GATE, EDGE, mouth.portal) }, stageAir: { value: new THREE.Vector3(.17, .23, .32) }, stageBack: { value: this.flood.shadow.matrix }, stageHidden: { value: this.nothing },
    };
  }

  /** Any standard material takes part: the figures of today and those of tomorrow, balls, the armband. */
  light<T extends THREE.Material>(material: T): T {
    const before = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer); Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = VERTEX + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vStage = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = 'varying vec3 vStage;\n' + SHARED + shader.fragmentShader.replace('#include <opaque_fragment>', LIT + '\n#include <opaque_fragment>');
    };
    material.customProgramCacheKey = () => `${key}-title`;
    return material;
  }

  /** The depth the flood has drawn becomes readable for the men; called when its map exists. */
  bind(): void { this.uniforms['stageHidden'].value = this.flood.shadow.map?.depthTexture ?? this.nothing; }
  refresh(): void { this.flood.shadow.needsUpdate = true; if (this.full) this.key.shadow.needsUpdate = true; }
  dispose(): void { this.flood.dispose(); this.key.dispose(); this.nothing.dispose(); this.group.clear(); }
}
