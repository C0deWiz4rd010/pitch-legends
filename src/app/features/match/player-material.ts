import * as THREE from 'three';
import { drawClubCrest } from '../../core/club-crest-graphics';
import { contrastRatio, contrastText } from '../../core/visual-identity';
import { CrestDesign, KitDesign, KitPattern } from '../../models/visual.model';
import { newSkinMarks, SkinMarks } from './footballer/skin-marks';
import { FACE_PAINT_HEAD, FacePaint, newFacePaint } from './footballer/face-paint';
import { surfaceTexture } from './footballer/surface-texture';

/** Surface kinds a vertex of a footballer can have; the shader treats cloth, skin and leather differently. */
export const enum Surface { Other = 0, Fabric = 1, Skin = 2, Leather = 3 }

/** Shader ids of the shirt patterns (0: plain). */
export const KIT_PATTERN_ID: Record<KitPattern, number> = { solid: 0, halves: 1, stripes: 2, pinstripes: 3, hoops: 4, 'chest-band': 5, sash: 6, chevron: 7 };

/**
 * Whether a point of the shirt shows the secondary colour. `u` runs from -1 (the wearer's right shoulder) to 1, `v` from 0
 * (hem) to 1 (collar). The shader does the same with soft edges; this is the reference for the tests.
 */
export function kitPatternMask(pattern: KitPattern, u: number, v: number): boolean {
  switch (pattern) {
    case 'halves': return u < 0;
    case 'stripes': return Math.abs(Math.abs(u) - 0.6) < 0.14 || Math.abs(u) < 0.14;
    case 'pinstripes': return Math.abs(Math.abs(u) - 0.6) < 0.04 || Math.abs(u) < 0.04;
    case 'hoops': return Math.abs(((v + 0.1) % 0.27) - 0.135) < 0.05;
    case 'chest-band': return Math.abs(v - 0.66) < 0.11;
    case 'sash': return Math.abs(u * 0.5 + (v - 0.5) * 1.15) < 0.15;
    case 'chevron': return Math.abs(v - 0.58 - Math.abs(u) * 0.2) < 0.05;
    default: return false;
  }
}

const PRINT_CELL_W = 128, PRINT_CELL_H = 192, PRINT_COLUMNS = 8, PRINT_ROWS = 8;
let printCanvas: HTMLCanvasElement | null = null;
let printTexture: THREE.CanvasTexture | THREE.Texture | null = null;
const printSlots: boolean[] = new Array(PRINT_COLUMNS * PRINT_ROWS).fill(false);

