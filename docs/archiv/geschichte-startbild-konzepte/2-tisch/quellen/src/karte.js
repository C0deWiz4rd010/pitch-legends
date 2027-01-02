// Die Karte von Unterhafen: Ufer, Straßen und die Orte der Geschichte stehen fest, alles andere wird ausgewürfelt.
const W = 2700, H = 1800;
const INK = '#26313f', PENCIL = '#77736b';
const PLACE = { own: [905, 1335], light: [1655, 850], nord: [1120, 640], yard: [590, 905], west: [300, 1440], east: [1455, 1490], fish: [1075, 1085], station: [700, 1600] };
// Wo die Mannschaft schon war, dort ist Farbe auf dem Papier.
const KNOWN = [[905, 1290, 620], [1120, 600, 400], [1655, 900, 430], [590, 900, 400], [1300, 1080, 420]];
const UNKNOWN = [[300, 1450, 250], [1455, 1500, 250]];
function known(x, y) { let k = 0; for (const [a, b, r] of KNOWN) k = Math.max(k, smooth(r * 1.08, r * .8, Math.hypot(x - a, y - b))); for (const [a, b, r] of UNKNOWN) k *= smooth(r * .62, r * 1.02, Math.hypot(x - a, (y - b) * 1.15)); return k; }
/** Wie weit überhaupt schon jemand gezeichnet hat. */
const drawn = (x, y) => Math.max(known(x, y), smooth(1900, 1500, Math.hypot(x - 1000, (y - 1150) * 1.25)));

const SOUTH = [[-40, 1090], [120, 1080], [300, 1035], [420, 1000], [520, 985], [700, 1000], [860, 1035], [960, 1050], [1080, 1048], [1210, 1062], [1330, 1078], [1420, 1050], [1500, 985], [1560, 930], [1600, 860], [1660, 800], [1740, 795], [1775, 850], [1750, 930], [1715, 1010], [1725, 1110], [1800, 1200], [1930, 1270], [2120, 1330], [2400, 1370], [2760, 1400]];
const NORTH = [[2760, 210], [2400, 250], [2100, 320], [1850, 350], [1620, 410], [1480, 500], [1420, 610], [1380, 700], [1290, 745], [1150, 760], [960, 752], [800, 742], [640, 760], [450, 800], [240, 835], [90, 842], [-40, 846]];
const DOCKS = [ // Hafenbecken mit geraden Kaimauern
  [[930, 1010], [1012, 1012], [1018, 1205], [1100, 1210], [1100, 1262], [938, 1258]], [[400, 980], [452, 975], [466, 1120], [414, 1126]], [[636, 990], [690, 992], [694, 1090], [640, 1090]],
  [[860, 770], [930, 772], [926, 596], [852, 594]], [[1235, 770], [1310, 750], [1290, 580], [1216, 588]],
];
const FLEET = [[1060, 1235], [1085, 1310], [1130, 1380], [1120, 1470], [1160, 1560], [1230, 1640], [1240, 1740], [1270, 1840]];
const AVENUES = [ // Name und Lauf der großen Straßen
  { n: 'Werftstraße', p: [[-30, 1210], [160, 1205], [360, 1170], [560, 1150], [740, 1160], [880, 1290], [1000, 1310], [1190, 1275], [1370, 1190], [1500, 1125], [1536, 1040], [1572, 950], [1640, 915]] },
  { n: 'Lotsenallee', p: [[740, 1160], [745, 1290], [720, 1420], [735, 1560], [800, 1700], [820, 1840]] },
  { n: 'Deichweg', p: [[1370, 1190], [1520, 1240], [1700, 1310], [1900, 1400], [2200, 1470], [2760, 1530]] },
  { n: 'Kranstraße', p: [[-30, 700], [200, 690], [480, 655], [720, 560], [1060, 500], [1330, 430], [1500, 330], [1800, 180], [2100, 60]] },
  { n: 'Nach Oberhafen', p: [[1060, 500], [1040, 330], [1090, 150], [1060, -30]] },
  { n: 'Hafenring', p: [[740, 1560], [900, 1540], [1050, 1500], [1210, 1480], [1420, 1400], [1520, 1240]] },
  { n: 'Gleisweg', p: [[1210, 1480], [1380, 1620], [1560, 1680], [1900, 1700], [2400, 1690], [2760, 1720]] },
];
const RAIL = [[-40, 1650], [180, 1640], [420, 1655], [640, 1640], [860, 1625], [1100, 1660], [1350, 1740], [1560, 1840]];
const TRAM = [[735, 1560], [722, 1420], [742, 1290], [800, 1215], [900, 1292], [1000, 1310], [1190, 1275], [1370, 1190], [1490, 1130], [1530, 1060]];
// Das Telefon zeigt einen anderen Ausschnitt, darum steht der Käfig dort an der anderen Seite der Werft.
const HANDY = !!globalThis.HANDY, KAEFIG = HANDY ? [690, 1148] : [196, 1152];
/** Was geschrieben wird, steht hier zuerst: Häuser, Bäume und Möwen halten diese Flächen frei. */
const TEXTE = [];
const textBox = ({ text, x, y, size, turn = 0 }) => { const w = words(text, size), d = Math.sin(turn) * w; return [x - 4, y - size + Math.min(0, d) - 2, x + w * Math.cos(turn) + 4, y + size * .28 + Math.max(0, d)]; };
const meets = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3], onText = (...b) => TEXTE.some((t) => meets(t.box, b)) || onRoad.some((t) => meets(t.box, b));
const PARKS = [ // [Umriss, Art]
  [[[1160, 1330], [1260, 1300], [1390, 1310], [1400, 1380], [1260, 1450], [1160, 1440], [1150, 1380]], 'park'], [[[30, 1490], [230, 1510], [420, 1560], [420, 1628], [20, 1625]], 'kleingarten'],
  [[[1740, 1130], [1900, 1215], [2120, 1290], [2420, 1335], [2760, 1365], [2760, 1440], [2420, 1410], [2100, 1375], [1860, 1310], [1700, 1220]], 'deich'], [[[1660, 1480], [1900, 1480], [2300, 1560], [2300, 1660], [1900, 1660], [1660, 1640]], 'wald'],
];
const turnRight = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) > 0 ? p : p.slice().reverse();
const water = curve([...SOUTH], 12).concat(curve([...NORTH], 12)); // ein einziger Umriss

