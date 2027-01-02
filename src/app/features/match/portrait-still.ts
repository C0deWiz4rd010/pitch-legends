import * as THREE from 'three';
import { HEAD } from './footballer/face-features';
import { FacePaint, newFacePaint, setFacePaint } from './footballer/face-paint';
import type { ProceduralFootballer } from './three-player.factory';

/**
 * The same man without a graphics card: his corners drawn on the processor with the light of the portrait. For devices, and moments,
 * that have no WebGL or only an emulated one; less than a tenth of a second for a face. Shaved hair, stubble and the pattern of the shirt are followed from
 * the shader (face-paint.ts, player-material.ts); wrinkles, grey strands, prints and the grain of cloth are left out.
 */
const clamp = THREE.MathUtils.clamp, step = THREE.MathUtils.smoothstep, mix = THREE.MathUtils.lerp;
/** As in the shader: also for a falling edge. */
const ramp = (from: number, to: number, x: number) => from < to ? step(x, from, to) : 1 - step(x, to, from);
const light = (r: number, g: number, b: number) => r * 0.3 + g * 0.55 + b * 0.15;

/** Shaved hair and stubble at a place of the model at rest; `soft` is half a pixel in metres. */
function paintSkin(c: THREE.Color, x0: number, y0: number, z0: number, paint: FacePaint, soft: number): void {
  const x = Math.abs(x0) / HEAD.size, y = HEAD.base + (y0 + HEAD.drop - HEAD.base) / HEAD.size, z = (z0 + HEAD.back) / HEAD.size;
  const [skull, roots, edges, own, beard, mouth] = paint, mode = skull.w, sides = paint[10], throat = paint[11], shade = clamp(light(c.r, c.g, c.b) / Math.max(0.01, paint[8].y), 0.45, 1.18);
  const jaw = mix(sides.x, sides.w, clamp((y - sides.y) / (sides.z - sides.y), 0, 1)), ear = z < 0.03 && y > sides.y && y < sides.z ? ramp(jaw, jaw + 0.0016, x) : 0;
  const over = (r: number, g: number, b: number, much: number) => { c.r = mix(c.r, r * shade, much); c.g = mix(c.g, g * shade, much); c.b = mix(c.b, b * shade, much); };
  let burn = 0;
  if (mode > 0.5) {
    const up = HEAD.skull[1] + (y - skull.x) * skull.y, out = x * HEAD.skullR[0] / skull.z;
    const top = edges.x + 0.005 * ramp(0.026, 0.05, out) - 0.0012 * ramp(0.012, 0, out), front = Math.max(top - Math.max(0, 0.052 - z) * 1.35, edges.y);
    const edge = z < -0.03 ? mix(edges.y, edges.z, ramp(-0.03, -0.066, z)) : front, d = up - edge - (mode > 2.5 ? 0.0015 : 0), ahead = ramp(-0.006, 0.012, z), w = soft + 0.0006;
    const cover = ramp(-mix(0.002, w, ahead), mix(mode > 2.5 ? 0.01 : 0.03, w, ahead), d);
    const thin = mode < 1.5 ? mix(0.55, 1, ramp(1.69, 1.748, up)) : mode < 2.5 ? ramp(1.672, 1.744, up) * (0.35 + 0.65 * ramp(1.69, 1.738, up)) : 1;
    const strip = 0.0125 - (edges.y - y) * 0.1, b = Math.min(strip - z, z - 0.001, y - edges.w);
    burn = ramp(-w, w, b) * (y <= edges.y + 0.02 ? 1 : 0) * (mode > 1.5 && mode < 2.5 ? 0.32 : 1) * mix(0.3, 1, ramp(edges.w, edges.y + 0.006, y));
    over(roots.x, roots.y, roots.z, roots.w * Math.max(cover * thin, burn * (1 - cover)) * (1 - ear));
  }
  if (own.w > 0) {
    const kind = beard.w, lips = beard.x, chin = beard.y, t = clamp((Math.atan2(x, Math.max(z + 0.01, 0)) - 0.44) / 1.02, 0, 1);
    const upper = mix(lips + 0.0055, beard.z, t ** 1.2) - (kind > 0.5 ? 0.0035 : 0), lower = mix(chin - (kind > 0.5 && kind < 1.5 ? 0 : 0.016), chin + 0.026, t);
    let d = upper - y;
    if (kind < 0.5) d = Math.max(d, Math.min((1 - Math.hypot(x / (mouth.x + 0.0125), (y - lips - 0.0015) / 0.022)) * 0.022, mouth.y - 0.0045 + 0.0035 * ramp(0.004, 0, x) - y));
    if (kind > 1.5) {
      const down = clamp((lips - 0.006 - y) / Math.max(0.001, lips - 0.012 - chin), 0, 1);
      d = Math.max((1 - Math.hypot(x / 0.0225, (y - chin - 0.01) / 0.02)) * 0.02, Math.min(mix(0.0148, 0.0215, ramp(0.35, 0.95, down)) - x, lips - 0.006 - y, y - chin - 0.004));
    }
    if (kind > 2.5) d = Math.min(0.0046 - Math.abs(y - lips - 0.0118 + 5 * x * x), mouth.x * 0.96 - x, z - 0.04);
    if (kind > 1.5 && kind < 2.5) d = Math.min(d, z - 0.058);
    d = Math.min(d, z - 0.064 + 4 * Math.max(0, y - chin + 0.004), Math.hypot(x, z - throat.y) - throat.x, z + mix(paint[8].w > 0.5 ? 0.014 : 0.008, -0.0045, ramp(sides.y - 0.002, sides.y + 0.01, y)));
    const w = soft + (kind > 2.5 ? 0.0032 : kind > 1.5 ? 0.0034 : kind > 0.5 ? 0.0007 : 0.0016);
    over(own.x, own.y, own.z, own.w * ramp(-w, w, d) * ramp(lower - 0.01, lower + 0.004, y) * (1 - ear) * (1 - burn));
  }
}

