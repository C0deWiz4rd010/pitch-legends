// Packs outlines into a plain TrueType file and WOFF2, without any library. Taken out of build-lettering.mjs and shared by the running text font.
import { brotliCompressSync, constants } from 'node:zlib';
import { writeFileSync } from 'node:fs';
/** glyphs: { adv, parts: contours of { on, x, y }, codes }; pairs: [left, right, units]. Returns one line about the file. */
export function writeFont({ glyphs, pairs, family, style, weight, file, xHeight, cap, asc, desc, ttf: ttfToo }) {
pairs = pairs.filter(([a, b]) => glyphs.some((g) => g.codes.includes(a.codePointAt(0))) && glyphs.some((g) => g.codes.includes(b.codePointAt(0))));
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
const ASC = asc, DESC = desc, bold = weight > 500;
const names = { 1: family, 2: style, 3: `${family} ${style} 1.0`, 4: bold ? `${family} ${style}` : family, 5: 'Version 1.000', 6: `${family.replaceAll(' ', '')}-${style}` };
const nameT = new W(), ids = Object.entries(names), store = new W(); nameT.u16(0, ids.length, 6 + ids.length * 12); for (const [id, s] of ids) { nameT.u16(3, 1, 0x409, +id, s.length * 2, store.b.length); for (const c of s) store.u16(c.charCodeAt(0)); } nameT.b.push(...store.b);
const adv = glyphs.map(g => g.adv), t = {
  'OS/2': new W().u16(4, Math.round(adv.reduce((a, b) => a + b) / num), weight, 5, 0, 300, 300, 0, 80, 300, 300, 0, 300, 60, 260, 0).u8(2, 0, bold ? 8 : 5, 3, 0, 0, 0, 0, 0, 0).u32(7, 0, 0, 0).str('PLGS').u16(bold ? 0x20 : 0x40, 32, 0xfffd, ASC, DESC, 0, ASC, -DESC).u32(1, 0).u16(xHeight, cap, 0, 32, 2),
  cmap, glyf,
  head: new W().u16(1, 0, 1, 0).u32(0, 0x5f0f3cf5).u16(11, 1000).u32(0, 0xe0000000, 0, 0xe0000000).u16(...bounds, bold ? 1 : 0, 8, 2, 1, 0),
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
writeFileSync(`${file}.woff2`, woff); if (ttfToo) writeFileSync(`${file}.ttf`, ttf);
return `${family} ${style}: ${num} glyphs, ${map.length} characters, ttf ${ttf.length}, woff2 ${woff.length} bytes, ${ks.length} kerning pairs`;
}