// ---- wo noch Platz ist
const CELL = 4, GW = W / CELL | 0, GH = H / CELL | 0, full = new Uint8Array(GW * GH);
(() => { const c = new OffscreenCanvas(GW, GH), g = c.getContext('2d', { willReadFrequently: true }); g.scale(1 / CELL, 1 / CELL); g.fillStyle = g.strokeStyle = '#000';
  trace(g, water); g.fill(); g.lineWidth = 26; g.stroke(); for (const d of DOCKS) { trace(g, d); g.fill(); g.lineWidth = 22; g.stroke(); }
  g.lineWidth = 46; g.lineJoin = 'round'; trace(g, FLEET, false); g.stroke(); for (const { p } of AVENUES) { g.lineWidth = 30; trace(g, curve(p), false); g.stroke(); } g.lineWidth = 30; trace(g, curve(RAIL), false); g.stroke(); g.lineWidth = 20; trace(g, curve(TRAM), false); g.stroke();
  for (const [p] of PARKS) { trace(g, p); g.fill(); g.lineWidth = 12; g.stroke(); }
  const box = (x, y, w, h) => g.fillRect(x - w / 2, y - h / 2, w, h); box(905, 1390, 330, 200); box(1690, 890, 200, 260); box(1120, 620, 330, 190); box(590, 1060, 400, 150); box(300, 1440, 230, 120); box(1455, 1490, 230, 120); box(1075, 1120, 130, 90); box(700, 1600, 150, 60); HANDY ? box(1086, 1622, 400, 84) : box(965, 1735, 600, 130); box(1640, 1036, 190, 110); box(KAEFIG[0] + 92, KAEFIG[1] - 38, 210, 100);
  const d = g.getImageData(0, 0, GW, GH).data; for (let i = 0; i < full.length; i++) full[i] = d[i * 4 + 3] > 90 ? 1 : 0; })();
const free = (x0, y0, x1, y1) => { const a = x0 / CELL | 0, b = x1 / CELL | 0, c = y0 / CELL | 0, d = y1 / CELL | 0; if (a < 0 || c < 0 || b >= GW || d >= GH) return false; for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) if (full[y * GW + x]) return false; return true; };
const houses = new Uint8Array(GW * GH), freeOf = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0 / CELL | 0); y <= Math.min(GH - 1, y1 / CELL | 0); y++) for (let x = Math.max(0, x0 / CELL | 0); x <= Math.min(GW - 1, x1 / CELL | 0); x++) if (houses[y * GW + x]) return false; return true; };
const mark = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0 / CELL | 0); y <= Math.min(GH - 1, y1 / CELL | 0); y++) for (let x = Math.max(0, x0 / CELL | 0); x <= Math.min(GW - 1, x1 / CELL | 0); x++) houses[y * GW + x] = 1; };
const take = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0 / CELL | 0); y <= Math.min(GH - 1, y1 / CELL | 0); y++) for (let x = Math.max(0, x0 / CELL | 0); x <= Math.min(GW - 1, x1 / CELL | 0); x++) full[y * GW + x] = 1; };
const things = []; const put = (y, draw) => things.push({ y, draw });