/** The texture every shirt print of the match lives in: one upload, one sampler, no extra draw call per player. */
export function printAtlas(): THREE.Texture {
  if (printTexture) return printTexture;
  if (typeof document !== 'undefined') {
    printCanvas = document.createElement('canvas');
    printCanvas.width = PRINT_CELL_W * PRINT_COLUMNS; printCanvas.height = PRINT_CELL_H * PRINT_ROWS;
    const texture = new THREE.CanvasTexture(printCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return printTexture = texture;
  }
  return printTexture = new THREE.Texture();
}

export interface PrintCell {
  /** Atlas coordinates of the cell: left, bottom, right, top. */
  uv: [number, number, number, number];
  /** Gives the cell back; a second call does nothing, because somebody else may own it by then. */
  release(): void;
}

export interface ShirtCrest { design: CrestDesign; shortName: string }

export const printCellsInUse = (): number => printSlots.reduce((sum, taken) => sum + +taken, 0);

let printWarned = false;

/** Draws name and number into a free cell of the atlas. Returns null without a canvas (tests) or when every cell is taken. */
export function acquirePrint(kit: KitDesign, kitNumber: number, name: string, crest?: ShirtCrest): PrintCell | null {
  printAtlas();
  const ctx = printCanvas?.getContext('2d');
  const slot = printSlots.indexOf(false);
  if (!ctx || !printCanvas || slot < 0) {
    // A shirt without name and number is easy to miss, so the first one is reported.
    if (!printWarned) console.warn(`No cell for the print of a shirt: ${printCellsInUse()} of ${printSlots.length} in use${ctx ? '' : ', no 2D canvas'}.`);
    printWarned = true;
    return null;
  }
  printSlots[slot] = true;
  let held = true;
  const column = slot % PRINT_COLUMNS, row = Math.floor(slot / PRINT_COLUMNS);
  const x = column * PRINT_CELL_W, y = row * PRINT_CELL_H;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, PRINT_CELL_W, PRINT_CELL_H); ctx.clip();
  ctx.clearRect(x, y, PRINT_CELL_W, PRINT_CELL_H);
  if (crest && typeof Path2D !== 'undefined') {
    ctx.save();
    ctx.translate(x + 2, y + 1);
    ctx.scale(.8, .8);
    drawClubCrest(ctx, crest.design, crest.shortName);
    ctx.restore();
  }
  const back = y + 32;
  ctx.fillStyle = kit.number;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const label = name.toLocaleUpperCase().slice(0, 12);
  ctx.font = `800 ${label.length > 8 ? 24 : 30}px system-ui, sans-serif`;
  ctx.lineJoin = 'round'; ctx.lineWidth = 6;
  ctx.strokeStyle = contrastRatio(kit.number, kit.secondary) >= 3 ? kit.secondary : contrastText(kit.number);
  ctx.strokeText(label, x + 64, back + 34, PRINT_CELL_W - 12);
  ctx.fillText(label, x + 64, back + 34, PRINT_CELL_W - 12);
  ctx.font = '800 104px system-ui, sans-serif';
    ctx.lineWidth = 8;
  const digits = String(Math.max(0, kitNumber) % 100);
  ctx.strokeText(digits, x + 64, back + 138, PRINT_CELL_W - 10);
  ctx.fillText(digits, x + 64, back + 138, PRINT_CELL_W - 10);
  ctx.restore();
  if (printTexture) printTexture.needsUpdate = true;
  const width = printCanvas.width, height = printCanvas.height;
  // A hair inside the cell, so neighbours never bleed in.
  return {
    uv: [(x + 1) / width, 1 - (y + PRINT_CELL_H - 1) / height, (x + PRINT_CELL_W - 1) / width, 1 - (y + 1) / height],
    release: () => { if (held) printSlots[slot] = held = false; },
  };
}

/** Rim light of the scene, shared by every footballer: its colour and strength follow the atmosphere of the ground. */
const RIM = { value: new THREE.Vector4(0.83, 0.9, 1, 0.22) };
export function setFootballerRim(color: THREE.ColorRepresentation, strength: number): void {
  const c = new THREE.Color(color);
  RIM.value.set(c.r, c.g, c.b, strength);
}

/** What a match leaves on a player: all 0 to 1, only drawn. `seed` moves the stains to different places on every player. */
export interface PlayerTraces { mud: number; wet: number; sweat: number; seed: number }

