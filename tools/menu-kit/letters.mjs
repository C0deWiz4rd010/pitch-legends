// "Choreo": the lettering of Pitch Legends, drawn like the cloth letters of a fan banner.
// Heavy and narrow, every end cut with scissors, two opposite corners rounder than the other two.
import { contour, strip } from './shape.mjs';

const solid = (...p) => contour(p), hole = (...p) => contour(p, { hole: true });
/** Box with the corner signature of the hand: top left and bottom right wide, the other two tight. */
const box = (x0, y0, x1, y1, big, small = big * .62) => [[x0, y0, small], [x1, y0, big], [x1, y1, small], [x0, y1, big]];

/** All letters as functions of their size: height h, stem T, bar B. Width follows the height so small capitals keep their colour. */
export function letters(h, T, B) {
  const k = h / 720, W = n => n * (k * .82 + .18), c = 16 * k, R = 150 * k, r = 46 * k;
  const stem = (x, y0 = 0, y1 = h, t = T) => solid([x + 3, y0], [x + t - 5, y0], [x + t + 3, y1], [x - 3, y1 - c * .55]);
  const bar = (x0, x1, y, b = B) => solid([x0, y], [x1 - c * .6, y], [x1 + c * .6, y + b], [x0, y + b]);
  const leg = (xb, xt, y0, y1, t = T) => solid([xb, y0], [xb + t, y0], [xt + t, y1], [xt, y1]);
  const ring = (x0, y0, x1, y1, big = R, t = T, b = B) => [solid(...box(x0, y0, x1, y1, big)), hole(...box(x0 + t, y0 + b, x1 - t, y1 - b, r * 1.25))];
  const bowlR = (x0, y0, x1, y1, b = B, big = R * .92) => [solid([x0, y0, 4], [x1, y0, big], [x1, y1, big * .8], [x0, y1, 4]), hole([x0 + T, y0 + b, 6], [x1 - T, y0 + b, r], [x1 - T, y1 - b, r], [x0 + T, y1 - b, 6])];
  const L = {};
  const put = (ch, w, ...parts) => { L[ch] = { w, parts: parts.flat() .filter(Boolean).reduce((a, p) => (Array.isArray(p) ? a.push(p) : a, a), []) }; };
  const flat = parts => parts.flatMap(p => (Array.isArray(p[0]) ? p : [p]));
  const def = (ch, w, parts) => { L[ch] = { w, parts: flat(parts) }; };

  let w = W(452);
  def('A', w, [solid([0, 0], [T * .98, 0], [w * .5 + T * .34, h], [w * .5 - T * .62, h]), solid([w - T * .98, 0], [w, 0], [w * .5 + T * .66, h], [w * .5 - T * .3, h]), bar(w * .2, w * .8, h * .17, B * .86)]);
  w = W(420);
  def('B', w, [solid([0, 0, 4], [w, 0, R * .9], [w, h * .535, R * .62], [w - 26 * k, h * .55, 10], [w - 18 * k, h * .565, R * .5], [w - 18 * k, h, R * .72], [0, h, 4]),
    hole([T, B, 6], [w - T, B, r], [w - T, h * .5 - B * .34, r], [T, h * .5 - B * .34, 6]), hole([T, h * .5 + B * .5, 6], [w - T - 14 * k, h * .5 + B * .5, r], [w - T - 14 * k, h - B, r], [T, h - B, 6])]);
  w = W(412);
  const openC = (hi, lo) => [[w, h * hi + c, 8], [w, h, R * .7], [0, h, R], [0, 0, R * .7], [w, 0, R], [w, h * lo + c, 8], [w - T, h * lo - c, 8], [w - T, B, r], [T, B, r], [T, h - B, r], [w - T, h - B, r], [w - T, h * hi - c, 8]];
  def('C', w, [solid(...openC(.64, .35))]);
  w = W(424);
  def('D', w, [solid([0, 0, 4], [w, 0, R * 1.15], [w, h, R * .95], [0, h, 4]), hole([T, B, 6], [w - T, B, r * 1.4], [w - T, h - B, r * 1.2], [T, h - B, 6])]);
  w = W(352);
  def('E', w, [stem(0), bar(T * .5, w, 0), bar(T * .5, w - 34 * k, h * .5 - B * .46, B * .94), bar(T * .5, w - 6 * k, h - B)]);
  w = W(342);
  def('F', w, [stem(0), bar(T * .5, w - 30 * k, h * .46 - B * .46, B * .94), bar(T * .5, w, h - B)]);
  w = W(426);
  def('G', w, [solid([w, h * .66 + c, 8], [w, h, R * .7], [0, h, R], [0, 0, R * .7], [w, 0, R * .5], [w, h * .47, 8], [w * .5 + c, h * .47, 8], [w * .5 - c * .2, h * .47 - B * .84, 8], [w - T, h * .47 - B * .84, 6], [w - T, B, r], [T, B, r], [T, h - B, r], [w - T, h - B, r], [w - T, h * .66 - c, 8])]);
  w = W(436);
  def('H', w, [stem(0), stem(w - T), bar(T * .5, w - T * .5, h * .5 - B * .46, B * .94)]);
  def('I', T, [stem(0)]);
  w = W(334);
  def('J', w, [solid([w - T, h - c * .55], [w, h], [w, 0, R], [0, 0, R * .7], [0, h * .3 - c, 8], [T * .96, h * .3 + c, 8], [T * .96, B, r], [w - T, B, r])]);
  w = W(440);
  def('K', w, [stem(0), solid([T * .7, h * .3], [T * 1.1, h * .3], [w - 4, h], [w - T * 1.18, h], [T * .7, h * .5]), solid([w - T * 1.12, 0], [w + 6, 0], [w * .68, h * .56], [w * .68 - T * .8, h * .44])]);
  w = W(330);
  def('L', w, [stem(0), bar(T * .5, w, 0)]);
  w = W(560);
  def('M', w, [stem(0, 0, h, T * .94), stem(w - T * .94, 0, h, T * .94), solid([w * .5 - T * .5, h * .2], [w * .5 + T * .5, h * .2], [T * .98, h, 6], [T * .1, h, 6]), solid([w * .5 - T * .5, h * .2], [w * .5 + T * .5, h * .2], [w - T * .1, h, 6], [w - T * .98, h, 6])]);
  w = W(452);
  def('N', w, [stem(0, 0, h, T * .95), stem(w - T * .95, 0, h, T * .95), solid([w - T * 1.08, 0], [w - T * .12, 0], [T * 1.08, h], [T * .12, h])]);
  w = W(430);
  def('O', w, [ring(0, 0, w, h)]);
  w = W(410);
  def('P', w, [stem(0), bowlR(0, h * .34, w, h)]);
  w = W(430);
  def('Q', w, [ring(0, 0, w, h), solid([w * .5, h * .25], [w * .5 + T * .5, h * .33], [w + 30 * k, -h * .07], [w - T * .55, -h * .11])]);
  w = W(424);
  def('R', w, [stem(0), bowlR(0, h * .36, w - 8 * k, h), solid([w - T * 1.06, 0], [w + 6 * k, 0], [w * .56 + T * .52, h * .42], [w * .56 - T * .5, h * .42])]);
  w = W(402);
  const S = (w, top = .685, bot = .315) => solid([w, h * top + c, 8], [w, h, R * .7], [0, h, R], [0, h * .5 - B * .46, R * .8], [w - T, h * .5 - B * .46, r], [w - T, B, r], [T, B, r], [T, h * bot + c, 8], [0, h * bot - c, 8], [0, 0, R * .7], [w, 0, R], [w, h * .5 + B * .46, R * .8], [T, h * .5 + B * .46, r], [T, h - B, r], [w - T, h - B, r], [w - T, h * top - c, 8]);
  def('S', w, [S(w)]);
  w = W(404);
  def('T', w, [stem(w / 2 - T / 2, 0, h - B * .5), solid([-c * .5, h - B], [w - c * .6, h - B], [w + c * .6, h], [c * .5, h])]);
  w = W(428);
  def('U', w, [solid([0, h - c * .55], [T, h], [T, B, r * 1.2], [w - T, B, r * 1.2], [w - T, h - c * .55], [w, h], [w, 0, R], [0, 0, R * .8])]);
  w = W(448);
  def('V', w, [solid([0, h], [T * 1.0, h], [w * .5 + T * .36, 0], [w * .5 - T * .56, 0]), solid([w - T * 1.0, h], [w, h], [w * .5 + T * .56, 0], [w * .5 - T * .36, 0])]);
  w = W(640);
  { const t = T * .9, q = w * .29, s = w * .71; def('W', w, [solid([0, h], [t, h], [q + t * .42, 0], [q - t * .5, 0]), solid([w * .5 - t * .5, h * .86], [w * .5 + t * .42, h * .86], [q + t * .5, 0], [q - t * .42, 0]), solid([w * .5 - t * .42, h * .86], [w * .5 + t * .5, h * .86], [s + t * .42, 0], [s - t * .5, 0]), solid([w - t, h], [w, h], [s + t * .5, 0], [s - t * .42, 0])]); }
  w = W(452);
  def('X', w, [solid([0, 0], [T * 1.06, 0], [w - 6, h], [w - T * 1.1, h]), solid([w - T * 1.06, 0], [w, 0], [T * 1.1, h], [6, h])]);
  w = W(440);
  def('Y', w, [stem(w / 2 - T / 2, 0, h * .5), solid([0, h], [T * 1.02, h], [w * .5 + T * .44, h * .34], [w * .5 - T * .5, h * .34]), solid([w - T * 1.02, h], [w, h], [w * .5 + T * .5, h * .34], [w * .5 - T * .44, h * .34])]);
  w = W(396);
  def('Z', w, [solid([0, 0, 8], [w - c, 0, 8], [w, B, 8], [T * 1.16, B, 6], [w, h - B, 8], [w, h, 8], [c, h, 8], [0, h - B, 8], [w - T * 1.16, h - B, 6], [0, B, 8])]);
  w = W(446);
  def('ẞ', w, [solid([0, 0, 8], [T, 0, 8], [T, h - B, r], [w * .62, h - B, 6], [w * .4, h * .6, 8], [w * .4, h * .6 - B * .5, 8], [w - T, h * .6 - B * .5 - 6, r], [w - T, B, r], [w * .47, B, 8], [w * .47 - c, 0, 8], [w, 0, R], [w, h * .6 + B * .1, R * .7], [w * .74, h * .6 + B * .1, 10], [w * .97, h - B * .7, 10], [w * .97, h, 30 * k], [0, h, R])]);
  w = W(590);
  def('Æ', w, [solid([0, 0], [T * .98, 0], [w * .46, h], [w * .3, h]), stem(w * .5 - T * .3), bar(w * .2, w * .5, h * .17, B * .86), bar(w * .5, w, 0), bar(w * .5, w - 34 * k, h * .5 - B * .46, B * .94), bar(w * .36, w - 6 * k, h - B)]);
  w = W(640);
  def('Œ', w, [solid([0, 0, R * .62], [w * .55, 0, 4], [w * .55, h, 4], [0, h, R]), hole([T, B, r], [w * .55 - T * .7, B, 6], [w * .55 - T * .7, h - B, 6], [T, h - B, r]), bar(w * .5, w, 0), bar(w * .5, w - 34 * k, h * .5 - B * .46, B * .94), bar(w * .5, w - 6 * k, h - B)]);
  w = W(410);
  def('Þ', w, [stem(0), bowlR(0, h * .2, w, h * .82)]);
  return L;
}