// ---- Häuser
const BRICK = ['#b0503a', '#c46a45', '#9c4a3c', '#cf8350'], PLASTER = ['#e0b45c', '#d9c7a0', '#8fb3c4', '#d98f78', '#a9bb86', '#e9d9b0', '#c9a0a8', '#6f9fb8'], ROOF = ['#a8452f', '#b9583a', '#5c6a78', '#7a4a3c', '#4f6f74', '#8d3f33'], GREEN = ['#6f9a4a', '#88ad52', '#5b8a55', '#9fbb5a', '#4f7f4c'];
const tone = (k) => k > .5 ? INK : PENCIL;
function wall(pts, c, k, o = {}) { clear(pts); if (k > .02) shade(pts, c, { k, gap: 2.4, w: 1.7, ...o }); line(I, pts, o.w1 ?? 1.5, tone(k), { closed: true, wob: .55, a: .55 + .4 * k }); }
const quad = (x0, y0, x1, y1, a0, a1, b0, b1) => { const f = (a, b) => [lerp(x0, x1, a), lerp(y0, y1, a) - b]; return [f(a0, b0), f(a1, b0), f(a1, b1), f(a0, b1)]; };
function panes(x0, y0, x1, y1, h, cols, rows, k, { low = .14, high = .9, arch = false, door = true, big = .5 } = {}) {
  const dark = tone(k), cw = 1 / (cols + .35), ch = (high - low) / rows, mid = door ? Math.floor(R() * cols) : -1;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = (c + .42) * cw, b = (low + r * ch) * h; if (r === 0 && c === mid) { const q = quad(x0, y0, x1, y1, a, a + cw * .55, 0, ch * h * 1.0); if (k > .3) shade(q, R.pick(['#7a4a2c', '#2f6f86', '#9a3f34', '#3d6b4c']), { k, base: .8, gap: 2 }); line(I, q, 1.1, dark, { closed: true, wob: .3 }); continue; }
    const q = quad(x0, y0, x1, y1, a, a + cw * big, b + ch * h * .2, b + ch * h * .78); trace(I, q); I.fillStyle = R.yes(.16) && k > .5 ? '#e8b63c' : dark; I.globalAlpha = R.yes(.75) ? .78 : .45; I.fill(); I.globalAlpha = 1; }
}
const DX = 9, DY = 8;
function chimney(x, y, k, smoke) { const q = [[x - 2.5, y], [x - 2.5, y - 9], [x + 2.5, y - 9], [x + 2.5, y]]; wall(q, '#8a4a38', k, { w1: 1.2 }); if (smoke) line(I, curve([[x, y - 11], [x + 4, y - 17], [x + 1, y - 23], [x + 7, y - 30], [x + 5, y - 36]], 3), 1, '#6c7a86', { wob: .6, a: .7 }); }
function house(kind, x0, y0, x1, y1, h, k) {
  const w = x1 - x0, c = k > .3 ? R.pick(kind === 'brick' ? BRICK : PLASTER) : PENCIL, r = R.pick(ROOF), dark = tone(k), deep = (p, d = 1) => [p[0] + DX * d, p[1] - DY * d];
  const side = quad(x0, y0, x1, y1, 0, 1, 0, h), br = side[1], tr = side[2], tl = side[3];
  if (kind === 'gable') { // Altstadthaus mit dem Giebel zur Straße
    const g = R.to(13, 19), m = [(tl[0] + tr[0]) / 2, (tl[1] + tr[1]) / 2 - g], form = R.pick(['steps', 'plain', 'bell', 'plain']);
    wall([br, deep(br), deep(tr), tr], r, k, { ang: 1.4 }); wall([tr, deep(tr), deep(m, 1.15), m], r, k, { ang: .2, base: .6 });
    let top; if (form === 'steps') { top = [tr]; for (let i = 1; i <= 3; i++) { const a = lerp(tr[0], m[0], i / 3.6), b = lerp(tr[1], m[1], i / 3.2); top.push([top.at(-1)[0], b], [a, b]); } const l = top.slice().reverse().map(([x, y]) => [2 * m[0] - x, y]); top = [...top, ...l]; } else if (form === 'bell') top = curve([tr, [tr[0] - 1, tr[1] - g * .35], [lerp(tr[0], m[0], .5), lerp(tr[1], m[1], .55)], m, [lerp(tl[0], m[0], .5), lerp(tl[1], m[1], .55)], [tl[0] + 1, tl[1] - g * .35], tl], 3); else top = [tr, m, tl];
    wall([side[0], br, ...top], c, k, { ang: -1.2 }); panes(x0, y0, x1, y1, h, w > 24 ? 3 : 2, h > 34 ? 3 : 2, k); const o = [m[0], m[1] + g * .62]; trace(I, [[o[0] - 1.8, o[1] - 2], [o[0] + 1.8, o[1] - 2], [o[0] + 1.8, o[1] + 2], [o[0] - 1.8, o[1] + 2]]); I.fillStyle = dark; I.fill();
    if (R.yes(.3)) chimney(m[0] + 9, m[1] + 2, k, R.yes(.35) && k > .6);
  } else if (kind === 'flat') { // Wohnblock
    wall([br, deep(br, 1.2), deep(tr, 1.2), tr], c, k, { ang: 1.4, base: .55 }); wall([tl, tr, deep(tr, 1.2), deep(tl, 1.2)], '#8c9296', k, { base: .25 }); wall(side, c, k, { ang: -1.3, base: .28 }); panes(x0, y0, x1, y1, h, Math.round(w / 9), Math.round(h / 10.5), k, { low: .04, high: .96, big: .55 });
    if (R.yes(.6) && k > .2) { const a = .3 + R() * .4, q = quad(x0, y0, x1, y1, a, a + .16, 4, h - 3); shade(q, R.pick(['#d98f3c', '#4f86b5', '#b9583a']), { k, base: .6 }); for (let i = 1; i < h / 10.5; i++) line(I, [q[0], q[1]].map(([x, y]) => [x, y - i * 10.5 + 3]), 1, dark, { wob: .3 }); }
    for (let i = 0; i < 3; i++) if (R.yes(.6)) { const a = R.to(.1, .9), p = [lerp(tl[0], tr[0], a) + 6, lerp(tl[1], tr[1], a) - 4]; line(I, [p, [p[0], p[1] - 7]], 1, dark, { wob: .2 }); line(I, [[p[0] - 3, p[1] - 6], [p[0] + 3, p[1] - 7]], 1, dark, { wob: .2 }); }
  } else if (kind === 'hall') { // Halle mit Sägezahndach
    wall(side, c, k, { ang: -1.3 }); const n = Math.max(2, Math.round(w / 17)); for (let i = 0; i < n; i++) { const a = [lerp(tl[0], tr[0], i / n), lerp(tl[1], tr[1], i / n)], b = [lerp(tl[0], tr[0], (i + 1) / n), lerp(tl[1], tr[1], (i + 1) / n)], t = [b[0] - 1, b[1] - 11]; wall([a, t, deep(t), deep(a)], r, k, { ang: .1 }); wall([a, b, t], c, k); } wall([br, deep(br), deep(tr), tr], c, k, { ang: 1.4, base: .55 });
    const q = quad(x0, y0, x1, y1, .15, .15 + 14 / w, 0, h * .7); wall(q, '#4f86b5', k, { ang: 0, gap: 3 }); panes(x0, y0, x1, y1, h, Math.round(w / 11), 1, k, { low: .5, high: .95, door: false, big: .7 });
  } else { // Traufe zur Straße: Reihenhaus, Backstein, Landhaus
    const g = kind === 'villa' ? 15 : R.to(10, 14), cut = kind === 'villa' ? .24 : 0, a = [lerp(tl[0], tr[0], cut) + DX * .55, lerp(tl[1], tr[1], cut) - g], b = [lerp(tl[0], tr[0], 1 - cut) + DX * .55, lerp(tl[1], tr[1], 1 - cut) - g];
    wall([br, deep(br), deep(tr), cut ? tr : b, tr], c, k, { ang: 1.4, base: .55 }); if (cut) wall([tr, deep(tr), b], r, k, { base: .6, ang: 1.2 });
    wall(side, c, k, { ang: -1.2 }); wall([[tl[0] - 2, tl[1] + 1], [tr[0] + 1.5, tr[1] + 1], b, a], r, k, { ang: R.pick([1.35, 1.5, -.2]), gap: 2.3, base: .5 });
    if (R.yes(.5)) for (let i = 1; i < 3; i++) line(I, [[lerp(tl[0], a[0], i / 3), lerp(tl[1], a[1], i / 3)], [lerp(tr[0], b[0], i / 3), lerp(tr[1], b[1], i / 3)]], .8, dark, { a: .45 });
    panes(x0, y0, x1, y1, h, Math.max(2, Math.round(w / 11)), h > 20 ? 2 : 1, k);
    if (R.yes(.45)) chimney(lerp(a[0], b[0], R.to(.15, .85)), lerp(a[1], b[1], .5) + 3, k, R.yes(.3) && k > .6); if (w > 30 && R.yes(.45)) { const t = R.to(.3, .6), p = [lerp(tl[0], tr[0], t) + 2, lerp(tl[1], tr[1], t) - 2]; wall([p, [p[0] + 8, p[1]], [p[0] + 8, p[1] - 6], [p[0] + 4, p[1] - 10], [p[0], p[1] - 6]], c, k, { w1: 1.1 }); }
  }
}
function tree(x, y, s, k, sort = R.pick(['round', 'round', 'round', 'poplar', 'fir', 'blossom', 'bush'])) {
  const dark = k > .5 ? '#2f4a35' : PENCIL, c = sort === 'blossom' ? R.pick(['#e59aa8', '#eab2b4', '#d9849a']) : R.pick(GREEN), h = s * (sort === 'poplar' ? 2.3 : sort === 'bush' ? .8 : 1.35), w = s * (sort === 'poplar' ? .42 : sort === 'bush' ? .8 : .72);
  if (sort !== 'bush') line(I, [[x, y], [x + .6, y - h * .5]], 1.9, k > .5 ? '#5a4332' : PENCIL, { wob: .3 });
  if (sort === 'fir') { const p = [[x - w * .8, y - h * .18], [x + w * .8, y - h * .18], [x, y - h * 1.25]]; clear(p); shade(p, '#4f7f5c', { k, ang: .3 }); line(I, [[x, y - h * 1.25], [x - w * .5, y - h * .7], [x - w * .15, y - h * .72], [x - w * .8, y - h * .2], [x + w * .8, y - h * .2], [x + w * .15, y - h * .72], [x + w * .5, y - h * .7], [x, y - h * 1.25]], 1.2, dark); return; }
  const cx = x, cy = y - h * .68, n = 9, ph = R() * 6, ring = curve(Array.from({ length: n }, (_, i) => { const a = i / n * TAU + ph, r = 1 + .16 * (R() - .5); return [cx + Math.cos(a) * w * .62 * r, cy + Math.sin(a) * h * .42 * r]; }), 3, true); clear(ring); shade(ring, c, { k, ang: -.7 + R() * .5, gap: 2.1, w: 1.8, base: .5 });
  const lob = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * TAU + ph, r = 1 + .10 * Math.abs(Math.sin(i * .5 * Math.PI / 2.2)); lob.push([cx + Math.cos(a) * w * .62 * r, cy + Math.sin(a) * h * .42 * r]); } line(I, lob, 1.15, dark, { wob: .5, a: .85, step: 4 }); if (s > 13 && k > .3) line(I, curve([[cx - w * .2, cy + h * .1], [cx, cy + h * .2], [cx + w * .25, cy + h * .08]], 3), .9, dark, { a: .6 });
  if (sort === 'blossom' && k > .5) for (let i = 0; i < 8; i++) { P.fillStyle = '#fff3ee'; P.globalAlpha = .9; P.beginPath(); P.arc(cx + R.to(-.45, .45) * w, cy + R.to(-.35, .35) * h, 1.3, 0, TAU); P.fill(); P.globalAlpha = 1; }
}

