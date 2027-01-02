import { textWidth } from '../../../core/schoolworld/map/glyphs';
import type { Season } from '../../../core/schoolworld/map/sheet';
import { PrintMode, WALL_FRAME, WALL_H, WALL_W, WallHouse, WallMap, WallName, WallPatch, WallRoad, WallShore } from '../../../core/schoolworld/map/wall';
import { BLUE, CREAM, GREEN2, INK, LAND, OCHRE, OCHRE2, PAPER, RED, RED2, SEA, SHADES, SLATE, STONE, STREET, dye, useSeason } from './ink';
import { B, C, K, P, Plate, R, TAU, black, curve, dist, face, gable, hatch, line, mix, path, range, rect, ring, rnd, seed, stepped, tint, up, usePlates, wipeLine } from './pen';
import { SIGNS } from './signs';
import { MARK_SIGNS } from './signs-marks';
import { pitch } from './signs-places';

export type Lang = 'de' | 'en';
export interface PrintOrder {
  map: WallMap;
  season: Season;
  mode: PrintMode;
  /** Pixels for one unit of the sheet (3000 x 2000). */
  scale: number;
  lang: Lang;
  /** What is written on the free spots of the margin, in the order of `map.margins`. */
  remarks: readonly (string | null)[];
}
type Canvas = OffscreenCanvas | HTMLCanvasElement;
export type MakePlate = (wide: number, high: number) => Plate;

const SIGN = "'Choreo PL', 'Bahnschrift', 'Roboto Condensed', sans-serif", READ = "'Kabine PL', 'Segoe UI', sans-serif", W = WALL_W, H = WALL_H;
const SEAS = { ink: '#10363f', ground: SEA } as const;
/** What the halo of a name is made of: the paper under it, in the colours of the season. */
export const nameInk = (name: Pick<WallName, 'look' | 'on'>): { ink: string; halo: string } => ({ ink: name.look === 'water' ? SEAS.ink : INK, halo: name.on === 'water' ? SEAS.ground : '#f4e8cc' });

const pts = (list: readonly { x: number; y: number }[]): P[] => list.map((p) => [p.x, p.y]);
const evenOdd = (c: Plate, rings: readonly (readonly P[])[]): void => { c.beginPath(); for (const r of rings) { r.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); } };

interface Spaced { font?: 'sign' | 'read' | 'bold'; gap?: number; color?: string; turn?: number; skew?: number; halo?: string; wide?: number; /** The letters stand around this line, which then decides place and direction. */ path?: readonly P[] }
/** Letters one by one at the widths of the table, so that a name is as wide on paper as the generator believed. */
export function spaced(text: string, x: number, y: number, size: number, o: Spaced = {}): void {
  const face2 = o.font ?? 'sign', gap = o.gap ?? 0, turn = o.turn ?? 0, cos = Math.cos(turn), sin = Math.sin(turn), total = textWidth(text, face2, size, gap), font = `${face2 === 'bold' ? 700 : 400} ${size}px ${face2 === 'sign' ? SIGN : READ}`;
  const run = o.path ? [0, ...o.path.slice(1).map((p, i) => dist(o.path![i], p))].map((_, i, all) => all.slice(0, i + 1).reduce((a, b) => a + b, 0)) : [];
  const at = (m: number): [P, number] => { if (!o.path) return [[x + m * cos, y + m * sin], turn]; const d = run[run.length - 1] / 2 + m, i = Math.max(1, Math.min(run.length - 1, run.findIndex((r) => r >= d) < 0 ? run.length - 1 : run.findIndex((r) => r >= d))), a = o.path[i - 1], b = o.path[i], p = mix(a, b, (d - run[i - 1]) / (run[i] - run[i - 1] || 1)), t = Math.atan2(b[1] - a[1], b[0] - a[0]); return [[p[0] - Math.sin(t) * size * 0.35, p[1] + Math.cos(t) * size * 0.35], t]; };
  const each = (c: Plate, draw: (letter: string) => void): void => { let u = -total / 2; c.font = font; c.textAlign = 'center'; for (const letter of text) { const w = textWidth(letter, face2, size), [q, t] = at(u + w / 2); c.save(); c.translate(q[0], q[1]); if (t) c.rotate(t); if (o.skew) c.transform(1, 0, -o.skew, 1, 0, 0); draw(letter); c.restore(); u += w + gap; } };
  if (o.halo) {
    K.save(); K.globalCompositeOperation = 'destination-out'; K.lineJoin = 'round'; K.lineWidth = o.wide ?? size * 0.24; each(K, (t) => { K.strokeText(t, 0, 0); K.fillText(t, 0, 0); }); K.restore();
    C.save(); C.lineJoin = 'round'; C.lineWidth = o.wide ?? size * 0.24; C.strokeStyle = C.fillStyle = dye(o.halo); each(C, (t) => { C.strokeText(t, 0, 0); C.fillText(t, 0, 0); }); C.restore();
  }
  K.fillStyle = o.color ?? INK; each(K, (t) => K.fillText(t, 0, 0));
}

