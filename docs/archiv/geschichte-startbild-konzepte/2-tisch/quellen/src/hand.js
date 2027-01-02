// Stift, Papier und Handschrift: alles, womit die Mannschaft ihre Karte malt.
const TAU = Math.PI * 2;
function rng(seed) { let a = seed >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.to = (a, b) => a + (b - a) * f(); f.pick = (list) => list[Math.floor(f() * list.length)]; f.yes = (p) => f() < p; return f; }
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const fade = (t) => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => fade(clamp((x - a) / (b - a)));
function noise(x, y = 0) { const i = Math.floor(x), j = Math.floor(y), u = fade(x - i), v = fade(y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; }

let P, I, R = rng(7); // Buntstift, Tusche, Zufall
const setLayers = (p, i) => { P = p; I = i; };
const trace = (g, pts, closed = true) => { g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); if (closed) g.closePath(); };
/** Catmull-Rom durch die Punkte. */
function curve(pts, step = 6, closed = false) {
  const n = pts.length, at = (i) => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)], out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], m = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < m; k++) { const t = k / m, f = (j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); out.push([f(0), f(1)]); } }
  if (!closed) out.push(pts[n - 1]); return out;
}
function dense(pts, step) { const out = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < m; k++) out.push([lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m)]); } out.push(pts.at(-1)); return out; }
/** Ein Strich von Hand: zittert, wird dicker und dünner. */
function line(g, pts, w = 1.6, c = '#1f2b38', { wob = .7, closed = false, a = 1, step = 9, press = .5 } = {}) {
  if (closed) pts = [...pts, pts[0]];
  const s = R() * 999, d = dense(pts, step).map(([x, y], k) => [x + noise(s + k * .55, 3) * wob, y + noise(s + k * .55, 9) * wob]);
  g.strokeStyle = c; g.globalAlpha = a; g.lineCap = g.lineJoin = 'round';
  const chunk = Math.max(2, Math.ceil(d.length / Math.max(1, Math.round(d.length / 3))));
  for (let k = 0; k < d.length - 1; k += chunk) { g.lineWidth = w * (1 + press * noise(s + k * .31, 20)); g.beginPath(); g.moveTo(...d[k]); for (let j = k + 1; j <= Math.min(d.length - 1, k + chunk); j++) g.lineTo(...d[j]); g.stroke(); }
  g.globalAlpha = 1;
}
/** Nimmt alles weg, was unter einem Ding liegt. */
function clear(pts) { for (const g of [P, I]) { g.globalCompositeOperation = 'destination-out'; trace(g, pts); g.fill(); g.globalCompositeOperation = 'source-over'; } }
/** Fläche mit dem Buntstift: erst dünn, dann Strich an Strich. */
function shade(pts, c, { ang = -.9, gap = 2.6, w = 2, a = .55, base = .38, k = 1 } = {}) {
  if (k <= .02) return; P.save(); trace(P, pts); P.clip(); P.fillStyle = c; P.globalAlpha = base * k; P.fill();
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = Math.hypot(x1 - x0, y1 - y0) / 2 + 2, cs = Math.cos(ang), sn = Math.sin(ang); P.strokeStyle = c; P.lineCap = 'round';
  for (let t = -r; t < r; t += gap * (.7 + .6 * R())) { const e = R() * .25; P.globalAlpha = a * k * (.55 + .6 * R()); P.lineWidth = w * (.7 + .6 * R()); P.beginPath(); P.moveTo(mx + cs * -r * (1 - e) - sn * t, my + sn * -r * (1 - e) + cs * t); P.lineTo(mx + cs * r + -sn * (t + R() * gap * .8), my + sn * r + cs * (t + R() * gap * .8)); P.stroke(); }
  P.restore(); P.globalAlpha = 1;
}
const grow = (pts, d) => { const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length; return pts.map(([x, y]) => { const l = Math.hypot(x - mx, y - my) || 1; return [x + (x - mx) / l * d, y + (y - my) / l * d]; }); };

