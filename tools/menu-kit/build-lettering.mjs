// Writes the kit's own font from letters.mjs: a plain TrueType file packed as WOFF2, without any library. Usage: node tools/menu-kit/build-lettering.mjs [out folder]
import { brotliCompressSync, constants } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { accents, digits, letters, marks } from './letters.mjs';
const out = process.argv[2] ?? 'src/styles/kit';
const H = 720, LOW = 612, SIDE = 34;
const big = letters(H, 148, 128), small = letters(LOW, 138, 117), dig = digits(), mk = marks();

const glyphs = [{ name: '.notdef', adv: 460, parts: big.O.parts, codes: [] }, { name: 'space', adv: 200, parts: [], codes: [32, 160, 8239, 8201] }];
// Nobody cuts straight by hand: every letter leans a little its own way, small letters other than their capital.
const warp = (parts, code, a) => parts.map(p => p.map(q => ({ ...q, x: q.x + a * Math.sin(q.y / 230 + code * 1.7), y: q.y + a * .8 * Math.sin(q.x / 150 + code * 2.3) })));
const shift = (parts, x, y = 0) => parts.map(p => p.map(q => ({ ...q, x: q.x + x, y: q.y + y })));
const tight = { A: 8, V: 8, W: 8, T: 12, Y: 8, X: 10, O: 24, C: 24, G: 24, Q: 24, D: 30, J: 20, L: 30, S: 22 };
const add = (code, w, parts, l = SIDE, r = SIDE) => { const g = { adv: Math.round(w + l + r), parts: shift(warp(parts, code, code > 47 && code < 58 ? 4 : 9), l), codes: [code] }; glyphs.push(g); return g; };
for (const [set, lower] of [[big, false], [small, true]]) for (const [ch, g] of Object.entries(set)) {
  const code = ch === 'ẞ' ? (lower ? 'ß' : 'ẞ') : lower ? ch.toLowerCase() : ch;
  const t = tight[ch] ?? SIDE, right = ch === 'L' || ch === 'F' || ch === 'P' ? 12 : ch === 'K' || ch === 'R' ? 12 : t;
  add(code.codePointAt(0), g.w, g.parts, ['P', 'L', 'F', 'K', 'R', 'E', 'B', 'D'].includes(ch) ? SIDE + 2 : t, right);
}
for (let i = 0; i < 10; i++) add(48 + i, dig.w, dig.D[i], 23, 23);
for (const [ch, g] of Object.entries(mk)) add(ch.codePointAt(0), g.w, g.parts);

// Letters with accents, composed from the decomposition Unicode already knows.
const MARK = { '\u0300': 'grave', '\u0301': 'acute', '\u0302': 'circumflex', '\u0303': 'tilde', '\u0304': 'macron', '\u0306': 'breve', '\u0307': 'dotabove', '\u0308': 'diaeresis', '\u030a': 'ring', '\u030b': 'dblacute', '\u030c': 'caron', '\u0326': 'comma', '\u0327': 'cedilla', '\u0328': 'ogonek' };
const byCode = new Map(glyphs.flatMap(g => g.codes.map(c => [c, g])));
const accentsBig = accents(1), accentsSmall = accents(.9);
for (let code = 0xc0; code <= 0x21b; code++) {
  const ch = String.fromCodePoint(code), d = ch.normalize('NFD');
  if (d.length !== 2 || !MARK[d[1]] || byCode.has(code)) continue;
  const base = byCode.get(d.codePointAt(0)), name = MARK[d[1]];
  if (!base) continue;
  const lower = d[0] === d[0].toLowerCase(), below = ['cedilla', 'ogonek', 'comma'].includes(name), set = lower ? accentsSmall : accentsBig;
  const x = base.adv / 2 + (name === 'ogonek' ? base.adv * .2 : 0), y = below ? 0 : (lower ? LOW : H) + 44;
  const g = { adv: base.adv, parts: [...base.parts, ...shift(set[name], x, y)], codes: [code] };
  glyphs.push(g); byCode.set(code, g);
}
const alias = (to, from) => byCode.get(from.codePointAt(0)).codes.push(to.codePointAt(0));
alias('ı', 'i');
// Strokes through a letter: Ø Ł Đ and their small forms.
const cross = (ch, from, line) => { const b = byCode.get(from.codePointAt(0)); glyphs.push({ adv: b.adv, parts: [...b.parts, line(b.adv, ch === ch.toLowerCase() ? LOW : H)], codes: [ch.codePointAt(0)] }); };
const { contour } = await import('./shape.mjs');
const diag = (w, h) => contour([[10, -30], [90, -30], [w - 10, h + 30], [w - 90, h + 30]]);
const mid = (w, h) => contour([[-14, h * .44], [w * .52, h * .44], [w * .54, h * .58], [-10, h * .58]]);
const tilt = (w, h) => contour([[-10, h * .3], [w * .62, h * .52], [w * .62, h * .66], [-10, h * .44]]);
cross('Ø', 'O', diag); cross('ø', 'o', diag); cross('Đ', 'D', mid); cross('đ', 'd', mid); cross('Ð', 'D', mid); cross('ð', 'd', mid); cross('Ł', 'L', tilt); cross('ł', 'l', tilt);