/** Sea, waves and the engraved lines that follow every coast. */
function water(map: WallMap, coast: readonly P[][]): void {
  C.fillStyle = dye(SEA); C.fillRect(0, 0, W, H);
  C.globalAlpha = 0.35; C.fillStyle = dye('#7daca8'); for (let i = 0; i < 46; i++) { C.beginPath(); C.ellipse(R(0, W), R(0, H), R(90, 260), R(10, 26), 0, 0, 7); C.fill(); } C.globalAlpha = 1;
  B.lineJoin = B.lineCap = 'round'; B.strokeStyle = B.fillStyle = dye(BLUE);
  const wide = map.scale === 'district' ? [150, 122, 97, 75, 56, 40, 27, 16, 7.5] : [84, 66, 50, 36, 24, 14, 6.5];
  evenOdd(B, coast);
  for (const d of wide) for (const [w, op] of [[d, 'source-over'], [d - (d < 30 ? 1.3 : 1), 'destination-out']] as const) { B.globalCompositeOperation = op; B.lineWidth = w * 2; B.stroke(); B.fill('evenodd'); }
  B.globalCompositeOperation = 'source-over';
  C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.globalCompositeOperation = 'multiply'; C.drawImage(B.canvas, 0, 0); C.restore(); B.clearRect(0, 0, W, H);
}
function waves(map: WallMap, coast: readonly P[][]): void {
  // Far from every shore the sea gets small waves. A coarse lattice of the coast is enough to know where that is.
  const cell = 60, near = new Set<number>(), reach = map.scale === 'district' ? 3 : 2, key = (c: number, r: number): number => (r + 9) * 400 + c + 9;
  for (const r of coast) for (const p of r) { const c = Math.floor(p[0] / cell), q = Math.floor(p[1] / cell); for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) near.add(key(c + x, q + y)); }
  C.save(); evenOdd(C, [[[0, 0], [W, 0], [W, H], [0, H]], ...coast]); C.clip('evenodd');
  for (let i = 0; i < 420; i++) { const x = R(60, W - 60), y = R(60, H - 60); if (near.has(key(Math.floor(x / cell), Math.floor(y / cell)))) continue; const w = R(14, 30); line(curve([[x - w, y], [x - w / 2, y - 3.4], [x, y], [x + w / 2, y - 3.4], [x + w, y]], 4), 1.1, BLUE, C); }
  C.restore();
}

function shore(s: WallShore, small: boolean): void {
  const l = pts(s.line); seed(s.seed);
  const inland = (i: number, by: number): P => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = dist(a, b) || 1; return [l[i][0] - ((b[1] - a[1]) / d) * by, l[i][1] + ((b[0] - a[0]) / d) * by]; };
  if (s.look === 'quay') {
    for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; if (b[0] < a[0] - 1) { const q: P[] = [a, b, [b[0], b[1] + 10], [a[0], a[1] + 10]]; tint(q, STONE); line([q[3], q[2]], 1.2); if (i % 2) line([a, q[3]], 0.8); } }
    line(range(l.length, (i) => inland(i, 7)), 1); 
  } else if (s.look === 'beach') {
    const band = small ? 16 : 30; tint([...l, ...range(l.length, (i) => inland(l.length - 1 - i, band * (0.8 + 0.25 * Math.sin(i * 0.7))))], '#f0dca0');
    K.globalAlpha = 0.5; K.fillStyle = INK; for (let i = 0; i < l.length * 1.6; i++) { const q = inland(Math.floor(rnd() * l.length), R(3, band)); K.fillRect(q[0], q[1], 1.3, 1.3); } K.globalAlpha = 1;
  } else if (s.look === 'cliff') {
    K.beginPath(); for (let i = 0; i < l.length; i++) { const q = inland(i, R(8, 17)); K.moveTo(l[i][0], l[i][1]); K.lineTo(q[0], q[1]); const e = inland(i, 3); K.moveTo(e[0] + 3, e[1]); K.lineTo(q[0] + R(2, 5), q[1] + 2); } K.lineWidth = 0.9; K.strokeStyle = INK; K.stroke();
    for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; if (b[0] < a[0] - 1) { const q: P[] = [a, b, [b[0], b[1] + 13], [a[0], a[1] + 13]]; tint(q, SHADES.rock[1]); line([q[3], q[2]], 1.3); line([mix(a, b, 0.4), [mix(a, b, 0.4)[0], a[1] + 12]], 0.8); } }
  } else if (s.look === 'dyke') {
    tint([...l, ...range(l.length, (i) => inland(l.length - 1 - i, 20))], '#bccb85'); line(range(l.length, (i) => inland(i, 20)), 1.1); K.beginPath(); for (let i = 0; i < l.length; i++) { const a = inland(i, 2), b = inland(i, i % 2 ? 18 : 10); K.moveTo(a[0], a[1]); K.lineTo(b[0], b[1]); } K.lineWidth = 0.7; K.strokeStyle = INK; K.stroke();
  } else if (s.look === 'bank') { for (let i = 2; i < l.length; i += 4) { const q = inland(i, R(5, 12)); line([[q[0] - 2, q[1] - 3], [q[0], q[1]], [q[0] + 2.4, q[1] - 3.4]], 0.8, GREEN2, C); } }
}

