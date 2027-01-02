import type { V3 } from './title-pose';

/** The two pictures of the tunnel, see title-layout.ts. */
export type Format = 'wide' | 'upright';
export interface Frustum { left: number; right: number; top: number; bottom: number }
export interface View { position: V3; yaw: number; frustum: Frustum }
/** What tools/blender/build_tunnel.py writes beside the pictures: metres, x to the right, y up, z towards the viewer. */
export interface TitleData {
  size: [number, number]; camera: View; exposure: number;
  floods: { towards: V3; color: V3; intensity: number }[];
  lamps: { at: V3; color: V3; power: number }[];
  masts: { at: V3[]; color: V3 };
  mouth: { half: number; spring: number; rise: number; depth: number; portal: number; wall: [number, number]; ceiling: number };
  out: View & { stand: number; size: [number, number] };
  mat: { top: number; near: number; far: number; half: number };
  spots: { bench: { at: V3; seat: number } };
  /** Pictures that hold less than the whole frame: left, top, width and height in it. */
  places: { prize: [number, number, number, number]; front?: [number, number, number, number] };
}

export const ease = (k: number): number => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Where the walk would end: on the sill, a step before the place the last picture was taken from. */
const END = .25;

/** The way through the gate: first to the middle between the two at the line, then straight ahead. */
export function walkAt(data: TitleData, k: number): View {
  const { position: [x, y, z], yaw, frustum } = data.camera, { out } = data, aside = 1 - ease(k / .52);
  return { position: [mix(out.position[0], x, aside), mix(y, out.position[1], ease(k)), mix(z, out.position[2] + END, k)], yaw: mix(yaw, out.yaw, ease((k - .25) / .75)), frustum };
}

/** A place in the hall as a point of the picture, 0 to 1 from the left and from the top, and how far it is in front of the eye. */
export function seenAt({ position: [cx, cy, cz], yaw, frustum: f }: View, [x, y, z]: V3): { x: number; y: number; far: number } {
  const dx = x - cx, dz = z - cz, a = Math.cos(yaw), b = Math.sin(yaw), far = -(b * dx + a * dz);
  return { x: ((a * dx - b * dz) / far - f.left) / (f.right - f.left), y: (f.top - (y - cy) / far) / (f.top - f.bottom), far };
}

type Row = [number, number, number];

/** A picture taken from one place, seen from another, if everything in it lay in the plane z = `plane`. Exact for that plane. Points from 0 to 1. */
export function carry(from: View, to: View, plane: number): (u: number, v: number) => Row {
  const f = from.frustum, g = to.frustum, a = Math.cos(from.yaw), b = Math.sin(from.yaw), c = Math.cos(to.yaw), d = Math.sin(to.yaw);
  return (u, v) => {
    const x = f.left + u * (f.right - f.left), y = f.top - v * (f.top - f.bottom), ray: Row = [a * x - b, y, -b * x - a], far = plane - from.position[2];
    const p = ray.map((value, i) => from.position[i] * ray[2] + value * far - to.position[i] * ray[2]) as Row, px = c * p[0] - d * p[2], pz = d * p[0] + c * p[2];
    // Everything is still multiplied by ray.z, which is negative: dividing by pz * sign keeps what lies ahead positive.
    return [(-px - g.left * pz) / (g.right - g.left), (g.top * pz + p[1]) / (g.top - g.bottom), pz];
  };
}

/** The same as a CSS transform for a layer of w by h pixels; `own` is the size of the layer if it is another one. */
export function cssCarry(map: (u: number, v: number) => Row, w: number, h: number, own: [number, number] = [w, h]): string {
  const big = ([x, y, z]: Row): Row => [x * w, y * h, z], o = big(map(0, 0)), u = big(map(1, 0)).map((value, i) => (value - o[i]) / own[0]), v = big(map(0, 1)).map((value, i) => (value - o[i]) / own[1]), s = 1 / o[2];
  return `matrix3d(${[u[0], u[1], 0, u[2], v[0], v[1], 0, v[2], 0, 0, 1 / s, 0, o[0], o[1], 0, o[2]].map((value) => (value * s).toFixed(9)).join()})`;
}

/** The outer mouth of the gate as it stands in the picture: through it one looks outside. Points from 0 to 1. */
export function rimOf(data: TitleData): [number, number][] {
  const { half, spring, rise, depth, portal } = data.mouth, wide = half - portal;
  return [[-wide, 0], ...Array.from({ length: 25 }, (_, i) => [-wide * Math.cos(i / 24 * Math.PI), spring + (rise - portal) * Math.sin(i / 24 * Math.PI)]), [wide, 0]].map(([x, y]) => {
    const point = seenAt(data.camera, [x, y, -depth]);
    return [point.x, point.y];
  });
}
