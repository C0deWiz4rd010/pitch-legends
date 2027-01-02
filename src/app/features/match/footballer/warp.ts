type Point = [x: number, y: number, z: number];
/** Bends space: moves one point of the model at rest. */
export type Warp = (p: Point) => void;

/** Applies the warps to positions and turns the normals along with the surface. */
export function applyWarps(position: Float32Array, normal: Float32Array, warps: readonly Warp[]): void {
  const h = .0008, a: Point = [0, 0, 0], moved: Point[] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < position.length; i += 3) for (const warp of warps) {
    const x = position[i], y = position[i + 1], z = position[i + 2];
    a[0] = x; a[1] = y; a[2] = z; warp(a);
    if (a[0] === x && a[1] === y && a[2] === z) continue;
    // Columns of the Jacobian; its cofactors carry a normal.
    for (let k = 0; k < 3; k++) { const m = moved[k]; m[0] = x; m[1] = y; m[2] = z; m[k] += h; warp(m); m[0] -= a[0]; m[1] -= a[1]; m[2] -= a[2]; }
    const [u, v, w] = moved, nx = normal[i], ny = normal[i + 1], nz = normal[i + 2];
    const cx = (v[1] * w[2] - v[2] * w[1]) * nx + (w[1] * u[2] - w[2] * u[1]) * ny + (u[1] * v[2] - u[2] * v[1]) * nz;
    const cy = (v[2] * w[0] - v[0] * w[2]) * nx + (w[2] * u[0] - w[0] * u[2]) * ny + (u[2] * v[0] - u[0] * v[2]) * nz;
    const cz = (v[0] * w[1] - v[1] * w[0]) * nx + (w[0] * u[1] - w[1] * u[0]) * ny + (u[0] * v[1] - u[1] * v[0]) * nz;
    const length = Math.hypot(cx, cy, cz) || 1;
    normal[i] = cx / length; normal[i + 1] = cy / length; normal[i + 2] = cz / length;
    position[i] = a[0]; position[i + 1] = a[1]; position[i + 2] = a[2];
  }
}