/** The ground of the quarters, painted tiny and blown up: colours run into each other like ink on damp paper. */
function washes(list: readonly WallPatch[]): void {
  const k = 30, c = makePlate(W / k, H / k); c.scale(1 / k, 1 / k); c.lineJoin = 'round'; c.lineWidth = 46;
  for (const p of list) { path(c, pts(p.ring)); c.fillStyle = c.strokeStyle = dye(p.color); c.stroke(); c.fill(); }
  C.save(); C.imageSmoothingEnabled = true; C.imageSmoothingQuality = 'high'; C.drawImage(c.canvas, 0, 0, W, H); C.restore();
}
function patch(p: WallPatch): void {
  const r = pts(p.ring); seed(p.seed);
  if (p.look === 'state') { path(C, r); C.fillStyle = dye(p.color); C.fill(); if (p.edge) { K.save(); K.setLineDash([14, 5, 3, 5]); line([...r, r[0]], p.edge); K.restore(); } return; }
  tint(r, p.color);
  if (p.gap) hatch(r, p.turn ?? 0, p.gap, 0.8, p.stroke ?? OCHRE2, C);
  for (let i = 0; i < (p.tufts ?? 0) * 0.6; i++) { const q = r.length === 4 ? mix(mix(r[0], r[1], rnd()), mix(r[3], r[2], rnd()), rnd()) : mix(r[Math.floor(rnd() * r.length)], r[0], rnd()); line([[q[0], q[1]], [q[0] + 1.5, q[1] - 3]], 0.6, GREEN2, C); }
  if (p.edge) line([...r, r[0]], p.edge);
}

const sideways = (l: readonly P[], by: number): P[] => l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = dist(a, b) || 1; return [p[0] - ((b[1] - a[1]) / d) * by, p[1] + ((b[0] - a[0]) / d) * by]; });
function roads(list: readonly WallRoad[], small: boolean): void {
  const paved = list.filter((r) => ['main', 'road', 'motorway'].includes(r.look) || (r.look === 'lane' && dist([r.line[0].x, r.line[0].y], [r.line[1].x, r.line[1].y]) > 34));
  // A brook grows from a thread at its spring: first the ink of all of them, then the water, so that they run into each other.
  const brooks = list.filter((r) => r.look === 'stream'), swell = (r: WallRoad, draw: (l: P[], w: number) => void): void => { const l = pts(r.line), g = r.grow; if (!g) return draw(l, r.wide); for (let i = 1; i < l.length; i++) draw([l[i - 1], l[i]], Math.max(1.6, (g[i - 1] + g[i]) / 2)); };
  for (const r of brooks) swell(r, (l, w) => line(l, w + 3.2)); for (const r of brooks) swell(r, (l, w) => { wipeLine(l, w); line(l, w + 0.8, SEA, C); if (w > 7) line(l, 0.8, BLUE, C); });
  for (const r of paved) line(pts(r.line), r.wide + 3.4);
  for (const r of paved) { const l = pts(r.line); wipeLine(l, r.wide); line(l, r.wide + 2, r.look === 'motorway' ? '#e0b152' : STREET, C); }
  K.save();
  for (const r of paved) { if (r.look === 'motorway') line(pts(r.line), 1); else if (r.look === 'main' && r.wide > 20) { K.setLineDash([9, 9]); line(pts(r.line), 0.8); K.setLineDash([]); } }
  for (const r of list) {
    const l = pts(r.line);
    if (r.look === 'tram') { for (const o of [-4, 4]) line(sideways(l, o), 1); }
    else if (r.look === 'path') { K.setLineDash([5, 5]); line(l, r.wide); K.setLineDash([]); }
    else if (r.look === 'ferry') { K.setLineDash([12, 9]); line(l, 1.8, '#184852'); K.setLineDash([]); }
    else if (r.look === 'limit') { C.globalAlpha = 0.55; line(l, 12, '#d4604a', C); C.globalAlpha = 1; K.setLineDash([16, 7]); line(l, r.wide * 0.8, '#8f2f22'); K.setLineDash([]); }
    else if (r.look === 'border') { line(l, 13, '#e9a79a', C); K.setLineDash([22, 7, 4, 7]); line(l, 3); K.setLineDash([]); }
  }
  K.restore();
  for (const r of list) if (r.look === 'rail') {
    const l = pts(r.line), k = small ? 0.62 : 1; wipeLine(l, 13 * k); line(l, 15 * k, '#d8c499', C);
    K.beginPath(); let rest = 0; for (let i = 1; i < l.length; i++) { const d = dist(l[i - 1], l[i]), ux = (l[i][0] - l[i - 1][0]) / (d || 1), uy = (l[i][1] - l[i - 1][1]) / (d || 1); let at = rest; for (; at < d; at += 6.5 * (small ? 1.3 : 1)) { const p = mix(l[i - 1], l[i], at / d); K.moveTo(p[0] - uy * 6 * k, p[1] + ux * 6 * k); K.lineTo(p[0] + uy * 6 * k, p[1] - ux * 6 * k); } rest = at - d; } K.lineWidth = 1.3; K.strokeStyle = INK; K.stroke();
    for (const o of small ? [0] : [-3, 3]) line(sideways(l, o), small ? 1.6 : 1.2);
  }
}