// ---- Handschrift: jeder Buchstabe ein paar Striche, Höhe 8.5, x-Höhe 5. '!' heißt eckig.
const G = {
  a: [5.2, '4.3,4.4 2.6,5.1 .9,3.7 .6,1.7 1.7,.1 3.3,.9 4.3,3.2', '!4.4,4.9 4.3,1 5,.1'], b: [5, '!.8,8.4 .8,.2', '.8,3.3 2.4,5 4.1,3.7 4,1.3 2.4,0 .8,1'], c: [4.4, '4,4.4 2.6,5.1 .9,3.6 .8,1.5 2.2,0 4.1,.8'],
  d: [5.2, '4.2,4.2 2.5,5.1 .9,3.7 .6,1.6 1.9,0 3.5,.9 4.2,2.6', '!4.4,8.5 4.3,.1'], e: [4.7, '.8,2.6 3.9,2.9 3.4,4.8 2,5 .8,3.6 .8,1.4 2.3,0 4.1,.7'], f: [3.6, '3.4,8 2.3,8.5 1.5,7 1.4,0', '!.2,4.8 3,5'],
  g: [5.1, '4.2,4.4 2.5,5.1 .9,3.7 .7,1.9 2,.5 3.5,1.2 4.2,3', '4.4,4.9 4.3,-1 3,-2.7 .9,-2'], h: [5, '!.8,8.4 .7,0', '.8,3.2 2.5,5 3.9,4.1 4,0'], i: [2, '!1,4.9 1,.1', '!1,6.8 1.1,7.1'], j: [2.4, '1.5,4.9 1.5,-1.2 .6,-2.5 -.6,-2', '!1.5,6.8 1.6,7.1'],
  k: [4.6, '!.8,8.4 .7,0', '!3.9,5 .9,2.4 4.2,0'], l: [2.2, '.9,8.5 .9,1 1.9,.1'], m: [7.4, '!.8,4.9 .7,0', '.8,3.3 2.2,5 3.4,4 3.5,0', '3.5,3.3 5,5 6.3,4 6.4,0'], n: [5, '!.8,4.9 .7,0', '.8,3.2 2.5,5 3.9,4.1 4,0'],
  o: [5.1, '2.6,5 .9,4 .7,1.6 2.3,0 4.1,1 4.3,3.5 2.6,5'], p: [5, '!.8,4.9 .7,-2.6', '.8,3.6 2.4,5 4.1,3.7 4,1.3 2.4,0 .8,1'], q: [5.1, '4.2,4.4 2.5,5.1 .9,3.7 .7,1.6 2,.1 3.5,1 4.2,3', '!4.4,4.9 4.3,-2.6'],
  r: [3.7, '!.8,4.9 .7,0', '.8,3 2,4.8 3.3,4.6'], s: [4.2, '3.6,4.5 2.3,5.1 1,4.2 2,2.8 3.5,1.7 2.5,.1 .6,.6'], t: [3.5, '1.5,7.6 1.4,1.2 2.2,0 3.3,.5', '!.2,5 3,5.1'], u: [5, '.8,4.9 .7,1.3 2,0 3.5,1 4,3', '!4.1,4.9 4.1,.1'],
  v: [4.5, '!.4,4.9 2.1,.1 4.1,5'], w: [6.6, '!.4,4.9 1.8,.1 3.3,4 4.7,.1 6.2,5'], x: [4.5, '!.6,4.9 4,.1', '!4,5 .5,0'], y: [4.6, '!.5,4.9 2.3,.6', '!4.2,5 1.2,-2.6'], z: [4.4, '!.6,4.8 3.9,4.9 .6,.1 4.1,.2'],
  A: [6.2, '!.3,0 3,8.4 5.6,0', '!1.3,2.9 4.8,3'], B: [5.6, '!.9,8.3 .8,.1', '.8,8.3 3.6,8.2 3.9,5.6 1,4.5', '1,4.5 4.4,4.2 4.6,.9 .8,.1'], C: [5.6, '5,7.4 3.2,8.5 1,6.4 .9,2.2 2.8,0 5.1,1.2'], D: [6, '!.9,8.3 .8,.1', '.7,8.3 3.6,7.7 5.2,4.4 3.6,.8 .8,.1'],
  E: [5, '!4.4,8.3 .9,8.2 .8,.1 4.5,.2', '!.9,4.4 3.8,4.5'], F: [4.8, '!4.4,8.3 .9,8.2 .8,0', '!.9,4.3 3.7,4.4'], G: [6.1, '5.2,7.3 3.3,8.5 1,6.4 .9,2.2 3,0 5.2,1.4 5.3,3.9', '!3.4,3.9 5.6,4'], H: [5.9, '!.9,8.4 .8,0', '!5.1,8.4 5,0', '!.9,4.3 5,4.4'],
  I: [2, '!1,8.4 1,0'], J: [4.1, '3.2,8.4 3.2,1.6 1.9,0 .3,1.1'], K: [5.4, '!.9,8.4 .8,0', '!4.9,8.4 1,3.9 5.1,0'], L: [4.6, '!.9,8.4 .8,.1 4.4,.2'], M: [7.4, '!.7,0 1.2,8.3 3.7,2.6 6.2,8.4 6.7,0'], N: [6.1, '!.8,0 .9,8.3 5.1,.1 5.2,8.4'],
  O: [6.3, '3.2,8.5 1,6.6 .8,2.3 2.9,0 5.3,1.8 5.5,6.1 3.2,8.5'], P: [5.2, '!.9,8.3 .8,0', '.8,8.3 4,8 4.3,5 .9,3.9'], Q: [6.4, '3.2,8.5 1,6.6 .8,2.3 2.9,0 5.3,1.8 5.5,6.1 3.2,8.5', '!3.6,2 6,-.6'], R: [5.5, '!.9,8.3 .8,0', '.8,8.3 4,8 4.2,5 .9,4', '!2.3,4 5.1,0'],
  S: [5, '4.4,7.4 2.8,8.5 .9,7 1.9,4.9 3.9,3.7 4,1.1 2.2,0 .5,1.1'], T: [5.2, '!.2,8.2 5,8.4', '!2.6,8.2 2.5,0'], U: [5.9, '.9,8.4 .8,2.2 2.5,0 4.7,1.4 5,8.4'], V: [5.5, '!.3,8.4 2.7,0 5.2,8.4'], W: [7.8, '!.3,8.4 2,.1 3.9,6.4 5.7,.1 7.5,8.4'],
  X: [5.3, '!.5,8.4 4.9,0', '!4.8,8.4 .4,0'], Y: [5.1, '!.4,8.4 2.6,4 4.8,8.4', '!2.6,4 2.5,0'], Z: [5.1, '!.5,8.2 4.6,8.3 .4,.1 4.8,.2'],
  ß: [5, '.8,0 .9,6.9 2.2,8.5 3.6,7.2 2.4,4.8 4.2,3.2 3.9,.7 2,.2'], 0: [5.2, '2.7,8.4 .9,6 .9,2.2 2.5,0 4.3,2 4.3,6.4 2.7,8.4'], 1: [3.4, '!.5,6.5 2.2,8.4 2.1,0'], 2: [5, '.7,6.7 2.3,8.5 4,7 3.2,4.2 .6,.2', '!.6,.2 4.5,.3'], 3: [4.9, '.7,7.6 2.6,8.5 4,6.9 1.8,4.6', '1.8,4.6 4.3,3.8 3.9,.8 2,0 .4,.9'],
  4: [5.2, '!3.4,0 3.5,8.4 .4,2.7 4.9,2.8'], 5: [5, '!4.3,8.3 1.2,8.2 .9,4.7', '.9,4.7 3.2,5.2 4.3,3 3,.2 .6,.7'], 6: [5, '3.8,8.2 1.4,5.5 .8,2.2 2.5,0 4.2,1.7 3.2,4.3 1,3.4'], 7: [4.7, '!.4,8.2 4.3,8.3 1.7,0', '!1.3,4.2 3.9,4.4'], 8: [5, '2.6,4.6 .9,6.5 2.5,8.5 4.1,6.8 2.6,4.6 .8,2.1 2.5,0 4.3,2 2.6,4.6'], 9: [5, '4,6.3 2.3,4 .8,6 2.4,8.5 4.1,6.6 3.6,2.6 1.9,0'],
  '.': [2, '!1,.1 1.2,.4'], ',': [2.1, '!1.3,.6 .6,-1.2'], ':': [2, '!1,.3 1.1,.6', '!1,3.9 1.1,4.2'], '!': [2.1, '!1.1,8.4 1,2.4', '!1,.1 1.1,.4'], '?': [4.5, '.6,6.9 2.3,8.5 3.9,6.7 2.2,4.3 2,2.3', '!2,.1 2.1,.4'], '-': [3.8, '!.6,3.2 3.2,3.3'], '+': [4.6, '!.5,3.3 4.1,3.4', '!2.3,5.2 2.3,1.5'], '/': [3.6, '!.2,-.6 3.3,8.6'], '(': [2.6, '2.2,9 .8,5.5 .9,2.2 2.3,-1'], ')': [2.6, '.4,9 1.8,5.5 1.7,2.2 .3,-1'], '„': [3, '!1,.8 .4,-1', '!2.2,.8 1.6,-1'], '“': [3, '!.6,8.8 1,7.2', '!1.8,8.8 2.2,7.2'], '→': [7, '!.5,3.4 6.2,3.5', '!4.3,5.4 6.4,3.5 4.2,1.5'], "'": [1.4, '!.8,8.6 .6,7'], '=': [4.4, '!.5,4.2 3.9,4.3', '!.5,2.3 3.9,2.4'],
};
for (const [u, b] of ['äa', 'öo', 'üu', 'ÄA', 'ÖO', 'ÜU'].map((s) => [...s])) { const [w, ...d] = G[b], h = b > 'Z' ? 6.7 : 9.7; G[u] = [w, ...d, `!${w * .32},${h} ${w * .33},${h + .3}`, `!${w * .66},${h} ${w * .67},${h + .3}`]; }
const words = (text, size) => [...text].reduce((s, ch) => s + (ch === ' ' ? 3 : G[ch]?.[0] ?? 4) + .9, 0) * size / 10;
/** Schreibt auf eine Ebene; `size` ist die Höhe von Ober- bis Unterlänge. */
function write(g, text, x, y, size = 30, { c = '#22344d', w = size * .085, turn = 0, align = 'left', a = 1, wob = .5, path } = {}) {
  const k = size / 10, whole = words(text, size); let at = align === 'center' ? -whole / 2 : align === 'right' ? -whole : 0; const cs = Math.cos(turn), sn = Math.sin(turn), drift = R() * 99;
  for (const ch of text) {
    if (ch === ' ') { at += 3.9 * k; continue; } const glyph = G[ch]; if (!glyph) { console.warn('fehlt', ch); at += 4 * k; continue; }
    const lean = .09 + .07 * (R() - .5), big = k * (1 + .07 * (R() - .5)), up = noise(drift + at / size * .7) * size * .035, tilt = (R() - .5) * .07;
    for (const stroke of glyph.slice(1)) { const hard = stroke[0] === '!', raw = stroke.replace('!', '').split(' ').map((p) => p.split(',').map(Number)), pts = (hard ? raw : curve(raw, .8)).map(([px, py]) => { const a_ = at + (px + py * lean) * big, b_ = -(py * big + px * tilt * big + up); if (path) { const q = path(a_ + (align === 'center' ? 0 : 0)); return [x + q[0] + b_ * -Math.sin(q[2]), y + q[1] + b_ * Math.cos(q[2])]; } return [x + a_ * cs - b_ * sn, y + a_ * sn + b_ * cs]; });
      line(g, pts, w, c, { wob: wob * size * .012, a, step: size * .09, press: .28 }); }
    at += (glyph[0] + .9) * k;
  }
  return whole;
}
