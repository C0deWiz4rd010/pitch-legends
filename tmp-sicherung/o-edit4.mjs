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
  ['    float strip = at.y > 0.0 ? kitBand(at.x, 0.017) : kitBand(abs(at.x) - 0.0085 - 0.03 * sqrt(-at.y / 0.105), 0.0085);',
    '    float split = max(0.0, -at.y), whole = kitBand(at.x, 0.017), tails = kitBand(abs(at.x) - 0.0085 - 0.042 * split / (split + 0.045), 0.0085);\n    float strip = mix(tails, whole, step(0.0, at.y));'],
  ['- surfaceHeight * 0.3, 0.2, 1.0)', '- surfaceHeight * dot(grain, vec3(0.08, 0.3, 0.3)), 0.2, 1.0)'],
  ['vec3(0.00014, 0.0007, 0.0005)', 'vec3(0.0001, 0.0007, 0.0005)'],
]);
edit(m + 'footballer/surface-texture.ts', [
  ['const front = 0.32 - Math.abs(x + 0.1) * 1.9, back = 0.12 - Math.abs(x - 0.2) * 1.7, inside = Math.abs(x) < 0.42;', 'const front = 0.34 - Math.abs(x + 0.11) * 1.4, back = 0.1 - Math.abs(x - 0.21) * 1.2;'],
  ['if (inside && y > -0.28 && Math.abs(y - Math.max(front, back)) < 0.062) return true;', 'if (y > -0.14 && Math.abs(y - Math.max(front, back)) < 0.05) return true;'],
  ['if (y < front && y > 0.1 + 0.05 * Math.sin(x * 46) && y > back) return true;', 'if (y < front && y > 0.12 + 0.045 * Math.sin(x * 46)) return true;'],
  ['Math.hypot(x - 0.1, y - 0.6) - 0.14', 'Math.hypot(x - 0.2, y - 0.5) - 0.13'],
  ['[-0.36, -0.5, -0.64].some((line, i) => Math.abs(x) < 0.4 - i * 0.09', '[-0.28, -0.42, -0.56].some((line, i) => Math.abs(x) < 0.42 - i * 0.1'],
]);
edit(m + 'footballer/skin-marks.ts', [['brow: [0.036, 1.741, 1.15, 0.0115]', 'brow: [0.043, 1.734, 1.15, 0.012]']]);
for (const [file, text] of files) writeFileSync(file, text);