function bridge(b: WallMap['bridges'][number], small: boolean): void {
  const p = pts(b.line), w = b.wide, n = p.length - 1, high = Math.min(50, dist(p[0], p[n]) * 0.2);
  if (b.look === 'rail') {
    // Girders beside the track; the rails themselves lie on the road plate already.
    for (const o of [-w / 2 - 1, w / 2 + 1]) { const s = sideways(p, o), m = Math.max(2, Math.round(dist(p[0], p[n]) / 22)), at = (t: number): P => { const k = Math.min(n - 1, Math.floor(t * n)); return mix(s[k], s[k + 1], t * n - k); }, h = small ? 7 : 15; K.beginPath(); for (let i = 0; i < m; i++) { const a = at(i / m), c = at((i + 1) / m), u = up(mix(a, c, 0.5), h); K.moveTo(a[0], a[1]); K.lineTo(u[0], u[1]); K.lineTo(c[0], c[1]); } K.lineWidth = 1.1; K.strokeStyle = INK; K.stroke(); line(s, 2); line(range(m, (i) => up(mix(at(i / m), at((i + 1) / m), 0.5), h)), 2.4); line(range(m, (i) => up(mix(at(i / m), at((i + 1) / m), 0.5), h)), 1.2, RED, C); }
    return;
  }
  const piers = Math.max(2, Math.round(dist(p[0], p[n]) / 62));
  if (!small) for (let i = 0; i <= piers; i++) { const q = p[Math.round((i * n) / piers)], k = w * 0.62; face([[q[0] - k, q[1] + 3], [q[0] + k, q[1] + 3], [q[0] + k - 2, q[1] + 15], [q[0] - k + 2, q[1] + 15]], b.look === 'wood' ? SHADES.wood[1] : STONE, { w: 1.2 }); }
  line(p, w + 4); wipeLine(p, w - 0.5); line(p, w + 1.5, b.look === 'wood' ? '#d8b98a' : STREET, C);
  for (const o of [-w / 2 - 0.5, w / 2 + 0.5]) line(sideways(p, o), 1.8);
  if (b.look === 'arch') for (const o of [-w / 2, w / 2]) { const side = sideways(p, o), m = 11, arc = (i: number): P => up(side[Math.round((i / m) * n)], high * Math.sin((i / m) * Math.PI)), bow = range(m + 1, arc); K.beginPath(); for (let i = 1; i < m; i++) { const a = side[Math.round((i / m) * n)], q = arc(i); K.moveTo(a[0], a[1]); K.lineTo(q[0], q[1]); } K.lineWidth = 1; K.strokeStyle = INK; K.stroke(); line(bow, 5); wipeLine(bow, 2.6); line(bow, 3.4, RED, C); }
  if (b.look === 'wood') { K.beginPath(); const a = sideways(p, -w / 2), c = sideways(p, w / 2); for (let i = 0; i < n * 3; i++) { const t = (i % 3) / 3, j = Math.floor(i / 3), u = mix(a[j], a[j + 1], t), v = mix(c[j], c[j + 1], t); K.moveTo(u[0], u[1]); K.lineTo(v[0], v[1]); } K.lineWidth = 0.6; K.strokeStyle = INK; K.stroke(); }
}

