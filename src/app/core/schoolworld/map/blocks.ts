import * as exact from '../exact';
import { Draft, HouseKind } from './build';
import { Cell, Pt, area, centre, cut, dist, frame, inside, mix, shrink, slab } from './shapes';
import { PitchGround } from './sheet';

/** How a quarter is built. */
export type Grain = 'docks' | 'old' | 'blocks' | 'rows' | 'tower' | 'gardens' | 'villas' | 'works' | 'park' | 'fields';

export const HOUSES = {
  old: { high: [13, 20], rise: [8, 13], roofs: ['gable', 'gable', 'hip'], tints: [0, 0, 1, 2, 3, 5], walls: [0, 1, 2, 3] },
  blocks: { high: [18, 26], rise: [5, 9], roofs: ['gable', 'gable', 'gable', 'hip', 'flat'], tints: [0, 0, 1, 1, 2, 3, 4], walls: [0, 1, 1, 2, 3] },
  rows: { high: [10, 13], rise: [7, 10], roofs: ['gable'], tints: [0, 1, 1, 2], walls: [0, 1, 2] },
  villas: { high: [12, 17], rise: [8, 12], roofs: ['hip', 'hip', 'gable'], tints: [2, 3, 4, 0], walls: [0, 0, 1] },
  tower: { high: [62, 104], rise: [0, 0], roofs: ['flat'], tints: [6, 7], walls: [0, 4, 5] },
  sheds: { high: [5, 7], rise: [3, 5], roofs: ['gable', 'lean'], tints: [0, 2, 4, 5], walls: [2, 3, 1] },
  halls: { high: [20, 28], rise: [7, 9], roofs: ['saw', 'saw', 'gable', 'flat'], tints: [3, 2, 6], walls: [3, 3, 1, 5] },
  stores: { high: [17, 24], rise: [8, 12], roofs: ['gable'], tints: [1, 3, 2], walls: [3, 3, 2] },
  boxes: { high: [7, 7], rise: [0, 0], roofs: ['flat'], tints: [8, 9, 10, 11], walls: [6, 7, 8, 9] },
} satisfies Record<string, HouseKind>;

/** Cuts a cell across its long side until every piece is small enough; `gap` is half the width of the lane between two pieces. */
export function divide(draft: Draft, cell: Cell, most: number, gap: number, seams: [Pt, Pt][], skew = 0.07): Cell[] {
  const size = Math.abs(area(cell.ring));
  if (size <= most) return [cell];
  const f = frame(cell.ring), at = draft.rng.float(-0.11, 0.11), p = { x: f.c.x + exact.cos(f.angle) * f.long * at, y: f.c.y + exact.sin(f.angle) * f.long * at };
  const done = cut(cell, p, f.angle + Math.PI / 2 + draft.rng.float(-skew, skew), gap);
  if (!done) return [cell];
  seams.push(done.seam);
  return [...divide(draft, done.left, most, gap, seams, skew), ...divide(draft, done.right, most, gap, seams, skew)];
}

interface RimStyle {
  kind: HouseKind;
  deep: number;
  lot: [number, number];
  /** Share of lots without a house. */
  gaps: number;
  /** Space left on both sides of a house, as a share of its lot, and in front of it. */
  apart?: number;
  back?: number;
  least?: number;
}

