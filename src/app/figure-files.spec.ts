import { readFileSync } from 'node:fs';
import { compareFigures, packFigure } from '../../tools/pack-figures.mjs';
import { createClubVisualIdentity, createPlayerVisualIdentity } from './core/visual-identity';
import { availableDetail, FigureFiles, figureAssets, GEAR_PARTS, HEAD_PARTS, installFigureAssets, loadFigureAssets, parseFigureAssets } from './features/match/footballer/figure-assets';
import { createModelledFootballer } from './features/match/footballer/modelled-footballer';

const FOLDER = 'public/assets/figures';
const buffer = (bytes: Uint8Array): ArrayBuffer => new Uint8Array(bytes).buffer;

/** A file as Blender writes it: floats, two bones, and for every part the same number of loose triangles. */
function exported(parts: number[], triangles: number, extra = false): Uint8Array {
  const count = parts.length * triangles * 3, chunks: Uint8Array[] = [], bufferViews: object[] = [], accessors: object[] = [];
  let length = 0;
  const add = (data: Float32Array | Uint8Array | Uint32Array, componentType: number, type: string, size: number) => {
    const bytes = new Uint8Array(Math.ceil(data.byteLength / 4) * 4);
    bytes.set(new Uint8Array(data.buffer));
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: data.byteLength });
    chunks.push(bytes); length += bytes.length;
    return accessors.push({ bufferView: bufferViews.length - 1, componentType, count: data.length / size, type }) - 1;
  };
  const floats = (size: number, value: (i: number, k: number) => number) => add(Float32Array.from({ length: count * size }, (_, n) => value(Math.floor(n / size), n % size)), 5126, size === 1 ? 'SCALAR' : `VEC${size}`, size);
  const part = (i: number) => parts[Math.floor(i / 3 / triangles)];
  const attributes: Record<string, number> = {
    POSITION: floats(3, (i, k) => [0.3 * Math.sin(i), 1 + 0.9 * Math.sin(i * 0.37), 0.2 * Math.cos(i * 1.7)][k]),
    NORMAL: floats(3, (i, k) => [Math.sin(i) * Math.cos(i * 0.7), Math.sin(i * 0.7), Math.cos(i) * Math.cos(i * 0.7)][k]),
    JOINTS_0: add(Uint8Array.from({ length: count * 4 }, (_, n) => +(n % 4 === 1)), 5121, 'VEC4', 4),
    WEIGHTS_0: floats(4, (i, k) => [0.5 + 0.5 * Math.sin(i), 0.5 - 0.5 * Math.sin(i), 0, 0][k]),
    _SLOT: floats(1, (i) => i % 23), _SHADE: floats(1, (i) => 0.2 + 0.8 * Math.abs(Math.sin(i))), _PART: floats(1, part),
  };
  if (extra) Object.assign(attributes, { TANGENT: floats(4, (_, k) => +(k === 0 || k === 3)), TEXCOORD_0: floats(2, (i) => Math.abs(Math.sin(i))), _UNKNOWN: floats(1, () => 7) });
  const indices = add(Uint32Array.from({ length: count }, (_, i) => i), 5125, 'SCALAR', 1);
  const inverseBindMatrices = add(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -0.9, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1.2, 0, 1]), 5126, 'MAT4', 16);
  const text = new TextEncoder().encode(JSON.stringify({
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0, 2] }], nodes: [{ name: 'hips', translation: [0, 0.9, 0], children: [1] }, { name: 'spine', translation: [0, 0.3, 0] }, { mesh: 0, skin: 0 }],
    meshes: [{ primitives: [{ attributes, indices }] }], skins: [{ joints: [0, 1], inverseBindMatrices }], accessors, bufferViews, buffers: [{ byteLength: length }],
  })), textLength = Math.ceil(text.length / 4) * 4, file = new Uint8Array(28 + textLength + length).fill(0x20), head = new DataView(file.buffer);
  [0x46546c67, 2, file.length, textLength, 0x4e4f534a].forEach((value, i) => head.setUint32(i * 4, value, true));
  file.set(text, 20); head.setUint32(20 + textLength, length, true); head.setUint32(24 + textLength, 0x004e4942, true);
  let at = 28 + textLength;
  for (const chunk of chunks) { file.set(chunk, at); at += chunk.length; }
  return file;
}