/** Corners of a house, clockwise, street front first. */
const footprint = (h: WallHouse): P[] => { const a: P = [h.a.x, h.a.y], b: P = [h.b.x, h.b.y], l = dist(a, b) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, back = (p: P): P => [p[0] + nx * h.deep, p[1] + ny * h.deep * 0.9]; return [a, b, back(b), back(a)]; };
function house(h: WallHouse): void {
  const fp = footprint(h), long = dist(fp[0], fp[1]);
  gable(h.gable ? [fp[1], fp[2], fp[3], fp[0]] : fp, h.high, h.rise, h.wall, h.roof, { chimney: long > 12 && rnd() < 0.55 ? R(0.15, 0.85) : 0, hip: h.hip ?? 0, light: 0.06, every: h.every ?? 8, floor: h.floor ?? 10, windows: h.high > 7, w: h.high < 9 ? 1 : undefined });
  if (h.step && h.gable) for (const [u, v] of [[fp[0], fp[1]], [fp[2], fp[3]]]) if (v[0] < u[0]) stepped(u, v, h.high, h.rise + 5, h.wall);
}

/** A building drawn smaller than it was made. Its lines stay a little stronger than the scale would have them. */
function shrunk(x: number, y: number, k: number, draw: () => void): void { for (const c of [C, K]) { c.save(); c.translate(x, y); c.scale(k, k); } draw(); C.restore(); K.restore(); }

/** Half the width and the height of what throws a shadow. */
const SHADOWS: Record<string, readonly [number, number]> = { tower: [22, 62], tank: [22, 18], crane: [14, 26], wheel: [30, 60], castle: [90, 40], cathedral: [72, 60], bigball: [46, 60], gasometer: [46, 46], watertower: [18, 84], pithead: [40, 60], giantmill: [20, 60], observatory: [50, 30], goalkeeper: [44, 70], palace: [100, 30], gate: [56, 60], silo: [60, 70], windmill: [12, 28], lighthouse: [12, 60], store: [26, 28], slip: [66, 24] };
function shadows(map: WallMap, scale: number): void {
  const cast = (fp: readonly P[], h: number): void => { const s = fp.map((p): P => [p[0] + h * 0.75, p[1] + h * 0.1]); for (let i = 0; i < fp.length; i++) { const j = (i + 1) % fp.length; path(B, [fp[i], fp[j], s[j], s[i]]); B.fill(); } path(B, s); B.fill(); };
  B.fillStyle = '#5b7f86';
  for (const h of map.houses) cast(footprint(h), h.high);
  for (const s of map.signs) { if (s.afloat) continue; if (s.sign === 'tree' || s.sign === 'blossom') { B.beginPath(); B.ellipse(s.x + s.size * 0.8, s.y, s.size, s.size * 0.5, 0, 0, 7); B.fill(); } else if (s.sign === 'fir') { path(B, [[s.x - 4, s.y], [s.x + 4, s.y + 2], [s.x + s.size * 0.7, s.y + 1]]); B.fill(); } else { const k = SHADOWS[s.sign]; if (k) cast(rect(s.x, s.y - 10, k[0] * 2 * s.size, 20), k[1] * s.size); } }
  for (const p of map.places) if (p.kind !== 'park' && p.kind !== 'gardens' && p.kind !== 'market' && p.sign !== 'none') { const w = (p.box[2] - p.box[0]) * (p.kind === 'home' || p.kind === 'school' ? 0.34 : 0.38); cast(rect(p.foot.x, p.foot.y - 18, Math.min(w, 100) * 2, 34), 34); }
  // One plate for all of them, as a coarse screen of dots, so that two shadows do not add up.
  const n = Math.max(8, Math.round(4.6 * scale * 4)), dots = makePlate(n, n), e = n / 4; dots.fillStyle = 'rgb(0 0 0 / 62%)'; dots.fillRect(0, 0, n, n); dots.fillStyle = '#000';
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) for (const o of [0, 0.5]) { dots.beginPath(); dots.arc((i + o) * e, (j + o) * e, e * 0.34, 0, 7); dots.fill(); }
  B.save(); B.setTransform(1, 0, 0, 1, 0, 0); B.globalCompositeOperation = 'destination-in'; B.fillStyle = B.createPattern(dots.canvas, 'repeat')!; B.fillRect(0, 0, B.canvas.width, B.canvas.height); B.restore();
  C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.globalAlpha = 0.56; C.globalCompositeOperation = 'multiply'; C.drawImage(B.canvas, 0, 0); C.restore();
}
let makePlate: MakePlate;

