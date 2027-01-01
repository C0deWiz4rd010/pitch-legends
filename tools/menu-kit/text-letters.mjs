// "Kabine": the running text of Pitch Legends, companion of the cut display letters. Drawn as the line of a broad marker:
// every letter is a few pen lines; the pen is V wide going down and H wide going across, and it gets thin where lines meet.
// The hand is the same as in Choreo: round corners are wider at the upper left and lower right, stems are cut with a small lean.
import { contour } from './shape.mjs';

export const X = 533, CAP = 722, ASC = 772, DESC = -206, OVER = 9;

export function text({ V, H, bold }) {
  const G = {}, grow = V - 90, LEAN = 12;
  const poly = (...p) => [contour(p, { radius: 5 })]; // every part is a list of outlines
  const put = (ch, adv, ...parts) => { G[ch] = { adv: Math.round(adv), parts: parts.flat() }; };
  const shift = (parts, dx, dy = 0) => parts.map((c) => c.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })));

  // ---- the pen
  /** Path as in SVG with M, L, C and absolute numbers. `thin` is a list of [share of the length, factor]. */
  function pen(d, { v = V, h = H, thin = [], closed = false, ends = [0, 0] } = {}) {
    const n = d.match(/[MLC]|-?[\d.]+/g), pts = []; let i = 0, cmd = '', at = [0, 0];
    const num = () => +n[i++];
    const bez = (a, b, c, e, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * e[k]); };
    const der = (a, b, c, e, t) => { const u = 1 - t; return [0, 1].map((k) => 3 * u * u * (b[k] - a[k]) + 6 * u * t * (c[k] - b[k]) + 3 * t * t * (e[k] - c[k])); };
    while (i < n.length) {
      if (/[MLC]/.test(n[i])) cmd = n[i++];
      if (cmd === 'M') { at = [num(), num()]; continue; }
      if (cmd === 'L') { const to = [num(), num()], dir = [to[0] - at[0], to[1] - at[1]]; if (!pts.length) pts.push({ p: at, d: dir }); pts.push({ p: to, d: dir }); at = to; continue; }
      const b = [num(), num()], c = [num(), num()], e = [num(), num()], a = at;
      let turn = 0, last = null; for (let k = 0; k <= 24; k++) { const q = der(a, b, c, e, Math.min(.999, Math.max(.001, k / 24))), g = Math.atan2(q[1], q[0]); if (last !== null) { let w = g - last; while (w > Math.PI) w -= 2 * Math.PI; while (w < -Math.PI) w += 2 * Math.PI; turn += Math.abs(w); } last = g; }
      const steps = Math.max(1, Math.ceil(turn / .56));
      for (let k = pts.length ? 1 : 0; k <= steps; k++) { const t = k / steps, q = der(a, b, c, e, Math.min(.999, Math.max(.001, t))); pts.push({ p: bez(a, b, c, e, t), d: q }); }
      at = e;
    }
    if (closed) pts.pop();
    const len = [0]; for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k].p[0] - pts[k - 1].p[0], pts[k].p[1] - pts[k - 1].p[1]));
    const factor = (s) => { if (!thin.length) return 1; if (s <= thin[0][0]) return thin[0][1]; for (let k = 1; k < thin.length; k++) if (s <= thin[k][0]) { const [s0, f0] = thin[k - 1], [s1, f1] = thin[k], t = (s - s0) / (s1 - s0), e = t * t * (3 - 2 * t); return f0 + (f1 - f0) * e; } return thin.at(-1)[1]; };
    const side = (sign) => pts.map(({ p, d: q }, k) => { const l = Math.hypot(...q) || 1, tx = q[0] / l, ty = q[1] / l, w = (v * ty * ty + h * tx * tx) / 2 * factor(len[k] / len.at(-1));
      const lean = !closed && (k === 0 ? ends[0] : k === pts.length - 1 ? ends[1] : 0) * sign; return { x: p[0] - ty * w * sign + tx * lean, y: p[1] + tx * w * sign + ty * lean }; });
    /** Points to quadratic curves: the tangent of the drawn edge, taken from its neighbours, gives the control point. */
    const curve = (e, loop) => { const m = e.length, out = [], tan = e.map((q, k) => { const T = pts[k].d, l = Math.hypot(...T) || 1; let t = [T[0] / l, T[1] / l]; const a = e[loop ? (k + m - 1) % m : Math.max(0, k - 1)], b = e[loop ? (k + 1) % m : Math.min(m - 1, k + 1)]; const s = [b.x - a.x, b.y - a.y], sl = Math.hypot(...s) || 1; if (thin.length) t = [(t[0] * 2 + s[0] / sl) / 3, (t[1] * 2 + s[1] / sl) / 3]; return t; });
      for (let k = 0; k < (loop ? m : m - 1); k++) { const a = e[k], b = e[(k + 1) % m], t = tan[k], u = tan[(k + 1) % m], det = t[0] * u[1] - t[1] * u[0]; out.push({ on: true, x: a.x, y: a.y }); const chord = Math.hypot(b.x - a.x, b.y - a.y);
        if (Math.abs(det) > .03) { const s = ((b.x - a.x) * u[1] - (b.y - a.y) * u[0]) / det; const r = ((b.x - a.x) * t[1] - (b.y - a.y) * t[0]) / det; if (s > 0 && s < chord * 1.6 && r < 0 && -r < chord * 1.6) out.push({ on: false, x: a.x + t[0] * s, y: a.y + t[1] * s }); } }
      if (!loop) out.push({ on: true, x: e.at(-1).x, y: e.at(-1).y }); return out; };
    const area = (c) => c.reduce((s, a, k) => { const b = c[(k + 1) % c.length]; return s + a.x * b.y - b.x * a.y; }, 0);
    const wind = (c, solid) => (area(c) < 0) === solid ? c : c.reverse();
    const L = curve(side(1), closed), R = curve(side(-1), closed);
    if (!closed) return [wind([...L, ...R.reverse()], true)];
    const big = Math.abs(area(L)) > Math.abs(area(R)); return [wind(L, big), wind(R, !big)];
  }

  // ---- what letters are made of; x and y are outer edges
  const stem = (x, y0, y1, w = V) => poly([x, y0], [x + w, y0], [x + w, y1], [x, y1 - LEAN]);
  const bar = (x0, x1, y, h = H) => poly([x0, y], [x1, y], [x1, y + h], [x0, y + h]);
  /** Slanted line: horizontal thickness t, feet and heads cut level. */
  const slant = (x0, y0, x1, y1, t) => poly([x0, y0], [x0 + t, y0], [x1 + t, y1], [x1, y1]);
  const KA = .56, KB = .66; // round and tight corners of the hand
  const ring = (x0, y0, x1, y1, o = {}) => { const v = o.v ?? V, h = o.h ?? H, a = x0 + v / 2, b = x1 - v / 2, c = y0 + h / 2, d = y1 - h / 2, mx = (a + b) / 2, my = (c + d) / 2, rx = (b - a) / 2, ry = (d - c) / 2;
    return pen(`M ${a} ${my} C ${a} ${my + ry * KA} ${mx - rx * KA} ${d} ${mx} ${d} C ${mx + rx * KB} ${d} ${b} ${my + ry * KB} ${b} ${my} C ${b} ${my - ry * KA} ${mx + rx * KA} ${c} ${mx} ${c} C ${mx - rx * KB} ${c} ${a} ${my - ry * KB} ${a} ${my}`, { ...o, closed: true }); };
  /** Shoulder of n, m, h, r: springs out of the stem, thin at first. `x` is the stem's right edge, `r` the right edge of the second leg. */
  const arch = (x, r, h = X, foot = 0) => { const b = r - V / 2, t = h + OVER - H / 2, s = x - V * .30, mx = s + (b - s) * .56; return pen(`M ${s} ${h * .60} C ${s + 6} ${h * .80} ${s + (mx - s) * .45} ${t} ${mx} ${t} C ${mx + (b - mx) * .72} ${t} ${b} ${h * .83} ${b} ${h * .62} L ${b} ${foot}`, { thin: [[0, .42], [.20, .74], [.36, 1]] }); };
  /** Bowl of b, d, p, q: round on the free side, thin where it touches the stem. */
  const bowl = (x0, x1, right, y0 = -OVER, y1 = X + OVER) => { const a = x0 + V / 2, b = x1 - V / 2, c = y0 + H / 2, d = y1 - H / 2, m = (c + d) / 2, mid = right ? b - (b - a) * .50 : a + (b - a) * .50, free = right ? b : a, st = right ? a : b, k = right ? 1 : -1, w = Math.abs(free - mid), q = Math.abs(mid - st);
    return pen(`M ${st} ${d - (d - m) * .46} C ${st + k * q * .18} ${d - 8} ${mid - k * q * .42} ${d} ${mid} ${d} C ${mid + k * w * .64} ${d} ${free} ${m + (d - m) * .60} ${free} ${m} C ${free} ${m - (m - c) * .60} ${mid + k * w * .64} ${c} ${mid} ${c} C ${mid - k * q * .42} ${c} ${st + k * q * .18} ${c + 8} ${st} ${c + (m - c) * .46}`, { thin: [[0, .50], [.16, .86], [.24, 1], [.76, 1], [.84, .86], [1, .50]] }); };
  const dot = (x, y, s = V * 1.16) => poly([x, y + 3, 16], [x + s, y, 30], [x + s + 2, y + s, 16], [x - 1, y + s - 4, 30]);

  const L = 78 - grow * .22, N = 402 + grow * .80; // left edge of a stem, right edge of n
  const R = 70 - grow * .22, O = 46 - grow * .16;

  // ---- lower case
  { const r = 398 + grow * .72, b = r - V / 2, a = 42 - grow * .1 + V / 2, t = X + OVER - H / 2, c = -OVER + H / 2;
    put('a', r + R, pen(`M ${a + 22} ${X - 92} C ${a + 74} ${X - 46} ${a + 120} ${t} ${a + 172 + grow * .2} ${t} C ${a + 262 + grow * .3} ${t} ${b} ${X * .87} ${b} ${X * .66} L ${b} 0`, { ends: [-10, 0] }),
      pen(`M ${b} ${314 - grow * .1} C ${b - 90} ${312 - grow * .1} ${a} ${306} ${a} ${157} C ${a} ${78} ${a + 52} ${c} ${a + 128} ${c} C ${a + 210} ${c} ${b} ${72} ${b} ${196}`, { h: H * .93, thin: [[0, .8], [.15, 1], [.72, 1], [1, .5]] })); }
  { const r = L + 438 + grow * .74; put('b', r + O, stem(L, 0, ASC), bowl(L, r, true)); put('p', r + O, stem(L, DESC, X), bowl(L, r, true)); }
  { const r = O + 438 + grow * .74; put('d', r + L - 4, poly([r - V, 0], [r, 0], [r, ASC], [r - V, ASC - LEAN]), bowl(O, r, false)); put('q', r + L - 4, poly([r - V, DESC], [r, DESC], [r, X], [r - V, X - LEAN]), bowl(O, r, false));
    put('g', r + L - 4, bowl(O, r, false, 6), pen(`M ${r - V / 2} ${X - 2} L ${r - V / 2} ${20} C ${r - V / 2} ${-118} ${O + 318} ${DESC + H / 2 - 6} ${O + 214} ${DESC + H / 2 - 6} C ${O + 150} ${DESC + H / 2 - 6} ${O + 98} ${DESC + H / 2 + 8} ${O + 56} ${DESC + H / 2 + 38}`, { ends: [0, 6] })); }
  { const w = 372 + grow * .62, a = O + V / 2, b = O + w, t = X + OVER - H / 2, c = -OVER + H / 2, mx = O + 236 + grow * .3, m = X / 2;
    put('c', O + w + 34, pen(`M ${b - 14} ${X - 74} C ${b - 50} ${X - 46} ${mx + 48} ${t} ${mx} ${t} C ${a + 78} ${t} ${a} ${m + 148} ${a} ${m} C ${a} ${m - 156} ${a + 84} ${c} ${mx} ${c} C ${mx + 52} ${c} ${b - 48} ${44} ${b - 10} ${72}`, { ends: [-4, 4] })); }
  { const w = 430 + grow * .74, a = O + V / 2, b = O + w - V / 2, t = X + OVER - H / 2, c = -OVER + H / 2, mx = (a + b) / 2, m = X / 2, y = 226 - grow * .18;
    put('e', O + w + O - 4, pen(`M ${b} ${y} C ${b + 6} ${m + 190} ${mx + 110} ${t} ${mx} ${t} C ${mx - 108} ${t} ${a} ${m + 156} ${a} ${m} C ${a} ${m - 166} ${mx - 84} ${c} ${mx + 22} ${c} C ${mx + 84} ${c} ${b - 54} ${42} ${b - 4} ${76}`, { ends: [0, 4] }), bar(a, b, y, H * .9)); }
  { const s = 82 - grow * .2, a = s + V / 2; put('f', 322 + grow * .55, pen(`M ${a} 0 L ${a} ${ASC - 190} C ${a} ${ASC - 84} ${a + 52} ${ASC - H / 2 + 6} ${a + 128 + grow * .2} ${ASC - H / 2 + 6} C ${a + 152 + grow * .2} ${ASC - H / 2 + 6} ${a + 174 + grow * .3} ${ASC - H / 2 + 2} ${a + 194 + grow * .3} ${ASC - H / 2 - 6}`, {}), bar(20, 302 + grow * .55, X - H, H)); }
  put('h', N + L + R, stem(L, 0, ASC), arch(L + V, L + N)); put('n', N + L + R, stem(L, 0, X), arch(L + V, L + N));
  put('i', L * 2 + V - 6, stem(L - 3, 0, X), dot(L - 3 - V * .08, X + 118 - grow * .35)); put('ı', L * 2 + V - 6, stem(L - 3, 0, X));
  { const b = L - 3 + V / 2, j = pen(`M ${b} ${X} L ${b} ${-60} C ${b} ${-136} ${b - 40} ${DESC + H / 2 - 2} ${b - 96} ${DESC + H / 2 - 2} C ${b - 112} ${DESC + H / 2 - 2} ${b - 126} ${DESC + H / 2} ${b - 138} ${DESC + H / 2 + 4}`); put('j', L * 2 + V - 6, j, dot(L - 3 - V * .08, X + 118 - grow * .35)); put('ȷ', L * 2 + V - 6, j); }
  { const t = V * 1.24, e = L + 404 + grow * .7; put('k', e + 12, stem(L, 0, ASC), poly([L + V * .8, 178], [L + V * .8 + 40, 178 + 20], [e - 12, X], [e - t - 12, X], [L + V * .8, 178 + t * .86]), poly([e - t + 2, 0], [e + 2, 0], [L + V + (e - L - V) * .47, 352 - grow * .1], [L + V + (e - L - V) * .47 - t * .66, 352 - t * .74])); }
  // l ends in a short curve, so that it is never taken for I or 1.
  { const a = L - 2 + V / 2; put('l', L + V + 108 - grow * .1, pen(`M ${a} ${ASC - 4} L ${a} ${132} C ${a} ${60} ${a + 26} ${H / 2 - 4} ${a + 92} ${H / 2 - 4} C ${a + 106} ${H / 2 - 4} ${a + 120} ${H / 2 - 3} ${a + 136 - grow * .1} ${H / 2 - 1}`, { ends: [LEAN / 2, 0] })); }
  { const w = 372 + grow * .55, r = L + V * .5 + w * .98; put('m', r + w - V * .5 + R, stem(L, 0, X), arch(L + V, r), arch(r, r + w - V * .5)); }
  put('o', O * 2 + 454 + grow * .72, ring(O, -OVER, O + 454 + grow * .72, X + OVER));
  { const s = L + V * .7, y = X + OVER - H / 2; put('r', L + 292 + grow * .45, stem(L, 0, X), pen(`M ${s} ${X * .56} C ${s + 12} ${X * .80} ${s + 72} ${y} ${s + 150 + grow * .2} ${y} C ${s + 176 + grow * .2} ${y} ${s + 188 + grow * .25} ${y - 2} ${s + 206 + grow * .25} ${y - 8}`, { thin: [[0, .42], [.34, .8], [.55, 1]] })); }
  const ess = (x0, w, h, o = OVER) => { const a = x0 + V * .5, b = x0 + w - V * .5, t = h + o - H / 2, c = -o + H / 2, mx = x0 + w / 2, k = h / X; return pen(`M ${b + 2} ${h - 78 * k} C ${b - 46} ${t - 14} ${mx + 62 * k} ${t} ${mx + 8} ${t} C ${a + 50} ${t} ${a} ${h * .88} ${a} ${h * .745} C ${a} ${h * .59} ${a + 66} ${h * .56} ${mx} ${h * .505} C ${b - 62} ${h * .455} ${b} ${h * .42} ${b} ${h * .262} C ${b} ${h * .11} ${b - 56} ${c} ${mx - 12} ${c} C ${mx - 76 * k} ${c} ${a + 40} ${34 * k + 10} ${a - 6} ${78 * k}`, { v: V * .98, h: H * .98, ends: [-5, 5] }); };
  { const w = 366 + grow * .62; put('s', w + 74 - grow * .2, ess(37 - grow * .1, w, X)); }
  { const a = 88 - grow * .2 + V / 2; put('t', 352 + grow * .55, poly([a - V / 2, X - 20], [a + V / 2, X - 20], [a + V / 2, X + 152], [a - V / 2, X + 128]), pen(`M ${a} ${X} L ${a} ${168} C ${a} ${72} ${a + 40} ${H / 2 - 9} ${a + 116} ${H / 2 - 9} C ${a + 146} ${H / 2 - 9} ${a + 172} ${H / 2 - 4} ${a + 194 + grow * .2} ${H / 2 + 6}`), bar(18, 326 + grow * .5, X - H, H)); }
  { const r = R - 6 + N, b = r - V / 2, a = R - 6 + V / 2, c = -OVER + H / 2, mx = a + (b - a) * .42; put('u', r + L, poly([a - V / 2, X * .36], [a + V / 2, X * .36], [a + V / 2, X], [a - V / 2, X - LEAN]), pen(`M ${a} ${X * .42} L ${a} ${X * .38} C ${a} ${X * .16} ${a + (mx - a) * .3} ${c} ${mx} ${c} C ${b - (b - mx) * .42} ${c} ${b - 8} ${X * .18} ${b + V * .2} ${X * .42}`, { thin: [[0, 1], [.64, 1], [.82, .74], [1, .42]] }), poly([r - V, 0], [r, 0], [r, X], [r - V, X - LEAN])); }
  { const t = V * 1.08, w = 478 + grow * .7; put('v', w + 10, slant(w / 2 - t * .48 + 5, 0, 12, X, t), slant(w / 2 - t * .52 + 5, 0, w - t - 2, X, t));
    put('y', w + 10, slant(w / 2 - t * .48 + 5, 0, 12, X, t), pen(`M ${w - t / 2 - 2} ${X} L ${w / 2 + 2} ${-20} C ${w / 2 - 34} ${-122} ${w / 2 - 66} ${DESC + H / 2} ${w / 2 - 140} ${DESC + H / 2} C ${w / 2 - 156} ${DESC + H / 2} ${w / 2 - 170} ${DESC + H / 2 + 2} ${w / 2 - 184} ${DESC + H / 2 + 7}`, { v: V * 1.0 }), poly([w - t - 2, X - 40], [w - t + 15 + t, X - 40], [w - 2, X], [w - t - 2, X]).map((c) => c.map((p) => ({ ...p, x: Math.min(p.x, w - 2) })))); }
  { const t = V * 1.05, w = 726 + grow * .95, q = w * .285, s = w * .715, m = w / 2; put('w', w + 12, slant(q - t * .48 + 6, 0, 13, X, t), slant(q - t * .52 + 6, 0, m - t * .5 + 6, X - 20, t), slant(s - t * .48 + 6, 0, m - t * .5 + 6, X - 20, t), slant(s - t * .52 + 6, 0, w - t - 1, X, t)); }
  { const t = V * 1.20, w = 462 + grow * .75; put('x', w + 8, slant(6, 0, w - t - 4, X, t), slant(w - t + 2, 0, 12, X, t)); }
  { const w = 384 + grow * .5; put('z', w + 62, bar(32, 32 + w, 0, H), bar(38, 24 + w, X - H, H), slant(32, H - 6, 24 + w - V * 1.34, X - H + 6, V * 1.34)); }
  // ß: stem with an arm over the top and a small s inside, as it is written by hand.
  { const a = L + V / 2, r = L + 446 + grow * .6, b = r - V / 2, t = ASC + 4 - H / 2, c = -OVER + H / 2; put('ß', r + 42, pen(`M ${a} 0 L ${a} ${ASC - 200} C ${a} ${ASC - 92} ${a + 58} ${t} ${a + 156 + grow * .2} ${t} C ${a + 246 + grow * .2} ${t} ${b - 30} ${ASC - 104} ${b - 30} ${ASC - 184} C ${b - 30} ${ASC - 300} ${a + 158} ${ASC - 292} ${a + 158} ${ASC - 366} C ${a + 158} ${ASC - 452} ${b} ${348 - 20} ${b} ${174} C ${b} ${62} ${b - 66} ${c} ${b - 156} ${c} C ${b - 196} ${c} ${b - 226} ${c + 8} ${b - 252} ${c + 24}`, { thin: [[0, 1], [.52, 1], [.58, .92], [.64, .92], [.72, 1], [1, 1]] })); }

  // ---- capitals
  const C = CAP, Lc = 88 - grow * .22, top = C + OVER - H / 2, low = -OVER + H / 2, OC = 50 - grow * .14;
  { const t = V * 1.14, w = 640 + grow * .6; put('A', w + 8, slant(8, 0, w / 2 - t * .46 + 4, C, t), slant(w - t, 0, w / 2 - t * .54 + 4, C, t), bar(w * .2, w * .8, C * .255, H * .95)); }
  /** Lobe on a stem: flat at the stem, round outside. */
  const lobe = (x0, x1, y0, y1) => { const b = x1 - V / 2, c = y0 + H / 2, d = y1 - H / 2, m = (c + d) / 2, mx = Math.max(x0 + 40, b - Math.min((b - x0) * .72, (d - c) * .62)); return pen(`M ${x0} ${d} L ${mx} ${d} C ${mx + (b - mx) * .66} ${d} ${b} ${m + (d - m) * .60} ${b} ${m} C ${b} ${m - (m - c) * .60} ${mx + (b - mx) * .66} ${c} ${mx} ${c} L ${x0} ${c}`); };
  { const w = 438 + grow * .5; put('B', Lc + w + 46, stem(Lc, 0, C, V), lobe(Lc + V * .5, Lc + w - 26, C * .5 - H * .42, C), lobe(Lc + V * .5, Lc + w, 0, C * .5 + H * .52)); }
  const roundC = (w) => { const a = OC + V / 2, b = OC + w, m = C / 2, mx = OC + w * .58; return [a, b, m, mx]; };
  { const w = 528 + grow * .5, [a, b, m, mx] = roundC(w); put('C', OC + w + 40, pen(`M ${b - 12} ${C - 92} C ${b - 64} ${C - 52} ${mx + 72} ${top} ${mx} ${top} C ${a + 110} ${top} ${a} ${m + 196} ${a} ${m} C ${a} ${m - 208} ${a + 118} ${low} ${mx} ${low} C ${mx + 78} ${low} ${b - 60} ${52} ${b - 8} ${90}`, { ends: [-4, 4] }));
    const g = w + 42; const b2 = OC + g - V / 2; put('G', OC + g + 72 - grow * .2, pen(`M ${b + 6} ${C - 96} C ${b - 50} ${C - 54} ${mx + 82} ${top} ${mx + 6} ${top} C ${a + 114} ${top} ${a} ${m + 196} ${a} ${m} C ${a} ${m - 208} ${a + 114} ${low} ${mx + 4} ${low} C ${mx + 92} ${low} ${b2 - 62} ${40} ${b2} ${84} L ${b2} ${C * .46}`, { ends: [-4, 0] }), bar(mx + 22, b2 + V / 2, C * .46 - H * .5, H * .96)); }
  { const w = 560 + grow * .5; put('D', Lc + w + OC, stem(Lc, 0, C, V), (() => { const x0 = Lc + V * .5, b = Lc + w - V / 2, c = H / 2, d = C - H / 2, m = C / 2, mx = Lc + w * .44; return pen(`M ${x0} ${d} L ${mx - 60} ${d} C ${mx + 130} ${d} ${b} ${m + 172} ${b} ${m} C ${b} ${m - 180} ${mx + 124} ${c} ${mx - 60} ${c} L ${x0} ${c}`); })()); }
  { const w = 378 + grow * .45; put('E', Lc + w + 50, stem(Lc, 0, C, V), bar(Lc + V * .5, Lc + w, 0), bar(Lc + V * .5, Lc + w - 28, C * .5 - H * .46), bar(Lc + V * .5, Lc + w - 4, C - H)); put('F', Lc + w + 26, stem(Lc, 0, C, V), bar(Lc + V * .5, Lc + w - 22, C * .47 - H * .46), bar(Lc + V * .5, Lc + w, C - H)); }
  { const w = 532 + grow * .5; put('H', Lc * 2 + w, stem(Lc, 0, C), stem(Lc + w - V, 0, C), bar(Lc + V * .5, Lc + w - V * .5, C * .5 - H * .44)); }
  put('I', Lc * 2 + V, stem(Lc, 0, C));
  { const r = 322 + grow * .5, b = r - V / 2; put('J', r + Lc - 4, pen(`M ${b} ${C - 4} L ${b} ${206} C ${b} ${80} ${b - 62} ${low} ${b - 146} ${low} C ${b - 180} ${low} ${b - 208} ${low + 6} ${b - 236} ${low + 20}`, { ends: [LEAN / 2, 0] })); }
  { const t = V * 1.3, e = Lc + 480 + grow * .7; put('K', e + 14, stem(Lc, 0, C), poly([Lc + V * .8, 236], [Lc + V * .8 + 50, 236 + 20], [e - 16, C], [e - t - 16, C], [Lc + V * .8, 236 + t * .92]), poly([e - t + 2, 0], [e + 2, 0], [Lc + V + (e - Lc - V) * .46, 462 - grow * .1], [Lc + V + (e - Lc - V) * .46 - t * .66, 462 - t * .78])); }
  { const w = 372 + grow * .45; put('L', Lc + w + 26, stem(Lc, 0, C), bar(Lc + V * .5, Lc + w, 0)); }
  { const w = 680 + grow * .8, t = V * 1.12, m = Lc + w / 2; put('M', Lc * 2 + w, stem(Lc, 0, C, V * .98), stem(Lc + w - V * .98, 0, C, V * .98), poly([m - t * .46, 130], [m + t * .46, 130], [Lc + V * 1.02, C], [Lc + 4, C]), poly([m - t * .46, 130], [m + t * .46, 130], [Lc + w - 4, C], [Lc + w - V * 1.02, C])); }
  { const w = 556 + grow * .6, t = V * 1.16; put('N', Lc * 2 + w, stem(Lc, 0, C, V * .98), stem(Lc + w - V * .98, 0, C, V * .98), poly([Lc + w - t - 2, 0], [Lc + w - 2, 0], [Lc + t, C], [Lc + 2, C])); }
  { const w = 646 + grow * .5; put('O', OC * 2 + w, ring(OC, -OVER, OC + w, C + OVER)); put('Q', OC * 2 + w, ring(OC, -OVER, OC + w, C + OVER), poly([OC + w * .52, 190], [OC + w * .52 + V * 1.1, 200], [OC + w + 14, -66], [OC + w - V * 1.3 + 14, -66])); }
  { const w = 430 + grow * .5; put('P', Lc + w + 40, stem(Lc, 0, C, V), lobe(Lc + V * .5, Lc + w, C * .365, C)); const t = V * 1.18; put('R', Lc + w + 52, stem(Lc, 0, C, V), lobe(Lc + V * .5, Lc + w, C * .39, C), slant(Lc + w - t + 34, 0, Lc + w * .46, C * .42, t)); }
  { const w = 440 + grow * .5; put('S', w + 88 - grow * .2, ess(44 - grow * .1, w, C)); }
  { const w = 530 + grow * .5; put('T', w + 24, bar(12, 12 + w, C - H), stem(12 + w / 2 - V / 2, 0, C - 20, V)); }
  { const w = 522 + grow * .5, a = Lc - 4 + V / 2, b = a + w - V, mx = (a + b) / 2; put('U', (Lc - 4) * 2 + w, pen(`M ${a} ${C - 4} L ${a} ${262} C ${a} ${92} ${a + 72} ${low} ${mx} ${low} C ${b - 84} ${low} ${b} ${86} ${b} ${262} L ${b} ${C - 4}`, { ends: [LEAN / 2, -LEAN / 2] })); }
  { const t = V * 1.13, w = 610 + grow * .7; put('V', w + 10, slant(w / 2 - t * .47 + 5, 0, 8, C, t), slant(w / 2 - t * .53 + 5, 0, w - t + 2, C, t)); }
  { const t = V * 1.08, w = 912 + grow, q = w * .275, s = w * .725, m = w / 2; put('W', w + 12, slant(q - t * .48 + 6, 0, 10, C, t), slant(q - t * .52 + 6, 0, m - t * .5 + 6, C - 24, t), slant(s - t * .48 + 6, 0, m - t * .5 + 6, C - 24, t), slant(s - t * .52 + 6, 0, w - t + 2, C, t)); }
  { const t = V * 1.24, w = 580 + grow * .7; put('X', w + 10, slant(8, 0, w - t - 6, C, t), slant(w - t + 2, 0, 16, C, t)); }
  { const t = V * 1.18, w = 556 + grow * .7; put('Y', w + 10, stem(w / 2 - V / 2 + 5, 0, 330, V), slant(w / 2 - t / 2 + 5, 282, 8, C, t), slant(w / 2 - t / 2 + 5, 282, w - t + 2, C, t)); }
  { const w = 498 + grow * .5; put('Z', w + 74, bar(36, 36 + w, 0), bar(46, 28 + w, C - H), slant(36, H - 6, 28 + w - V * 1.36, C - H + 6, V * 1.36)); }
  { const a = Lc + V / 2, r = Lc + 500 + grow * .6, b = r - V / 2, t = top; put('ẞ', r + 44, pen(`M ${a} 0 L ${a} ${C - 190} C ${a} ${C - 84} ${a + 66} ${t} ${a + 176} ${t} L ${b - 30} ${t} `), slant(b - V * 1.9 - 70, 420, b - V * .9 + 6, C - 20, V * 1.3), pen(`M ${b - 200} ${424} C ${b - 74} ${424} ${b} ${350} ${b} ${212} C ${b} ${76} ${b - 78} ${low} ${b - 180} ${low} C ${b - 214} ${low} ${b - 240} ${low + 6} ${b - 262} ${low + 18}`)); }

  // ---- figures, all of one width
  const W = 560 + grow * .5, fw = 448 + grow * .62, f0 = (W - fw) / 2, f1 = f0 + fw, fig = (ch, ...p) => put(ch, W, ...p);
  fig('0', ring(f0, -OVER, f1, C + OVER));
  { const x = W / 2 + 12; fig('1', stem(x - V / 2, 0, C), poly([x - V / 2 + 4, C], [x - 168 - grow * .2, C - 120], [x - 168 - grow * .2, C - 120 - H * 1.2], [x - V / 2 + 4, C - H * 1.35])); }
  { const a = f0 + V / 2 + 6, b = f1 - V / 2 - 10; fig('2', pen(`M ${a - 8} ${C - 132} C ${a + 30} ${C - 50} ${W / 2 - 70} ${top} ${W / 2 - 4} ${top} C ${b - 50} ${top} ${b} ${C - 96} ${b} ${C - 204} C ${b} ${C - 344} ${W / 2 + 10} ${C * .40} ${f0 + V * .72} ${H * .62}`, { ends: [-4, 0] }), bar(f0, f1 - 4, 0)); }
  { const a = f0 + V / 2, b = f1 - V / 2, y = C * .53; fig('3', pen(`M ${a - 6} ${C - 100} C ${a + 46} ${C - 48} ${W / 2 - 66} ${top} ${W / 2 - 4} ${top} C ${b - 66} ${top} ${b - 18} ${C - 88} ${b - 18} ${C - 178} C ${b - 18} ${y + 62} ${b - 84} ${y} ${W / 2 - 64} ${y}`, { ends: [-4, 0] }), pen(`M ${W / 2 - 64} ${y} C ${b - 70} ${y} ${b} ${y - 64} ${b} ${206} C ${b} ${80} ${b - 82} ${low} ${W / 2 - 14} ${low} C ${W / 2 - 84} ${low} ${a + 30} ${38} ${a - 12} ${94}`, { ends: [0, 4] })); }
  { const x = f1 - V - 70; fig('4', stem(x, 0, C), bar(f0 - 12, f1 + 12, C * .225, H), poly([f0 - 12, C * .225 + 10], [f0 - 12 + V * 1.05, C * .225 + 10], [x + V, C], [x - V * .18, C])); }
  { const a = f0 + V / 2 + 14, b = f1 - V / 2; fig('5', bar(a - V / 2, f1 - 30, C - H), pen(`M ${a} ${C - 10} L ${a - 10} ${C * .50}`, { v: V * .96 }), pen(`M ${a - 14} ${C * .49} C ${a + 44} ${C * .60} ${W / 2 - 40} ${C * .625} ${W / 2 - 4} ${C * .625} C ${b - 70} ${C * .625} ${b} ${C * .50} ${b} ${C * .325} C ${b} ${C * .12} ${b - 88} ${low} ${W / 2 - 20} ${low} C ${W / 2 - 86} ${low} ${a + 20} ${38} ${a - 22} ${90}`, { thin: [[0, .7], [.14, 1], [1, 1]], ends: [0, 4] })); }
  { const six = [...pen(`M ${f1 - V * .5 - 24} ${C - 62} C ${f1 - 110} ${C - 34} ${W / 2 + 60} ${top} ${W / 2 + 26} ${top} C ${f0 + 128} ${top} ${f0 + V / 2} ${C * .74} ${f0 + V / 2} ${C * .40} L ${f0 + V / 2} ${C * .30}`, { ends: [-4, 0] }), ...ring(f0, -OVER, f1, C * .60)]; fig('6', six); fig('9', six.map((c) => c.map((p) => ({ ...p, x: W - p.x, y: C - p.y })))); }
  fig('7', bar(f0 + 4, f1, C - H), slant(f0 + 88 - grow * .1, 0, f1 - V * 1.12, C - H + 4, V * 1.12));
  fig('8', ring(f0 + 16, C * .47 - 6, f1 - 16, C + OVER), ring(f0, -OVER, f1, C * .47 + H - 4));

  // ---- marks
  const d = V * 1.16, comma = (x, y) => poly([x + 6, y + d], [x + d + 4, y + d], [x + d - 4, y - 6, 18], [x + d * .36, y - d * 1.28], [x - d * .24, y - d * 1.16], [x + d * .24, y + 6], [x + 4, y + 8]);
  const turn = ([c], x, y) => [c.map((p) => ({ ...p, x: 2 * x + d - p.x, y: 2 * y - p.y }))];
  const gap = 66 - grow * .1, quote = C - d;
  put('.', d + gap * 2 - 8, dot(gap - 4, 0)); put(',', d + gap * 2 - 8, comma(gap - 4, 0)); put(':', d + gap * 2 - 8, dot(gap - 4, 0), dot(gap - 4, X - d)); put(';', d + gap * 2 - 8, comma(gap - 4, 0), dot(gap - 4, X - d));
  put('…', d * 3 + gap * 4, dot(gap, 0), dot(gap * 2 + d, 0), dot(gap * 3 + d * 2, 0));
  put('!', d + gap * 2 + 8, poly([gap + d * .14 + 2, 216], [gap + d * .86 + 2, 216], [gap + d + 4, C], [gap, C - 8]), dot(gap + 2, 0));
  { const a = 34 + V / 2, b = 400 + grow * .5 - V / 2; put('?', 440 + grow * .5, pen(`M ${a - 4} ${C - 92} C ${a + 40} ${C - 40} ${a + 96} ${top} ${a + 148} ${top} C ${b - 50} ${top} ${b} ${C - 96} ${b} ${C - 186} C ${b} ${C - 330} ${a + 132 + grow * .1} ${C - 320} ${a + 132 + grow * .1} ${216}`, { ends: [-4, 0] }), dot(a + 132 - d / 2 + grow * .1, 0)); }
  put('-', 380, bar(48, 332, 228, H)); put('–', 560, bar(30, 530, 228, H * .95)); put('—', 940, bar(20, 920, 228, H * .95)); put('_', 480, bar(0, 480, -130, H * .8)); G['\u2011'] = G['-'];
  { const y = C * .47, w = W - 96; put('+', W, bar(48, 48 + w, y - H / 2), poly([W / 2 - V * .47, y - w / 2], [W / 2 + V * .47, y - w / 2], [W / 2 + V * .47, y + w / 2], [W / 2 - V * .47, y + w / 2])); put('−', W, bar(48, 48 + w, y - H / 2)); put('=', W, bar(48, 48 + w, y + 46), bar(48, 48 + w, y - 46 - H)); put('±', W, bar(48, 48 + w, y + 40), poly([W / 2 - V * .47, y - 110], [W / 2 + V * .47, y - 110], [W / 2 + V * .47, y + 270], [W / 2 - V * .47, y + 270]), bar(48, 48 + w, 0));
    put('×', W, pen(`M ${W / 2 - 178} ${y - 178} L ${W / 2 + 178} ${y + 178}`, { v: H, h: H }), pen(`M ${W / 2 - 178} ${y + 178} L ${W / 2 + 178} ${y - 178}`, { v: H, h: H })); put('÷', W, bar(48, 48 + w, y - H / 2), dot(W / 2 - d / 2, y + 110), dot(W / 2 - d / 2, y - 110 - d));
    const wedge = [pen(`M ${W - 64} ${y + 218} L ${84} ${y + 8}`, { v: H, h: H }), pen(`M ${W - 64} ${y - 218} L ${84} ${y - 8}`, { v: H, h: H }), poly([60, y - 44], [140, y - 44], [140, y + 44], [60, y + 44])].flat();
    put('<', W, wedge); put('>', W, wedge.map((c) => c.map((p) => ({ ...p, x: W - p.x })).reverse())); put('≤', W, shift(wedge, 0, 60), bar(56, W - 56, 0, H * .9)); put('≥', W, shift(wedge.map((c) => c.map((p) => ({ ...p, x: W - p.x })).reverse()), 0, 60), bar(56, W - 56, 0, H * .9)); }
  put('/', 400, slant(14, -60, 386 - V * .95, C + 40, V * .95)); put('\\', 400, slant(386 - V * .95, -60, 14, C + 40, V * .95)); put('|', 260, bar(130 - V * .42, 130 + V * .42, -160, 980));
  { const p = pen(`M ${300} ${C + 76} C ${190} ${C - 40} ${74 + V / 2} ${C * .74} ${74 + V / 2} ${C * .44} C ${74 + V / 2} ${C * .14} ${190} ${-60} ${300} ${-170}`, { h: V * .9, v: V * .96 }); const back = p.map((c) => c.map((q) => ({ ...q, x: 346 - q.x })).reverse()); put('(', 346, p); put(')', 346, back); }
  { const p = [...poly([92, -140], [92 + V * .9, -140], [92 + V * .9, C + 50], [92, C + 50]), ...bar(92, 290, -140, H * .86), ...bar(92, 290, C + 50 - H * .86, H * .86)]; put('[', 340, p); put(']', 340, p.map((c) => c.map((q) => ({ ...q, x: 340 - q.x })).reverse())); }
  const tick = (x) => poly([x + d * .16, C - 250], [x + d * .8, C - 250], [x + d * .96, C + 6], [x, C]); put("'", d + 96, tick(48)); put('"', d * 2 + 140, tick(48), tick(92 + d));
  put('’', d + 90, comma(44, quote)); put('‚', d + 90, comma(44, 0)); put('‘', d + 90, turn(comma(44, 0), 44, (C - d * 1.28) / 2)); const two = d * 2 + 130;
  put('”', two, comma(44, quote), comma(86 + d, quote)); put('„', two, comma(44, 0), comma(86 + d, 0)); put('“', two, turn(comma(44, 0), 44, (C - d * 1.28) / 2), turn(comma(86 + d, 0), 86 + d, (C - d * 1.28) / 2));
  put('·', d + 130, dot(65, X * .46)); put('•', 420, ring(100, X * .5 - 110, 320, X * .5 + 110, { v: 112, h: 112 }));
  const chev = (x, f) => { const y = X * .46, p = [pen(`M ${x + 190} ${y + 180} L ${x + 50} ${y + 6}`, { v: H, h: H }), pen(`M ${x + 190} ${y - 180} L ${x + 50} ${y - 6}`, { v: H, h: H })].flat(); return f > 0 ? p : p; };
  const flip = (parts, w) => parts.map((c) => c.map((q) => ({ ...q, x: w - q.x })).reverse()); put('‹', 290, chev(20, 1)); put('›', 290, flip(chev(20, 1), 290)); put('«', 480, chev(20, 1), chev(210, 1)); put('»', 480, flip([...chev(20, 1), ...chev(210, 1)], 480));
  { const y = C * .44, head = (w) => [pen(`M ${w - 300} ${y + 232} L ${w - 62} ${y}`, { v: H, h: H }), pen(`M ${w - 300} ${y - 232} L ${w - 62} ${y}`, { v: H, h: H })].flat(), right = [...bar(60, 750, y - H / 2), ...head(840)]; put('→', 840, right); put('←', 840, flip(right, 840)); const rot = (parts, s) => parts.map((c) => { const q = c.map((p) => ({ ...p, x: 300 + (p.y - y), y: s > 0 ? p.x - 60 : 780 - p.x - 60 + 0 })); return s > 0 ? q.reverse() : q; }); put('↑', 600, rot(right, 1)); put('↓', 600, rot(right, -1)); }
  put('%', 830 + grow, ring(36, C - 350, 326 + grow * .3, C + OVER, { v: V * .86, h: H * .86 }), ring(504 + grow * .6, -OVER, 794 + grow * .9, 350, { v: V * .86, h: H * .86 }), slant(196, 0, 634 - V * .9 + grow, C, V * .9));
  put('#', 620, slant(112, 0, 222, C, V * .86), slant(336, 0, 446, C, V * .86), bar(36, 560, 200, H * .9), bar(66, 590, 440, H * .9));
  { const a = 52 + V / 2, b = 690 + grow * .6; put('&', 720 + grow * .6, pen(`M ${b - 20} ${H * .5} C ${b - 210} ${H * .5} ${a + 128} ${C * .58} ${a + 96} ${C - 190} C ${a + 74} ${C - 84} ${a + 126} ${top} ${a + 206} ${top} C ${a + 290} ${top} ${a + 326} ${C - 96} ${a + 300} ${C - 176} C ${a + 262} ${C - 292} ${a} ${C * .46} ${a} ${C * .26} C ${a} ${78} ${a + 82} ${low} ${a + 204} ${low} C ${a + 352} ${low} ${b - 110} ${150} ${b - 96} ${384}`, { v: V * .96, h: H })); }
  put('€', W, pen(`M ${W - 42} ${C - 84} C ${W - 90} ${C - 44} ${W / 2 + 92} ${top} ${W / 2 + 50} ${top} C ${f0 + 120} ${top} ${f0 + 46 + V / 2} ${C * .74} ${f0 + 46 + V / 2} ${C / 2} C ${f0 + 46 + V / 2} ${C * .25} ${f0 + 130} ${low} ${W / 2 + 50} ${low} C ${W / 2 + 96} ${low} ${W - 88} ${44} ${W - 40} ${82}`), bar(18, W - 150, C * .535, H * .8), bar(18, W - 168, C * .36, H * .8));
  put('£', W, pen(`M ${W - 62} ${C - 92} C ${W - 104} ${C - 40} ${W / 2 + 76} ${top} ${W / 2 + 42} ${top} C ${f0 + 124} ${top} ${f0 + 96} ${C - 110} ${f0 + 96} ${C - 212} C ${f0 + 96} ${C * .46} ${f0 + 150} ${200} ${f0 + 44} ${H * .6}`), bar(f0 + 6, f1, 0), bar(f0, W - 130, C * .41, H * .85)); put('$', W, ess(f0, fw, C), poly([W / 2 - V * .38, C - 30], [W / 2 + V * .38, C - 30], [W / 2 + V * .38, C + 96], [W / 2 - V * .38, C + 96]), poly([W / 2 - V * .38, -96], [W / 2 + V * .38, -96], [W / 2 + V * .38, 30], [W / 2 - V * .38, 30]));
  put('°', 380, ring(54, C - 268, 326, C + OVER, { v: V * .82, h: H * .82 })); put('*', 430, [0, 60, 120].flatMap((g) => { const q = g * Math.PI / 180 + Math.PI / 2, c = Math.cos(q) * 160, s = Math.sin(q) * 160; return pen(`M ${215 - c} ${C - 160 - s} L ${215 + c} ${C - 160 + s}`, { v: H * .9, h: H * .9 }); }));
  { put('@', 940, ring(44, -150, 896, C + 10, { v: V * .8, h: H * .8 }), ring(270, 90, 620, 470, { v: V * .86, h: H * .86 }), poly([620 - V * .86, 110], [700, 110], [700, 110 + H * .8], [620, 110 + H * .8], [620, 470], [620 - V * .86, 470])); }
  { const star = Array.from({ length: 10 }, (_, k) => { const g = Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? 142 : 330; return [340 + Math.cos(g) * q, C * .46 + Math.sin(g) * q]; }); put('★', 680, poly(...star)); }
  { const w = 760; put('✓', w, pen(`M 90 ${C * .42} L ${290} ${C * .12} L 290 ${C * .12}`, { v: H * 1.1, h: H * 1.1 }), pen(`M ${262} ${C * .10} L ${650} ${C * .84}`, { v: H * 1.1, h: H * 1.1 })); }
  // Joined letters of other languages
  { const o = G.o.adv, e = G.e.adv; put('œ', o + e - 96, G.o.parts, shift(G.e.parts, o - 96)); put('æ', G.a.adv + e - 118, G.a.parts, shift(G.e.parts, G.a.adv - 118)); put('Œ', 1010 + grow, ring(OC, -OVER, OC + 600, C + OVER), stem(560, 0, C), bar(560, 950 + grow * .5, 0), bar(560, 920 + grow * .5, C * .5 - H * .46), bar(560, 946 + grow * .5, C - H)); put('Æ', 950 + grow, slant(8, 0, 380, C, V * 1.14), stem(470, 0, C), bar(200, 500, C * .255), bar(470, 900 + grow * .4, 0), bar(470, 870 + grow * .4, C * .5 - H * .46), bar(390, 896 + grow * .4, C - H)); }
  { const w = 430 + grow * .5; put('Þ', Lc + w + 40, stem(Lc, 0, C, V), lobe(Lc + V * .5, Lc + w, C * .2, C * .84)); const r = L + 438 + grow * .74; put('þ', r + O, stem(L, DESC, ASC), bowl(L, r, true)); }
  const flat = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v[0][0]) ? v.flat() : v]));
  const accent = (k, c) => { // k: size, c: capital; sits on y = 0, centred on x = 0
    const dd = V * (c ? 1.06 : 1.08), g = 46 - grow * .1, a = (x) => poly([x - 54, 0], [x + 26 + grow * .2, 0], [x + 96 + grow * .2, 148], [x - 10, 148]), w = H * .9;
    return flat({ diaeresis: [dot(-g - dd, 0, dd), dot(g, 0, dd)], dotabove: [dot(-dd / 2, 0, dd)], acute: [a(0)], dblacute: [a(-76), a(66)], grave: [a(0).map((c) => c.map((p) => ({ ...p, x: -p.x })).reverse())],
      circumflex: [pen(`M -116 20 L 0 130 L 0 130`, { v: w, h: w }), pen(`M 116 20 L 0 130`, { v: w, h: w })].flat(), caron: [pen(`M -116 130 L 0 20`, { v: w, h: w }), pen(`M 116 130 L 0 20`, { v: w, h: w })].flat(),
      tilde: pen(`M -128 30 C -92 110 -50 108 0 72 C 50 36 92 36 128 116`, { v: w * .9, h: w * .9 }), macron: [bar(-122, 122, 30, w * .9)], breve: pen(`M -104 130 C -96 20 96 20 104 130`, { v: w * .9, h: w * .9 }), ring: ring(-84, -6, 84, 162, { v: w * .76, h: w * .76 }),
      cedilla: pen(`M 6 20 L -8 -52 C 74 -52 86 -190 -14 -190 C -40 -190 -58 -186 -76 -178`, { v: w * .8, h: w * .8 }), ogonek: pen(`M 30 14 C -60 -60 -54 -182 24 -182 C 44 -182 56 -178 70 -170`, { v: w * .84, h: w * .84 }), comma: [poly([-34, -60], [44, -60], [10, -206], [-44, -206])] }); };
  return { G, accent, V, H };
}