// ---- Boden: Wasser, Grün, Straßen
function waterwork() {
  const all = [water, ...DOCKS, ];
  P.save(); P.beginPath(); for (const p of all.map(turnRight)) { p.forEach(([x, y], i) => i ? P.lineTo(x, y) : P.moveTo(x, y)); P.closePath(); } P.clip('nonzero');
  P.fillStyle = '#7fb2c9'; P.globalAlpha = .42; P.fillRect(0, 0, W, H);
  for (let i = 0; i < 15000; i++) { const x = R.to(-40, W), y = R.to(150, 1420), k = drawn(x, y), d = noise(x / 160, y / 90); if (R() > k * .9 + .05) continue; const l = R.to(24, 90); P.strokeStyle = R.pick(['#3f86a8', '#5b9dbb', '#2f7196', '#6fb0c4']); P.globalAlpha = (.22 + .22 * d) * k + .04; P.lineWidth = R.to(1.4, 3.2); P.beginPath(); P.moveTo(x, y); P.quadraticCurveTo(x + l / 2, y + R.to(-5, 5), x + l, y + noise(x / 50, y / 50) * 6); P.stroke(); }
  // Zum Ufer hin wird mehrmals nachgefahren.
  for (const p of all) for (let i = 0; i < 4; i++) { P.strokeStyle = '#2f7196'; P.globalAlpha = .26 - i * .05; P.lineWidth = 8 + i * 13; trace(P, p); P.stroke(); }
  P.restore(); P.globalAlpha = 1;
  const quay = (p, closed) => { line(I, p, 2.6, INK, { wob: .9, closed }); };
  quay(curve(SOUTH, 12)); quay(curve(NORTH, 12)); for (const d of DOCKS) { P.save(); trace(P, grow(d, -1)); P.restore(); }
  // Die Becken öffnen sich zum Wasser: das Ufer dort wieder weg, die Kaimauer mit Pollern.
  for (const d of DOCKS) { I.globalCompositeOperation = 'destination-out'; trace(I, grow(d, -2)); I.fill(); I.globalCompositeOperation = 'source-over'; const south = d[0][1] > 900, edge = d.length > 4 ? [d[0], d[5], d[4], d[3], d[2], d[1]] : [d[0], d[3], d[2], d[1]]; line(I, edge, 2.8, INK, { wob: .6 }); line(I, edge.map(([x, y]) => [x + 1, y + 4]), 1, INK, { wob: .6, a: .5 }); const e = dense(edge, 17); for (const [x, y] of e) line(I, [[x - 1.6, y - 2], [x + 1.6, y - 2]], 2.4, INK, { wob: 0 }); void south; }
  // kleine Wellen mit dem Füller
  for (let i = 0; i < 900; i++) { const x = R.to(0, W), y = R.to(200, 1400); if (!inWater(x, y) || !inWater(x + 22, y) || R() > drawn(x, y)) continue; const s = R.to(4, 8); line(I, curve([[x, y], [x + s * .5, y - s * .4], [x + s, y], [x + s * 1.5, y - s * .4], [x + s * 2, y]], 2), .9, '#2c6688', { a: .5, wob: .2 }); }
}
const waterPath = (() => { const p = new Path2D(); for (const q of [water, ...DOCKS].map(turnRight)) { q.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); } return p; })(), probe = new OffscreenCanvas(4, 4).getContext('2d');
const inWater = (x, y) => probe.isPointInPath(waterPath, x, y);