function rose(x: number, y: number, r: number): void {
  const star = (n: number, r1: number, r2: number, o: number, a: string, b: string): void => { for (let i = 0; i < n; i++) { const t = o + (i / n) * TAU, p: P = [x + Math.sin(t) * r1, y - Math.cos(t) * r1], q = (d: number): P => [x + Math.sin(t + d) * r2, y - Math.cos(t + d) * r2]; face([[x, y], q(-Math.PI / n), p], a, { w: 1.3 }); face([[x, y], p, q(Math.PI / n)], b, { w: 1.3 }); } };
  for (const k of [1, 0.94, 0.7]) { const c = ring(x, y, r * k, 1, 60); line([...c, c[0]], k === 1 ? 2.2 : 1); }
  for (let i = 0; i < 72; i++) { const t = (i / 72) * TAU, a = i % 6 ? 0.96 : 0.9; line([[x + Math.sin(t) * r * a, y - Math.cos(t) * r * a], [x + Math.sin(t) * r, y - Math.cos(t) * r]], 1); }
  star(8, r * 0.72, r * 0.2, Math.PI / 8, CREAM, SLATE); star(4, r * 0.88, r * 0.22, Math.PI / 4, CREAM, OCHRE); star(4, r * 1.22, r * 0.24, 0, CREAM, RED);
  face(ring(x, y, r * 0.17, 1, 20), CREAM, { w: 1.6 }); const pent = range<P>(5, (i) => [x + Math.sin((i / 5) * TAU) * r * 0.075, y - Math.cos((i / 5) * TAU) * r * 0.075]); black(pent); for (let i = 0; i < 5; i++) line([pent[i], [x + Math.sin((i / 5) * TAU) * r * 0.165, y - Math.cos((i / 5) * TAU) * r * 0.165]], 1.3);
  spaced('N', x, y - r * 1.28, r * 0.34, { halo: LAND });
}

const sheetBox = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const fitting = (text: string, font: 'sign' | 'read' | 'bold', size: number, gap: number, wide: number): number => { let s = size; while (s > 12 && textWidth(text, font, s, (gap * s) / size) > wide) s -= 1; return s; };
/** Cloth of the ribbon behind the title: every word has its own. */
const RIBBONS = [RED2, SLATE, OCHRE, GREEN2] as const;
/** A scroll with the title. The large second line says what is special here, so that two sheets differ even where the story gave them the same first line. */
function cartouche(map: WallMap, lang: Lang): void {
  const [bx0, by0, bx1, by1] = map.title.box, x = bx0 + 32, y = by0 + 6, w = bx1 - bx0 - 64, h = by1 - by0 - 40, m = x + w / 2, t = map.title;
  for (const [a, b, c] of [[x - 26, x + 10, x - 6], [x + w + 26, x + w - 10, x + w + 6]]) face([[a, y + 26], [b, y + 26], [b, y + h + 26], [a, y + h + 26], [c, y + h / 2 + 26]], RIBBONS[map.seed % 4], { w: 2 });
  face(sheetBox(x, y, x + w, y + h), CREAM, { w: 2.6 }); for (const [d, k] of [[8, 1.1], [12, 2]]) { const q = sheetBox(x + d, y + d, x + w - d, y + h - d); line([...q, q[0]], k); } for (const q of sheetBox(x + 12, y + 12, x + w - 12, y + h - 12)) face(ring(q[0], q[1], 9, 1, 14), OCHRE, { w: 1.5 });
  const name = t.name[lang].toUpperCase(), size = fitting(name, 'sign', 88, 3, w - 52), sheet = t.sheet[lang], dry = t.dry[lang];
  spaced(name, m, y + 92, size, { gap: 3, color: '#a8442f' });
  const s1 = fitting(sheet, 'bold', 54, 0, w - 44); spaced(sheet, m, y + 136 + s1 * 0.36, s1, { font: 'bold' }); line([[m - 170, y + 181], [m + 170, y + 181]], 1.4);
  const label = textWidth(t.ruler.text[lang], 'bold', 34), total = t.ruler.long + 18 + label, sx = m - total / 2, sy = y + 203, l = t.ruler.long / 4; for (let i = 0; i < 4; i++) face(sheetBox(sx + i * l, sy, sx + i * l + l, sy + 9), i % 2 ? CREAM : INK, { w: 1.3 }); spaced(t.ruler.text[lang], sx + t.ruler.long + 18 + label / 2, sy + 17, 34, { font: 'bold' });
  spaced(dry, m, y + 270, fitting(dry, 'read', 38, 0, w - 50), { font: 'read', skew: 0.18 });
}

