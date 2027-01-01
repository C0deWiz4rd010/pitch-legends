// Packs the figure files that tools/blender/build_footballer.py exports: whole numbers instead of 32-bit floats, about half the size.
//
//   node tools/pack-figures.mjs <folder with .glb files> <folder for the packed ones>
//
// The result is plain glTF with KHR_mesh_quantization. What a corner costs, in bytes:
//   POSITION 8   whole steps of 0.04 mm on one grid for all files, so corners that met before still meet
//   NORMAL   4   the three bytes that point closest to the old direction; their length is not 1
//   JOINTS_0 4   WEIGHTS_0 4 (255 parts)   _MARKS 4   slot, shade (255 parts), part, 0
// The grid lies in the inverse bind matrices, where glTF wants it. Tangents, uv and vertex colours are packed when a file has
// them; every other attribute is left out and named. Each file is unpacked again and compared before it is written.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const STEP = 0.00004, MIDDLE = [0, 1, 0], REACH = 32767 * STEP;
/** The highest corner number is reserved in glTF. */
const MOST_CORNERS = 65535;
/** What packing may change at most: metres, degrees, shares of 1. */
const LIMITS = { position: 0.0001, normal: 1, weight: 0.005, shade: 0.0021, other: 0.005 };
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const SCALES = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

const padded = (length) => length + 3 & ~3;

function readGlb(file) {
  const bytes = Buffer.from(file.buffer, file.byteOffset, file.byteLength);
  if (bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(4) !== 2) throw new Error('not a .glb file');
  const length = bytes.readUInt32LE(12), json = JSON.parse(bytes.subarray(20, 20 + length).toString());
  const bin = bytes.subarray(28 + length, 28 + length + bytes.readUInt32LE(20 + length));
  /** The numbers of an accessor as they are meant: normalised whole numbers come back as shares of 1. */
  const values = (index) => {
    const { bufferView, byteOffset = 0, componentType, count, type, normalized, sparse } = json.accessors[index];
    if (sparse || bufferView === undefined) throw new Error('sparse accessors are not supported');
    const view = json.bufferViews[bufferView], Type = TYPES[componentType], size = SIZES[type], width = Type.BYTES_PER_ELEMENT;
    const stride = view.byteStride ?? size * width, start = (view.byteOffset ?? 0) + byteOffset;
    const raw = new Type(count * size), target = new Uint8Array(raw.buffer);
    for (let i = 0; i < count; i++) target.set(bin.subarray(start + i * stride, start + i * stride + size * width), i * size * width);
    return normalized ? Float64Array.from(raw, (value) => Math.max(value / SCALES[componentType], -1)) : raw;
  };
  return { json, values };
}

function writeGlb(json, chunks) {
  const text = Buffer.from(JSON.stringify(json)), textLength = padded(text.length), binLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const head = Buffer.alloc(20), middle = Buffer.alloc(8);
  [0x46546c67, 2, 28 + textLength + binLength, textLength, 0x4e4f534a].forEach((value, i) => head.writeUInt32LE(value, i * 4));
  middle.writeUInt32LE(binLength, 0); middle.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, text, Buffer.alloc(textLength - text.length, 0x20), middle, ...chunks]);
}

/** Three bytes whose direction is closest to this one: a shorter arrow often meets the grid better than one of full length. */
function packNormal(x, y, z, out, at) {
  const length = Math.hypot(x, y, z) || 1, most = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) / length || 1;
  let best = -1;
  for (let reach = 127; reach > 63; reach--) {
    const scale = reach / most / length, a = Math.round(x * scale), b = Math.round(y * scale), c = Math.round(z * scale);
    const along = (a * x + b * y + c * z) / Math.hypot(a, b, c);
    if (along > best + 1e-9) { best = along; out[at] = a; out[at + 1] = b; out[at + 2] = c; }
  }
}

/** Shares in 255 parts that still add up to the whole: the largest remainders get what rounding down left over. */
function packWeights(weights, joints, i, outWeights, outJoints) {
  const share = [0, 1, 2, 3].map((k) => weights[i * 4 + k]), sum = share.reduce((a, b) => a + b, 0) || 1;
  const exact = share.map((value) => value / sum * 255), parts = exact.map(Math.floor);
  const order = [0, 1, 2, 3].sort((a, b) => exact[b] - parts[b] - (exact[a] - parts[a]));
  for (let left = 255 - parts.reduce((a, b) => a + b, 0), k = 0; left > 0; left--, k++) parts[order[k]]++;
  for (let k = 0; k < 4; k++) { outWeights[i * 4 + k] = parts[k]; outJoints[i * 4 + k] = parts[k] ? joints[i * 4 + k] : 0; }
}