/** Digits share one advance, so tables and flaps stay in line. */
export function digits(h = 720, T = 148, B = 128) {
  const w = 404, c = 16, R = 150, r = 46, D = {};
  // Nought and eight must never pass for O and B in a number: the nought is a narrow loop without corners and wide open, the eight has a real waist and a smaller head.
  const loop = (x0, y0, x1, y1) => { const q = (x1 - x0) * .499; return box(x0, y0, x1, y1, q, q); };
  D[0] = [solid(...loop(8, 0, w - 8, h)), hole(...loop(T * .9 + 6, B * .9, w - T * .9 - 6, h - B * .9))];
  D[1] = [solid([w * .5 - T * .36, 0], [w * .5 + T * .64, 0], [w * .5 + T * .64, h], [w * .5 - T * .2, h], [w * .1, h * .8, 8], [w * .1, h * .62, 8], [w * .5 - T * .36, h * .74, 6])];
  D[2] = [solid([0, h * .66 - c, 8], [T, h * .66 + c, 8], [T, h - B, r], [w - T, h - B, r], [w - T, h * .58, r], [0, B * 1.02, 10], [0, 0, 8], [w - c, 0, 8], [w, B, 8], [T * 1.25, B, 6], [w, h * .48, 70], [w, h, R * .8], [0, h, R])];
  D[3] = [solid([0, h * .685 - c, 8], [T * .96, h * .685 + c, 8], [T * .96, h - B, r], [w - T - 6, h - B, r], [w - T - 6, h * .5 + B * .42, r], [w * .36, h * .5 + B * .42, 8], [w * .36 - c, h * .5 - B * .46, 8], [w - T, h * .5 - B * .46, r], [w - T, B, r], [T, B, r], [T, h * .3 + c, 8], [0, h * .3 - c, 8], [0, 0, R * .7], [w, 0, R], [w, h * .52, R * .5], [w - 20, h * .535, 8], [w - 8, h * .55, R * .5], [w - 8, h, R * .7], [0, h, R])];
  D[4] = [solid([w * .5, 0], [w * .5 + T, 0], [w * .5 + T, h], [w * .5 - T * .28, h], [0, B * 2.1, 10], [0, B * 1.02, 8], [w * .5, B * 1.02, 4]), solid([w * .5, B * 1.02], [w + 2, B * 1.02], [w + 12, B * 1.96], [w * .5, B * 1.96]), hole([T * .98, B * 1.96, 4], [w * .5, B * 1.96, 4], [w * .5, h * .72, 4])];
  D[5] = [solid([0, h, 8], [w - 10 - c, h, 8], [w - 10, h - B, 8], [T * .96, h - B, 6], [T * .96, h * .5 + B * .56, 8], [w, h * .5 + B * .56, R * .8], [w, 0, R], [0, 0, R * .7], [0, h * .29 - c, 8], [T, h * .29 + c, 8], [T, B, r], [w - T, B, r], [w - T, h * .5 - B * .4, r], [0, h * .5 - B * .4, 10])];
  D[6] = [solid([0, 0, R * .9], [w, 0, R], [w, h * .5 + B * .42, R], [T * .9, h * .5 + B * .42, 6], [T * .9, h - B * .9, 54], [w - T, h - B * .9, 54], [w - T, h * .79 - c, 8], [w, h * .79 + c, 8], [w, h, R * .9], [0, h, R]), hole([T * .9, B * .88, 58], [w - T * .9, B * .88, 58], [w - T * .9, h * .5 - B * .42, 58], [T * .9, h * .5 - B * .42, 40])];
  D[7] = [solid([0, h, 8], [w, h, 10], [w, h - B * 1.05, 10], [w * .44 + T * .3, 0, 8], [w * .2, 0, 8], [w - T * 1.1, h - B, 6], [c, h - B, 8])];
  D[8] = [solid([0, 0, R], [w, 0, R * 1.1], [w, h * .465, R * .95], [w - 74, h * .54, 12], [w - 28, h * .6, R * .7], [w - 28, h, R], [28, h, R * 1.1], [28, h * .6, R * .7], [74, h * .54, 12], [0, h * .465, R * .95]),
    hole([T * .86, B * .84, 66], [w - T * .86, B * .84, 66], [w - T * .86, h * .5 - B * .38, 66], [T * .86, h * .5 - B * .38, 66]), hole([T * .86 + 18, h * .5 + B * .44, 52], [w - T * .86 - 18, h * .5 + B * .44, 52], [w - T * .86 - 18, h - B * .84, 52], [T * .86 + 18, h - B * .84, 52])];
  D[9] = D[6].map(part => part.map(p => ({ ...p, x: w - p.x, y: h - p.y })));
  return { w, D };
}