function lettering(map: WallMap, mode: PrintMode, lang: Lang, remarks: PrintOrder['remarks']): void {
  for (const n of map.names) {
    if (!n.prints.includes(mode)) continue;
    const { ink, halo } = nameInk(n), big = mode === 'phone', text = n.look === 'note' || n.look === 'town' ? n.text[lang] : n.text[lang].toUpperCase();
    if (n.look === 'note') spaced(text, n.x, n.y, n.size, { font: 'read', gap: 0.6, skew: 0.2, halo, wide: 7 });
    else if (n.look === 'town') spaced(text, n.x, n.y, n.size, { font: 'bold', halo, turn: n.turn });
    else spaced(text, n.x, n.y, n.size, { gap: n.size * (n.look === 'water' ? (big ? 0.24 : 0.32) : n.look === 'state' ? 0.5 : big ? 0.1 : 0.15), skew: n.look === 'water' ? 0.18 : 0, color: n.look === 'state' ? '#7d3324' : ink, halo, turn: n.turn, path: n.path && pts(n.path) });
  }
  map.margins.forEach((m, i) => { const text = remarks[i]; if (text && m.prints.includes(mode)) spaced(text, m.x, m.y, fitting(text, 'read', m.size, 0.6, m.wide), { font: 'read', gap: 0.6, skew: 0.2, halo: m.on === 'water' ? SEA : '#f4e8cc', wide: 7 }); });
}

/** The printed frame with ruler, letters and numbers, and the fine lines of the grid. */
function margin(): void {
  const f = WALL_FRAME, strips = [[0, 0, W, f], [0, H - f, W, f], [0, 0, f, H], [W - f, 0, f, H]];
  for (const [x, y, w, h] of strips) { K.clearRect(x, y, w, h); C.fillStyle = dye(PAPER); C.fillRect(x, y, w, h); }
  K.strokeStyle = K.fillStyle = INK; for (const [d, w] of [[f, 2.4], [f - 9, 1.2], [f - 22, 1.2], [f - 27, 3.6]]) { K.lineWidth = w; K.strokeRect(d, d, W - 2 * d, H - 2 * d); }
  for (let i = 1; i < 30; i += 2) { const s = (W - 2 * f) / 30; K.fillRect(f + i * s, f - 22, s, 13); K.fillRect(f + i * s, H - f + 9, s, 13); } for (let i = 1; i < 20; i += 2) { const s = (H - 2 * f) / 20; K.fillRect(f - 22, f + i * s, 13, s); K.fillRect(W - f + 9, f + i * s, 13, s); }
  for (let i = 0; i < 6; i++) { const x = f + ((i + 0.5) * (W - 2 * f)) / 6; for (const y of [32, H - 5]) spaced('ABCDEF'[i], x, y, 35); } for (let i = 0; i < 4; i++) { const y = f + ((i + 0.5) * (H - 2 * f)) / 4; for (const x of [17, W - 17]) spaced('1234'[i], x, y, 35); }
  K.save(); K.globalAlpha = 0.22; K.lineWidth = 1; K.beginPath(); for (let i = 1; i < 6; i++) { const x = f + (i * (W - 2 * f)) / 6; K.moveTo(x, f); K.lineTo(x, H - f); } for (let i = 1; i < 4; i++) { const y = f + (i * (H - 2 * f)) / 4; K.moveTo(f, y); K.lineTo(W - f, y); } K.stroke(); K.restore();
}

/** Linen, tired ink, and the folds of a map that was carried under the arm for years. */
function wear(c: Plate, wide: number, high: number): void {
  const n = 256, g = makePlate(n, n), d = g.createImageData(n, n); seed(8);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const v = 246 + (((x >> 1) + (y >> 1)) % 2 ? 5 : -3) + R(-9, 9); d.data[i] = d.data[i + 1] = v; d.data[i + 2] = v - 2; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = c.createPattern(g.canvas, 'repeat')!; c.fillRect(0, 0, wide, high); c.restore();
  c.save(); for (const [x, y] of [[W / 4, 0], [W / 2, 0], [(W * 3) / 4, 0], [0, H / 2]]) { const along = x > 0, light = along ? c.createLinearGradient(x - 5, 0, x + 5, 0) : c.createLinearGradient(0, y - 5, 0, y + 5); light.addColorStop(0, 'rgb(255 250 235 / 0%)'); light.addColorStop(0.45, 'rgb(255 250 235 / 34%)'); light.addColorStop(0.55, 'rgb(90 70 40 / 20%)'); light.addColorStop(1, 'rgb(90 70 40 / 0%)'); c.fillStyle = light; if (along) c.fillRect(x - 5, 0, 10, H); else c.fillRect(0, y - 5, W, 10); } c.restore();
}