/** Houses along every side of a block, corners mitred, and the yard that is left in the middle. */
export function rim(draft: Draft, ring: readonly Pt[], style: RimStyle): Pt[] | null {
  const rng = draft.rng, n = ring.length, turn = area(ring) > 0 ? 1 : -1, f = frame(ring), deep = Math.min(style.deep, f.wide * 0.36);
  const moved = ring.map((a, i) => {
    const b = ring[(i + 1) % n], len = dist(a, b) || 1, nx = (-(b.y - a.y) / len) * turn, ny = ((b.x - a.x) / len) * turn;
    return { p: { x: a.x + nx * deep, y: a.y + ny * deep }, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len };
  });
  const inner = moved.map((e, i) => {
    const q = moved[(i + n - 1) % n], det = q.dx * e.dy - q.dy * e.dx;
    if (Math.abs(det) < 0.05) return e.p;
    const t = ((e.p.x - q.p.x) * e.dy - (e.p.y - q.p.y) * e.dx) / det;
    return { x: q.p.x + q.dx * t, y: q.p.y + q.dy * t };
  });
  const sound = inner.every((p, i) => { const q = inner[(i + 1) % n], e = moved[i]; return (q.x - p.x) * e.dx + (q.y - p.y) * e.dy > 4; });
  if (!sound) { single(draft, ring, style); return null; }
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], c = inner[(i + 1) % n], d = inner[i], len = dist(a, b);
    if (len < (style.least ?? 0)) continue;
    const lots = Math.max(1, Math.round(len / rng.float(style.lot[0], style.lot[1])));
    const cuts = Array.from({ length: lots + 1 }, (_, k) => (k === 0 || k === lots ? k / lots : (k + rng.float(-0.18, 0.18)) / lots));
    for (let k = 0; k < lots; k++) {
      const free = k > 0 && k < lots - 1 && rng.bool(style.gaps), air = ((cuts[k + 1] - cuts[k]) * (style.apart ?? 0)) / 2, from = cuts[k] + air, to = cuts[k + 1] - air;
      const quad = [mix(a, b, from), mix(a, b, to), mix(d, c, to), mix(d, c, from)];
      if (free) { if (rng.bool(0.6)) draft.sprite(tree(draft), draft.warp(centre(quad)), rng.float(8, 12)); continue; }
      const set = style.back ?? 0;
      draft.house(set ? [mix(quad[0], quad[3], set), mix(quad[1], quad[2], set), quad[2], quad[3]] : quad, style.kind);
    }
  }
  return inner;
}

/** One row of houses down the middle, for what is too narrow for a yard. */
function single(draft: Draft, ring: readonly Pt[], style: RimStyle): void {
  const f = frame(ring), lots = Math.max(1, Math.round((f.long * 0.82) / ((style.lot[0] + style.lot[1]) / 2))), step = (f.long * 0.82) / lots;
  for (let k = 0; k < lots; k++) {
    const at = (k + 0.5) * step - f.long * 0.41, c = { x: f.c.x + exact.cos(f.angle) * at, y: f.c.y + exact.sin(f.angle) * at };
    const ok = slab(c, f.angle, step * (1 - (style.apart ?? 0)), Math.min(style.deep, f.wide * 0.6));
    if (ok.every((p) => inside(ring, p.x, p.y))) draft.house(ok, style.kind);
    else if (draft.rng.bool(0.5)) draft.sprite(tree(draft), draft.warp(c), 9);
  }
}

export const tree = (draft: Draft): string => draft.rng.pick(['tree-a', 'tree-b', 'tree-c', 'tree-d', 'tree-a', 'tree-b', 'poplar']);

/** Trees strewn the way they grow: in clumps, not evenly. */
export function trees(draft: Draft, ring: readonly Pt[], count: number, size: [number, number], sprites?: readonly string[]): void {
  const rng = draft.rng, f = frame(ring);
  let clump: Pt | null = null, left = 0;
  for (let i = 0, guard = count * 6; i < count && guard > 0; guard--) {
    if (!clump || left-- <= 0) { clump = spot(draft, ring); left = rng.int(1, 6); if (!clump) return; }
    const p = { x: clump.x + rng.float(-1, 1) * f.wide * 0.13, y: clump.y + rng.float(-1, 1) * f.wide * 0.13 };
    if (!inside(ring, p.x, p.y)) continue;
    draft.sprite(sprites ? rng.pick([...sprites]) : tree(draft), draft.warp(p), rng.float(size[0], size[1]));
    i++;
  }
}

export function spot(draft: Draft, ring: readonly Pt[]): Pt | null {
  const f = frame(ring), cos = exact.cos(f.angle), sin = exact.sin(f.angle);
  for (let guard = 20; guard > 0; guard--) {
    const u = draft.rng.float(-0.5, 0.5) * f.long, v = draft.rng.float(-0.5, 0.5) * f.wide, p = { x: f.c.x + cos * u - sin * v, y: f.c.y + sin * u + cos * v };
    if (inside(ring, p.x, p.y)) return p;
  }
  return null;
}

const at = (c: Pt, angle: number, u: number, v: number): Pt => ({ x: c.x + exact.cos(angle) * u - exact.sin(angle) * v, y: c.y + exact.sin(angle) * u + exact.cos(angle) * v });

