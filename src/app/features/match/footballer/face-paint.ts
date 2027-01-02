import * as THREE from 'three';
import type { Warp } from './warp';
import { Expression, fromHead, HEAD, measuresOf, moodOf, toHead } from './face-features';
import { bendWarp, halfWidth, STRAIGHT } from './head-fit';
import type { ComicMan } from './men';

/**
 * What is painted on a head by the pixel and not by the corner: shaved hair, stubble, the lines of the years and grey strands.
 * Edges stay as clean as if cut with a knife on every level of detail. The shader reads the place of a point on the model at
 * rest, so this costs no vertex data; the twelve rows below are uniforms of the one material all footballers share.
 */
export type FacePaint = THREE.Vector4[];
const ROWS = 12;
export const newFacePaint = (): FacePaint => Array.from({ length: ROWS }, () => new THREE.Vector4());
/** Numbers in `kitA.x` that tell the shader what it paints on; shirts use this place from -1 to 1. */
export const PAINT_ON = { skin: 10, hair: 20, beard: 30 } as const;

/** Styles whose sides are clipped: the skin below the hair on top takes its colour. */
export const CLIPPED: ReadonlySet<string> = new Set(['flat-top', 'undercut', 'quiff', 'curl-fade', 'mohawk', 'low-bun']);
/** Styles between whose strands the scalp shows: under them it stays skin with a breath of hair. */
const OPEN: ReadonlySet<string> = new Set(['cornrows', 'mohawk']);
/** Locks and plaits that are seen one by one: on them grey is no edge but a breath over all of the hair, or single ones would look like metal. */
export const EVENLY_GREY: ReadonlySet<string> = new Set(['cornrows', 'dreads', 'short-locs', 'textured-crop', 'rope-twists', 'twin-braids', 'spikes', 'mohawk']);
const GREY = new THREE.Color('#a8a6a1'), WHITE = new THREE.Color('#dad8d2');
/** Brightness of a colour in linear light, 0 to 1. */
export const bright = (c: THREE.Color) => 0.3 * c.r + 0.55 * c.g + 0.15 * c.b;
export const greyOf = (hair: THREE.Color, grey: number): THREE.Color => GREY.clone().lerp(WHITE, THREE.MathUtils.clamp((grey - 0.5) * 2, 0, 1)).lerp(hair, 0.06);
const noBrighter = (c: THREE.Color, most: number): THREE.Color => { const now = bright(c); return now > most ? c.multiplyScalar(most / now) : c; };
/** How much of the skin's brightness shaved hair may keep at most. */
export const STUBBLE_MOST = 0.58, SHAVED_MOST = 0.66;

/**
 * Colour of a shaved beard on this skin: the skin itself, darker, with a little of his hair in it. Always clearly darker than the skin,
 * whatever colour he was born or bleached with: light stubble on a dark face would be a mask.
 */
export function stubbleTone(skin: THREE.Color, brow: THREE.Color, grey = 0): THREE.Color {
  const own = skin.clone().multiplyScalar(0.44);
  own.lerp(brow, bright(brow) < bright(own) ? 0.55 : 0.18);
  if (grey > 0) { const cold = bright(own) * 1.15; own.lerp(new THREE.Color(cold, cold, cold), 0.55 * THREE.MathUtils.smoothstep(grey, 0.2, 0.9)); }
  return noBrighter(own, STUBBLE_MOST * bright(skin));
}
/** Clipped and shaved hair on the head lets the skin through and is darker than it too, until the years have made it white. */
export function shavedTone(skin: THREE.Color, hair: THREE.Color, grey = 0): THREE.Color {
  const white = THREE.MathUtils.smoothstep(grey, 0.15, 0.8);
  return noBrighter(hair.clone().lerp(skin.clone().multiplyScalar(0.45), 0.40), SHAVED_MOST * bright(skin)).lerp(greyOf(hair, grey), 0.75 * white);
}