/**
 * Prints a sheet. Three plates of the size of the picture are needed meanwhile; the finished one is returned, the others are emptied.
 * Yields between two small pieces of work, so that a page without workers can go on breathing.
 */
export function* printWall(order: PrintOrder, make: MakePlate): Generator<number, Canvas> {
  const { map, scale, mode, lang } = order, wide = Math.round(W * scale), high = Math.round(H * scale), plate = (): Plate => { const c = make(wide, high); c.scale(scale, scale); return c; }, small = map.scale !== 'district';
  makePlate = make; useSeason(order.season); usePlates(plate(), plate(), plate());
  const coast = map.coast.map(pts); seed(map.seed ^ 5);
  water(map, coast); yield 0.06;
  waves(map, coast);
  C.save(); evenOdd(C, coast); C.lineWidth = small ? 18 : 30; C.globalAlpha = 0.75; C.strokeStyle = dye('#cee1ce'); C.lineJoin = 'round'; C.stroke(); C.restore();
  evenOdd(C, coast); C.fillStyle = dye(LAND); C.fill('evenodd'); yield 0.1;
  C.save(); K.save(); for (const c of [C, K]) { evenOdd(c, coast); c.clip('evenodd'); }
  washes(map.patches.filter((p) => p.look === 'tint'));
  for (let i = 0; i < map.patches.length; i++) { if (map.patches[i].look !== 'tint') patch(map.patches[i]); if (i % 40 === 39) yield 0.1 + (0.08 * i) / map.patches.length; }
  C.restore(); K.restore();
  for (const s of map.shores) shore(s, small); yield 0.19;
  evenOdd(K, coast); K.lineWidth = small ? 2.1 : 2.5; K.strokeStyle = INK; K.lineJoin = 'round'; K.stroke();
  roads(map.roads, small);
  for (const p of map.places) if (p.pitch && p.kind !== 'stadium' && p.kind !== 'cage') { seed(p.foot.x | 0); pitch(p.pitch, p.ground ?? 'grass', p.kind !== 'home' && !small); } yield 0.23;
  shadows(map, scale); B.canvas.width = B.canvas.height = 1; yield 0.27;
  // Whatever stands lower on the sheet stands in front.
  const things: { y: number; draw: () => void }[] = [];
  for (const h of map.houses) things.push({ y: h.y, draw: () => { seed(h.seed); house(h); } });
  for (const s of map.signs) { const draw = SIGNS[s.sign]; if (!draw) throw new Error(`no drawing for ${s.sign}`); things.push({ y: s.y + (s.sign === 'hill' || s.sign === 'peak' ? -40 : s.sign === 'cable' ? 400 : 0), draw: () => { seed(s.seed); if ((MARK_SIGNS[s.sign] || s.sign === 'station') && s.size !== 1) shrunk(s.x, s.y, s.size, () => draw({ ...s, x: 0, y: 0, size: 1 })); else draw(s); } }); }
  for (const p of map.places) { if (p.sign === 'none') continue; const draw = SIGNS[p.sign]; if (!draw) throw new Error(`no drawing for ${p.sign}`); things.push({ y: p.kind === 'park' || p.kind === 'market' ? p.box[1] + 60 : p.foot.y, draw: () => { seed((p.foot.x * 31 + p.foot.y) | 0); const k = p.size ?? 1; if (k === 1) draw({ sign: p.sign, x: p.foot.x, y: p.foot.y, size: 1, seed: 1, color: p.color }); else shrunk(p.foot.x, p.foot.y, k, () => draw({ sign: p.sign, x: 0, y: 0, size: 1, seed: 1, color: p.color })); } }); }
  for (const b of map.bridges) things.push({ y: b.line.reduce((s, p) => s + p.y, 0) / b.line.length, draw: () => bridge(b, small) });
  things.sort((a, b) => a.y - b.y);
  for (let i = 0; i < things.length; i++) { things[i].draw(); if (i % 60 === 59) yield 0.27 + (0.6 * i) / things.length; }
  for (const r of map.roads) if (r.look === 'cable') line(pts(r.line), r.wide);
  seed(3); rose(map.rose.x, map.rose.y, map.rose.r); cartouche(map, lang); yield 0.89;
  lettering(map, mode, lang, order.remarks); margin(); yield 0.93;
  // The colours have slipped a little against the key, as on every cheap print.
  C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.globalCompositeOperation = 'multiply'; C.drawImage(K.canvas, -1.5 * scale, -1.1 * scale); C.restore(); K.canvas.width = K.canvas.height = 1; yield 0.97;
  wear(C, wide, high);
  return C.canvas;
}
