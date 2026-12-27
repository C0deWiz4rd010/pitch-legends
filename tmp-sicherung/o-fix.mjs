import { readFileSync, writeFileSync } from 'node:fs';
const swap = (file, pairs) => { let text = readFileSync(file, 'utf8'); const crlf = text.includes('\r\n'); text = text.replaceAll('\r\n', '\n'); for (const [a, b] of pairs) { if (text.split(a).length !== 2) throw new Error(file + ' ' + a); text = text.replace(a, () => b); } writeFileSync(file, crlf ? text.replaceAll('\n', '\r\n') : text); };
swap('src/app/features/match/player-material.ts', [
  [`vec3 surfaceBump(vec3 eye, vec3 normal, float height) {
  vec3 dx = dFdx(eye), dy = dFdy(eye), r1 = cross(dy, normal), r2 = cross(normal, dx);
  float det = dot(dx, r1);
  return normalize(abs(det) * normal - sign(det) * (dFdx(height) * r1 + dFdy(height) * r2));
}`, `vec3 surfaceBump(vec3 normal, vec3 dx, vec3 dy, float rise, float climb) {
  vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
  float det = dot(dx, r1);
  return normalize(abs(det) * normal - sign(det) * (rise * r1 + climb * r2));
}`],
  [`  // A fine weave that only shows from close up.
  float weaveFade = 1.0 - smoothstep(0.0015, 0.006, fwidth(vBind.x) + fwidth(vBind.y));
#ifdef FOOTBALLER_SURFACE
`, `#ifdef FOOTBALLER_SURFACE
`],
  ['vec3(13.0, 9.0, 14.0)', 'vec3(13.0, 6.0, 14.0)'],
  [`  if (weaveFade > 0.0) {
    vec3 side`, `  // How much of one pore, stitch or grain a pixel covers. Near half of it the pattern would turn into rings, so it ends before.
  float covered = sqrt(max(dot(gx, gx), dot(gy, gy))) * dot(grain, vec3(40.0, 32.0, 26.0));
  float surfaceFade = (1.0 - smoothstep(0.14, 0.33, covered)) * step(0.5, isSkin + isFabric + isLeather);
  if (surfaceFade > 0.0) {
    vec3 side`],
  ['dot(height - 0.5, grain) * weaveFade;', 'dot(height - 0.5, grain) * surfaceFade;'],
  [`#else
  diffuseColor.rgb *= 1.0 + isFabric * weaveFade * 0.09`, `#else
  // A fine weave that only shows from close up.
  float weaveFade = 1.0 - smoothstep(0.0015, 0.006, fwidth(vBind.x) + fwidth(vBind.y));
  diffuseColor.rgb *= 1.0 + isFabric * weaveFade * 0.09`],
  [`  if (weaveFade > 0.0) normal = surfaceBump(-vViewPosition, normal, surfaceHeight * dot(grain, vec3(0.0001, 0.0007, 0.0005)));
`, `  // The relief fades before the colour, because light shows rings first. Derivatives must not stand in a branch.
  float relief = surfaceHeight * surfaceFade * dot(grain, vec3(0.0001, 0.0007, 0.0005));
  vec3 eyeX = dFdx(-vViewPosition), eyeY = dFdy(-vViewPosition);
  float rise = dFdx(relief), climb = dFdy(relief);
  if (surfaceFade > 0.0) normal = surfaceBump(normal, eyeX, eyeY, rise, climb);
`],
]);
swap('src/app/features/match/footballer/surface-texture.ts', [
  [`/** Distance to the nearest and the second nearest of scattered points, one per cell; \`cells\` per side, wrapping around. */
function scatter(x: number, y: number, cells: number, salt: number): [number, number] {
  const px = x / SURFACE_SIZE * cells, py = y / SURFACE_SIZE * cells, cx = Math.floor(px), cy = Math.floor(py);
  let first = 9, second = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const gx = (cx + i + cells) % cells, gy = (cy + j + cells) % cells;
    const d = Math.hypot(cx + i + 0.15 + 0.7 * hash(gx, gy, salt) - px, cy + j + 0.15 + 0.7 * hash(gx, gy, salt + 1) - py);
    if (d < first) { second = first; first = d; } else if (d < second) second = d;
  }
  return [first, second];
}
`, `type Height = (x: number, y: number) => number;

/** Scattered points, one per cell, \`cells\` per side and wrapping around: gives the distance to the nearest and to the second nearest. */
function scatter(cells: number, salt: number): (x: number, y: number) => [number, number] {
  const points = new Float64Array(cells * cells * 2);
  for (let i = 0; i < cells * cells; i++) for (let k = 0; k < 2; k++) points[i * 2 + k] = 0.15 + 0.7 * hash(i % cells, Math.floor(i / cells), salt + k);
  return (x, y) => {
    const px = x / SURFACE_SIZE * cells, py = y / SURFACE_SIZE * cells, cx = Math.floor(px), cy = Math.floor(py);
    let first = 81, second = 81;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const point = ((cy + j + cells) % cells * cells + (cx + i + cells) % cells) * 2;
      const dx = cx + i + points[point] - px, dy = cy + j + points[point + 1] - py, d = dx * dx + dy * dy;
      if (d < first) { second = first; first = d; } else if (d < second) second = d;
    }
    return [Math.sqrt(first), Math.sqrt(second)];
  };
}
`],
  [`function pores(x: number, y: number): number {
  const [near, next] = scatter(x, y, 40, 11);
  return smooth(near, 0.05, 0.42) * 0.7 + smooth(next - near, 0, 0.35) * 0.3;
}`, `function pores(): Height {
  const points = scatter(40, 11);
  return (x, y) => {
    const [near, next] = points(x, y);
    return smooth(near, 0.05, 0.42) * 0.7 + smooth(next - near, 0, 0.35) * 0.3;
  };
}`],
  [`/** Columns of V-shaped stitches. */
function knit(x: number, y: number): number {
  const u = x / 8 % 1,`, `/** Columns of V-shaped stitches. Each leg of the V is as wide as a stitch is high, so both fade at the same distance. */
function knit(x: number, y: number): number {
  const u = x / 16 % 1,`],
  [`function leather(x: number, y: number): number {
  const [near, next] = scatter(x, y, 26, 47);
  return smooth(next - near, 0, 0.3) * 0.85 + (1 - near) * 0.15;
}`, `function leather(): Height {
  const points = scatter(26, 47);
  return (x, y) => {
    const [near, next] = points(x, y);
    return smooth(next - near, 0, 0.3) * 0.85 + (1 - near) * 0.15;
  };
}`],
  [`heights = [pores, knit, leather];`, `heights = [pores(), knit, leather()];`],
]);
swap('src/app/features/match/footballer/modelled-footballer.ts', [
  [`kind === Slot.Glove || kind === Slot.Accent) surface`, `kind === Slot.Glove || kind === Slot.Accent && y < BOOT_TOP) surface`],
  [`const HAND_TOP = 0.955;\n`, `const HAND_TOP = 0.955;\n/** The ear stud has the accent colour of the boots, but it is no leather. */\nconst BOOT_TOP = 0.3;\n`],
]);
swap('src/app/features/match/player-traces.ts', [['medium: [40, 34] }', 'medium: [32, 27] }']]);
swap('src/app/player-surfaces.spec.ts', [
  [`  it('makes boots and keeper gloves of leather, without a strip of skin between two kinds', () => {
    for (const goalkeeper of [false, true]) for (const detail of DETAILS) {
      const model = createModelledFootballer(assets, { identity: createPlayerVisualIdentity('leather'), kit, detail, goalkeeper });`,
  `  it('makes boots and keeper gloves of leather, but no ear stud, without a strip of skin between two kinds', () => {
    const studded = Array.from({ length: 200 }, (_, i) => createPlayerVisualIdentity(\`stud-\${i}\`)).find((identity) => createPlayerStyle(identity).earring && !createPlayerStyle(identity).gloves)!;
    for (const identity of [createPlayerVisualIdentity('leather'), studded]) for (const goalkeeper of [false, true]) for (const detail of DETAILS) {
      const model = createModelledFootballer(assets, { identity, kit, detail, goalkeeper });`],
  [`if (kitA.getW(i) === Surface.Leather) { if (position.getY(i) < 0.3) boots++; else gloves++; }`,
   `if (kitA.getW(i) === Surface.Leather) { if (position.getY(i) < 0.3) boots++; else { gloves++; expect(position.getY(i), detail).toBeLessThan(1.5); } }`],
  [`    // The same men on a dense screen: only the closest get the full figure.`, `    // Integrated graphics draw at three quarters of that.
    for (const pixels of [39, 74, 104]) expect(figureDetail('medium', pixels * 0.75, true, true)).toBe('medium');
    // The same men on a dense screen: only the closest get the full figure.`],
]);
