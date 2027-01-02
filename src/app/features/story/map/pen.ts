import { BLUE, CREAM, GREEN, GREEN2, INK, OCHRE, RED, RED2, SHADES, SLATE2, Shade, dye, seasonNow } from './ink';

/**
 * The pen of the wall map, a port of the chosen design. Two plates: colour (C) and key ink (K), so that a near house wipes the lines of a far one
 * and the print can slip a little; a third (B) for the blue lines of the water. One sheet is drawn at a time, so the plates are shared.
 */
export type Plate = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
export type P = [number, number];

export let C: Plate, K: Plate, B: Plate;
export function usePlates(color: Plate, key: Plate, blue: Plate): void { C = color; K = key; B = blue; }

let state = 1;
export function seed(value: number): void { state = value | 0; }
export function rnd(): number { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const R = (a: number, b: number): number => a + rnd() * (b - a);
export const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)];
export const chance = (p: number): boolean => rnd() < p;

export const TAU = Math.PI * 2;
export const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const dist = (a: P, b: P): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const area2 = (p: readonly P[]): number => p.reduce((sum, a, i) => { const b = p[(i + 1) % p.length]; return sum + a[0] * b[1] - b[0] * a[1]; }, 0);
export const up = (p: P, z: number): P => [p[0], p[1] - z];
export const range = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));

export function path(c: Plate, pts: readonly P[], close = true): void { c.beginPath(); for (let i = 0; i < pts.length; i++) { if (i) c.lineTo(pts[i][0], pts[i][1]); else c.moveTo(pts[i][0], pts[i][1]); } if (close) c.closePath(); }
const jig = (pts: readonly P[], a: number): P[] => pts.map((p) => [p[0] + R(-a, a), p[1] + R(-a, a)]);

/** Catmull-Rom through the points. */
export function curve(pts: readonly P[], n = 10): P[] {
  const out: P[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) { const t = k / n, f = (a: 0 | 1): number => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t); out.push([f(0), f(1)]); }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function line(pts: readonly P[], w = 1.5, color: string = INK, c: Plate = K): void { path(c, pts, false); c.lineWidth = w; c.strokeStyle = dye(color); c.lineJoin = c.lineCap = 'round'; c.stroke(); }
export function wipe(pts: readonly P[]): void { K.globalCompositeOperation = 'destination-out'; path(K, pts); K.fill(); K.globalCompositeOperation = 'source-over'; }
/** Takes the key ink away along a line: a road through what was drawn before. */
export function wipeLine(pts: readonly P[], w: number, c: Plate = K): void { c.globalCompositeOperation = 'destination-out'; path(c, pts, false); c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke(); c.globalCompositeOperation = 'source-over'; }
export function tint(pts: readonly P[], color: string): void { path(C, pts); C.fillStyle = dye(color); C.fill(); }
export function black(pts: readonly P[], alpha = 1): void { path(K, pts); K.fillStyle = INK; K.globalAlpha = alpha; K.fill(); K.globalAlpha = 1; }
export function dot(p: P, r: number, color: string = INK): void { const c = color === INK ? K : C; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fillStyle = dye(color); c.fill(); }

/** Parallel strokes inside a shape, never quite even. */
export function hatch(pts: readonly P[], angle = 0.9, gap = 3.4, w = 0.8, color: string = INK, c: Plate = K): void {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.hypot(x1 - x0, y1 - y0) / 2 + 2, dx = Math.cos(angle), dy = Math.sin(angle);
  c.save(); path(c, pts); c.clip(); c.beginPath();
  for (let o = -r; o < r; o += gap * R(0.85, 1.15)) { const ox = cx - dy * o, oy = cy + dx * o, a = -r * R(0.9, 1); c.moveTo(ox + dx * a, oy + dy * a); c.lineTo(ox + dx * r, oy + dy * r); }
  c.lineWidth = w; c.strokeStyle = dye(color); c.stroke(); c.restore();
}

export interface FaceLook { h?: number; gap?: number; hw?: number; w?: number; still?: boolean }
/** One face: colour on its plate, outline on the other. */
export function face(pts: readonly P[], color: string | null, o: FaceLook = {}): void {
  wipe(pts);
  if (color) tint(pts, color);
  if (o.h) hatch(pts, o.h, o.gap ?? 3.4, o.hw ?? 0.8);
  if (o.w !== 0) { path(K, o.still ? pts : jig(pts, 0.35)); K.lineWidth = o.w ?? 1.35; K.strokeStyle = INK; K.lineJoin = 'round'; K.stroke(); }
}