export function marks(h = 720, T = 148, B = 128) {
  const c = 14, M = {};
  const dot = (x, y, s = T * .94) => solid([x, y, 14], [x + s, y, 26], [x + s + 4, y + s, 14], [x - 2, y + s - 6, 26]);
  const comma = (x, y, s = T * .94) => solid([x + 8, y + s], [x + s + 6, y + s], [x + s - 4, y + s * .1, 20], [x + s * .28, y - s * .72, 8], [x - s * .1, y - s * .62, 8], [x + s * .34, y + s * .06, 6], [x + 8, y + s * .06, 10]);
  const slash = (w, t = T * .8, y0 = -40, y1 = h + 40) => solid([0, y0], [t, y0], [w, y1], [w - t, y1]);
  const put = (ch, w, parts) => { M[ch] = { w, parts }; };
  const s = T * .94;
  put('.', s, [dot(0, 0)]); put(',', s, [comma(0, 0)]); put(':', s, [dot(0, 0), dot(0, h * .46)]); put(';', s, [comma(0, 0), dot(0, h * .46)]);
  put('…', s * 3 + 110, [dot(0, 0), dot(s + 55, 0), dot(2 * s + 110, 0)]);
  put('!', T, [solid([T * .16, h * .29], [T * .82, h * .29], [T * 1.02, h], [-T * .04, h - c]), dot(2, 0)]);
  put('?', 370, [solid([0, h * .68 - c, 8], [T, h * .68 + c, 8], [T, h - B, 46], [370 - T, h - B, 46], [370 - T, h * .6, 30], [370 * .32, h * .42, 20], [370 * .32, h * .27, 8], [370 * .32 + T * .9, h * .27, 8], [370 * .32 + T * .9, h * .38, 10], [370, h * .55, 60], [370, h, 110], [0, h, 150]), dot(370 * .32 - 2, 0)]);
  const bar = (w, y, b = B * .9) => solid([c, y], [w, y], [w + c, y + b], [0, y + b]);
  put('-', 220, [bar(220, h * .36)]); put('–', 360, [bar(360, h * .36)]); put('—', 560, [bar(560, h * .36)]); put('−', 340, [bar(340, h * .36)]); put('_', 420, [bar(420, -B)]);
  put('+', 350, [bar(350, h * .36), solid([175 - T * .42, h * .36 - 112], [175 + T * .42, h * .36 - 112], [175 + T * .46, h * .36 + B * .9 + 112], [175 - T * .42, h * .36 + B * .9 + 112])]);
  put('=', 340, [bar(340, h * .5), bar(340, h * .22)]);
  put('×', 330, [solid([0, h * .16], [T * .85, h * .16], [330, h * .66], [330 - T * .85, h * .66]), solid([330 - T * .85, h * .16], [330, h * .16], [T * .85, h * .66], [0, h * .66])]);
  put('/', 330, [slash(330)]); put('|', T * .7, [slash(T * .7, T * .7)]);
  put('(', 220, [solid([220, -70], [220 - T * .9, -50, 10], [0, h * .22, 120], [0, h * .8, 120], [220 - T * .9, h + 50, 10], [220, h + 70], [T * .96, h * .7, 120], [T * .96, h * .3, 120])]);
  M[')'] = { w: 220, parts: M['('].parts.map(p => p.map(q => ({ ...q, x: 220 - q.x })).reverse()) };
  put('[', 230, [solid([0, -70], [230, -70], [230, -70 + B * .8], [T, -70 + B * .8], [T, h + 70 - B * .8], [230, h + 70 - B * .8], [230, h + 70], [0, h + 70])]);
  M[']'] = { w: 230, parts: M['['].parts.map(p => p.map(q => ({ ...q, x: 230 - q.x })).reverse()) };
  const tick = x => solid([x + T * .1, h * .62], [x + T * .68, h * .62], [x + T * .84, h], [x, h]);
  put("'", T * .84, [tick(0)]); put('"', T * .84 * 2 + 40, [tick(0), tick(T * .84 + 40)]);
  put('’', s, [comma(0, h - s)]); put('‚', s, [comma(0, 0)]);
  const up = comma(0, 0).map(p => ({ ...p, x: s - p.x, y: h * .68 + s * .6 - p.y + 20 }));
  put('‘', s, [up]);
  const two = one => [one, one.map(p => ({ ...p, x: p.x + s + 30 }))];
  put('”', s * 2 + 30, two(comma(0, h - s))); put('„', s * 2 + 30, two(comma(0, 0))); put('“', s * 2 + 30, two(up));
  put('·', s, [dot(0, h * .36)]); put('•', 210, [solid(...box(0, h * .28, 210, h * .28 + 210, 90))]);
  const chev = (x, f = 1, y = h * .36, a = 150, t = 104) => { const p = [[x, y - a], [x + t, y - a], [x + t + 110, y], [x + t, y + a], [x, y + a], [x + 110, y]]; return solid(...p.map(([px, py]) => [f > 0 ? px : 2 * x + t + 110 - px, py])); };
  put('›', 214, [chev(0)]); put('‹', 214, [chev(0, -1)]); put('»', 390, [chev(0), chev(176)]); put('«', 390, [chev(0, -1), chev(176, -1)]);
  const head = (w, y, f) => solid(...[[w, y], [w - 190, y + 210], [w - 190 - 30, y + 110, 4], [w - 130, y, 4], [w - 220, y - 110, 4], [w - 190, y - 210]].map(([x, yy, r]) => [f > 0 ? x : w - x, yy, r]));
  const yy = h * .42;
  put('→', 560, [bar(440, yy - B * .42, B * .84), head(560, yy, 1)]); put('←', 560, [solid([110, yy - B * .42], [560, yy - B * .42], [545, yy + B * .42], [110, yy + B * .42]), head(560, yy, -1)]);
  put('↑', 380, [solid([190 - T * .42, 0], [190 + T * .42, 0], [190 + T * .42, h * .8], [190 - T * .42, h * .8]), solid([190, h], [0, h * .68], [70, h * .58], [190, h * .74, 4], [310, h * .58], [380, h * .68])]);
  put('↓', 380, [solid([190 - T * .42, h * .2], [190 + T * .42, h * .2], [190 + T * .42, h], [190 - T * .42, h]), solid([190, 0], [380, h * .32], [310, h * .42], [190, h * .26, 4], [70, h * .42], [0, h * .32])]);
  put('%', 620, [solid(...box(0, h * .44, 260, h, 90)), hole(...box(92, h * .44 + 92, 168, h - 92, 26)), solid(...box(360, 0, 620, h * .56, 90)), hole(...box(452, 92, 528, h * .56 - 92, 26)), solid([130, 0], [220, 0], [490, h], [400, h])]);
  put('#', 470, [solid([60, 0], [60 + T * .7, 0], [110 + T * .7, h], [110, h]), solid([270, 0], [270 + T * .7, 0], [320 + T * .7, h], [320, h]), bar(456, h * .22, B * .72), bar(470, h * .56, B * .72)]);
  put('&', 500, [solid([500, 0, 8], [350, 0, 8], [64, h * .58, 60], [64, h, 120], [376, h, 90], [376, h * .6, 70], [150, h * .36, 50], [150, B * .96, 40], [290, B * .96, 50], [366, h * .4, 8], [490, h * .36, 8], [400, 0, 90], [0, 0, 110], [0, h * .44, 90], [250, h * .64, 30], [250, h - B * .9, 30], [190, h - B * .9, 30], [190, h * .64, 30])]);
  put('€', 440, [solid([440, h * .7 + c, 8], [440, h, 100], [70, h, 150], [70, 0, 95], [440, 0, 150], [440, h * .3 + c, 8], [300, h * .3 - c, 8], [300, B, 46], [70 + T, B, 46], [70 + T, h - B, 46], [300, h - B, 46], [300, h * .7 - c, 8]), bar(330, h * .53, B * .62), bar(316, h * .33, B * .62)]);
  put('£', 430, [solid([0, 0, 8], [430 - c, 0, 8], [430, B, 8], [90 + T, B, 6], [90 + T, h - B, 46], [420 - T, h - B, 40], [420 - T, h * .7 - c, 8], [420, h * .7 + c, 8], [420, h, 110], [90, h, 150], [90, B, 8], [0, B, 8]), bar(330, h * .4, B * .76)]);
  put('$', 402, [...letters(h, T, B).S.parts, solid([170, -60], [240, -60], [246, h + 60], [176, h + 60])]);
  put('°', 230, [solid(...box(0, h - 230, 230, h, 90)), hole(...box(78, h - 152, 152, h - 78, 26))]);
  put('*', 300, [0, 60, 120].map(a => { const q = a * Math.PI / 180, x = Math.cos(q), y = Math.sin(q), l = 150, t = 42, cy = h - 150; return solid([150 - x * l - y * t, cy - y * l + x * t], [150 - x * l + y * t, cy - y * l - x * t], [150 + x * l + y * t, cy + y * l - x * t], [150 + x * l - y * t, cy + y * l + x * t]); }));
  put('<', 340, [solid([340, h * .1], [340, h * .3], [150, h * .42, 4], [340, h * .54], [340, h * .74], [0, h * .5], [0, h * .34])]);
  M['>'] = { w: 340, parts: M['<'].parts.map(p => p.map(q => ({ ...q, x: 340 - q.x })).reverse()) };
  put('±', 350, [...M['+'].parts.map(p => p.map(q => ({ ...q, y: q.y + 110 }))), bar(350, 0)]);
  put('≥', 340, [...M['>'].parts.map(p => p.map(q => ({ ...q, y: q.y + 100 }))), bar(330, 0, B * .7)]); put('≤', 340, [...M['<'].parts.map(p => p.map(q => ({ ...q, y: q.y + 100 }))), bar(330, 0, B * .7)]);
  put('★', 480, [solid(...Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 118 : 258; return [240 + Math.cos(a) * q, h * .46 + Math.sin(a) * q, i % 2 ? 6 : 12]; }))]);
  return M;
}