/** The packed attributes of one primitive: { NAME: { data, type, componentType, normalized } }, data padded to 4 bytes a corner. */
function packAttributes(read, attributes, dropped) {
  const position = read(attributes.POSITION), count = position.length / 3, result = {};
  const grid = new Int16Array(count * 4);
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) {
    const step = Math.round((position[i * 3 + k] - MIDDLE[k]) / STEP);
    if (!(Math.abs(step) <= 32767)) throw new Error(`a corner at ${position[i * 3 + k]} m lies outside of the grid (${REACH.toFixed(2)} m around ${MIDDLE})`);
    grid[i * 4 + k] = step;
  }
  result.POSITION = { data: grid, type: 'VEC3', componentType: 5122, normalized: true };
  const normal = read(attributes.NORMAL), arrows = new Int8Array(count * 4);
  for (let i = 0; i < count; i++) packNormal(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2], arrows, i * 4);
  result.NORMAL = { data: arrows, type: 'VEC3', componentType: 5120, normalized: true };
  const weights = new Uint8Array(count * 4), joints = new Uint8Array(count * 4), oldWeights = read(attributes.WEIGHTS_0), oldJoints = read(attributes.JOINTS_0);
  if (oldJoints.some((joint) => joint > 255)) throw new Error('more than 256 bones');
  for (let i = 0; i < count; i++) packWeights(oldWeights, oldJoints, i, weights, joints);
  result.JOINTS_0 = { data: joints, type: 'VEC4', componentType: 5121 };
  result.WEIGHTS_0 = { data: weights, type: 'VEC4', componentType: 5121, normalized: true };
  const marks = new Uint8Array(count * 4);
  for (const [k, name, scale] of [[0, '_SLOT', 1], [1, '_SHADE', 255], [2, '_PART', 1]]) {
    if (attributes[name] === undefined) { if (name === '_PART') continue; throw new Error(`no attribute ${name}`); }
    const old = read(attributes[name]);
    for (let i = 0; i < count; i++) {
      const value = Math.round(old[i] * scale);
      if (!(value >= 0 && value <= 255)) throw new Error(`${name} ${old[i]} does not fit into a byte`);
      marks[i * 4 + k] = value;
    }
  }
  result._MARKS = { data: marks, type: 'VEC4', componentType: 5121 };
  for (const [name, index] of Object.entries(attributes)) {
    if (result[name] || ['_SLOT', '_SHADE', '_PART'].includes(name)) continue;
    const old = read(index), size = old.length / count;
    if (name === 'TANGENT') result[name] = { data: Int8Array.from(old, (value) => Math.round(value * 127)), type: 'VEC4', componentType: 5120, normalized: true };
    else if (/^TEXCOORD_/.test(name) && old.every((value) => value >= 0 && value <= 1)) result[name] = { data: Uint16Array.from(old, (value) => Math.round(value * 65535)), type: 'VEC2', componentType: 5123, normalized: true };
    else if (/^TEXCOORD_/.test(name)) result[name] = { data: Float32Array.from(old), type: 'VEC2', componentType: 5126 };
    else if (/^COLOR_/.test(name)) {
      const color = new Uint8Array(count * 4).fill(255);
      for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) color[i * 4 + k] = Math.round(Math.min(1, Math.max(0, old[i * size + k])) * 255);
      result[name] = { data: color, type: 'VEC4', componentType: 5121, normalized: true };
    } else dropped.add(name);
  }
  return { count, attributes: result };
}

/** Cuts a list of triangles into pieces that 16-bit corner numbers can hold. No part is spread over two pieces. */
function cut(index, count, part) {
  if (count <= MOST_CORNERS) return [{ index, corners: Array.from({ length: count }, (_, i) => i) }];
  const groups = new Map(), pieces = [];
  for (let i = 0; i < index.length; i += 3) { const key = part(index[i]); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(index[i], index[i + 1], index[i + 2]); }
  for (const list of groups.values()) {
    const own = new Set(list), last = pieces.at(-1);
    if (own.size > MOST_CORNERS) throw new Error(`one part has ${own.size} corners, ${MOST_CORNERS} are possible`);
    if (last && last.corners.size + own.size <= MOST_CORNERS) { for (const corner of list) last.index.push(corner); own.forEach((corner) => last.corners.add(corner)); }
    else pieces.push({ index: list, corners: own });
  }
  return pieces.map(({ index: own, corners }) => {
    const order = [...corners], place = new Map(order.map((corner, i) => [corner, i]));
    return { index: own.map((corner) => place.get(corner)), corners: order };
  });
}