/** Something on a wall from a to b: s along it, t up. */
export function onWall(a: P, b: P, z0: number, s0: number, s1: number, t0: number, t1: number): P[] { const p = (s: number, t: number): P => up(mix(a, b, s), z0 + t); return [p(s0, t0), p(s1, t0), p(s1, t1), p(s0, t1)]; }

export interface WallLook { every?: number; floor?: number; w?: number; h?: number; light?: number; windows?: boolean; wide?: number }
export function windows(a: P, b: P, z0: number, h: number, o: WallLook = {}): void {
  const long = dist(a, b), n = Math.floor((long - 4) / (o.every ?? 8.5)), floors = Math.max(1, Math.floor((h - 3) / (o.floor ?? 11)));
  if (n < 1) return;
  const lit: P[][] = [], half = Math.min((0.5 * (o.wide ?? 3.1)) / long, 0.4 / n), tall = o.h ?? Math.min(5.6, (h / floors) * 0.55);
  K.beginPath();
  for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n, t = (f + 0.3) * (h / floors), q = onWall(a, b, z0, s - half, s + half, t, t + tall);
    if (o.light && chance(o.light)) lit.push(q);
    else { K.moveTo(q[0][0], q[0][1]); K.lineTo(q[1][0], q[1][1]); K.lineTo(q[2][0], q[2][1]); K.lineTo(q[3][0], q[3][1]); K.closePath(); }
  }
  K.fillStyle = INK; K.globalAlpha = 0.82; K.fill(); K.globalAlpha = 1;
  for (const q of lit) { tint(q, OCHRE); line([...q, q[0]], 0.7); }
}

export const toneOf = (shade: Shade, a: P, b: P): string => { const nx = (b[1] - a[1]) / (dist(a, b) || 1); return SHADES[shade][nx < -0.35 ? 0 : nx > 0.35 ? 2 : 1]; };
/** Snow lies on whatever looks at the sky. */
const roofTone = (shade: Shade, side: 0 | 1 | 2): string => SHADES[seasonNow() === 'winter' && side < 2 ? 'snow' : shade][side];

/** Walls of a footprint (clockwise on the sheet) that look at the reader. */
export function walls(fp: readonly P[], z0: number, h: number, shade: Shade, o: WallLook = {}): void {
  const seen: [P, P][] = [];
  for (let i = 0; i < fp.length; i++) { const a = fp[i], b = fp[(i + 1) % fp.length]; if (b[0] < a[0] - 0.01) seen.push([a, b]); }
  seen.sort((p, q) => p[0][1] + p[1][1] - (q[0][1] + q[1][1]));
  for (const [a, b] of seen) { const dark = (b[1] - a[1]) / (dist(a, b) || 1) > 0.35; face([up(a, z0), up(b, z0), up(b, z0 + h), up(a, z0 + h)], toneOf(shade, a, b), { h: dark ? 1.25 : 0, gap: 3, w: o.w }); if (o.windows !== false) windows(a, b, z0, h, { ...o, w: undefined }); }
}

export interface PrismLook extends WallLook { z?: number; top?: string; roof?: Shade; rim?: number }
export function prism(fp: readonly P[], h: number, shade: Shade, o: PrismLook = {}): void {
  const z = o.z ?? 0;
  walls(fp, z, h, shade, o);
  face(fp.map((p) => up(p, z + h)), o.top ?? roofTone(o.roof ?? shade, 0), { w: o.w });
  if (o.rim) { const m = fp.reduce<P>((s, p) => [s[0] + p[0] / fp.length, s[1] + p[1] / fp.length], [0, 0]); line([...fp, fp[0]].map((p) => up(mix(m, p, 1 - o.rim!), z + h)), 0.9); }
}