/** Builds one block in the manner of its quarter. The block is already free of its streets. */
export function fill(draft: Draft, block: readonly Pt[], grain: Grain): void {
  const rng = draft.rng, f = frame(block), size = Math.abs(area(block));
  switch (grain) {
    case 'old': {
      draft.area('block', [draft.bent(block)], 0.9);
      const yard = rim(draft, block, { kind: HOUSES.old, deep: 21, lot: [13, 21], gaps: 0.05 });
      if (yard && size > 5200) { draft.area('yard', [draft.bent(yard)]); trees(draft, yard, rng.int(0, 2), [6, 8]); if (rng.bool(0.3)) shed(draft, yard); }
      return;
    }
    case 'blocks': {
      draft.area('block', [draft.bent(block)], 0.9);
      const yard = rim(draft, block, { kind: HOUSES.blocks, deep: 25, lot: [19, 30], gaps: 0.06 });
      if (!yard) return;
      draft.area(rng.bool(0.6) ? 'grass' : 'yard', [draft.bent(yard)], 0.5);
      if (size > 9000) { trees(draft, yard, rng.int(1, 5), [7, 11]); if (rng.bool(0.6)) shed(draft, yard); if (rng.bool(0.45)) washing(draft, yard); }
      return;
    }
    case 'rows': {
      draft.area('garden', [draft.bent(block)], 0.8);
      const yard = rim(draft, block, { kind: HOUSES.rows, deep: 30, lot: [26, 36], gaps: 0.08, apart: 0.22, back: 0.34, least: 60 });
      if (!yard) return;
      const g = frame(yard);
      draft.line('hedge', draft.bent([at(g.c, g.angle, -g.long * 0.46, 0), at(g.c, g.angle, g.long * 0.46, 0)], 30, false), 2.4);
      for (let u = -g.long * 0.42; u < g.long * 0.42; u += rng.float(26, 36)) draft.line('fence', draft.bent([at(g.c, g.angle, u, -g.wide * 0.45), at(g.c, g.angle, u, g.wide * 0.45)], 30, false), 0.8);
      trees(draft, yard, rng.int(3, 8), [6, 10]);
      if (rng.bool(0.7)) shed(draft, yard);
      if (rng.bool(0.5)) washing(draft, yard);
      return;
    }
    case 'villas': {
      draft.area('garden', [draft.bent(block)], 0.8);
      const yard = rim(draft, block, { kind: HOUSES.villas, deep: 46, lot: [50, 68], gaps: 0.06, apart: 0.46, back: 0.42, least: 70 });
      trees(draft, block, Math.round(size / 1500), [9, 14]);
      if (yard) draft.line('hedge', close(draft.bent(yard)), 2.2);
      return;
    }
    case 'tower': {
      draft.area('grass', [draft.bent(block)], 0.8);
      const ground = shrink(block, 16);
      if (!ground) return;
      const turned = f.angle + (rng.bool(0.5) ? Math.PI / 2 : 0), long = rng.float(74, 104);
      for (let v = -f.long / 2 + 40; v < f.long / 2; v += 96) for (let u = -f.long / 2 + 40; u < f.long / 2; u += long + 44) {
        const c = at(f.c, turned, u + rng.float(-8, 8), v + rng.float(-8, 8)), point = rng.bool(0.25), foot = slab(c, turned, point ? 34 : long, point ? 32 : 21);
        if (foot.every((p) => inside(ground, p.x, p.y))) draft.house(foot, HOUSES.tower, point ? { high: rng.float(96, 128) } : {});
        else if (inside(ground, c.x, c.y) && rng.bool(0.6)) parking(draft, c, turned, ground);
      }
      draft.line('path', draft.bent([at(f.c, f.angle, -f.long * 0.46, -f.wide * 0.1), at(f.c, f.angle, 0, f.wide * 0.16), at(f.c, f.angle, f.long * 0.46, -f.wide * 0.05)], 24, false), 4);
      trees(draft, ground, Math.round(size / 1700), [8, 13]);
      return;
    }
    case 'gardens': {
      draft.area('garden', [draft.bent(block)], 0.8);
      for (const plot of divide(draft, { ring: block.slice(), gap: block.map(() => 1) }, 1700, 1.6, [], 0.03)) {
        const ring = shrink(plot.ring, 1.8);
        if (!ring) continue;
        const g = frame(ring), look = rng.pick(['field-a', 'field-b', 'field-c', 'grass', 'grass', 'garden'] as const);
        draft.area(look, [draft.bent(ring)], 0.7);
        if (rng.bool(0.82)) draft.slab(at(g.c, g.angle, -g.long * 0.28, rng.float(-0.12, 0.12) * g.wide), g.angle + (rng.bool(0.5) ? 0 : Math.PI / 2), 11, 8.5, HOUSES.sheds);
        if (rng.bool(0.75)) draft.sprite(rng.pick(['tree-a', 'tree-b', 'bush', 'bush', 'tree-c']), draft.warp(at(g.c, g.angle, g.long * rng.float(0.1, 0.38), g.wide * rng.float(-0.3, 0.3))), rng.float(5, 8.5));
        if (rng.bool(0.08)) draft.sprite('scarecrow', draft.warp(at(g.c, g.angle, g.long * 0.2, 0)), 8);
      }
      return;
    }
    case 'works': {
      draft.area('gravel', [draft.bent(block)], 0.9);
      const ground = shrink(block, 12);
      if (!ground) return;
      let placed = 0;
      for (const v of f.wide > 170 ? [-0.24, 0.24] : [0]) {
        const foot = slab(at(f.c, f.angle, rng.float(-0.06, 0.06) * f.long, v * f.wide), f.angle, Math.min(250, f.long * rng.float(0.5, 0.66)), Math.min(82, f.wide * (f.wide > 170 ? 0.3 : 0.5)));
        if (foot.every((p) => inside(ground, p.x, p.y))) { draft.house(foot, HOUSES.halls); placed++; }
      }
      for (let i = rng.int(2, 5); i > 0; i--) { const p = spot(draft, ground); if (p) stack(draft, p, f.angle, ground); }
      if (placed && rng.bool(0.8)) { const p = at(f.c, f.angle, f.long * 0.4, rng.float(-0.2, 0.2) * f.wide); if (inside(ground, p.x, p.y)) draft.other('tower', draft.warp(p), 7, rng.float(92, 126), { sprite: 'chimney' }); }
      if (rng.bool(0.4)) { const p = at(f.c, f.angle, -f.long * 0.4, 0); if (inside(ground, p.x, p.y)) draft.other('tank', draft.warp(p), rng.float(15, 22), 26); }
      return;
    }
    case 'park': {
      draft.area('park', [draft.bent(block)], 1);
      const ground = shrink(block, 14) ?? block.slice(), pond = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return at(f.c, f.angle, exact.cos(a) * f.long * 0.15 * rng.float(0.8, 1.2) + f.long * 0.1, exact.sin(a) * f.wide * 0.17 * rng.float(0.8, 1.2)); });
      for (let i = 0; i < 3; i++) {
        const way = [0, 1, 2, 3, 4].map((k) => at(f.c, f.angle, (k / 4 - 0.5) * f.long * 0.94, exact.sin(k * 1.7 + i * 2.1) * f.wide * 0.34));
        draft.line('path', curve(way.map(draft.warp)), 5);
      }
      draft.area('basin', [curveRing(pond.map(draft.warp))], 1.1);
      const dry = (p: Pt): boolean => !inside(pond, p.x, p.y);
      for (let i = Math.round(size / 620), guard = i * 4; i > 0 && guard > 0; guard--) { const p = spot(draft, ground); if (p && dry(p) && dry({ x: p.x, y: p.y - 8 })) { draft.sprite(tree(draft), draft.warp(p), rng.float(9, 15)); i--; } }
      return;
    }
    case 'fields': {
      draft.area(rng.pick(['field-a', 'field-b', 'field-c', 'field-d', 'meadow'] as const), [draft.bent(block)], 0.8);
      draft.line('hedge', close(draft.bent(block)), 2.4);
      trees(draft, block, rng.int(1, 4), [9, 14]);
      return;
    }
    case 'docks': {
      draft.area('gravel', [draft.bent(block)], 0.9);
      const ground = shrink(block, 10);
      if (!ground) return;
      for (let u = -f.long / 2 + 70; u < f.long / 2 - 50; u += rng.float(128, 176)) {
        const c = at(f.c, f.angle, u, rng.float(-0.05, 0.12) * f.wide);
        if (rng.bool(0.52)) { const foot = slab(c, f.angle, rng.float(84, 116), Math.min(44, f.wide * 0.4)); if (foot.every((p) => inside(ground, p.x, p.y))) draft.house(foot, HOUSES.stores); }
        else for (let i = rng.int(3, 7); i > 0; i--) { const p = at(c, f.angle, rng.float(-46, 46), rng.float(-0.3, 0.3) * f.wide); if (inside(ground, p.x, p.y)) stack(draft, p, f.angle, ground); }
      }
      return;
    }
  }
}