const VERTEX_HEAD = /* glsl */ `
attribute vec4 kitA; attribute vec3 kitB; attribute vec4 printUv; attribute vec2 faceMotion;
uniform vec2 playerExpression;
varying vec4 vKitA; varying vec3 vKitB; varying vec4 vPrintUv; varying vec3 vBind;
#ifdef FOOTBALLER_SURFACE
varying vec3 vRest;
#endif
`;
const FRAGMENT_HEAD = /* glsl */ `
varying vec4 vKitA; varying vec3 vKitB; varying vec4 vPrintUv; varying vec3 vBind;
// A round neck, deep armholes, closed below the arms.
float bibShape(vec2 p) {
  float neck = length(vec2(p.x / 0.50, (p.y - 1.02) / 0.22)) - 1.0, side = p.x - mix(1.6, 0.80 + 0.10 * smoothstep(0.75, 0.95, p.y), smoothstep(0.34, 0.60, p.y));
  float soft = max(fwidth(p.x), 0.004);
  return smoothstep(-0.02, 0.02, neck) * (1.0 - smoothstep(-soft, soft, side)) * smoothstep(0.045, 0.055, p.y);
}
uniform sampler2D printAtlas; uniform vec4 playerTrace; uniform vec4 playerRim; uniform vec4 playerBib;
float kitBand(float d, float reach) { float w = fwidth(d) + 0.0005; return 1.0 - smoothstep(reach - w, reach + w, abs(d)); }
float kitMask(float id, vec2 p) {
  // The stripe down the side of the shorts: x is the depth in metres, y the (negative) distance from the middle of the body.
  // The second colour of a boot: toe cap and heel counter, cut aslant. x is the place along the foot, y the height.
  if (id > 8.5) { float cut = max(p.x - 0.098 - (p.y / 1.3 - 0.040) * 0.55, min(-0.046 - p.x, 0.108 - p.y)); return smoothstep(-fwidth(cut), fwidth(cut), cut); }
  if (id > 7.5) return kitBand(p.x, 0.0135) * step(p.y, -0.115);
  if (id < 1.5) return 1.0 - smoothstep(-fwidth(p.x), fwidth(p.x), p.x);
  if (id < 2.5) return max(kitBand(abs(p.x) - 0.6, 0.14), kitBand(p.x, 0.14));
  if (id < 3.5) return max(kitBand(abs(p.x) - 0.6, 0.04), kitBand(p.x, 0.04));
  if (id < 4.5) return kitBand(mod(p.y + 0.1, 0.27) - 0.135, 0.05);
  if (id < 5.5) return kitBand(p.y - 0.66, 0.11);
  if (id < 6.5) return kitBand(p.x * 0.5 + (p.y - 0.5) * 1.15, 0.15);
  return kitBand(p.y - 0.58 - abs(p.x) * 0.2, 0.05);
}
float traceHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float traceNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(traceHash(i), traceHash(i + vec2(1.0, 0.0)), f.x), mix(traceHash(i + vec2(0.0, 1.0)), traceHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
#ifdef FOOTBALLER_SURFACE
${FACE_PAINT_HEAD}
float softBox(vec2 p, vec2 reach, float r) { vec2 q = abs(p) - reach + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
varying vec3 vRest;
uniform sampler2D surfaceMap; uniform vec4 playerTape; uniform vec4 playerInk; uniform vec4 playerScar;
// Tilts a normal by a height in metres that is only known as a value of the picture.
vec3 surfaceBump(vec3 normal, vec3 dx, vec3 dy, float rise, float climb) {
  vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
  float det = dot(dx, r1);
  return normalize(abs(det) * normal - sign(det) * (rise * r1 + climb * r2));
}
// Tattoo on the forearm: 1 to 4 are cells of the surface texture, 5 is a bracelet. The arm hangs as it does in the model.
float forearmInk(vec3 p) {
  float across = p.x * playerInk.y - (0.248 + (1.178 - p.y) * 0.151);
  float around = atan(p.z + 0.002, across), up = p.y - playerInk.z;
  if (playerInk.x > 4.5) {
    float zigzag = abs(fract(abs(around) * 2.546) - 0.5) - 0.25;
    return max(kitBand(up - zigzag * 0.036, 0.0022), max(kitBand(abs(up) - 0.0155, 0.0024), kitBand(abs(up) - 0.0215, 0.0012)));
  }
  vec2 cell = vec2((around - 0.15) * 0.042 / 0.074, up / 0.148) + 0.5;
  vec2 inside = step(vec2(0.0), cell) * step(cell, vec2(1.0));
  return texture2D(surfaceMap, vec2(clamp(cell.x, 0.0, 1.0) + playerInk.x - 1.0, clamp(cell.y, 0.0, 1.0)) * vec2(0.25, 0.5)).a * inside.x * inside.y;
}
#endif
`;
const FRAGMENT_COLOR = /* glsl */ `
  float isFabric = step(0.5, vKitA.w) * step(vKitA.w, 1.5), isSkin = step(1.5, vKitA.w) * step(vKitA.w, 2.5);
#ifdef FOOTBALLER_SURFACE
  float isLeather = step(2.5, vKitA.w);
  // Skin, hair and beard of the head carry a number in the place where a shirt has its coordinates.
  if (vKitA.x > 29.5) diffuseColor.rgb = paintGrey(diffuseColor.rgb, vBind, 1.0);
  else if (vKitA.x > 19.5) diffuseColor.rgb = paintGrey(diffuseColor.rgb, vBind, 0.0);
  else if (vKitA.x > 9.5) diffuseColor.rgb = paintHead(diffuseColor.rgb, vBind);
  if (playerInk.x > 0.5) {
    float ink = forearmInk(vBind) * isSkin * step(0.19, vBind.x * playerInk.y) * step(1.005, vBind.y) * step(vBind.y, 1.17);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.15, 0.2, 0.25) + vec3(0.003, 0.005, 0.008), ink * playerInk.w);
  }
  if (playerScar.w > 0.0) {
    // A healed cut: a thin, pale line that runs out at both ends.
    vec2 at = vBind.xy - playerScar.xy; float c = cos(playerScar.z), s = sin(playerScar.z);
    at = vec2(at.x * c + at.y * s, at.y * c - at.x * s);
    float run = at.x / playerScar.w, cut = kitBand(at.y + at.x * at.x * 6.0, 0.0015 * max(0.0, 1.0 - run * run)) * step(abs(run), 1.0) * step(0.0, vBind.z) * isSkin;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.32, 1.18, 1.14) + vec3(0.05, 0.028, 0.026), cut * 0.85);
  }
  if (playerTape.w != 0.0) {
    // One strip down the front of the thigh, as wide as a hand is thick; two tails run round the kneecap. All ends are cut round.
    vec2 at = vec2(vBind.x * playerTape.w - 0.11, vBind.y - 0.592);
    vec2 tail = vec2(abs(at.x) - 0.0170, at.y + 0.040); tail.x -= 0.017 * smoothstep(0.0, 0.070, -tail.y);
    float strip = min(softBox(at - vec2(0.0, 0.050), vec2(0.0320, 0.0940), 0.010), softBox(tail + vec2(0.0, 0.028), vec2(0.0152, 0.0500), 0.0140)), wide = fwidth(strip) + 0.0004;
    float tape = (1.0 - smoothstep(-wide, wide, strip)) * step(0.0, vBind.z) * isSkin;
    diffuseColor.rgb = mix(diffuseColor.rgb, playerTape.rgb * 0.94, tape);
    isSkin *= 1.0 - tape; isFabric = max(isFabric, tape);
  }
#endif
  // The shirt pattern is a mask in the shader, so it follows the cloth instead of floating on it.
  if (vKitA.z > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vKitB, kitMask(vKitA.z, vKitA.xy));
  if (vPrintUv.x >= 0.0) {
    vec2 stampCoords = vec2(-vKitA.x * 0.80 + 0.5, (vKitA.y - 0.14) / 0.86);
    vec2 uv = vec2(stampCoords.x, stampCoords.y * 0.83);
    if (vBind.z > 0.0) {
      stampCoords = vec2((vKitA.x - 0.31) / 0.23, (vKitA.y - 0.76) / 0.15);
      uv = vec2(stampCoords.x * 0.23, 0.84 + stampCoords.y * 0.16);
    }
    if (all(greaterThanEqual(stampCoords, vec2(0.0))) && all(lessThanEqual(stampCoords, vec2(1.0)))) {
      vec4 print = texture2D(printAtlas, mix(vPrintUv.xy, vPrintUv.zw, uv));
      diffuseColor.rgb = mix(diffuseColor.rgb, print.rgb, print.a);
    }
  }
  // The bib of a substitute lies over pattern, name and number; shoulders and neck stay free.
  float bib = playerBib.w * isFabric * step(0.001, abs(vKitA.x) + vKitA.y) * bibShape(vec2(abs(vKitA.x), vKitA.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, playerBib.rgb, bib);
#ifdef FOOTBALLER_SURFACE
  // Pores, knit and leather grain, laid on from three sides of the model at rest. Gone at the distance of the match camera.
  vec3 grain = vec3(isSkin, isFabric, isLeather);
  float surfaceHeight = 0.0, grainScale = dot(grain, vec3(13.0, 6.0, 14.0));
  // Comic skin is matte and smooth: planes, no pores.
  grain.x = 0.0;
  // Given gradients let the graphics card really skip the three samples; with its own ones it takes them at every distance.
  vec3 gx = dFdx(vBind) * grainScale, gy = dFdy(vBind) * grainScale;
  // How much of one pore, stitch or grain a pixel covers. Near half of it the pattern would turn into rings, so it ends before.
  float covered = sqrt(max(dot(gx, gx), dot(gy, gy))) * dot(grain, vec3(40.0, 32.0, 26.0));
  float surfaceFade = (1.0 - smoothstep(0.14, 0.33, covered)) * step(0.5, isSkin + isFabric + isLeather);
  if (surfaceFade > 0.0) {
    vec3 side = vRest * vRest; side *= side; side /= side.x + side.y + side.z + 1e-5;
    vec3 at = vBind * grainScale;
    vec3 height = textureGrad(surfaceMap, at.zy, gx.zy, gy.zy).rgb * side.x + textureGrad(surfaceMap, at.xz, gx.xz, gy.xz).rgb * side.y + textureGrad(surfaceMap, at.xy, gx.xy, gy.xy).rgb * side.z;
    surfaceHeight = dot(height - 0.5, grain) * surfaceFade;
    diffuseColor.rgb *= 1.0 + surfaceHeight * dot(grain, vec3(0.08, 0.24, 0.24));
  }
#else
  // A fine weave that only shows from close up.
  float weaveFade = 1.0 - smoothstep(0.0015, 0.006, fwidth(vBind.x) + fwidth(vBind.y));
  diffuseColor.rgb *= 1.0 + isFabric * weaveFade * 0.09 * sin(vBind.x * 900.0) * sin(vBind.y * 900.0);
#endif
  // Grass and mud from slides: blotches that sit low on the body first; rain turns them from green to brown.
  float low = 1.0 - smoothstep(0.35, 1.3, vBind.y);
  float blotch = traceNoise(vBind.xy * 11.0 + vBind.z * 7.0 + playerTrace.w * 31.0);
  float stain = smoothstep(1.02 - playerTrace.x * (0.3 + 0.6 * low), 1.12 - playerTrace.x * (0.3 + 0.6 * low), blotch + 0.25 * low) * (isFabric + isSkin * 0.6) * smoothstep(0.0, 0.06, playerTrace.x);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.13, 0.21, 0.07), vec3(0.17, 0.12, 0.07), playerTrace.y), stain * 0.78);
  // Soaked cloth is darker.
  diffuseColor.rgb *= 1.0 - 0.2 * playerTrace.y * isFabric;
`;
const FRAGMENT_ROUGHNESS = /* glsl */ `
  roughnessFactor = mix(roughnessFactor, 0.48, playerTrace.y * isFabric);
  roughnessFactor = mix(roughnessFactor, 0.9, isSkin);
  // Sweat makes tired skin shine.
  roughnessFactor = mix(roughnessFactor, 0.3, max(playerTrace.z, playerTrace.y * 0.6) * isSkin);
#ifdef FOOTBALLER_SURFACE
  roughnessFactor = clamp(mix(roughnessFactor, 0.5, isLeather) - surfaceHeight * dot(grain, vec3(0.08, 0.3, 0.3)), 0.2, 1.0);
#endif
`;
const FRAGMENT_NORMAL = /* glsl */ `
#ifdef FOOTBALLER_SURFACE
  // The relief fades before the colour, because light shows rings first. Derivatives must not stand in a branch.
  float relief = surfaceHeight * surfaceFade * dot(grain, vec3(0.0001, 0.0007, 0.0005));
  vec3 eyeX = dFdx(-vViewPosition), eyeY = dFdy(-vViewPosition);
  float rise = dFdx(relief), climb = dFdy(relief);
  if (surfaceFade > 0.0) normal = surfaceBump(normal, eyeX, eyeY, rise, climb);
#endif
`;
const FRAGMENT_RIM = /* glsl */ `
  float grazing = 1.0 - saturate(dot(normalize(vViewPosition), normal)), rimEdge = grazing * grazing * grazing;
  // The cold edge belongs to cloth; skin gets a soft, warm one from the light that falls on it, so nobody glows in the dark.
  float isPlain = 1.0 - step(0.5, vKitA.w);
  outgoingLight += playerRim.rgb * rimEdge * playerRim.a * (0.4 + 0.6 * saturate(normal.y + 0.6)) * (1.0 - 0.82 * isSkin) * (1.0 - step(0.1, vKitA.w) * step(vKitA.w, 0.4)) * mix(1.0, 0.55, isPlain);
  // The grass throws green light from below. Faces, hair and teeth take its strength, not its colour.
  vec3 bounce = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.02));
  float bounceStrength = dot(bounce, vec3(0.30, 0.55, 0.15));
  vec3 cleaned = mix(bounce, bounceStrength * vec3(1.05, 1.0, 0.95), 0.85) * diffuseColor.rgb;
  outgoingLight += (cleaned - reflectedLight.indirectDiffuse) * max(isSkin, isPlain);
  // Dark skin keeps its shape in the shade: more light from around, and a soft edge that it reflects instead of swallowing.
  float darkSkin = isSkin * (1.0 - smoothstep(0.06, 0.34, dot(diffuseColor.rgb, vec3(0.30, 0.55, 0.15))));
  // The darker the stadium, the more; in daylight the tone of the skin stays what it is.
  outgoingLight += cleaned * (0.28 * isSkin + mix(2.7, 0.95, smoothstep(0.15, 0.55, bounceStrength)) * darkSkin);
  outgoingLight += bounceStrength * vec3(0.130, 0.082, 0.058) * grazing * grazing * darkSkin;
  // Under floodlights jaw and cheek of the darkest skin get a cool edge; fair skin gets a cool fill, so that it stays fair instead of turning brown.
  float floodlit = 1.0 - smoothstep(0.16, 0.50, bounceStrength), fairSkin = isSkin * (1.0 - darkSkin);
  outgoingLight += vec3(0.052, 0.070, 0.108) * rimEdge * darkSkin * floodlit * (0.4 + 0.6 * saturate(normal.y + 0.6));
  outgoingLight += cleaned * vec3(0.96, 1.00, 1.10) * 2.10 * fairSkin * floodlit;
  // Light comes back out of skin a little warmer than it went in.
  outgoingLight *= mix(vec3(1.0), mix(vec3(1.03, 0.985, 0.955), vec3(1.00, 0.995, 0.985), darkSkin), isSkin);
  outgoingLight += totalDiffuse * vec3(0.22, 0.11, 0.07) * grazing * sqrt(grazing) * isSkin;
`;