const BAND = 84, bend = (x, y) => 66 * noise(x / 620 + 3, y / 520) + 20 * noise(x / 210, y / 260 + 8), row = (i, x) => i * BAND + bend(x, i * BAND) + 0.075 * (x - 1000);
const crossings = []; // Querstraßen je Band
function streets() {
  const ground = (x, y) => !inWater(x, y) && !inWater(x, y - 8) && !inWater(x, y + 8);
  const band = (pts, w, c, k, w1 = 1.3) => { // ein Stück Straße: zwei Striche und helles Papier
    const a = [], b = []; pts.forEach((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, n = [-(q[1] - o[1]) / l, (q[0] - o[0]) / l]; a.push([p[0] + n[0] * w, p[1] + n[1] * w]); b.push([p[0] - n[0] * w, p[1] - n[1] * w]); });
    const q = [...a, ...b.slice().reverse()]; return { a, b, q, c, k, w1 }; };
  const all = [];
  for (let i = 1; i < 24; i++) { let run = []; const flush = () => { if (run.length > 4) all.push(band(run, 6.5, null, known(...run[run.length >> 1]))); run = []; }; for (let x = -20; x <= W + 20; x += 12) { const y = row(i, x); if (ground(x, y) && !inPark(x, y) && drawn(x, y) > .25) run.push([x, y]); else flush(); } flush(); }
  for (let i = 0; i < 24; i++) { const list = []; let x = R.to(0, 160); while (x < W) { const pts = []; for (let t = 0; t <= 1.001; t += .125) { const y = lerp(row(i, x), row(i + 1, x), t); pts.push([x + 7 * noise(x, t * 2), y]); } if (pts.every(([a, b]) => ground(a, b) && !inPark(a, b)) && drawn(...pts[4]) > .3) { all.push(band(pts, 6, null, known(...pts[4]))); list.push(x); } x += R.to(150, 290); } crossings[i] = list; }
  // Höfe und Gärten zwischen den Straßen: nichts bleibt leer, wo wir waren.
  for (let i = 0; i < 12000; i++) { const x = R.to(0, W), y = R.to(0, H), k = known(x, y); if (k < .1 || !ground(x, y - 14) || !ground(x, y + 14) || inPark(x, y)) continue; const z = zone(x, y), c = z === 'industrie' ? R.pick(['#c9b48a', '#bfae94', '#cdb98f']) : R.pick(['#b7c47a', '#c6c884', '#d9c48c', '#aebf78', '#d2bd86']); P.strokeStyle = c; P.lineCap = 'round'; const l = R.to(12, 26), n = 5 + R() * 6 | 0; for (let j = 0; j < n; j++) { P.globalAlpha = k * (.28 + .3 * R()); P.lineWidth = R.to(1.5, 3.2); P.beginPath(); P.moveTo(x + j * 3.2, y); P.lineTo(x + j * 3.2 + l * .7, y - l); P.stroke(); } } P.globalAlpha = 1;
  const big = AVENUES.map(({ p }) => band(curve(p, 10), 12.5, '#e6b944', 1, 2));
  const paint = (list) => { for (const s of list) { for (const g of [P, I]) { g.globalCompositeOperation = 'destination-out'; trace(g, s.q); g.fill(); g.globalCompositeOperation = 'source-over'; } } };
  // erst alle Ränder, dann alle Flächen wieder frei, damit Kreuzungen offen sind
  for (const s of [...all, ...big]) { line(I, s.a, s.w1 + 1, s.k > .5 ? INK : PENCIL, { a: .35 + .5 * s.k, wob: 1 }); line(I, s.b, s.w1 + 1, s.k > .5 ? INK : PENCIL, { a: .35 + .5 * s.k, wob: 1 }); }
  paint(all.map((s) => ({ q: s.q }))); paint(big);
  for (const s of all) if (s.k > .15) shade(s.q, '#d8c08c', { k: s.k, base: .34, a: .25, gap: 5 });
  for (const s of big) { const n = s.a.length; for (let i = 0; i + 6 < n; i += 5) { const k = known(...s.a[i]); if (k < .1) continue; shade([...s.a.slice(i, i + 6), ...s.b.slice(i, i + 6).reverse()], '#edbd45', { k, base: .5, a: .4, gap: 3.4, ang: .7 }); } }
  for (const { p } of AVENUES) { const c = curve(p, 9); for (let i = 0; i + 1 < c.length; i += 3) line(I, [c[i], c[i + 1]], 1.2, '#fff8e2', { wob: .2, a: known(...c[i]) }); }
}
const inPoly = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c; return c; };
const inPark = (x, y) => PARKS.some(([p]) => inPoly(p, x, y));
function rails() {
  const r = curve(RAIL, 9); for (let i = 0; i + 1 < r.length; i++) { const [x, y] = r[i], k = drawn(x, y); line(I, [[x - 3, y - 9], [x + 2, y + 9]], 2, '#6a5040', { wob: .3, a: .75 * k }); } for (const d of [-5, 5]) line(I, r.map(([x, y]) => [x, y + d]), 1.9, INK, { wob: .5, a: .9 });
  const t = curve(TRAM, 8); for (const d of [-2.6, 2.6]) line(I, t.map(([x, y]) => [x + d * .6, y + d]), 1.3, '#a23c34', { wob: .4, a: .85 });
  // Oberleitungsmasten
  for (let i = 6; i < t.length; i += 15) { const [x, y] = t[i]; put(y + 9, () => { line(I, [[x, y + 9], [x, y - 20]], 1.6, INK, { wob: .2 }); line(I, [[x, y - 18], [x + 9, y - 20]], 1.1, INK, { wob: .2 }); }); }
}
function greens() {
  for (const [p, kind] of PARKS) { const q = curve(p, 12, true), c = p.reduce((s, a) => [s[0] + a[0] / p.length, s[1] + a[1] / p.length], [0, 0]), k = Math.max(known(...c), kind === 'deich' ? .75 : .15);
    shade(q, kind === 'deich' ? '#8fb85a' : '#a5c46a', { k, gap: 4.5, w: 3.6, base: .42, ang: kind === 'deich' ? 1.1 : -.5 }); line(I, q, 1.4, k > .4 ? '#47653f' : PENCIL, { closed: true, a: .7 });
    const spot = (n, f) => { let m = 0; for (let i = 0; i < n * 9 && m < n; i++) { const xs = p.map((a) => a[0]), ys = p.map((a) => a[1]), x = R.to(Math.min(...xs), Math.max(...xs)), y = R.to(Math.min(...ys), Math.max(...ys)); if (!inPoly(p, x, y)) continue; m++; f(x, y); } };
    if (kind === 'park') { const pond = curve([[1230, 1372], [1270, 1350], [1330, 1356], [1345, 1380], [1300, 1400], [1245, 1396]], 6, true); clear(pond); shade(pond, '#5b9dbb', { k: 1, ang: 0 }); line(I, pond, 1.6, INK, { closed: true }); for (const d of [[1265, 1374], [1282, 1378], [1298, 1370], [1318, 1380]]) duck(...d); line(I, curve([[1165, 1400], [1215, 1410], [1262, 1420], [1330, 1412], [1390, 1350]], 5), 2, '#9a7a4a', { a: .8 }); spot(34, (x, y) => { if (!inPoly(grow(pond, 12), x, y)) put(y, () => tree(x, y, R.to(15, 22), k)); }); }
    if (kind === 'wald') spot(150, (x, y) => put(y, () => tree(x, y, R.to(15, 23), known(x, y), R.pick(['round', 'fir', 'fir', 'round', 'bush']))));
    if (kind === 'deich') { for (const o of [0, 26]) line(I, curve(p.slice(0, 5), 9).map(([x, y]) => [x, y + 14 + o]), 1, '#47653f', { a: .55 }); spot(44, (x, y) => put(y, () => sheep(x, y))); }
    if (kind === 'kleingarten') for (let x = 40; x < 400; x += 34) for (const y0 of [1530, 1575, 1616]) { const y = y0 + (x < 200 ? -6 : 6) + R.to(-3, 3); if (!inPoly(p, x + 4, y - 4) || !inPoly(p, x + 26, y - 4)) continue; const kk = known(x, y); put(y, () => { line(I, [[x, y + 6], [x + 32, y + 7], [x + 32, y - 26]], 1, tone(kk), { a: .5 }); shade([[x + 2, y - 4], [x + 15, y - 4], [x + 15, y + 5], [x + 2, y + 5]], R.pick(GREEN), { k: Math.max(kk, .0), ang: 0, gap: 3.5 }); house('villa', x + 17, y, x + 29, y, 7, kk); if (R.yes(.6)) tree(x + 7, y - 4, 9, kk); }); }
  }
}
function duck(x, y) { const b = curve([[x - 5, y], [x, y + 2.6], [x + 5, y], [x + 3, y - 3], [x - 2, y - 2.6]], 2, true); clear(b); line(I, b, 1, INK, { closed: true, wob: .2 }); line(I, curve([[x + 3, y - 2], [x + 4, y - 6], [x + 7, y - 6]], 2), 1.8, '#2f6b45', { wob: .2 }); line(I, [[x + 7, y - 6], [x + 9, y - 5]], 1.3, '#d98a2c', { wob: 0 }); }
function sheep(x, y) { const b = curve([[x - 7, y - 4], [x - 4, y - 9], [x + 1, y - 10], [x + 6, y - 8], [x + 7, y - 4], [x + 2, y - 2], [x - 4, y - 2]], 2, true); clear(b); P.fillStyle = '#fdf8ea'; trace(P, b); P.fill(); line(I, b, 1.2, INK, { closed: true, wob: .9, step: 3 }); for (const d of [-3, 3]) line(I, [[x + d, y - 2], [x + d, y + 2]], 1.1, INK, { wob: 0 }); I.fillStyle = INK; I.beginPath(); I.ellipse(x + (x % 2 > 1 ? 8 : -8), y - 7, 2.4, 1.8, .4, 0, TAU); I.fill(); }