/** Colour of stubble and of the skin under a beard. */
function stubbleOf(man: ComicMan): THREE.Color {
  const skin = new THREE.Color(man.skin), hair = new THREE.Color(man.hair), beard = man.whiskers?.beard, grey = man.grey ?? 0;
  if (!beard) return stubbleTone(skin, new THREE.Color(man.beard ?? man.brow), grey);
  const own = man.beard ? new THREE.Color(man.beard) : hair.clone().multiplyScalar(0.94);
  if (grey > 0.1) own.lerp(greyOf(hair, grey), 0.55 * THREE.MathUtils.smoothstep(grey, 0.1, 0.8));
  // The goatee is nothing but this paint; the others have their own shade from planes and creases.
  return own.multiplyScalar(beard === 'goatee' ? 0.46 : 0.62);
}
/** What the lips grow out of: without it a rim of bare skin would lie round them like the edge of a sticker. */
export const aroundLips = (man: ComicMan): THREE.Color | undefined => man.whiskers?.stubble && !man.whiskers.beard ? new THREE.Color(man.skin).lerp(stubbleOf(man), man.whiskers.stubble * 0.9) : undefined;

export function setFacePaint(paint: FacePaint, man: ComicMan, mood: Expression, bald: boolean): void {
  const f = measuresOf(man.face), bend = bendWarp(man.bend ?? STRAIGHT, f), skin = new THREE.Color(man.skin), hair = new THREE.Color(man.hair), m = moodOf(man, mood);
  /** Where a place of the carved face has gone when the head is bent. */
  const bent = (x: number, y: number, z: number): [number, number, number] => { const p = fromHead([x, y, z]); (bend as Warp | null)?.(p); return toHead(p); };
  const mouth = bent(0, f.mouth.y, 0.095), chin = bent(0, f.rows[0][0], 0.08), wing = bent(f.nose.wing[0] * 1.35, f.nose.wing[1], f.nose.wing[2]), corner = bent(f.mouth.w * m.wide, f.mouth.y + m.corner * 0.8, 0.085);
  const style = bald ? null : man.style, capped = man.worn?.head === 'protective-cap', grey = man.grey ?? 0;
  const mode = !style ? 0 : style === 'buzz' || capped ? 1 : CLIPPED.has(style) ? 2 : 3;
  // Short hair lets the skin through: on light heads it is a tone between both, never black paint.
  const roots = mode === 1 || mode === 2 && !man.sides ? shavedTone(skin, hair, grey) : new THREE.Color(man.sides ?? man.hair), share = mode === 1 ? 0.80 : mode === 2 ? man.fade ?? 0.76 : style && OPEN.has(style) ? 0.42 : 0.86;
  if (mode === 3 && grey > 0.15) roots.lerp(greyOf(hair, grey), 0.75 * THREE.MathUtils.smoothstep(grey, 0.15, 0.8));
  paint[0].set(f.skullY, HEAD.skullR[1] / f.skull[1], f.skull[0], mode);
  paint[1].set(roots.r, roots.g, roots.b, share);
  // Front edge, side over the ear, nape; the sideburn ends at the last number.
  paint[2].set(mode === 1 ? 1.753 : 1.752, mode === 2 ? 1.700 : 1.702, mode === 1 ? 1.638 : 1.642, f.ear.y - 0.010);
  const beard = bald ? undefined : man.whiskers?.beard, stubble = bald ? 0 : man.whiskers?.stubble ?? 0;
  const own = stubbleOf(man), under = f.ear.y - f.ear.h * 1.05, over = f.ear.y + f.ear.h * 1.15, side = (y: number, x: number) => bent(x, y, 0)[0];
  paint[10].set(side(under, halfWidth(f, under) + 0.0060), under, over, side(over, f.skull[0] + 0.0095));
  // The first hair over a boy's lip or on his chin is only painted: a shade, no beard.
  const fluff = bald || beard ? undefined : man.whiskers?.fluff;
  paint[3].set(own.r, own.g, own.b, beard ? 0.96 : fluff ? fluff.much : stubble);
  paint[4].set(mouth[1], chin[1], f.ear.y - 0.004, beard === 'goatee' || fluff?.at === 'chin' ? 2 : fluff ? 3 : beard ? 1 : 0);
  paint[5].set(f.mouth.w, wing[1], wing[0], m.drop);
  paint[6].set(man.lines ?? 0, f.ridge.y, f.eye.at[0], f.eye.at[1]);
  const tone = greyOf(hair, grey); paint[7].set(tone.r, tone.g, tone.b, grey);
  paint[8].set(bright(hair), bright(skin), man.eyes.wide, !style ? 0 : EVENLY_GREY.has(style) ? 2 : 1);
  paint[9].set(corner[0], corner[1], man.brows.line[1][1], man.beard && !man.grey ? 0 : 1);
  // The neck, a little wider than it is: razors stop where it begins.
  paint[11].set(0.0535 * f.neck.r * (man.nape ?? 1) / HEAD.size, (HEAD.back - 0.0115) / HEAD.size, 0, 0);
}

