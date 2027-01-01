// Draws the logo from the same letters: PITCH over LEGENDS, and the I wears the captain's armband. node tools/menu-kit/build-logo.mjs [out folder]
import { writeFileSync } from 'node:fs'; import { join } from 'node:path';
import { letters } from './letters.mjs'; import { contour, toPath } from './shape.mjs';
const out = process.argv[2] ?? 'src/styles/kit';
const warp = (x, y, k) => [x + 7 * Math.sin(y / 260 + k * 1.7), y + 6 * Math.sin(x / 210 + k)];
function word(text, h, T, B, gap, kern = {}) {
  const set = letters(h, T, B), list = []; let x = 0;
  [...text].forEach((ch, i) => { list.push({ ch, x, w: set[ch].w, parts: set[ch].parts }); x += set[ch].w + gap + (kern[text.slice(i, i + 2)] ?? 0); });
  return { list, width: x - gap };
}
const top = word('PITCH', 900, 196, 166, 46, { TC: -14 });
// LEGENDS keeps its heavy stems and is made as wide as PITCH through its gaps and height.
let low, h = 560; for (let i = 0; i < 40; i++) { low = word('LEGENDS', h, 148, 122, 34, { LE: -8 }); const d = top.width - low.width; if (Math.abs(d) < 2) break; h += d * .18; }
const X0 = 60, Y1 = 1010, Y2 = Y1 + 74 + h, rise = (x, y) => [x, y - (x - X0) * .035];
const place = (w, base) => w.list.map((g, i) => toPath(g.parts, (x, y) => { const [a, b] = warp(x + g.x, y, i + base); return rise(X0 + a, base - b); }, 1)).join('');
const d = place(top, Y1) + place(low, Y2), W = Math.ceil(top.width + 150), Hh = Math.ceil(Y2 + 70);
// The armband: a little wider than the arm it sits on, its edges curve because the arm is round.
const I = top.list[1], x0 = X0 + I.x - 20, x1 = X0 + I.x + 196 + 20, y0 = Y1 - 660, y1 = Y1 - 400, sag = 26, m = (x0 + x1) / 2, lift = x => -(x - X0) * .035;
const band = `M${x0} ${y0 + lift(x0)}Q${m} ${y0 + sag * 2 + lift(m)} ${x1} ${y0 + lift(x1)}L${x1 - 4} ${y1 + lift(x1)}Q${m} ${y1 + sag * 2 + lift(m)} ${x0 + 4} ${y1 + lift(x0)}z`;
const seam = (t, o) => { const y = y0 + (y1 - y0) * t; return `<path d="M${x0 + 8} ${(y + lift(x0)).toFixed(0)}Q${m.toFixed(0)} ${(y + sag * 2 + lift(m)).toFixed(0)} ${x1 - 8} ${(y + lift(x1)).toFixed(0)}" fill="none" stroke="#5d8a1e" stroke-width="9" stroke-dasharray="26 15" opacity="${o}"/>`; };
const c = letters(150, 46, 38).C, cy = (y0 + y1) / 2 + sag - 6, cPath = toPath(c.parts, (x, y) => [m - c.w / 2 + x, cy + 75 - y + lift(m)], 1);
const svg = (fill, shadow) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Pitch Legends"><defs><linearGradient id="a" x1="0" x2="1"><stop offset="0" stop-color="#a5d943"/><stop offset=".28" stop-color="#d6ff85"/><stop offset=".62" stop-color="#c8fc67"/><stop offset="1" stop-color="#7fae2c"/></linearGradient></defs>${shadow ? `<path d="${d}" fill="${shadow}" transform="translate(16 20)"/><path d="${band}" fill="${shadow}" transform="translate(16 20)"/>` : ''}<path d="${d}" fill="${fill}"/><path d="${band}" fill="url(#a)"/>${seam(.13, .9)}${seam(.87, .9)}<path d="${cPath}" fill="#12231a"/></svg>`;
writeFileSync(join(out, 'logo.svg'), svg('#f3f6ec', '#03090d')); writeFileSync(join(out, 'logo-dark.svg'), svg('#07141b', ''));
console.log('logo', W, Hh, 'legends height', Math.round(h), svg('#f3f6ec', '#03090d').length, 'bytes');