const band = (d: number, reach: number) => Math.abs(d) < reach;
/** Whether the second colour of the shirt shows here; the numbers are those of `KIT_PATTERN_ID`. */
function patterned(id: number, x: number, y: number): boolean {
  if (id > 7.5) return false;
  if (id < 1.5) return x < 0;
  if (id < 2.5) return band(Math.abs(x) - 0.6, 0.14) || band(x, 0.14);
  if (id < 3.5) return band(Math.abs(x) - 0.6, 0.04) || band(x, 0.04);
  if (id < 4.5) return band(THREE.MathUtils.euclideanModulo(y + 0.1, 0.27) - 0.135, 0.05);
  if (id < 5.5) return band(y - 0.66, 0.11);
  if (id < 6.5) return band(x * 0.5 + (y - 0.5) * 1.15, 0.15);
  return band(y - 0.58 - Math.abs(x) * 0.2, 0.05);
}

const fit = (v: number) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
/** The film curve of the renderer (ACES), then the curve of the screen; 0 to 255. */
function develop(r: number, g: number, b: number, exposure: number, out: Uint8ClampedArray, at: number): void {
  const e = exposure / 0.6, R = r * e, G = g * e, B = b * e;
  const x = fit(0.59719 * R + 0.35458 * G + 0.04823 * B), y = fit(0.076 * R + 0.90834 * G + 0.01566 * B), z = fit(0.0284 * R + 0.13383 * G + 0.83777 * B);
  const screen = (v: number) => { v = clamp(v, 0, 1); return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); };
  out[at] = screen(1.60475 * x - 0.53108 * y - 0.07367 * z); out[at + 1] = screen(-0.10208 * x + 1.10813 * y - 0.00605 * z); out[at + 2] = screen(-0.00327 * x - 0.07276 * y + 1.07602 * z); out[at + 3] = 255;
}

