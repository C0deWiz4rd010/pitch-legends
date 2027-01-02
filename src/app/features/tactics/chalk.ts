/** Lines drawn by a hand that is used to it: never quite straight, and always the same for the same line. */
export interface Point { x: number; y: number }
const near = (value: number) => +value.toFixed(1);
const at = (point: Point) => `${near(point.x)} ${near(point.y)}`;
/** From -1 to 1, the same for the same numbers. */
const shake = (seed: number) => { const wave = Math.sin(seed * 127.1 + 11.7) * 43758.5453; return (wave - Math.floor(wave)) * 2 - 1; };

export function line(from: Point, to: Point, bend = 0, seed = near(from.x + to.y)): string {
  const dx = to.x - from.x, dy = to.y - from.y, long = Math.hypot(dx, dy) || 1, off = bend * long + shake(seed) * Math.min(3, long / 60);
  return `M${at(from)}Q${at({ x: from.x + dx / 2 - (dy / long) * off, y: from.y + dy / 2 + (dx / long) * off })} ${at(to)}`;
}

/** An arrow that starts and ends a little way off the two points. Nothing when there is hardly a way to go. */
export function arrow(from: Point, to: Point, gap: number, seed: number, head = 13): string {
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  if (long < gap + head * 1.7) return '';
  const bend = 0.07 * Math.sign(shake(seed) || 1), start = along(from, to, gap / long), line1 = line(start, to, bend, seed);
  // The head follows the end of the curve, not the straight way.
  const angle = Math.atan2(to.y - start.y, to.x - start.x) - bend * 2;
  const wing = (side: number) => ({ x: to.x - Math.cos(angle + side) * head, y: to.y - Math.sin(angle + side) * head });
  return `${line1}M${at(wing(0.52 + shake(seed + 1) * 0.06))}L${at(to)}L${at(wing(-0.52 + shake(seed + 2) * 0.06))}`;
}

export function cross(centre: Point, size: number, seed: number): string {
  const wry = (index: number) => shake(seed + index) * size * 0.16;
  return `M${at({ x: centre.x - size + wry(1), y: centre.y - size })}L${at({ x: centre.x + size, y: centre.y + size + wry(2) })}M${at({ x: centre.x + size, y: centre.y - size + wry(3) })}L${at({ x: centre.x - size + wry(4), y: centre.y + size })}`;
}

export function box(a: Point, b: Point): string {
  const corners = [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
  return corners.map((corner, index) => line(corner, corners[(index + 1) % 4])).join('');
}

const along = (from: Point, to: Point, share: number): Point => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