export interface GableLook extends WallLook { z?: number; hip?: number; calm?: boolean; gap?: number; chimney?: number }
/** Box with a ridge roof. fp: four corners clockwise, the ridge runs along 0 to 1. */
export function gable(fp: readonly P[], h: number, r: number, wall: Shade, roof: Shade, o: GableLook = {}): [P, P] {
  const z = o.z ?? 0, [p0, p1, p2, p3] = fp, top = h + z, hip = o.hip ?? 0, a = mix(p0, p3, 0.5), b = mix(p1, p2, 0.5), r0 = up(mix(a, b, hip), top + r), r1 = up(mix(b, a, hip), top + r), e = fp.map((p) => up(p, top));
  walls(fp, z, h, wall, o);
  const faces = [
    { pts: [e[0], e[1], r1, r0], a: p0, b: p1, roof: true }, { pts: [e[2], e[3], r0, r1], a: p2, b: p3, roof: true }, { pts: [e[1], e[2], r1], a: p1, b: p2, roof: hip > 0 }, { pts: [e[3], e[0], r0], a: p3, b: p0, roof: hip > 0 },
  ].filter((f) => area2(f.pts) > 0.5).sort((u, v) => u.a[1] + u.b[1] - (v.a[1] + v.b[1]));
  for (const f of faces) {
    const nx = (f.b[1] - f.a[1]) / (dist(f.a, f.b) || 1), last = f.pts[f.pts.length - 1], dir = Math.atan2(last[1] - f.pts[0][1], last[0] - f.pts[0][0]), side = nx < -0.3 ? 0 : nx > 0.3 ? 2 : f.b[0] < f.a[0] ? 1 : 0;
    face(f.pts, f.roof ? roofTone(roof, side) : SHADES[wall][side], { h: f.roof ? (nx > 0.25 || (f.b[0] < f.a[0] && nx > -0.25 && !o.calm) ? dir : 0) : nx > 0.35 ? 1.25 : 0, gap: o.gap ?? 3.3, hw: 0.7, w: o.w });
    if (!f.roof && r > 9) dot(mix(mix(f.pts[0], f.pts[1], 0.5), f.pts[2], 0.35), 1.5);
  }
  if (o.chimney) { const at = mix(r0, r1, o.chimney), s = 2.6; face([[at[0] - s, at[1] + 3], [at[0] + s, at[1] + 3], [at[0] + s, at[1] - 7], [at[0] - s, at[1] - 7]], RED2, { w: 1.1 }); }
  return [r0, r1];
}

/** Gable that climbs in steps in front of the roof, as along old quays. */
export function stepped(a: P, b: P, h: number, r: number, shade: Shade): void {
  const p = (s: number, z: number): P => up(mix(a, b, s), z), n = 3, pts = [p(0, 0), p(1, 0), p(1, h)], deep = (0.5 / n) * 0.9;
  for (let i = 0; i < n; i++) { const s = 1 - i * deep, z = h + ((i + 0.55) * r) / n; pts.push(p(s, z), p(s - deep, z)); }
  for (let i = n - 1; i >= 0; i--) { const s = (i + 1) * deep, z = h + ((i + 0.55) * r) / n; pts.push(p(s, z), p(s - deep, z)); }
  face(pts, toneOf(shade, a, b));
  windows(a, b, 0, h, { every: 7.5 });
}

export const rect = (x: number, y: number, w: number, h: number, a = 0): P[] => { const c = Math.cos(a), s = Math.sin(a); return ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as P[]).map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); };
export const box = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const ring = (x: number, y: number, r: number, k = 0.55, n = 28): P[] => range(n, (i) => [x + r * Math.cos((i / n) * TAU), y + r * k * Math.sin((i / n) * TAU)]);
const half = (x: number, y: number, r: number, k: number, n = 14): P[] => range(n + 1, (i) => [x + r * Math.cos((i / n) * Math.PI), y + r * k * Math.sin((i / n) * Math.PI)]);