// ---- die Stadt füllt sich
function zone(x, y) {
  if (y < 640 && x < 1500) return x > 700 && y < 470 ? 'block' : 'industrie'; if (y < 760) return 'industrie'; if (x < 700 && y < 1200) return 'industrie'; if (Math.hypot(x - 1120, y - 1180) < 260) return 'altstadt'; if (x > 1150 && x < 1900 && y > 1380) return 'block'; if (x < 620) return y > 1380 ? 'villa' : 'reihe'; if (x > 1450) return 'villa'; return noise(x / 300, y / 260) > .15 ? 'altstadt' : 'reihe';
}
let count = { haus: 0, baum: 0, boot: 0 };
function town() {
  for (let i = 0; i < 23; i++) for (const back of [1, 0]) { let x = R.to(-10, 20); while (x < W) {
    const mid = (row(i, x) + row(i + 1, x)) / 2, z = zone(x, mid), set = { altstadt: ['gable', 'gable', 'gable', 'plaster'], reihe: ['brick', 'brick', 'brick', 'gable'], block: ['flat', 'flat', 'plaster'], villa: ['villa', 'villa', 'plaster'], industrie: ['hall', 'hall', 'flat', 'brick'] }[z], kind = R.pick(set);
    const w = { gable: R.to(19, 27), plaster: R.to(28, 42), brick: R.to(24, 34), flat: R.to(40, 74), villa: R.to(26, 34), hall: R.to(52, 96) }[kind], h = { gable: R.to(25, 40), plaster: R.to(17, 30), brick: R.to(17, 25), flat: R.yes(.25) ? R.to(54, 76) : R.to(32, 48), villa: R.to(13, 18), hall: R.to(18, 26) }[kind];
    const at = (u) => lerp(row(i, u), row(i + 1, u), back ? .47 : .895), y0 = at(x), y1 = at(x + w), lo = Math.min(y0, y1), hi = Math.max(y0, y1), tall = kind === 'flat' ? h * .6 : h * .8;
    if (crossings[i].some((c) => x + w + 10 > c - 6 && x < c + 9)) { x += 7; continue; }
    if (drawn(x + w / 2, mid) < .35 + .3 * R() || !free(x - 1, lo - tall * .45, x + w + 3, hi + 1) || !freeOf(x, lo - 9, x + w, hi) || onText(x - 2, lo - h - 18, x + w + 12, hi)) { x += 6; continue; }
    const k = known(x + w / 2, (lo + hi) / 2); mark(x, lo - 9, x + w, hi); count.haus++; const a = x, b = x + w; put((y0 + y1) / 2, () => house(kind === 'plaster' ? 'eave' : kind, a, y0, b, y1, h, k));
    if (z === 'industrie' && R.yes(.22)) { const cx = x + w * .8; put(lo - 3, () => stack(cx, lo - 2, R.to(50, 82), k)); }
    x += w + (z === 'villa' ? R.to(18, 34) : z === 'altstadt' || z === 'reihe' ? (R.yes(.14) ? R.to(12, 24) : .5) : R.to(10, 26));
  } }
  // Bäume in Höfen, an Straßen und wo sonst nichts hinwollte
  for (let i = 0; i < 16000; i++) { const x = R.to(10, W - 10), y = R.to(20, H - 20), z = zone(x, y), s = R.to(10, 17); if (R() > (z === 'villa' ? .9 : z === 'industrie' ? .18 : .5) || drawn(x, y) < .4 || !free(x - s * .5, y - s * .6, x + s * .5, y + 2) || !freeOf(x - s * .5, y - 2, x + s * .5, y + 2) || onText(x - s * .6, y - s * 2, x + s * .6, y)) continue; mark(x - s * .5, y - s * .4, x + s * .5, y + 1); const k = known(x, y); count.baum++; put(y, () => tree(x, y, s, k)); }
  for (let i = 0; i < 260; i++) { const x = R.to(100, 1900), ii = Math.floor(R.to(3, 18)), y = row(ii, x) + 2, k = known(x, y); if (k < .5 || inWater(x, y) || inPark(x, y) || !inkStreet(x, y)) continue; const c = R.pick(['#c0392b', '#2f6f9a', '#e0b03a', '#4f7f5c', '#e9e2d0', '#39424c']); put(y, () => car(x, y, c)); }
}
const inkStreet = (x, y) => !inWater(x - 12, y) && !inWater(x + 12, y);
function car(x, y, c) { const b = [[x - 7, y], [x - 7, y - 4], [x - 4, y - 4.5], [x - 2.5, y - 7.5], [x + 3, y - 7.5], [x + 4.6, y - 4.5], [x + 7.5, y - 4], [x + 7.5, y]]; clear(b); shade(b, c, { base: .8, gap: 2 }); line(I, b, 1.1, INK, { closed: true, wob: .2 }); for (const d of [-4, 4]) { I.fillStyle = INK; I.beginPath(); I.arc(x + d, y, 1.9, 0, TAU); I.fill(); } }
function stack(x, y, h, k, c = '#a8523c') { const q = [[x - 5, y], [x - 3.2, y - h], [x + 3.2, y - h], [x + 5, y]]; wall(q, c, k, { ang: .1 }); if (k > .2) for (const t of [.78, .9]) shade([[x - 4, y - h * t], [x + 4, y - h * t], [x + 4, y - h * t - 5], [x - 4, y - h * t - 5]], '#f4efe2', { k, base: .9 }); const puff = []; for (let i = 0; i < 26; i++) { const t = i / 25; puff.push([x + 46 * t + 9 * Math.sin(i * 1.1) * (.4 + t), y - h - 4 - 30 * t + 8 * Math.cos(i * 1.1) * (.4 + t)]); } line(I, curve(puff, 3), 1.1, '#71808c', { wob: .8, a: .25 + .5 * k }); }
