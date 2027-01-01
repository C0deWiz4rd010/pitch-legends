// Shapes of the kit's own hand: closed polygons with softened corners, shared by lettering, icons and logo.
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;

/** Turns [x, y, radius] corners into segments { from, quad corners }. `hole` decides the winding, so overlaps add and holes cut. */
export function contour(points, { hole = false, radius = 10 } = {}) {
  let pts = points.map(([x, y, r]) => [x, y, r ?? radius]);
  if ((area(pts) > 0) !== hole) pts.reverse(); // solid parts run clockwise with y upwards
  const out = [];
  pts.forEach((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const r = Math.min(p[2], la * .499, lb * .499);
    if (r < .05) { out.push({ on: true, x: p[0], y: p[1] }); return; }
    out.push({ on: true, x: p[0] + (a[0] - p[0]) * r / la, y: p[1] + (a[1] - p[1]) * r / la });
    out.push({ on: false, x: p[0], y: p[1] });
    out.push({ on: true, x: p[0] + (b[0] - p[0]) * r / lb, y: p[1] + (b[1] - p[1]) * r / lb });
  });
  return out;
}

/** SVG path of contours; `map` moves every point, for example to turn y downwards. */
export function toPath(contours, map = (x, y) => [x, y], digits = 1) {
  const f = (x, y) => map(x, y).map(n => String(+n.toFixed(digits))).join(' ');
  return contours.map(c => {
    let d = '';
    c.forEach((p, i) => {
      if (i === 0) d += 'M' + f(p.x, p.y);
      else if (!p.on) d += 'Q' + f(p.x, p.y);
      else d += (c[i - 1].on ? 'L' : ' ') + f(p.x, p.y);
    });
    return d + 'z';
  }).join('');
}

/** A cut strip along a line of points: constant width `w`, ends cut with the lean of the scissors. */
export function strip(points, w, { lean = .18, taper = 0 } = {}) {
  const n = points.length, left = [], right = [];
  const dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  points.forEach((p, i) => {
    const d0 = i ? dir(points[i - 1], p) : dir(p, points[1]), d1 = i < n - 1 ? dir(p, points[i + 1]) : d0;
    const h = (w / 2) * (1 + taper * (.5 - i / (n - 1)) * 2);
    if (i === 0 || i === n - 1) {
      const s = (i === 0 ? 1 : 1) * lean * h;
      left.push([p[0] - d1[1] * h + d1[0] * s, p[1] + d1[0] * h + d1[1] * s]);
      right.push([p[0] + d1[1] * h - d1[0] * s, p[1] - d1[0] * h - d1[1] * s]);
      return;
    }
    const nx = -(d0[1] + d1[1]), ny = d0[0] + d1[0], l = Math.hypot(nx, ny) || 1, cos = Math.max(.35, (nx * -d1[1] + ny * d1[0]) / l);
    const r = p[2] ?? 0;
    left.push([p[0] + nx / l * h / cos, p[1] + ny / l * h / cos, r]);
    right.push([p[0] - nx / l * h / cos, p[1] - ny / l * h / cos, r]);
  });
  return [...left, ...right.reverse()];
}