/** Accents sit on y = 0 and are centred on x = 0; the builder lifts them onto the letter. */
export function accents(k = 1) {
  const s = (...p) => contour(p.map(([x, y, r]) => [x * k, y * k, r]), { radius: 9 });
  const dot = x => s([x - 52, 2, 9], [x + 50, 0, 18], [x + 54, 108, 9], [x - 50, 102, 18]);
  const acute = x => s([x - 66, 0], [x + 30, 0], [x + 96, 132], [x - 30, 132]);
  return {
    diaeresis: [dot(-82), dot(82)], dotabove: [dot(0)], acute: [acute(0)], dblacute: [acute(-76), acute(76)],
    grave: [s([66, 0], [-30, 0], [-96, 132], [30, 132])],
    circumflex: [s([-132, 0], [-44, 0], [0, 50, 4], [44, 0], [132, 0], [48, 132], [-48, 132])],
    caron: [s([-132, 132], [-44, 132], [0, 82, 4], [44, 132], [132, 132], [48, 0], [-48, 0])],
    tilde: [s([-140, 6], [-60, 6], [-36, 42, 20], [40, 0, 40], [130, 20, 40], [140, 116], [62, 116], [38, 78, 20], [-40, 120, 40], [-130, 100, 40])],
    macron: [s([-124, 18], [118, 18], [126, 100], [-118, 100])], breve: [s([-120, 126], [-44, 126], [-36, 76, 12], [36, 76, 12], [44, 126], [120, 126], [96, 0, 50], [-96, 0, 50])],
    ring: [contour([[-88, 0, 60], [88, 0, 60], [88, 168, 60], [-88, 168, 60]].map(([x, y, r]) => [x * k, y * k, r])), contour([[-28, 56, 20], [28, 56, 20], [28, 112, 20], [-28, 112, 20]].map(([x, y, r]) => [x * k, y * k, r]), { hole: true })],
    cedilla: [s([-40, 10], [44, 10], [30, -46, 6], [70, -60, 30], [56, -170, 40], [-76, -170, 8], [-70, -106, 8], [-16, -106, 8], [-20, -72, 8], [-60, -60, 6])],
    ogonek: [s([-20, 10], [64, 10], [18, -70, 20], [30, -104, 12], [86, -98, 8], [80, -170, 8], [-50, -170, 50], [-60, -70, 50])],
    comma: [s([-44, -40], [44, -40], [20, -176], [-46, -176])],
  };
}
export { strip };