describe('Figure files', () => {
  afterEach(() => { installFigureAssets(null); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('ships packed files that stay under the limit together', () => {
    const files = ['near', 'game', 'far'].flatMap((level) => ['footballer', 'heads', 'gear'].map((kind) => `${kind}-${level}.glb`));
    for (const name of files) expect(packFigure(readFileSync(`${FOLDER}/${name}`)).already, `${name}: run tools/pack-figures.mjs`).toBe(true);
    expect(files.reduce((sum, name) => sum + readFileSync(`${FOLDER}/${name}`).length, 0)).toBeLessThan(6_000_000);
  });

  it('packs without moving anything and is read like the file before', async () => {
    const pack = (bytes: Uint8Array) => packFigure(bytes).bytes;
    const plain = { body: exported([0], 400), heads: exported([2, 0], 300), gear: exported([1], 200) };
    expect(pack(plain.body).length).toBeLessThan(plain.body.length * 0.62);
    const read = (files: Record<keyof FigureFiles, Uint8Array>) => parseFigureAssets({ far: { body: buffer(files.body), heads: buffer(files.heads), gear: buffer(files.gear) } });
    const before = await read(plain), after = await read({ body: pack(plain.body), heads: pack(plain.heads), gear: pack(plain.gear) });
    expect(after.bones).toEqual(before.bones);
    expect([...after.parts.far!.keys()].sort()).toEqual([HEAD_PARTS[0], HEAD_PARTS[2], GEAR_PARTS[1]].sort());
    for (const [old, now] of [[before.levels.far!, after.levels.far!], ...[...before.parts.far!].map(([name, piece]) => [piece, after.parts.far!.get(name)!] as const)]) {
      expect(now.index.length).toBe(old.index.length);
      let moved = 0, turned = 1;
      for (let n = 0; n < old.index.length; n++) {
        const a = old.index[n], b = now.index[n], apart = [0, 1, 2].map((k) => old.position[a * 3 + k] - now.position[b * 3 + k]);
        moved = Math.max(moved, Math.hypot(...apart)); turned = Math.min(turned, [0, 1, 2].reduce((sum, k) => sum + old.normal[a * 3 + k] * now.normal[b * 3 + k], 0));
        expect(now.slot[b]).toBe(old.slot[a]);
      }
      expect(moved).toBeLessThan(0.0001);
      expect(turned).toBeGreaterThan(0.9998);
    }
  });

  it('keeps tangents and uv, names what it leaves out and cuts files that 16 bits cannot count', async () => {
    const plain = exported([0], 50, true), { bytes, dropped } = packFigure(plain);
    expect(dropped).toEqual(['_UNKNOWN']);
    expect(compareFigures(plain, bytes).other).toBeLessThan(0.005);
    const large = exported([0, 1, 2], 9_000), packed = packFigure(large).bytes;
    expect(compareFigures(large, packed).position).toBeLessThan(0.0001);
    const body = exported([0], 10), set = (heads: Uint8Array) => parseFigureAssets({ far: { body: buffer(body), heads: buffer(heads), gear: buffer(body) } });
    for (const assets of [await set(large), await set(packed)]) for (const name of HEAD_PARTS.slice(0, 3)) expect(assets.parts.far!.get(name)!.index).toHaveLength(27_000);
  });

  it('loads each detail level once, when somebody needs it, and carries on without one that fails', async () => {
    const asked: string[] = [], missing = new Set(['near']);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', async (url: string) => {
      const name = url.split('/').pop()!; asked.push(name);
      return missing.has(name.replace(/^.*-|\.glb$/g, '')) ? new Response(null, { status: 404 }) : new Response(buffer(readFileSync(`${FOLDER}/${name}`)));
    });
    const [first, second] = await Promise.all([loadFigureAssets(['medium']), loadFigureAssets(['medium'])]);
    expect(asked.sort()).toEqual(['footballer-game.glb', 'gear-game.glb', 'heads-game.glb']);
    expect(second).toBe(first);
    expect(await loadFigureAssets(['near', 'medium'])).toBe(first);
    expect(asked).toHaveLength(6);
    // The figure makes do with the next best level and takes the right one as soon as it is there.
    const model = createModelledFootballer(first!, { identity: createPlayerVisualIdentity('level'), kit: createClubVisualIdentity('Test', 'TST', '#18bb99', '#102844', 3).kits.home, detail: 'near' });
    const corners = () => model.mesh.geometry.getAttribute('position').count, few = corners();
    expect(availableDetail(first!, 'near')).toBe('medium');
    missing.clear();
    expect(await loadFigureAssets()).toBe(figureAssets());
    expect(asked).toHaveLength(12);
    model.setDetail('near');
    expect(corners()).toBeGreaterThan(few * 1.5);
    model.destroy();
  });
});