/**
 * The material of one footballer. Every player has his own instance (his traces are uniforms of it), but they all compile to
 * the same program: colours, pattern, print and surface kind are vertex data. `surface` adds the close-up detail and the marks
 * on the skin (modelled figures, so never on phones); it is fixed here, because changing it would compile again mid-match.
 */
export function createFootballerMaterial(surface = false): { material: THREE.MeshStandardMaterial; traces: THREE.Vector4; expression: THREE.Vector2; bib: THREE.Vector4; marks: SkinMarks; paint: FacePaint } {
  const traces = new THREE.Vector4(0, 0, 0, 0);
  const expression = new THREE.Vector2();
  const bib = new THREE.Vector4(0, 0, 0, 0);
  const marks = newSkinMarks(), paint = newFacePaint();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, flatShading: false });
  if (surface) material.defines = { ...material.defines, FOOTBALLER_SURFACE: '' };
  material.onBeforeCompile = (shader) => {
    shader.uniforms['printAtlas'] = { value: printAtlas() };
    shader.uniforms['playerTrace'] = { value: traces };
    shader.uniforms['playerExpression'] = { value: expression };
    shader.uniforms['playerRim'] = RIM;
    shader.uniforms['playerBib'] = { value: bib };
    if (surface) {
      shader.uniforms['surfaceMap'] = { value: surfaceTexture() };
      shader.uniforms['playerTape'] = { value: marks.tape };
      shader.uniforms['playerInk'] = { value: marks.ink };
      shader.uniforms['playerScar'] = { value: marks.scar };
      shader.uniforms['facePaint'] = { value: paint };
    }
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vKitA = kitA; vKitB = kitB; vPrintUv = printUv; vBind = position; transformed.y -= dot(faceMotion, playerExpression);' + (surface ? '\n  vRest = normal;' : ''));
    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAGMENT_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + FRAGMENT_ROUGHNESS)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAGMENT_NORMAL)
      .replace('#include <opaque_fragment>', FRAGMENT_RIM + '\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => surface ? 'footballer-comic-v10' : 'footballer-cloth-v4';
  return { material, traces, expression, bib, marks, paint };
}

/** The software path keeps the same shirt pattern on the cloth with a simpler lighting shader. */
export function createCompactFootballerMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const patternFunctions = FRAGMENT_HEAD.slice(FRAGMENT_HEAD.indexOf('float kitBand'), FRAGMENT_HEAD.indexOf('float traceHash'));
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec4 kitA; attribute vec3 kitB; varying vec4 vKitA; varying vec3 vKitB;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vKitA = kitA; vKitB = kitB;');
    shader.fragmentShader = 'varying vec4 vKitA; varying vec3 vKitB;\n' + patternFunctions +
      shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' +
        'if (vKitA.z > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vKitB, kitMask(vKitA.z, vKitA.xy));');
  };
  material.customProgramCacheKey = () => 'footballer-compact-kit-v1';
  return material;
}

/** Puts a bib of this colour over the shirt, or takes it off again; below 1 the shirt still shows through. */
export function setBibColor(bib: THREE.Vector4, color: string | null, share = 1): void {
  if (!color) { bib.w = 0; return; }
  BIB.set(color);
  bib.set(BIB.r, BIB.g, BIB.b, share);
}
const BIB = new THREE.Color();
