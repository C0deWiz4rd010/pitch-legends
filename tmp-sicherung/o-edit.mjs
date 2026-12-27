import { readFileSync, writeFileSync } from 'node:fs';
const files = new Map();
const edit = (file, pairs) => {
  let text = readFileSync(file, 'utf8');
  for (const [from, to] of pairs) {
    if (text.split(from).length !== 2) throw new Error(`${file}: ${text.split(from).length - 1} x ${from.slice(0, 90)}`);
    text = text.replace(from, () => to);
  }
  files.set(file, text);
};
const m = 'src/app/features/match/';
edit('src/app/core/player-style.ts', [
  ['/** Short labels of what a player wears, for the studio card. */', `/** The tape sticks to bare skin: compression shorts and long socks cover the place. */
export function showsThighTape(style: Pick<PlayerStyle, 'thighTape' | 'underShorts' | 'socks'>): boolean {
  return style.thighTape !== 'none' && !style.underShorts && style.socks !== 'over-knee';
}

/** Short labels of what a player wears, for the studio card. */`],
  [`if (style.thighTape !== 'none') add(`, `if (showsThighTape(style)) add(`],
]);
edit(m + 'footballer/skin-marks.ts', [
  [`import type { PlayerStyle } from '../../../core/player-style';`, `import { PlayerStyle, showsThighTape } from '../../../core/player-style';`],
  [`/** The tape sticks to bare skin: not under compression shorts, long socks or trousers. */
export function showsThighTape(style: PlayerStyle, trousers = false): boolean {
  return style.thighTape !== 'none' && !style.underShorts && style.socks !== 'over-knee' && !trousers;
}

`, ''],
  [`if (showsThighTape(style, cover.trousers)) {`, `if (showsThighTape(style) && !cover.trousers) {`],
]);
edit(m + 'player-body.ts', [[`if (style.thighTape === side) c.part(`, `if (style.thighTape === side && showsThighTape(style)) c.part(`]]);
edit(m + 'three-pitch.renderer.ts', [
  [`import { setFootballerRim } from './player-material';`, `import { printCellsInUse, setFootballerRim } from './player-material';`],
  [`import { PlayerMarks, breathDue, figureDetail, markPlayer, newMarks } from './player-traces';`, `import { PlayerMarks, breathDue, figurePixels, fitDetail, markPlayer, newMarks } from './player-traces';`],
  [`  contextLost: boolean;
  targetFps: number;
}`, `  contextLost: boolean;
  targetFps: number;
  /** Cells of the shirt print atlas that are taken; every footballer with a name needs one. */
  printCells: number;
}`],
  [`targetFps: this.prefs.frameCap || (this.software ? 30 : 60) };`, `targetFps: this.prefs.frameCap || (this.software ? 30 : 60), printCells: printCellsInUse() };`],
  [`  private readonly figureFeet = new THREE.Vector3();
  private readonly figureHead = new THREE.Vector3();
`, ''],
  [`      const feet = this.figureFeet.copy(model.mesh.position).project(this.camera);
      const head = this.figureHead.copy(model.mesh.position).setY(model.recipe.height).project(this.camera);
      const pixels = Math.abs(head.y - feet.y) * this.height * .5;
      const detail = figureDetail(model.detail, pixels, this.quality !== 'low' && !this.software, !!model.finishPose);
      if (detail !== model.detail) model.setDetail(detail);
`, `      // The small picture of the software path is enlarged afterwards: its figures keep the numbers they have at full size.
      const pixels = figurePixels(model.recipe.height, this.camera.position.distanceTo(this.cullSphere.center), this.camera.fov, this.height, this.software ? 1 : this.pixelRatio);
      fitDetail(model, pixels, this.quality !== 'low' && !this.software, this.time);
`],
  [`camera: this.camera, frustum: this.cullFrustum, height: this.height,
`, `camera: this.camera, frustum: this.cullFrustum, height: this.height, pixelRatio: this.pixelRatio, now: this.time,
`],
]);
edit(m + 'animation/touchline.spec.ts', [[`camera, frustum, height: 900 };`, `camera, frustum, height: 900, pixelRatio: 1, now: 0 };`]]);
edit(m + 'player-material.ts', [
  [`import { CrestDesign, KitDesign, KitPattern } from '../../models/visual.model';`, `import { CrestDesign, KitDesign, KitPattern } from '../../models/visual.model';
import { newSkinMarks, SkinMarks } from './footballer/skin-marks';
import { surfaceTexture } from './footballer/surface-texture';`],
  [`the shader treats cloth and skin differently. */
export const enum Surface { Other = 0, Fabric = 1, Skin = 2 }`, `the shader treats cloth, skin and leather differently. */
export const enum Surface { Other = 0, Fabric = 1, Skin = 2, Leather = 3 }`],
  [`  uv: [number, number, number, number];
  release(): void;
}

/** Draws name and number into a free cell of the atlas. Returns null without a canvas (tests) or when every cell is taken. */
export interface ShirtCrest { design: CrestDesign; shortName: string }

`, `  uv: [number, number, number, number];
  /** Gives the cell back; a second call does nothing, because somebody else may own it by then. */
  release(): void;
}

export interface ShirtCrest { design: CrestDesign; shortName: string }

export const printCellsInUse = (): number => printSlots.reduce((sum, taken) => sum + +taken, 0);

let printWarned = false;

/** Draws name and number into a free cell of the atlas. Returns null without a canvas (tests) or when every cell is taken. */
`],
  [`  if (!ctx || !printCanvas || slot < 0) return null;
  printSlots[slot] = true;
`, `  if (!ctx || !printCanvas || slot < 0) {
    // A shirt without name and number is easy to miss, so the first one is reported.
    if (!printWarned) console.warn(\`No cell for the print of a shirt: \${printCellsInUse()} of \${printSlots.length} in use\${ctx ? '' : ', no 2D canvas'}.\`);
    printWarned = true;
    return null;
  }
  printSlots[slot] = true;
  let held = true;
`],
  [`    release: () => { printSlots[slot] = false; },`, `    release: () => { if (held) printSlots[slot] = held = false; },`],
  [`varying vec4 vPrintUv; varying vec3 vBind;
\`;
const FRAGMENT_HEAD`, `varying vec4 vPrintUv; varying vec3 vBind;
#ifdef FOOTBALLER_SURFACE
varying vec3 vRest;
#endif
\`;
const FRAGMENT_HEAD`],
  [`mix(traceHash(i + vec2(0.0, 1.0)), traceHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
\`;`, `mix(traceHash(i + vec2(0.0, 1.0)), traceHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
#ifdef FOOTBALLER_SURFACE
varying vec3 vRest;
uniform sampler2D surfaceMap; uniform vec4 playerTape; uniform vec4 playerInk; uniform vec4 playerScar;
// Tilts a normal by a height in metres that is only known as a value of the picture.
vec3 surfaceBump(vec3 eye, vec3 normal, float height) {
  vec3 dx = dFdx(eye), dy = dFdy(eye), r1 = cross(dy, normal), r2 = cross(normal, dx);
  float det = dot(dx, r1);
  return normalize(abs(det) * normal - sign(det) * (dFdx(height) * r1 + dFdy(height) * r2));
}
// Tattoo on the forearm: 1 to 4 are cells of the surface texture, 5 is a bracelet. The arm hangs as it does in the model.
float forearmInk(vec3 p) {
  float across = p.x * playerInk.y - (0.248 + (1.178 - p.y) * 0.151);
  float around = atan(p.z + 0.002, across), up = p.y - playerInk.z;
  if (playerInk.x > 4.5) {
    float zigzag = abs(fract(abs(around) * 2.546) - 0.5) - 0.25;
    return max(kitBand(up - zigzag * 0.03, 0.0016), max(kitBand(abs(up) - 0.0135, 0.0017), kitBand(abs(up) - 0.0185, 0.0008)));
  }
  vec2 cell = vec2((around - 0.2) * 0.042 / 0.058, up / 0.116) + 0.5;
  vec2 inside = step(vec2(0.0), cell) * step(cell, vec2(1.0));
  return texture2D(surfaceMap, vec2(clamp(cell.x, 0.0, 1.0) + playerInk.x - 1.0, clamp(cell.y, 0.0, 1.0)) * vec2(0.25, 0.5)).a * inside.x * inside.y;
}
#endif
\`;`],
  [`isSkin = step(1.5, vKitA.w);
`, `isSkin = step(1.5, vKitA.w) * step(vKitA.w, 2.5);
#ifdef FOOTBALLER_SURFACE
  float isLeather = step(2.5, vKitA.w);
  if (playerInk.x > 0.5) {
    float ink = forearmInk(vBind) * isSkin * step(0.19, vBind.x * playerInk.y) * step(1.005, vBind.y) * step(vBind.y, 1.17);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.15, 0.2, 0.25) + vec3(0.003, 0.005, 0.008), ink * playerInk.w);
  }
  if (playerScar.w > 0.0) {
    // A healed cut: a thin, pale line that runs out at both ends.
    vec2 at = vBind.xy - playerScar.xy; float c = cos(playerScar.z), s = sin(playerScar.z);
    at = vec2(at.x * c + at.y * s, at.y * c - at.x * s);
    float run = at.x / playerScar.w, cut = kitBand(at.y + at.x * at.x * 6.0, 0.0011 * max(0.0, 1.0 - run * run)) * step(abs(run), 1.0) * step(0.0, vBind.z) * isSkin;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.32, 1.18, 1.14) + vec3(0.05, 0.028, 0.026), cut * 0.85);
  }
  if (playerTape.w != 0.0) {
    // One strip down the front of the thigh that forks above the knee.
    vec2 at = vec2(vBind.x * playerTape.w - 0.112, vBind.y - 0.575);
    float fork = max(0.0, -at.y) * 0.42;
    float strip = max(kitBand(at.x - at.y * 0.12, 0.0165) * step(0.0, at.y), max(kitBand(at.x - fork - 0.0075, 0.009), kitBand(at.x + fork + 0.0075, 0.009)) * step(at.y, 0.0));
    float tape = strip * smoothstep(-0.066, -0.064, at.y) * step(at.y, 0.2) * step(0.0, vBind.z) * step(-0.08, at.x) * isSkin;
    diffuseColor.rgb = mix(diffuseColor.rgb, playerTape.rgb * 0.94, tape);
    isSkin *= 1.0 - tape; isFabric = max(isFabric, tape);
  }
#endif
`],
  [`  diffuseColor.rgb *= 1.0 + isFabric * weaveFade * 0.09 * sin(vBind.x * 900.0) * sin(vBind.y * 900.0);
`, `#ifdef FOOTBALLER_SURFACE
  // Pores, knit and leather grain, laid on from three sides of the model at rest. Gone at the distance of the match camera.
  vec3 grain = vec3(isSkin, isFabric, isLeather);
  float surfaceHeight = 0.0;
  if (weaveFade > 0.0) {
    vec3 side = vRest * vRest; side *= side; side /= side.x + side.y + side.z + 1e-5;
    vec3 at = vBind * dot(grain, vec3(9.0, 12.0, 9.0));
    vec3 height = texture2D(surfaceMap, at.zy).rgb * side.x + texture2D(surfaceMap, at.xz).rgb * side.y + texture2D(surfaceMap, at.xy).rgb * side.z;
    surfaceHeight = dot(height - 0.5, grain) * weaveFade;
    diffuseColor.rgb *= 1.0 + surfaceHeight * dot(grain, vec3(0.16, 0.34, 0.4));
  }
#else
  diffuseColor.rgb *= 1.0 + isFabric * weaveFade * 0.09 * sin(vBind.x * 900.0) * sin(vBind.y * 900.0);
#endif
`],
  [`max(playerTrace.z, playerTrace.y * 0.6) * isSkin);
\`;`, `max(playerTrace.z, playerTrace.y * 0.6) * isSkin);
#ifdef FOOTBALLER_SURFACE
  roughnessFactor = clamp(mix(roughnessFactor, 0.5, isLeather) - surfaceHeight * 0.3, 0.2, 1.0);
#endif
\`;
const FRAGMENT_NORMAL = /* glsl */ \`
#ifdef FOOTBALLER_SURFACE
  if (weaveFade > 0.0) normal = surfaceBump(-vViewPosition, normal, surfaceHeight * dot(grain, vec3(0.0005, 0.0011, 0.0011)));
#endif
\`;`],
  [`  float rimEdge = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
  outgoingLight += playerRim.rgb * rimEdge * playerRim.a * (0.4 + 0.6 * saturate(normal.y + 0.6));
`, `  float grazing = 1.0 - saturate(dot(normalize(vViewPosition), normal)), rimEdge = grazing * grazing * grazing;
  // The cold edge belongs to cloth; skin gets a soft, warm one from the light that falls on it, so nobody glows in the dark.
  outgoingLight += playerRim.rgb * rimEdge * playerRim.a * (0.4 + 0.6 * saturate(normal.y + 0.6)) * (1.0 - 0.65 * isSkin);
  outgoingLight += totalDiffuse * vec3(0.62, 0.2, 0.1) * grazing * sqrt(grazing) * isSkin;
`],
  [` * the same program: colours, pattern, print and surface kind are vertex data.
 */
export function createFootballerMaterial(): { material: THREE.MeshStandardMaterial; traces: THREE.Vector4; expression: THREE.Vector2; bib: THREE.Vector4 } {`, ` * the same program: colours, pattern, print and surface kind are vertex data. \`surface\` adds the close-up detail and the marks
 * on the skin (modelled figures, so never on phones); it is fixed here, because changing it would compile again mid-match.
 */
export function createFootballerMaterial(surface = false): { material: THREE.MeshStandardMaterial; traces: THREE.Vector4; expression: THREE.Vector2; bib: THREE.Vector4; marks: SkinMarks } {`],
  [`  const bib = new THREE.Vector4(0, 0, 0, 0);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, flatShading: false });
`, `  const bib = new THREE.Vector4(0, 0, 0, 0);
  const marks = newSkinMarks();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, flatShading: false });
  if (surface) material.defines = { ...material.defines, FOOTBALLER_SURFACE: '' };
`],
  [`    shader.uniforms['playerBib'] = { value: bib };
`, `    shader.uniforms['playerBib'] = { value: bib };
    if (surface) {
      shader.uniforms['surfaceMap'] = { value: surfaceTexture() };
      shader.uniforms['playerTape'] = { value: marks.tape };
      shader.uniforms['playerInk'] = { value: marks.ink };
      shader.uniforms['playerScar'] = { value: marks.scar };
    }
`],
  [`transformed.y -= dot(faceMotion, playerExpression);');`, `transformed.y -= dot(faceMotion, playerExpression);' + (surface ? '\\n  vRest = normal;' : ''));`],
  [`      .replace('#include <opaque_fragment>',`, `      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\\n' + FRAGMENT_NORMAL)
      .replace('#include <opaque_fragment>',`],
  [`material.customProgramCacheKey = () => 'footballer-cloth-v3';
  return { material, traces, expression, bib };`, `material.customProgramCacheKey = () => surface ? 'footballer-surface-v4' : 'footballer-cloth-v4';
  return { material, traces, expression, bib, marks };`],
]);
edit(m + 'footballer/modelled-footballer.ts', [
  [`import { HELPER_BONES, HelperBones, poseHelperBones } from './helper-bones';`, `import { HELPER_BONES, HelperBones, poseHelperBones } from './helper-bones';
import { setSkinMarks } from './skin-marks';`],
  [`    if (kind === Slot.Shirt) { data[i * 4]`, `    else if (kind === Slot.Boot || kind === Slot.Glove || kind === Slot.Accent) surface = Surface.Leather;
    if (kind === Slot.Shirt) { data[i * 4]`],
  [`(i) => level.slot[i] === Slot.Shirt && Math.abs(level.position[i * 3]) < 0.16));`, `(i) => level.slot[i] === Slot.Shirt));`],
  [`  const own = createFootballerMaterial();
`, `  const own = createFootballerMaterial(true);
`],
  [`  let mouth = 0, shown = options.detail ?? 'near';
`, `  let mouth = 0, shown = options.detail ?? 'near';
  const cover = { armsCovered: sleeveColor(recipe, kit, goalkeeper) !== null, trousers: !!options.trousers };
  setSkinMarks(own.marks, recipe, cover, shown);
`],
  [`mesh.geometry = build(shown); },`, `mesh.geometry = build(shown); setSkinMarks(own.marks, recipe, cover, shown); },`],
]);
edit('tools/scene-capture.mjs', [
  [`// FIGURES=classic photographs the players built in code instead of the modelled ones.
`, `// FIGURES=classic photographs the players built in code instead of the modelled ones.
// DEVICE_SCALE=2 draws for a screen with that many device pixels per CSS pixel (the match caps it at 1.75).
`],
  [`const L = 105, mid = 34;
`, `const deviceScaleFactor = Number(process.env['DEVICE_SCALE'] ?? 1);
const L = 105, mid = 34;
`],
  [`browser.newPage({ viewport: { width: 1600, height: 900 } });`, `browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor });`],
]);
for (const [file, text] of files) writeFileSync(file, text);
console.log([...files.keys()].join('\n'));
