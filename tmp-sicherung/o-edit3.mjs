import { readFileSync, writeFileSync } from 'node:fs';
const files = new Map();
const edit = (file, pairs) => {
  let text = files.get(file) ?? readFileSync(file, 'utf8');
  for (const [from, to] of pairs) {
    if (text.split(from).length !== 2) throw new Error(`${file}: ${text.split(from).length - 1} x ${from.slice(0, 90)}`);
    text = text.replace(from, () => to);
  }
  files.set(file, text);
};
const m = 'src/app/features/match/';
edit(m + 'player-material.ts', [
  ['dot(grain, vec3(9.0, 12.0, 9.0))', 'dot(grain, vec3(13.0, 9.0, 14.0))'],
  ['dot(grain, vec3(0.16, 0.34, 0.4))', 'dot(grain, vec3(0.08, 0.24, 0.24))'],
  ['dot(grain, vec3(0.0005, 0.0011, 0.0011))', 'dot(grain, vec3(0.00014, 0.0007, 0.0005))'],
  ['  vec2 cell = vec2((around - 0.2) * 0.042 / 0.058, up / 0.116) + 0.5;', '  vec2 cell = vec2((around - 0.15) * 0.042 / 0.074, up / 0.148) + 0.5;'],
  ['return max(kitBand(up - zigzag * 0.03, 0.0016), max(kitBand(abs(up) - 0.0135, 0.0017), kitBand(abs(up) - 0.0185, 0.0008)));', 'return max(kitBand(up - zigzag * 0.036, 0.0022), max(kitBand(abs(up) - 0.0155, 0.0024), kitBand(abs(up) - 0.0215, 0.0012)));'],
  [`    // One strip down the front of the thigh that forks above the knee.
    vec2 at = vec2(vBind.x * playerTape.w - 0.112, vBind.y - 0.575);
    float fork = max(0.0, -at.y) * 0.42;
    float strip = max(kitBand(at.x - at.y * 0.12, 0.0165) * step(0.0, at.y), max(kitBand(at.x - fork - 0.0075, 0.009), kitBand(at.x + fork + 0.0075, 0.009)) * step(at.y, 0.0));
    float tape = strip * smoothstep(-0.066, -0.064, at.y) * step(at.y, 0.2) * step(0.0, vBind.z) * step(-0.08, at.x) * isSkin;`,
  `    // One strip down the front of the thigh; its two tails run around the kneecap.
    vec2 at = vec2(vBind.x * playerTape.w - 0.11, vBind.y - 0.592);
    float strip = at.y > 0.0 ? kitBand(at.x, 0.017) : kitBand(abs(at.x) - 0.0085 - 0.03 * sqrt(-at.y / 0.105), 0.0085);
    float tape = strip * smoothstep(-0.107, -0.104, at.y) * step(at.y, 0.2) * step(0.0, vBind.z) * step(-0.08, at.x) * isSkin;`],
  ['0.0011 * max(0.0, 1.0 - run * run)', '0.0015 * max(0.0, 1.0 - run * run)'],
]);
edit(m + 'footballer/surface-texture.ts', [
  ['rhombus(x, y, 0.085, 0.78) || rhombus(x, y, 0.42, 0.085)) return Math.abs(x) + Math.abs(y) > 0.035;', 'rhombus(x, y, 0.12, 0.84) || rhombus(x, y, 0.46, 0.12)) return Math.abs(x) + Math.abs(y) > 0.05;'],
  ['rhombus(a, b, 0.06, 0.27) || rhombus(a, b, 0.27, 0.06)', 'rhombus(a, b, 0.085, 0.3) || rhombus(a, b, 0.3, 0.085)'],
  ['Math.abs(r - 0.32) < 0.018 || Math.abs(r - 0.385) < 0.01', 'Math.abs(r - 0.34) < 0.028 || Math.abs(r - 0.42) < 0.014'],
  ['if (Math.abs(x - 0.05 * Math.sin(y * 3.2)) < 0.017) return true;', 'if (Math.abs(x - 0.05 * Math.sin(y * 3.2)) < 0.026) return true;'],
  ['/ (0.33 * size), across = (dy * 0.72 - dx * 0.69) / (0.33 * size);', '/ (0.4 * size), across = (dy * 0.72 - dx * 0.69) / (0.4 * size);'],
  ['Math.abs(across) < 0.24 * Math.sin(Math.PI * along) && Math.abs(across) > 0.03', 'Math.abs(across) < 0.26 * Math.sin(Math.PI * along)'],
  ['Math.abs(y - Math.max(front, back)) < 0.036', 'Math.abs(y - Math.max(front, back)) < 0.062'],
  ['Math.abs(Math.hypot(x - 0.12, y - 0.55) - 0.12) < 0.018', 'Math.abs(Math.hypot(x - 0.1, y - 0.6) - 0.14) < 0.03'],
  ['Math.abs(y - line - 0.022 * Math.sin(x * 24)) < 0.02', 'Math.abs(y - line - 0.022 * Math.sin(x * 24)) < 0.032'],
  ['Math.abs(x - spine) < 0.014) return true;', 'Math.abs(x - spine) < 0.022) return true;'],
  ['const width = 0.2 * Math.sqrt', 'const width = 0.27 * Math.sqrt'],
  ['away > 0.032 &&', 'away > 0.05 &&'],
]);
edit(m + 'footballer/skin-marks.ts', [["style.tattoo === 'band' ? 1.115 : 1.082, 0.8)", "style.tattoo === 'band' ? 1.115 : 1.086, 0.88)"]]);
edit('tools/pilot-viewer.ts', [
  ['turn?: number }[]) {', 'turn?: number }[], size = 300) {'],
  ['renderer.setSize(300, 300);', 'renderer.setSize(size, size);'],
]);
edit('tools/pilot-viewer.mjs', [
  ['const marked = (trait, more) =>', '// These are looked at closely, so they are larger and only three in a row.\n    const large = [\'arms\', \'marks\', \'bends\'];\n    const marked = (trait, more) =>'],
  ["marks: [...['compass', 'branch', 'peaks', 'feather', 'band'].flatMap((tattoo) => marked({ tattoo }, { at: 'arms' })), ...", "arms: ['compass', 'branch', 'peaks', 'feather', 'band'].flatMap((tattoo) => marked({ tattoo }, { at: 'arms' })),\n      marks: [..."],
  ['(list) => window.pilot.gallery(list), cells);', '([list, size]) => window.pilot.gallery(list, size), [cells, large.includes(name) ? 640 : 300]);'],
  ["viewport: { width: name === 'builds' ? 1200 : 1500, height: 400 }", "viewport: { width: large.includes(name) ? 1920 : name === 'builds' ? 1200 : 1500, height: 400 }"],
  ["grid-template-columns:repeat(${name === 'builds' ? 4 : 6},1fr)", "grid-template-columns:repeat(${large.includes(name) ? 3 : name === 'builds' ? 4 : 6},1fr)"],
]);
for (const [file, text] of files) writeFileSync(file, text);