/** Draws the posed figure from the front; `half` is half the height of the picture in metres, `centre` its middle. Pixels from the top left, clear where nobody is. */
export function rasterFigure(model: ProceduralFootballer, size: number, centre: number, half: number, exposure = 1.1): Uint8ClampedArray {
  const { mesh } = model, geometry = mesh.geometry, count = geometry.getAttribute('position').count, rest = geometry.getAttribute('position'), colors = geometry.getAttribute('color'), kitA = geometry.getAttribute('kitA'), kitB = geometry.getAttribute('kitB'), index = geometry.index!;
  mesh.updateMatrixWorld(true); mesh.skeleton.update();
  const places = new Float32Array(count * 3), shades = new Float32Array(count * 3), p = new THREE.Vector3();
  for (let i = 0; i < count; i++) { mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld).toArray(places, i * 3); }
  // Light comes from the turned surface, so its directions are those of the posed body.
  const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  for (let t = 0; t < index.count; t += 3) {
    const i = index.getX(t) * 3, j = index.getX(t + 1) * 3, k = index.getX(t + 2) * 3;
    a.fromArray(places, j).sub(p.fromArray(places, i)); b.fromArray(places, k).sub(p); n.crossVectors(a, b);
    for (const at of [i, j, k]) { shades[at] += n.x; shades[at + 1] += n.y; shades[at + 2] += n.z; }
  }
  const paint = model.man ? newFacePaint() : null, soft = half / size;
  if (paint) setFacePaint(paint, model.man!, 'calm', false);
  const sky = new THREE.Color('#e9f5ff').multiplyScalar(2.5 / Math.PI), ground = new THREE.Color('#574939').multiplyScalar(2.5 / Math.PI), key = new THREE.Color('#fff0da').multiplyScalar(3 / Math.PI), rim = new THREE.Color('#86dbef').multiplyScalar(1.8 / Math.PI);
  const toKey = new THREE.Vector3(-2, 4, 5).normalize(), toRim = new THREE.Vector3(3, 2, -2).normalize();
  // Twice as fine as the picture, for smooth edges.
  const fine = size * 2, depth = new Float32Array(fine * fine).fill(-Infinity), sharp = new Uint8ClampedArray(fine * fine * 4), scale = size / half, c = new THREE.Color();
  for (let t = 0; t < index.count; t += 3) {
    const i = index.getX(t), j = index.getX(t + 1), k = index.getX(t + 2);
    const ax = places[i * 3] * scale + size, ay = size - (places[i * 3 + 1] - centre) * scale, bx = places[j * 3] * scale + size, by = size - (places[j * 3 + 1] - centre) * scale, cx = places[k * 3] * scale + size, cy = size - (places[k * 3 + 1] - centre) * scale;
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    // Seen from behind.
    if (area >= -1e-6) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(fine - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(fine - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, v = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area, w = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area, u = 1 - v - w;
      if (u < 0 || v < 0 || w < 0) continue;
      const z = places[i * 3 + 2] * u + places[j * 3 + 2] * v + places[k * 3 + 2] * w, at = y * fine + x;
      if (z <= depth[at]) continue;
      depth[at] = z;
      c.setRGB(colors.getX(i) * u + colors.getX(j) * v + colors.getX(k) * w, colors.getY(i) * u + colors.getY(j) * v + colors.getY(k) * w, colors.getZ(i) * u + colors.getZ(j) * v + colors.getZ(k) * w);
      const on = kitA.getX(i), pattern = kitA.getZ(i);
      if (paint && on > 9.5 && on < 19.5) paintSkin(c, rest.getX(i) * u + rest.getX(j) * v + rest.getX(k) * w, rest.getY(i) * u + rest.getY(j) * v + rest.getY(k) * w, rest.getZ(i) * u + rest.getZ(j) * v + rest.getZ(k) * w, paint, soft);
      else if (pattern > 0.5 && patterned(pattern, on * u + kitA.getX(j) * v + kitA.getX(k) * w, kitA.getY(i) * u + kitA.getY(j) * v + kitA.getY(k) * w)) c.setRGB(kitB.getX(i), kitB.getY(i), kitB.getZ(i));
      n.set(shades[i * 3] * u + shades[j * 3] * v + shades[k * 3] * w, shades[i * 3 + 1] * u + shades[j * 3 + 1] * v + shades[k * 3 + 1] * w, shades[i * 3 + 2] * u + shades[j * 3 + 2] * v + shades[k * 3 + 2] * w).normalize();
      // Dark skin reflects more of what is around it, as in the match.
      const high = n.y * 0.5 + 0.5, skin = kitA.getW(i) > 1.5 && kitA.getW(i) < 2.5, around = light(mix(ground.r, sky.r, high), mix(ground.g, sky.g, high), mix(ground.b, sky.b, high));
      const more = skin ? around * (0.28 + mix(2.7, 0.95, ramp(0.15, 0.55, around)) * (1 - ramp(0.06, 0.34, light(c.r, c.g, c.b)))) : 0, one = Math.max(0, n.dot(toKey)), two = Math.max(0, n.dot(toRim));
      develop(c.r * (mix(ground.r, sky.r, high) + key.r * one + rim.r * two + more), c.g * (mix(ground.g, sky.g, high) + key.g * one + rim.g * two + more), c.b * (mix(ground.b, sky.b, high) + key.b * one + rim.b * two + more), exposure, sharp, at * 4);
    }
  }
  const out = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, blue = 0, hits = 0;
    for (const at of [(y * 2 * fine + x * 2) * 4, (y * 2 * fine + x * 2 + 1) * 4, ((y * 2 + 1) * fine + x * 2) * 4, ((y * 2 + 1) * fine + x * 2 + 1) * 4]) if (sharp[at + 3]) { r += sharp[at]; g += sharp[at + 1]; blue += sharp[at + 2]; hits++; }
    if (hits) out.set([r / hits, g / hits, blue / hits, hits * 63.75], (y * size + x) * 4);
  }
  return out;
}