// ---- kerning: groups of shapes that leave a hole between them
const pairs = [];
const kern = (ls, rs, v) => { for (const a of ls) for (const b of rs) for (const [x, y] of [[a, b], [a, b.toLowerCase()], [a.toLowerCase(), b.toLowerCase()]]) pairs.push([x, y, v]); };
kern('T', 'A', -62); kern('A', 'T', -62); kern('VWY', 'A', -46); kern('A', 'VWY', -46); kern('L', 'TVY', -72); kern('L', 'W', -46); kern('P', 'A', -56); kern('F', 'A', -48); kern('T', 'OCGQS', -14); kern('OD', 'AVY', -16); kern('R', 'TVY', -18); kern('K', 'OCG', -24); kern('L', 'OCG', -14);
kern('TVWYPF', '.,', -78); kern('T', '-–', -60); kern('L', '-–’\'', -60);

// ---- TrueType tables
class W { constructor() { this.b = []; } u8(...v) { for (const x of v) this.b.push(x & 255); return this; } u16(...v) { for (const x of v) this.b.push((x >> 8) & 255, x & 255); return this; } u32(...v) { for (const x of v) this.b.push((x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255); return this; } str(s) { for (const c of s) this.b.push(c.charCodeAt(0)); return this; } pad(n = 4) { while (this.b.length % n) this.b.push(0); return this; } get buf() { return Buffer.from(this.b); } }
const num = glyphs.length, glyf = new W(), loca = [];
let bounds = [1e4, 1e4, -1e4, -1e4], maxP = 0, maxC = 0;
for (const g of glyphs) {
  loca.push(glyf.b.length);
  if (!g.parts.length) { g.box = [0, 0, 0, 0]; continue; }
  const cs = g.parts.map(c => c.map(p => ({ on: p.on, x: Math.round(p.x), y: Math.round(p.y) })));
  const all = cs.flat(), xs = all.map(p => p.x), ys = all.map(p => p.y);
  g.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  bounds = [Math.min(bounds[0], g.box[0]), Math.min(bounds[1], g.box[1]), Math.max(bounds[2], g.box[2]), Math.max(bounds[3], g.box[3])];
  maxP = Math.max(maxP, all.length); maxC = Math.max(maxC, cs.length);
  glyf.u16(cs.length, ...g.box);
  let n = -1; for (const c of cs) { n += c.length; glyf.u16(n); }
  glyf.u16(0);
  const flags = [], dx = new W(), dy = new W(); let px = 0, py = 0;
  all.forEach((p, i) => {
    let f = (p.on ? 1 : 0) | (i === 0 ? 0x40 : 0); const x = p.x - px, y = p.y - py;
    if (x === 0) f |= 16; else if (Math.abs(x) < 256) { f |= 2 | (x > 0 ? 16 : 0); dx.u8(Math.abs(x)); } else dx.u16(x);
    if (y === 0) f |= 32; else if (Math.abs(y) < 256) { f |= 4 | (y > 0 ? 32 : 0); dy.u8(Math.abs(y)); } else dy.u16(y);
    flags.push(f); px = p.x; py = p.y;
  });
  glyf.u8(...flags); for (const v of dx.b) glyf.b.push(v); for (const v of dy.b) glyf.b.push(v); glyf.pad();
}
loca.push(glyf.b.length);
const map = glyphs.flatMap((g, i) => g.codes.map(c => [c, i])).sort((a, b) => a[0] - b[0]);
const segs = []; for (const [c, i] of map) { const l = segs.at(-1); if (l && l.end === c - 1 && l.g + (c - l.start) === i) l.end = c; else segs.push({ start: c, end: c, g: i }); }
segs.push({ start: 0xffff, end: 0xffff, g: 0 });
const n2 = segs.length, sr = 2 * 2 ** Math.floor(Math.log2(n2));
const sub = new W().u16(4, 16 + n2 * 8, 0, n2 * 2, sr, Math.log2(sr / 2), n2 * 2 - sr, ...segs.map(s => s.end), 0, ...segs.map(s => s.start), ...segs.map(s => (s.end === 0xffff ? 1 : s.g - s.start) & 0xffff), ...segs.map(() => 0));
const cmap = new W().u16(0, 1, 3, 1).u32(12); cmap.b.push(...sub.b);
const gi = new Map(map), ks = [...new Map(pairs.map(([a, b, v]) => [gi.get(a.codePointAt(0)) * 65536 + gi.get(b.codePointAt(0)), v])).entries()].sort((a, b) => a[0] - b[0]);
const kr = 6 * 2 ** Math.floor(Math.log2(ks.length));
const kernT = new W().u16(0, 1, 0, 14 + ks.length * 6, 1, ks.length, kr, Math.log2(kr / 6), ks.length * 6 - kr); for (const [k, v] of ks) kernT.u32(k).u16(v);
const ASC = 930, DESC = -200;
const names = { 1: 'Choreo PL', 2: 'Regular', 3: 'Choreo PL 1.0', 4: 'Choreo PL', 5: 'Version 1.000', 6: 'ChoreoPL-Regular' };
const nameT = new W(), ids = Object.entries(names), store = new W(); nameT.u16(0, ids.length, 6 + ids.length * 12); for (const [id, s] of ids) { nameT.u16(3, 1, 0x409, +id, s.length * 2, store.b.length); for (const c of s) store.u16(c.charCodeAt(0)); } nameT.b.push(...store.b);
const adv = glyphs.map(g => g.adv), t = {
  'OS/2': new W().u16(4, Math.round(adv.reduce((a, b) => a + b) / num), 800, 3, 0, 300, 300, 0, 80, 300, 300, 0, 300, 60, 260, 0).u8(2, 0, 8, 6, 0, 0, 0, 0, 0, 0).u32(7, 0, 0, 0).str('PLGS').u16(0x40, 32, 0xfffd, ASC, DESC, 0, ASC, -DESC).u32(1, 0).u16(LOW, H, 0, 32, 2),
  cmap, glyf,
  head: new W().u16(1, 0, 1, 0).u32(0, 0x5f0f3cf5).u16(11, 1000).u32(0, 0xe0000000, 0, 0xe0000000).u16(...bounds, 0, 8, 2, 1, 0),
  hhea: new W().u16(1, 0, ASC, DESC, 0, Math.max(...adv), Math.min(...glyphs.map(g => g.box[0])), 0, bounds[2], 1, 0, 0, 0, 0, 0, 0, 0, num),
  hmtx: new W().u16(...glyphs.flatMap(g => [g.adv, g.box[0]])),
  kern: kernT, loca: new W().u32(...loca),
  maxp: new W().u16(1, 0, num, maxP, maxC, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0), name: nameT, post: new W().u16(3, 0, 0, 0, -100, 60).u32(0, 0, 0, 0, 0),
};
const sum = b => { let s = 0; for (let i = 0; i < b.length; i += 4) s = (s + (((b[i] << 24) | ((b[i + 1] ?? 0) << 16) | ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0)) >>> 0)) >>> 0; return s; };
const tags = Object.keys(t).sort(), es = 16 * 2 ** Math.floor(Math.log2(tags.length)), head = new W().u32(0x00010000).u16(tags.length, es, Math.log2(es / 16), tags.length * 16 - es);
let at = 12 + tags.length * 16; const bodies = [];
for (const g of tags) { const b = t[g].buf, p = Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)]); head.str(g).u32(sum(p), at, b.length); bodies.push(p); at += p.length; }
const ttf = Buffer.concat([head.buf, ...bodies]);
{ let p = 12 + tags.length * 16; for (const g of tags) { if (g === 'head') { const v = (0xb1b0afba - sum(ttf)) >>> 0; ttf.writeUInt32BE(v, p + 8); t.head.b.splice(8, 4, v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); } p += Math.ceil(t[g].b.length / 4) * 4; } }

// ---- WOFF2 with untransformed tables
const KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern'];
const b128 = n => { const o = [n & 127]; while (n >>>= 7) o.unshift((n & 127) | 128); return o; };
const order = [...tags.filter(x => x !== 'loca')]; order.splice(order.indexOf('glyf') + 1, 0, 'loca');
const dir = new W(); for (const g of order) { dir.u8(KNOWN.indexOf(g) | (g === 'glyf' || g === 'loca' ? 0xc0 : 0)); dir.u8(...b128(t[g].b.length)); }
const data = brotliCompressSync(Buffer.concat(order.map(g => t[g].buf)), { params: { [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT, [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 22 } });
const len = 48 + dir.b.length + data.length, full = Math.ceil(len / 4) * 4;
const woff = Buffer.concat([new W().str('wOF2').u32(0x00010000, full).u16(order.length, 0).u32(ttf.length, data.length).u16(1, 0).u32(0, 0, 0, 0, 0).buf, dir.buf, data, Buffer.alloc(full - len)]);
writeFileSync(join(out, 'choreo.woff2'), woff);
console.log(`${num} glyphs, ${map.length} characters, ttf ${ttf.length}, woff2 ${woff.length} bytes, ${ks.length} kerning pairs`);
