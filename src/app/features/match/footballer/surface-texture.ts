import * as THREE from 'three';

/**
 * One small texture for the close-up detail of every footballer, made in code: red holds skin pores, green knitted cloth, blue
 * leather grain (heights around the middle grey, tiling), alpha the tattoo motifs in cells of their own.
 */
export const SURFACE_SIZE = 256;
/** The motifs, in the order of their cells; each is drawn upright on the outside of the forearm. */
export const TATTOO_MOTIFS = ['compass', 'branch', 'peaks', 'feather'] as const;
const CELL_W = 64, CELL_H = 128;

/** Repeatable noise on a grid: no Math.random, so every run and every machine draws the same skin. */
function hash(x: number, y: number, salt: number): number {
  let h = Math.imul(x + 1, 0x9e3779b1) ^ Math.imul(y + 1, 0x85ebca77) ^ Math.imul(salt + 1, 0xc2b2ae3d);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

type Height = (x: number, y: number) => number;

/** Scattered points, one per cell, `cells` per side and wrapping around: gives the distance to the nearest and to the second nearest. */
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

const smooth = (value: number, from: number, to: number) => THREE.MathUtils.smoothstep(value, from, to);

function pores(): Height {
  const points = scatter(40, 11);
  return (x, y) => {
    const [near, next] = points(x, y);
    return smooth(near, 0.05, 0.42) * 0.7 + smooth(next - near, 0, 0.35) * 0.3;
  };
}

/** Columns of V-shaped stitches. Each leg of the V is as wide as a stitch is high, so both fade at the same distance. */
function knit(x: number, y: number): number {
  const u = x / 16 % 1, v = y / 8 + Math.abs(u - 0.5) * 1.3;
  return (0.35 + 0.65 * Math.sin(Math.PI * (v % 1))) * (0.35 + 0.65 * Math.sin(Math.PI * (u * 2 % 1)));
}

function leather(): Height {
  const points = scatter(26, 47);
  return (x, y) => {
    const [near, next] = points(x, y);
    return smooth(next - near, 0, 0.3) * 0.85 + (1 - near) * 0.15;
  };
}

const rhombus = (x: number, y: number, w: number, h: number) => Math.abs(x) / w + Math.abs(y) / h < 1;

/** Whether a point of the cell is inked: x from -0.5 to 0.5, y from -1 (wrist) to 1 (elbow). Own drawings, no font and no picture. */
function motif(kind: (typeof TATTOO_MOTIFS)[number], x: number, y: number): boolean {
  switch (kind) {
    case 'compass': {
      const r = Math.hypot(x, y), a = (x + y) * Math.SQRT1_2, b = (y - x) * Math.SQRT1_2;
      if (rhombus(x, y, 0.12, 0.84) || rhombus(x, y, 0.46, 0.12)) return Math.abs(x) + Math.abs(y) > 0.05;
      if (rhombus(a, b, 0.085, 0.3) || rhombus(a, b, 0.3, 0.085)) return true;
      return Math.abs(r - 0.34) < 0.028 || Math.abs(r - 0.42) < 0.014;
    }
    case 'branch': {
      if (Math.abs(y) > 0.86) return false;
      if (Math.abs(x - 0.05 * Math.sin(y * 3.2)) < 0.026) return true;
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1, foot = -0.66 + i * 0.185, size = 1 - i * 0.055;
        const dx = (x - 0.05 * Math.sin(foot * 3.2)) * side, dy = y - foot;
        // Along the leaf and across it; it leaves the stem at a slant.
        const along = (dx * 0.72 + dy * 0.69) / (0.4 * size), across = (dy * 0.72 - dx * 0.69) / (0.4 * size);
        if (along > 0.08 && along < 1 && Math.abs(across) < 0.26 * Math.sin(Math.PI * along)) return true;
      }
      return false;
    }
    case 'peaks': {
      x *= 1.25;
      const front = 0.34 - Math.abs(x + 0.11) * 1.4, back = 0.1 - Math.abs(x - 0.21) * 1.2;
      if (y > -0.14 && Math.abs(y - Math.max(front, back)) < 0.05) return true;
      // Snow on the higher one.
      if (y < front && y > 0.12 + 0.045 * Math.sin(x * 46)) return true;
      if (Math.abs(Math.hypot(x - 0.2, y - 0.5) - 0.13) < 0.03) return true;
      return [-0.28, -0.42, -0.56].some((line, i) => Math.abs(x) < 0.42 - i * 0.1 && Math.abs(y - line - 0.022 * Math.sin(x * 24)) < 0.032);
    }
    case 'feather': {
      const spine = 0.07 * y * y - 0.03, t = (y + 0.45) / 1.3;
      if (y > -0.88 && y < 0.8 && Math.abs(x - spine) < 0.022) return true;
      if (t <= 0 || t >= 1) return false;
      const width = 0.27 * Math.sqrt(Math.sin(Math.PI * Math.sqrt(t))), away = Math.abs(x - spine);
      return away < width && away > 0.05 && ((y - away * 1.1 + 2) * 7) % 1 > 0.24;
    }
  }
}

/** The pixels of the texture, bottom row first. Pure, so that it can be tested without a graphics card. */
export function createSurfacePixels(): Uint8Array {
  const size = SURFACE_SIZE, data = new Uint8Array(size * size * 4), heights = [pores(), knit, leather()];
  heights.forEach((height, channel) => {
    const values = new Float32Array(size * size);
    let sum = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) sum += values[y * size + x] = height(x, y);
    // Centred on the middle grey, so a surface keeps its colour when the detail fades out.
    const shift = 0.5 - sum / values.length;
    for (let i = 0; i < values.length; i++) data[i * 4 + channel] = Math.round(255 * THREE.MathUtils.clamp(values[i] + shift, 0, 1));
  });
  TATTOO_MOTIFS.forEach((kind, cell) => {
    for (let y = 0; y < CELL_H; y++) for (let x = 0; x < CELL_W; x++) {
      let hits = 0;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (motif(kind, (x + (i + 0.5) / 3) / CELL_W - 0.5, ((y + (j + 0.5) / 3) / CELL_H - 0.5) * 2)) hits++;
      data[(y * size + cell * CELL_W + x) * 4 + 3] = Math.round(255 * hits / 9);
    }
  });
  return data;
}

let texture: THREE.DataTexture | null = null;

/** Shared by every modelled footballer: one upload, one sampler. */
export function surfaceTexture(): THREE.DataTexture {
  if (texture) return texture;
  texture = new THREE.DataTexture(createSurfacePixels(), SURFACE_SIZE, SURFACE_SIZE, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