/** Packs one file. Returns the bytes and the names of the attributes that were left out. */
export function packFigure(bytes) {
  const { json, values } = readGlb(bytes);
  if (json.extensionsUsed?.includes('KHR_mesh_quantization')) return { bytes, dropped: [], already: true };
  const skinned = json.nodes.filter((node) => node.mesh !== undefined);
  if (json.meshes.length !== 1 || json.skins?.length !== 1 || skinned.some((node) => node.skin === undefined)) throw new Error('expected one skinned mesh');
  const dropped = new Set(), chunks = [], bufferViews = [], accessors = [];
  let length = 0;
  const store = (data, accessor, view = {}) => {
    const chunk = Buffer.alloc(padded(data.byteLength));
    Buffer.from(data.buffer, data.byteOffset, data.byteLength).copy(chunk);
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: data.byteLength, ...view });
    chunks.push(chunk); length += chunk.length;
    return accessors.push({ bufferView: bufferViews.length - 1, ...accessor }) - 1;
  };
  const primitives = json.meshes[0].primitives.flatMap((primitive) => {
    if (primitive.targets || primitive.indices === undefined || (primitive.mode ?? 4) !== 4) throw new Error('expected plain triangles with an index and without shape keys');
    const packed = packAttributes(values, primitive.attributes, dropped), marks = packed.attributes._MARKS.data;
    return cut(values(primitive.indices), packed.count, (corner) => marks[corner * 4 + 2]).map(({ index, corners }) => ({
      attributes: Object.fromEntries(Object.entries(packed.attributes).map(([name, { data, type, componentType, normalized }]) => {
        const width = data.length / packed.count, own = new data.constructor(corners.length * width);
        corners.forEach((corner, i) => { for (let k = 0; k < width; k++) own[i * width + k] = data[corner * width + k]; });
        const size = SIZES[type], accessor = { componentType, ...(normalized && { normalized }), count: corners.length, type };
        // glTF asks for the limits of positions.
        if (name === 'POSITION') for (const [key, pick] of [['min', Math.min], ['max', Math.max]]) accessor[key] = [0, 1, 2].map((k) => own.reduce((edge, value, i) => i % width === k ? pick(edge, value) : edge, own[k]));
        return [name, store(own, accessor, { target: 34962, ...(width !== size && { byteStride: width * data.BYTES_PER_ELEMENT }) })];
      })),
      indices: store(Uint16Array.from(index), { componentType: 5123, count: index.length, type: 'SCALAR' }, { target: 34963 }),
    }));
  });
  const skin = json.skins[0], bind = Float32Array.from(values(skin.inverseBindMatrices));
  // Column by column: first from the grid to metres, then what the matrix did before.
  for (let i = 0; i < bind.length; i += 16) for (let row = 0; row < 3; row++) {
    bind[i + 12 + row] += bind[i + row] * MIDDLE[0] + bind[i + 4 + row] * MIDDLE[1] + bind[i + 8 + row] * MIDDLE[2];
    for (let k = 0; k < 3; k++) bind[i + k * 4 + row] *= REACH;
  }
  const inverseBindMatrices = store(bind, { componentType: 5126, count: bind.length / 16, type: 'MAT4' });
  const { name } = json.meshes[0];
  return { dropped: [...dropped], bytes: writeGlb({
    asset: { ...json.asset, generator: `${json.asset.generator ?? 'unknown'}, packed by tools/pack-figures.mjs` }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'],
    scene: json.scene, scenes: json.scenes, nodes: json.nodes, meshes: [{ ...(name && { name }), primitives }], skins: [{ ...skin, inverseBindMatrices }], accessors, bufferViews, buffers: [{ byteLength: length }],
  }, chunks) };
}