export interface DrumLook { k?: number; z?: number; r2?: number; roof?: Shade; top?: string; w?: number }
export function drum(x: number, y: number, r: number, h: number, shade: Shade, o: DrumLook = {}): void {
  const k = o.k ?? 0.5, z = o.z ?? 0, r2 = o.r2 ?? r, low = half(x, y - z, r, k), high = half(x, y - z - h, r2, k);
  face([...low, ...high.slice().reverse()], SHADES[shade][0], { w: o.w });
  const side = [...low.slice(0, 6), ...high.slice(0, 6).reverse()];
  tint(side, SHADES[shade][2]); hatch(side, 1.5708, 2.6, 0.7);
  face(ring(x, y - z - h, r2, k), o.top ?? roofTone(o.roof ?? shade, 0), { w: o.w });
}
export function cone(x: number, y: number, r: number, h: number, shade: Shade, o: { k?: number; z?: number } = {}): void {
  const low = half(x, y - (o.z ?? 0), r, o.k ?? 0.5), tip: P = [x, y - (o.z ?? 0) - h], s = [...low.slice(0, 7), tip];
  face([...low, tip], roofTone(shade, 0)); tint(s, SHADES[shade][2]); hatch(s, 1.3, 2.6, 0.7);
}
/** Half a ball on top of something. */
export function dome(x: number, y: number, r: number, h: number, shade: Shade): void {
  const d: P[] = [...range<P>(15, (i) => [x + r * Math.cos(Math.PI + (i / 14) * Math.PI), y + h * Math.sin(Math.PI + (i / 14) * Math.PI)]), ...range<P>(9, (i) => [x + r * Math.cos((i / 8) * Math.PI), y + r * 0.4 * Math.sin((i / 8) * Math.PI)])];
  face(d, roofTone(shade, 0), { w: 1.5 }); hatch([[x + r * 0.2, y + r * 0.38], [x + r, y], [x + r * 0.7, y - h * 0.72], [x + r * 0.2, y - h * 0.97]], 1.3, 2.6, 0.7);
}

/** Crown with lumps, strokes in its shade. */
export function crown(x: number, y: number, r: number, light: string = GREEN, dark: string = GREEN2, k = 0.92): void {
  const n = Math.max(6, Math.round(r * 0.9)), a0 = R(0, 6), pts: P[] = [];
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU, b = a0 + ((i + 0.5) / n) * TAU, q = R(0.94, 1.06); pts.push([x + Math.cos(a) * r * 0.88 * q, y + Math.sin(a) * r * 0.88 * k * q], [x + Math.cos(b) * r * 1.07, y + Math.sin(b) * r * 1.07 * k]); }
  const round = curve([...pts, pts[0], pts[1]], 3).slice(0, -3);
  face(round, light, { w: 1.2 });
  C.save(); path(C, round); C.clip(); C.fillStyle = dye(dark); C.beginPath(); C.ellipse(x + r * 0.55, y + r * 0.5, r * 0.95, r * 0.9, 0.4, 0, 7); C.fill(); C.restore();
  K.beginPath(); for (let i = 0; i < r * 0.55; i++) { const a = R(-0.5, 1.9), q = R(0.25, 0.8) * r, px = x + Math.cos(a) * q, py = y + Math.sin(a) * q * k; K.moveTo(px - 1.6, py - 1); K.quadraticCurveTo(px, py + 1.5, px + 1.6, py - 1); } K.lineWidth = 0.75; K.strokeStyle = INK; K.stroke();
}