export const curve = (line: Pt[]): Pt[] => round(line, false);
export const curveRing = (ring: Pt[]): Pt[] => round(ring, true);
export const close = (ring: Pt[]): Pt[] => [...ring, ring[0]];

function round(points: Pt[], closed: boolean): Pt[] {
  let line = points;
  for (let k = 0; k < 3; k++) {
    const next: Pt[] = closed ? [] : [line[0]];
    for (let i = 0; i < (closed ? line.length : line.length - 1); i++) { const a = line[i], b = line[(i + 1) % line.length]; next.push(mix(a, b, 0.25), mix(a, b, 0.75)); }
    if (!closed) next.push(line[line.length - 1]);
    line = next;
  }
  return line;
}

function shed(draft: Draft, yard: readonly Pt[]): void {
  const p = spot(draft, shrink(yard, 7) ?? yard);
  if (p) draft.slab(p, frame(yard).angle, draft.rng.float(12, 20), 10, HOUSES.sheds);
}

function washing(draft: Draft, yard: readonly Pt[]): void {
  const p = spot(draft, shrink(yard, 9) ?? yard);
  if (p) draft.other('wash', draft.warp(p), draft.rng.float(12, 20), 9);
}

/** Containers, one on top of the other. */
export function stack(draft: Draft, p: Pt, angle: number, ground: readonly Pt[]): void {
  const foot = slab(p, angle, 21, 8.5);
  if (!foot.every((q) => inside(ground, q.x, q.y))) return;
  const ring = foot.map(draft.warp);
  for (let level = draft.rng.int(1, 3), i = 0; i < level; i++) { const box = draft.houseOn(ring.map((q) => ({ x: q.x, y: q.y - i * 7.4 })), HOUSES.boxes); box.y += i * 7.4 + i * 0.01; }
}