/** Every corner of every triangle in metres and shares of 1, packed or not, sorted by part so that two files can be compared. */
function unpack(bytes) {
  const { json, values } = readGlb(bytes), packed = json.extensionsUsed?.includes('KHR_mesh_quantization'), triangles = [];
  for (const { attributes: a, indices } of json.meshes[0].primitives) {
    const list = Object.fromEntries(Object.entries(a).map(([name, index]) => [name, values(index)])), marks = list._MARKS;
    const corner = (i) => ({
      position: [0, 1, 2].map((k) => list.POSITION[i * 3 + k] * (packed ? REACH : 1) + (packed ? MIDDLE[k] : 0)), normal: [0, 1, 2].map((k) => list.NORMAL[i * 3 + k]),
      weight: [0, 1, 2, 3].reduce((map, k) => map.set(list.JOINTS_0[i * 4 + k], (map.get(list.JOINTS_0[i * 4 + k]) ?? 0) + list.WEIGHTS_0[i * 4 + k]), new Map()),
      slot: marks ? marks[i * 4] : Math.round(list._SLOT[i]), shade: marks ? marks[i * 4 + 1] / 255 : list._SHADE[i], part: marks ? marks[i * 4 + 2] : Math.round(list._PART?.[i] ?? 0),
      other: Object.keys(list).filter((name) => /^(TANGENT|TEXCOORD_|COLOR_)/.test(name)).sort().map((name) => { const size = list[name].length / (list.POSITION.length / 3); return [0, 1, 2].map((k) => k < size ? list[name][i * size + k] : 0); }),
    });
    const index = values(indices);
    for (let i = 0; i < index.length; i += 3) triangles.push([corner(index[i]), corner(index[i + 1]), corner(index[i + 2])]);
  }
  return triangles.map((triangle, i) => [triangle, i]).sort(([a, i], [b, k]) => a[0].part - b[0].part || i - k).flatMap(([triangle]) => triangle);
}

/** The largest differences between two files with the same triangles: metres, degrees, shares of 1. */
export function compareFigures(before, after) {
  const a = unpack(before), b = unpack(after), worst = { position: 0, normal: 0, weight: 0, shade: 0, other: 0 };
  if (a.length !== b.length) throw new Error(`${a.length / 3} triangles became ${b.length / 3}`);
  a.forEach((old, i) => {
    const now = b[i];
    if (old.slot !== now.slot || old.part !== now.part) throw new Error('a corner changed its slot or its part');
    worst.position = Math.max(worst.position, Math.hypot(...old.position.map((value, k) => value - now.position[k])));
    const cross = [0, 1, 2].map((k) => old.normal[(k + 1) % 3] * now.normal[(k + 2) % 3] - old.normal[(k + 2) % 3] * now.normal[(k + 1) % 3]);
    worst.normal = Math.max(worst.normal, Math.atan2(Math.hypot(...cross), old.normal.reduce((sum, value, k) => sum + value * now.normal[k], 0)) * 180 / Math.PI);
    for (const bone of new Set([...old.weight.keys(), ...now.weight.keys()])) worst.weight = Math.max(worst.weight, Math.abs((old.weight.get(bone) ?? 0) - (now.weight.get(bone) ?? 0)));
    worst.shade = Math.max(worst.shade, Math.abs(old.shade - now.shade));
    old.other.forEach((list, n) => list.forEach((value, k) => { worst.other = Math.max(worst.other, Math.abs(value - now.other[n][k])); }));
  });
  return worst;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [from, to] = process.argv.slice(2);
  if (!from || !to) { console.error('node tools/pack-figures.mjs <folder with .glb files> <folder for the packed ones>'); process.exit(1); }
  const sum = [0, 0, 0, 0], kb = (bytes) => `${(bytes / 1000).toFixed(1)} kB`.padStart(10), packedSize = (bytes) => gzipSync(bytes, { level: 9 }).length;
  // Nothing is written before every file has passed.
  const results = readdirSync(from).filter((name) => name.endsWith('.glb')).sort().map((name) => {
    const before = readFileSync(join(from, name));
    try {
      const { bytes, dropped, already } = packFigure(before), worst = compareFigures(before, bytes);
      for (const [key, limit] of Object.entries(LIMITS)) if (!(worst[key] <= limit)) throw new Error(`${key} changed by ${worst[key]}, allowed is ${limit}`);
      const sizes = [before.length, bytes.length, packedSize(before), packedSize(bytes)];
      sizes.forEach((size, i) => { sum[i] += size; });
      console.log(`${name.padEnd(22)}${kb(sizes[0])} ->${kb(sizes[1])}   gzip ${kb(sizes[2])} ->${kb(sizes[3])}   at most ${(worst.position * 1000).toFixed(3)} mm, ${worst.normal.toFixed(2)} degrees, weight ${worst.weight.toFixed(4)}, shade ${worst.shade.toFixed(4)}${already ? '   was packed already' : ''}${dropped.length ? `   left out: ${dropped.join(', ')}` : ''}`);
      return [name, bytes];
    } catch (error) { throw new Error(`${name}: ${error.message}`); }
  });
  if (!results.length) throw new Error(`no .glb files in ${from}`);
  mkdirSync(to, { recursive: true });
  for (const [name, bytes] of results) writeFileSync(join(to, name), bytes);
  console.log(`${'together'.padEnd(22)}${kb(sum[0])} ->${kb(sum[1])}   gzip ${kb(sum[2])} ->${kb(sum[3])}`);
}
