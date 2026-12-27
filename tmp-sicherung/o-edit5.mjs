import { readFileSync, writeFileSync } from 'node:fs';
const swap = (file, pairs) => { let text = readFileSync(file, 'utf8'); for (const [a, b] of pairs) { if (text.split(a).length !== 2) throw new Error(file + ' ' + a); text = text.replace(a, () => b); } writeFileSync(file, text); };
swap('src/app/modelled-footballer.spec.ts', [
  ["    expect(figureDetail('medium', 200, true, true)).toBe('near');\n    expect(figureDetail('near', 200, false, true)).toBe('medium');", "    expect(figureDetail('medium', 240, true, true)).toBe('near');\n    expect(figureDetail('near', 206, true, true)).toBe('near');\n    expect(figureDetail('near', 240, false, true)).toBe('medium');"],
]);
swap('src/app/player-polish-v4.spec.ts', [[`  it('chooses detail by projected height, with margins and a profile cap', () => {
    expect(figureDetail('far', 29, true)).toBe('far');
    expect(figureDetail('far', 30, true)).toBe('medium');
    expect(figureDetail('medium', 24, true)).toBe('medium');
    expect(figureDetail('medium', 23, true)).toBe('far');
    expect(figureDetail('medium', 71, true)).toBe('medium');
    expect(figureDetail('medium', 72, true)).toBe('near');
    expect(figureDetail('near', 60, true)).toBe('near');
    expect(figureDetail('near', 59, true)).toBe('medium');`, `  it('chooses detail by the height in device pixels, with margins and a profile cap', () => {
    expect(figureDetail('far', 31, true)).toBe('far');
    expect(figureDetail('far', 32, true)).toBe('medium');
    expect(figureDetail('medium', 26, true)).toBe('medium');
    expect(figureDetail('medium', 25, true)).toBe('far');
    expect(figureDetail('medium', 95, true)).toBe('medium');
    expect(figureDetail('medium', 96, true)).toBe('near');
    expect(figureDetail('near', 80, true)).toBe('near');
    expect(figureDetail('near', 79, true)).toBe('medium');`]]);