export const FACE_PAINT_HEAD = /* glsl */ `
uniform vec4 facePaint[${ROWS}];
float paintLight(vec3 c) { return dot(c, vec3(0.30, 0.55, 0.15)); }
// A line with a soft pen: how far the point is from its middle, how thick it is there.
float penStroke(float d, float thick) { float w = fwidth(d) * 0.7 + 0.00025; return thick <= 0.0 ? 0.0 : 1.0 - smoothstep(thick - w, thick + w, abs(d)); }
vec3 paintHead(vec3 base, vec3 at) {
  vec3 h = vec3(abs(at.x) / ${HEAD.size.toFixed(2)}, ${HEAD.base.toFixed(3)} + (at.y + ${HEAD.drop.toFixed(3)} - ${HEAD.base.toFixed(3)}) / ${HEAD.size.toFixed(2)}, (at.z + ${HEAD.back.toFixed(3)}) / ${HEAD.size.toFixed(2)});
  float side = at.x < 0.0 ? -1.0 : 1.0, light = clamp(paintLight(base) / max(0.01, facePaint[8].y), 0.45, 1.18), mode = facePaint[0].w;
  vec3 c = base;
  // Shaved and clipped hair, and the scalp under modelled hair. Heights are those of the skull all hair is modelled on.
  float y = ${HEAD.skull[1].toFixed(3)} + (h.y - facePaint[0].x) * facePaint[0].y, x = h.x * ${HEAD.skullR[0].toFixed(4)} / facePaint[0].z;
  float jaw = mix(facePaint[10].x, facePaint[10].w, clamp((h.y - facePaint[10].y) / (facePaint[10].z - facePaint[10].y), 0.0, 1.0));
  float ear = h.z < 0.030 && h.y > facePaint[10].y && h.y < facePaint[10].z ? smoothstep(jaw, jaw + 0.0016, h.x) : 0.0;
  float burn = 0.0;
  if (mode > 0.5) {
    float top = facePaint[2].x + 0.0050 * smoothstep(0.026, 0.050, x) - 0.0012 * smoothstep(0.012, 0.0, x), edge = max(top - max(0.0, 0.052 - h.z) * 1.35, facePaint[2].y);
    edge = h.z < -0.030 ? mix(facePaint[2].y, facePaint[2].z, smoothstep(-0.030, -0.066, h.z)) : edge;
    float d = y - edge - (mode > 2.5 ? 0.0015 : 0.0), ahead = smoothstep(-0.006, 0.012, h.z), w = fwidth(d) * 0.7 + 0.0006;
    // In front the barber has used a knife, round the ear and at the nape the tone runs out softly.
    float cover = smoothstep(-mix(0.002, w, ahead), mix(mode > 2.5 ? 0.010 : 0.030, w, ahead), d);
    float thin = mode < 1.5 ? mix(0.55, 1.0, smoothstep(1.690, 1.748, y)) : mode < 2.5 ? smoothstep(1.672, 1.744, y) * (0.35 + 0.65 * smoothstep(1.690, 1.738, y)) : 1.0;
    // The sideburn: a strip that gets narrower and ends square, on a fade no darker than the hair it hangs from.
    float strip = 0.0125 - (facePaint[2].y - h.y) * 0.10, b = min(min(strip - h.z, h.z - 0.001), h.y - facePaint[2].w), bw = fwidth(b) * 0.7 + 0.0006;
    burn = smoothstep(-bw, bw, b) * step(h.y, facePaint[2].y + 0.02) * (mode > 1.5 && mode < 2.5 ? 0.32 : 1.0) * mix(0.30, 1.0, smoothstep(facePaint[2].w, facePaint[2].y + 0.006, h.y));
    c = mix(c, facePaint[1].rgb * light, facePaint[1].w * max(cover * thin, burn * (1.0 - cover)) * (1.0 - ear));
  }
  // Stubble, or the skin under a beard: one even tone, one clean edge from the corner of the mouth to the ear.
  if (facePaint[3].w > 0.0) {
    float kind = facePaint[4].w, mouth = facePaint[4].x, chin = facePaint[4].y, turn = atan(h.x, max(h.z + 0.010, 0.0)), t = clamp((turn - 0.44) / 1.02, 0.0, 1.0);
    float upper = mix(mouth + 0.0055, facePaint[4].z, pow(t, 1.20)) - (kind > 0.5 ? 0.0035 : 0.0), lower = mix(chin - (kind > 0.5 && kind < 1.5 ? 0.000 : 0.016), chin + 0.026, t);
    float d = upper - h.y, ring = (1.0 - length(vec2(h.x / (facePaint[5].x + 0.0125), (h.y - mouth - 0.0015) / 0.0220))) * 0.022;
    ring = min(ring, facePaint[5].y - 0.0045 + 0.0035 * smoothstep(0.004, 0.0, h.x) - h.y);
    if (kind < 0.5) d = max(d, ring);
    // Chin beard: the chin, and a small strip from it up to the lip.
    if (kind > 1.5) { float down = clamp((mouth - 0.0060 - h.y) / max(0.001, mouth - 0.0060 - chin - 0.006), 0.0, 1.0); d = max((1.0 - length(vec2(h.x / 0.0225, (h.y - chin - 0.010) / 0.0200))) * 0.020, min(mix(0.0148, 0.0215, smoothstep(0.35, 0.95, down)) - h.x, min(mouth - 0.0060 - h.y, h.y - chin - 0.004))); }
    // Down on the lip: a narrow shade that runs out before the corners of the mouth.
    if (kind > 2.5) d = min(0.0046 - abs(h.y - mouth - 0.0118 + 5.0 * h.x * h.x), min(facePaint[5].x * 0.96 - h.x, h.z - 0.040));
    // The throat behind it stays bare.
    if (kind > 1.5 && kind < 2.5) d = min(d, h.z - 0.058);
    // Below the chin only what lies under the jaw, never the throat.
    d = min(d, h.z - 0.064 + 4.0 * max(0.0, h.y - chin + 0.004));
    d = min(d, length(vec2(h.x, h.z - facePaint[11].y)) - facePaint[11].x);
    // It stops before the ear, never on it.
    d = min(d, h.z + mix(facePaint[8].w > 0.5 ? 0.014 : 0.008, -0.0045, smoothstep(facePaint[10].y - 0.002, facePaint[10].y + 0.010, h.y)));
    // Few hairs run out into the skin; a full beard has the clean edge of the razor.
    float w = fwidth(d) * 0.7 + (kind > 2.5 ? 0.0032 : kind > 1.5 ? 0.0034 : kind > 0.5 ? 0.0007 : 0.0016);
    c = mix(c, facePaint[3].rgb * light, facePaint[3].w * smoothstep(-w, w, d) * smoothstep(lower - 0.010, lower + 0.004, h.y) * (1.0 - ear) * (1.0 - burn));
  }
  // The years: two or three bold lines on the forehead, one fold at the cheek, feet of crows at the eyes. Carved, so the lower lip of each catches light.
  float years = facePaint[6].x;
  if (years > 0.10 && h.z > 0.015) {
    float line = 0.0, lip = 0.0, sx = h.x * side;
    for (int k = 0; k < 3; k++) {
      float n = float(k), here = smoothstep(0.16 + 0.22 * n, 0.40 + 0.22 * n, years), halfLong = 0.0330 - 0.0050 * n, u = (sx - 0.0020 * (n - 1.0)) / halfLong;
      float at = h.y - (facePaint[6].y + 0.0235 + 0.0098 * n + 0.0017 * (1.0 - u * u) + 0.0009 * sin(u * 4.0 + n * 2.0)), thick = 0.00135 * here * sqrt(max(0.0, 1.0 - u * u));
      line = max(line, penStroke(at, thick)); lip = max(lip, penStroke(at + 0.0024, thick * 0.8));
    }
    float from = facePaint[5].y + 0.0010, to = facePaint[9].y - 0.0085, run = (from - h.y) / (from - to), bow = facePaint[5].z + 0.0060;
    if (run > 0.0 && run < 1.0) {
      float x1 = max(facePaint[9].x * 1.15, facePaint[5].z + 0.014), at = h.x - mix(bow, x1, run) - 0.0042 * sin(3.1416 * run), thick = 0.00175 * smoothstep(0.08, 0.45, years) * pow(sin(3.1416 * (run * 0.86 + 0.10)), 0.6);
      line = max(line, penStroke(at * 0.86, thick)); lip = max(lip, penStroke(at * 0.86 - 0.0028, thick * 0.9));
    }
    float crow = smoothstep(0.35, 0.60, years);
    if (crow > 0.0) for (int k = 0; k < 3; k++) {
      float a = (float(k) - 1.0) * 0.46 + 0.10; vec2 p = vec2(h.x - facePaint[6].z - facePaint[8].z - 0.0050, h.y - facePaint[6].w - 0.0005 + (float(k) - 1.0) * -0.0026);
      vec2 q = vec2(p.x * cos(a) + p.y * sin(a), p.y * cos(a) - p.x * sin(a)); float u = q.x / 0.0105;
      if (u > 0.0 && u < 1.0) line = max(line, penStroke(q.y, 0.00105 * crow * sqrt(u * (1.0 - u) * 4.0)));
    }
    c *= mix(vec3(1.0), vec3(0.60, 0.50, 0.50), line * 0.92) + 0.16 * lip * (1.0 - line) * years;
  }
  return c;
}
// Grey is a soft gradient over height and temple and knows nothing of strands: it begins low at the sides and rises over the head, in a beard it rises from the chin.
vec3 paintGrey(vec3 base, vec3 at, float beard) {
  float grey = facePaint[7].w * (beard > 0.5 ? facePaint[9].w : 1.0);
  if (grey <= 0.0) return base;
  vec3 h = vec3(at.x / ${HEAD.size.toFixed(2)}, ${HEAD.base.toFixed(3)} + (at.y + ${HEAD.drop.toFixed(3)} - ${HEAD.base.toFixed(3)}) / ${HEAD.size.toFixed(2)}, (at.z + ${HEAD.back.toFixed(3)}) / ${HEAD.size.toFixed(2)});
  float much, tone = clamp(paintLight(base) / max(0.006, facePaint[8].x), 0.62, 1.20), begun = smoothstep(0.0, 0.22, grey);
  if (beard > 0.5) much = mix(0.30, 0.96, smoothstep(0.15, 0.95, grey)) * smoothstep(-0.048, 0.048, mix(facePaint[4].y - 0.004, facePaint[4].y + 0.150, smoothstep(0.10, 0.95, grey)) - h.y - 0.25 * abs(h.x));
  else if (facePaint[8].w > 1.5) much = 0.72 * smoothstep(0.10, 1.0, grey);
  else {
    float side = smoothstep(0.022, 0.066, abs(h.x)), level = mix(facePaint[6].w - 0.004, 1.930, pow(grey, 1.15)) - 0.050 * (1.0 - side) * (1.0 - smoothstep(0.45, 0.95, grey));
    much = mix(0.42, 0.97, smoothstep(0.12, 0.85, grey)) * smoothstep(-0.060, 0.060, level - h.y) * mix(smoothstep(1.585, 1.680, h.y), 1.0, smoothstep(0.40, 0.90, grey));
  }
  return mix(base, facePaint[7].rgb * tone, much * begun);
}
`;