const LEAVES: Record<'spring' | 'summer' | 'autumn', readonly [number, string, string][]> = {
  spring: [[0.16, '#f2c6b6', '#d98f80'], [0.24, '#f7ead0', '#dfc19b'], [0.6, '#b7c97c', GREEN2], [1, GREEN, '#668a53']],
  summer: [[0.45, '#a9bc70', '#5f8550'], [1, '#95ad5c', '#557c4a']],
  autumn: [[0.3, '#cf7a3e', '#a04d2c'], [0.58, '#e0b152', '#b98534'], [0.78, '#c05a3a', '#8f3d2a'], [1, '#a9bc70', '#77804a']],
};
/** A tree of the season; in winter only its bones. */
export function tree(x: number, y: number, r = 8): void {
  const now = seasonNow(), t = rnd();
  if (now === 'winter') return bare(x, y, r);
  const [, light, dark] = LEAVES[now].find(([share]) => t < share) ?? LEAVES[now][0];
  line([[x, y], [x, y - r]], 2);
  // Autumn greens stay as they are mixed, the plate turns the rest.
  crown(x, y - r * 1.35, r, light, dark);
}
function bare(x: number, y: number, r: number): void {
  const grow = (a: P, dir: number, l: number, n: number): void => { const b: P = [a[0] + Math.cos(dir) * l, a[1] + Math.sin(dir) * l]; line([a, b], 0.5 + n * 0.45); if (n) { grow(b, dir - R(0.35, 0.65), l * 0.72, n - 1); grow(b, dir + R(0.35, 0.65), l * 0.72, n - 1); } };
  grow([x, y], -Math.PI / 2, r * 0.95, 3);
}
export function poplar(x: number, y: number, h = 30): void {
  if (seasonNow() === 'winter') { line([[x, y], [x, y - h]], 1.5); for (let i = 1; i < 6; i++) { const z = h * (0.2 + i * 0.13); line([[x - h * 0.11, y - z - 5], [x, y - z], [x + h * 0.11, y - z - 5]], 0.8); } return; }
  const p = curve([[x, y - 3], [x - h * 0.16, y - h * 0.4], [x, y - h], [x + h * 0.16, y - h * 0.4], [x, y - 3]], 5);
  line([[x, y], [x, y - 4]], 1.8); face(p, GREEN, { w: 1.1 }); C.save(); path(C, p); C.clip(); C.fillStyle = dye(GREEN2); C.fillRect(x, y - h, h, h); C.restore(); hatch([[x + 1, y - h * 0.9], [x + h * 0.15, y - h * 0.4], [x + 1, y - 4]], 1.2, 2.4, 0.6);
}
export function fir(x: number, y: number, h = 26): void {
  const snow = seasonNow() === 'winter';
  line([[x, y], [x, y - 4]], 2);
  for (let i = 0; i < 3; i++) { const z = 3 + i * h * 0.25, w = h * (0.27 - i * 0.06), tip: P = [x, y - z - h * 0.46], q: P[] = [[x, y - z], [x + w, y - z], tip]; wipe([[x - w, y - z], [x + w, y - z], tip]); path(C, [[x - w, y - z], [x + w, y - z], tip]); C.fillStyle = snow ? '#eef2ec' : '#7c9c63'; C.fill(); path(C, q); C.fillStyle = snow ? '#7f9c92' : '#4f7250'; C.fill(); line([[x - w, y - z], [x + w, y - z], tip, [x - w, y - z]], 1.1); hatch(q, 1.2, 2.3, 0.6); }
}

export function smoke(x: number, y: number, s = 1, f = 1): void {
  let px = x, py = y;
  for (let i = 0; i < 6; i++) { const r = (4 + i * 2.6) * s; px -= f * r * 1.05; py -= r * 0.62; const c = ring(px, py, r, 0.8, 12).map<P>((q) => [q[0] + R(-1, 1), q[1] + R(-1, 1)]), puff = curve([...c, c[0]], 2).slice(0, -1); face(puff, '#f4ebd6', { w: 1 }); hatch(puff.filter((q) => q[1] > py - r * 0.1), 0.2, 2.6, 0.5); }
}
export function flag(x: number, y: number, h: number, color: string): void { line([[x, y], [x, y - h]], 1.1); const f = curve([[x, y - h], [x + h * 0.35, y - h * 1.06], [x + h * 0.7, y - h * 0.94], [x + h * 0.7, y - h * 0.58], [x + h * 0.35, y - h * 0.7], [x, y - h * 0.62]], 2); wipe(f); path(C, f); C.fillStyle = color; C.fill(); line([...f, f[0]], 0.9); }
export function ripple(x: number, y: number, w: number): void { for (let i = 0; i < 3; i++) line(curve([[x - w / 2 + i * 6, y + i * 3.6], [x - w / 5, y + 1.6 + i * 3.6], [x + w / 6, y - 0.8 + i * 3.6], [x + w / 2 - i * 9, y + 1 + i * 3.6]], 5), 0.9, BLUE); }
/** Little men; a shirt is a dot of colour. */
export function man(x: number, y: number, color: string = RED, run = 0): void { face([[x - 1.9, y - 3.2], [x + 1.9, y - 3.2], [x + 1.6, y - 7], [x - 1.6, y - 7]], color, { w: 0.8 }); dot([x, y - 8.6], 1.5); line([[x - 0.8, y - 3], [x - 1.4 - run, y]], 1); line([[x + 0.8, y - 3], [x + 1.2 + run, y]], 1); }
export const CARGO: readonly (readonly [string, string])[] = [[RED, RED2], ['#7fa39f', SLATE2], [OCHRE, '#b98534'], [GREEN, GREEN2], [CREAM, '#d9c292'], ['#c87450', '#a05539']];
