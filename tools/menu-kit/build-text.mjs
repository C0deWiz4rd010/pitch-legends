// Writes the running text font "Kabine" in two weights. Usage: node tools/menu-kit/build-text.mjs [out folder] [ttf]
import { join } from 'node:path';
import { text, X, CAP } from './text-letters.mjs';
import { writeFont } from './font-file.mjs';
const out = process.argv[2] ?? 'src/styles/kit';
const MARK = { '\u0300': 'grave', '\u0301': 'acute', '\u0302': 'circumflex', '\u0303': 'tilde', '\u0304': 'macron', '\u0306': 'breve', '\u0307': 'dotabove', '\u0308': 'diaeresis', '\u030a': 'ring', '\u030b': 'dblacute', '\u030c': 'caron', '\u0326': 'comma', '\u0327': 'cedilla', '\u0328': 'ogonek' };
const shift = (parts, x, y) => parts.map((c) => c.map((p) => ({ ...p, x: p.x + x, y: p.y + y })));
for (const [file, style, weight, V, H] of [['kabine', 'Regular', 400, 90, 78], ['kabine-bold', 'Bold', 700, 134, 102]]) {
  const { G, accent } = text({ V, H }), air = V > 100 ? 14 : 0, small = accent(1, false), big = accent(1, true);
  const glyphs = [{ adv: 560, parts: G['0'].parts, codes: [] }, { adv: 272, parts: [], codes: [32, 160] }, { adv: 150, parts: [], codes: [8239, 8201] }, { adv: 560 + (V - 90) * .5 + air | 0, parts: [], codes: [8199] }, { adv: 0, parts: [], codes: [173, 8203] }];
  const by = new Map();
  for (const [ch, g] of Object.entries(G)) { const code = ch.codePointAt(0), one = { adv: g.adv + air, parts: shift(g.parts, air / 2, 0), codes: [code] }; glyphs.push(one); by.set(code, one); }
  for (let code = 0xc0; code <= 0x21b; code++) {
    const ch = String.fromCodePoint(code), d = ch.normalize('NFD'); if (d.length !== 2 || !MARK[d[1]] || by.has(code)) continue;
    const lower = d[0] === d[0].toLowerCase(), base = by.get((d[0] === 'i' ? 'ı' : d[0] === 'j' ? 'ȷ' : d[0]).codePointAt(0)), name = MARK[d[1]]; if (!base) continue;
    const below = ['cedilla', 'ogonek', 'comma'].includes(name), tall = 'bdfhklt'.includes(d[0]), set = lower ? small : big;
    let x = base.adv / 2 + (name === 'ogonek' ? base.adv * .2 : 0), y = below ? 0 : (lower ? tall ? 772 : X : CAP) + (lower ? 96 : 66);
    if (lower && tall && name === 'caron') { glyphs.push({ adv: base.adv + 90, parts: [...base.parts, ...shift(G['’'].parts, base.adv - 50, 40)], codes: [code] }); continue; }
    const one = { adv: base.adv, parts: [...base.parts, ...shift(set[name], x, y)], codes: [code] }; glyphs.push(one); by.set(code, one);
  }
  const cross = (ch, from, f) => { const b = by.get(from.codePointAt(0)); glyphs.push({ adv: b.adv, parts: [...b.parts, f(b.adv)], codes: [ch.codePointAt(0)] }); };
  const { contour } = await import('./shape.mjs'), box = (...p) => contour(p, { radius: 4 }), T = V * .8;
  const diag = (h) => (w) => box([26, -40], [26 + T, -40], [w - 26, h + 40], [w - 26 - T, h + 40]), flat = (x0, x1, y) => (w) => box([w * x0, y], [w * x1, y], [w * x1, y + H * .8], [w * x0, y + H * .8]), lean = (y) => (w) => box([-4, y], [w * .66, y + 120], [w * .66, y + 120 + H], [-4, y + H]);
  cross('Ø', 'O', diag(CAP)); cross('ø', 'o', diag(X)); cross('Đ', 'D', flat(0, .5, CAP * .45)); cross('Ð', 'D', flat(0, .5, CAP * .45)); cross('đ', 'd', flat(.42, 1, 620)); cross('ð', 'd', flat(.42, 1, 620)); cross('Ł', 'L', lean(230)); cross('ł', 'l', lean(300)); cross('ħ', 'h', flat(-.02, .5, 620)); cross('Ħ', 'H', flat(0, 1, 500));
  const pairs = [], kern = (a, b, v) => { for (const x of a) for (const y of b) pairs.push([x, y, v]); };
  const round = 'aceoqdgäöàáâéèêóôçćęø', low = 'mnprsuvwxyzüúšž';
  kern('T', round, -62); kern('T', low, -44); kern('FP', 'aäeoö', -14); kern('VW', round, -30); kern('Y', round, -56); kern('VWY', 'uüsrnmpz', -24); kern('TVWY', 'AÄ', -46); kern('AÄ', 'TVWY', -46); kern('AÄ', 'vwy', -16); kern('L', 'TVWY', -56); kern('L', 'vy', -24); kern('P', 'AÄ', -50); kern('F', 'AÄ', -40); kern('PFTVWY', '.,…', -84); kern('ry', '.,…', -58); kern('vwk', '.,…', -46); kern('f', '.,', -26); kern('r', 'aäcdeogqö', -12); kern('rf', 'tfvwy', 10); kern('K', round, -16); kern('k', 'aceodgqöä', -12); kern('OÖDQ', 'AÄVWXYT', -14); kern('TL', '-–', -50); kern('-–', 'TVWYAÄ', -34); kern('„‚', 'TVWY', -56); kern('AÄL', '“”’‘', -60); kern('.,', '“”’', -40); kern('vwy', round, -8); kern('obpeöcs', 'vwxyz', -6); kern('f', '“”’!?)', 40); kern('R', 'TVWYtvwy', -8); kern('1', '1', -40);
  console.log(writeFont({ glyphs, pairs, family: 'Kabine PL', style, weight, file: join(out, file), xHeight: X, cap: CAP, asc: 1000, desc: -262, hint: true, ttf: process.argv.includes('ttf') }));
}