function parking(draft: Draft, c: Pt, angle: number, ground: readonly Pt[]): void {
  const ring = slab(c, angle, 66, 30);
  if (!ring.every((p) => inside(ground, p.x, p.y))) return;
  draft.area('asphalt', [draft.bent(ring)], 0.6);
  for (let i = 0; i < 6; i++) if (draft.rng.bool(0.6)) draft.sprite('car', draft.warp(at(c, angle, -26 + i * 10.4, draft.rng.bool(0.5) ? -7 : 8)), 5);
}

/** A pitch with its lines, goals and the ground it is known for. */
export function pitch(draft: Draft, c: Pt, angle: number, long: number, wide: number, ground: PitchGround, lights: boolean): Pt[] {
  const ring = slab(c, angle, long, wide), bent = draft.bent(ring, 20), box = (u: number, v: number, l: number, w: number): void => draft.line('pitch', close(draft.bent(slab(at(c, angle, u, v), angle, l, w), 20)), 1.3);
  draft.area('grass', [draft.bent(slab(c, angle, long + 16, wide + 16), 24)], 0.6);
  draft.area(ground, [bent], 1);
  box(0, 0, long * 0.95, wide * 0.92);
  box(-long * 0.405, 0, long * 0.14, wide * 0.5);
  box(long * 0.405, 0, long * 0.14, wide * 0.5);
  draft.line('pitch', draft.bent([at(c, angle, 0, -wide * 0.46), at(c, angle, 0, wide * 0.46)], 20, false), 1.3);
  draft.line('pitch', Array.from({ length: 21 }, (_, i) => draft.warp(at(c, angle, exact.cos((i / 10) * Math.PI) * wide * 0.15, exact.sin((i / 10) * Math.PI) * wide * 0.15))), 1.3);
  for (const end of [-1, 1]) draft.other('net', draft.warp(at(c, angle, end * long * 0.475, 0)), wide * 0.09, 7, { angle });
  if (lights) for (const [u, v] of [[-0.5, -0.56], [0.5, -0.56], [-0.5, 0.56], [0.5, 0.56]] as const) draft.other('mast', draft.warp(at(c, angle, u * long, v * wide)), 6, 62);
  return bent;
}
