import { CREAM, GREEN, GREEN2, INK, OCHRE, OCHRE2, RED, RED2, SHADES, SLATE, SLATE2 } from './ink';
import { CARGO, P, R, black, chance, curve, dot, drum, face, flag, gable, hatch, line, man, mix, pick, range, rect, ring, ripple, rnd, smoke, stepped, tint } from './pen';
import { Draw, frameOf } from './signs-land';

const windowsAt = (p: (u: number, v: number) => P, u: number, v: number, n: number, step: number, w: number, h: number): void => { for (let i = 0; i < n; i++) black([p(u + i * step, v), p(u + i * step + w, v), p(u + i * step + w, v + h), p(u + i * step, v + h)], 0.9); };

/** What floats, and what stands where the ships are. */
export const WATER_SIGNS: Record<string, Draw> = {
  /** Portal crane with a lattice jib. */
  crane: (s) => {
    const p = frameOf(s), c = SHADES[s.paint ?? 'slate'], bar = (a: P, b: P, w = 1.5): void => line([p(...a), p(...b)], w * Math.min(1.3, s.size));
    face([p(-15, 0), p(-11, 0), p(-6, 30), p(-10, 30)], c[1], { w: 1.1 }); face([p(15, 0), p(11, 0), p(6, 30), p(10, 30)], c[2], { w: 1.1 }); face([p(-9, -5), p(-6, -5), p(-3, 30), p(-6, 30)], c[1], { w: 0.9 });
    bar([-10, 14], [10, 14]); bar([-12, 8], [7, 28], 0.8); bar([12, 8], [-7, 28], 0.8);
    face([p(-12, 30), p(12, 30), p(12, 34), p(-12, 34)], c[2], { w: 1.1 }); face([p(-9, 34), p(9, 34), p(9, 47), p(-5, 47), p(-9, 42)], c[0], { w: 1.2 }); face([p(3, 37), p(8, 37), p(8, 44), p(3, 44)], CREAM, { w: 0.9 }); face([p(-16, 36), p(-9, 36), p(-9, 43), p(-16, 43)], RED2, { w: 1 });
    bar([2, 47], [46, 84], 1.6); bar([-3, 47], [43, 87], 1.6);
    for (let i = 0, n = 7; i < n; i++) { const t = i / n, q = (i + 1) / n; bar([2 + 44 * t, 47 + 37 * t], [-3 + 46 * q, 47 + 40 * q], 0.7); bar([-3 + 46 * t, 47 + 40 * t], [2 + 44 * t, 47 + 37 * t], 0.7); }
    bar([-4, 47], [-6, 66]); bar([-6, 66], [43, 87], 0.8); bar([-6, 66], [-13, 43], 0.8); bar([45, 85], [45, 44], 0.7); face([p(42, 40), p(48, 40), p(48, 45), p(42, 45)], OCHRE, { w: 1 });
  },
  gantry: (s) => {
    const p = frameOf(s);
    for (const u of [-44, 40]) { face([p(u, 0), p(u + 5, 0), p(u + 5, 74), p(u, 74)], RED, { w: 1.2 }); tint([p(u + 3, 0), p(u + 5, 0), p(u + 5, 74), p(u + 3, 74)], RED2); line([p(u - 5, 0), p(u + 3, 74)], 1.4); }
    face([p(-78, 74), p(70, 74), p(70, 84), p(-78, 84)], RED, { w: 1.4 });
    for (let i = -76; i < 68; i += 9) line([p(i, 75), p(i + 4.5, 83), p(i + 9, 75)], 0.8);
    face([p(-14, 66), p(2, 66), p(2, 74), p(-14, 74)], CREAM, { w: 1.1 }); line([p(-6, 66), p(-6, 38)], 0.8); face([p(-16, 31), p(4, 31), p(4, 38), p(-16, 38)], SLATE, { w: 1 }); line([p(-40, 84), p(-2, 100), p(44, 84)], 1); line([p(-2, 100), p(-2, 84)], 1.6);
  },
  containers: (s) => {
    const w = 24, d = 9, cols = s.more ?? 3, x0 = s.x - (cols * (w + 2)) / 2, y0 = s.y - 14;
    for (let r = 0; r < 3; r++) for (let c = 0; c < cols; c++) for (let z = 0, n = Math.floor(R(0.4, 3.6)); z < n; z++) {
      const [a, b] = pick(CARGO), x = x0 + c * (w + 2) + r * 3, y = y0 + r * (d + 2) - z * 9;
      face([[x, y], [x + w, y], [x + w, y - 9], [x, y - 9]], a, { w: 1 });
      for (let i = 3; i < w; i += 4) line([[x + i, y - 1.5], [x + i, y - 7.5]], 0.5);
      face([[x, y - 9], [x + w, y - 9], [x + w + 3, y - 9 - d * 0.6], [x + 3, y - 9 - d * 0.6]], a, { w: 1 }); face([[x + w, y], [x + w + 3, y - d * 0.6], [x + w + 3, y - 9 - d * 0.6], [x + w, y - 9]], b, { w: 1 });
    }
  },
  freighter: (s) => {
    const l = (s.more ?? 180) * s.size, f = s.flip ? -1 : 1, p = (u: number, v: number): P => [s.x + u * l * f, s.y - v * l];
    ripple(s.x, s.y + 2, l * 1.05);
    face([p(-0.5, 0.075), p(-0.47, 0), p(0.42, 0), p(0.52, 0.1), p(0.4, 0.085), p(0.36, 0.07)], pick([INK, RED2, SLATE2, INK]), { w: 1.7 });
    tint([p(-0.478, 0.02), p(-0.47, 0), p(0.42, 0), p(0.443, 0.02)], RED); line([p(-0.48, 0.02), p(0.443, 0.02)], 0.9); hatch([p(-0.1, 0), p(0.42, 0), p(0.52, 0.1), p(-0.1, 0.07)], 0.1, 3.2, 0.6);
    for (let i = 0; i < 5; i++) dot(p(-0.43 + i * 0.03, 0.045), 1.1, CREAM);
    for (let i = 0, n = Math.floor(l / 21); i < n; i++) for (let z = 0; z < 1 + Math.floor(rnd() * 3); z++) { const u = -0.2 + (i * 0.55) / n, q = 0.072 + z * 0.042; face([p(u, q), p(u + 0.52 / n, q), p(u + 0.52 / n, q + 0.042), p(u, q + 0.042)], pick(CARGO)[0], { w: 1 }); }
    face([p(-0.46, 0.07), p(-0.27, 0.07), p(-0.27, 0.17), p(-0.46, 0.17)], CREAM, { w: 1.2 }); face([p(-0.47, 0.17), p(-0.25, 0.17), p(-0.26, 0.215), p(-0.45, 0.215)], CREAM, { w: 1.2 });
    windowsAt(p, -0.445, 0.183, 6, 0.029, 0.015, 0.02); for (const v of [0.095, 0.125]) windowsAt(p, -0.44, v, 5, 0.032, 0.012, 0.015);
    face([p(-0.41, 0.215), p(-0.35, 0.215), p(-0.345, 0.29), p(-0.405, 0.29)], RED, { w: 1.2 }); face([p(-0.408, 0.25), p(-0.347, 0.25), p(-0.346, 0.27), p(-0.406, 0.27)], CREAM, { w: 0.9 }); line([p(0.44, 0.09), p(0.44, 0.2)], 1.3); line([p(0.44, 0.2), p(0.36, 0.075)], 0.6);
    smoke(...p(-0.375, 0.29), l / 210, f);
  },
  barge: (s) => { const p = frameOf(s); ripple(s.x, s.y + 2, 124 * s.size); face([p(-60, 8), p(-56, 0), p(54, 0), p(62, 9), p(52, 7), p(-54, 7)], INK, { w: 1.5 }); const load = curve([p(-34, 8), p(-20, 14), p(-4, 11), p(10, 15), p(26, 12), p(42, 8)], 4); face(load, pick([SHADES.coal[0], OCHRE, '#c79a68']), { w: 1.2 }); hatch(load, 0.6, 3, 0.6); face([p(-54, 8), p(-38, 8), p(-38, 17), p(-54, 17)], CREAM, { w: 1.1 }); windowsAt(p, -52, 10, 3, 5, 2.6, 4); flag(...p(-57, 8), 11 * s.size, RED); },
  tug: (s) => { const p = frameOf(s), f = s.flip ? -1 : 1; ripple(s.x, s.y + 1, 50 * s.size); face([p(-20, 6), p(-18, 0), p(17, 0), p(24, 10), p(10, 7)], RED2, { w: 1.4 }); face([p(-8, 7), p(8, 7), p(8, 17), p(-8, 17)], CREAM, { w: 1.1 }); face([p(-9, 17), p(10, 17), p(8, 22), p(-7, 22)], OCHRE, { w: 1.1 }); face([p(-15, 6), p(-10, 6), p(-10, 22), p(-15, 22)], SLATE2, { w: 1.1 }); windowsAt(p, -6.3, 11.6, 3, 5, 2.6, 3.4); smoke(...p(-12, 22), 0.5 * s.size, f); },
  ferry: (s) => { const p = frameOf(s), f = s.flip ? -1 : 1; ripple(s.x, s.y + 1, 110 * s.size); face([p(-50, 12), p(-44, 0), p(40, 0), p(52, 14)], CREAM, { w: 1.6 }); tint([p(-45, 4), p(-44, 0), p(40, 0), p(43, 4)], SLATE2); line([p(-45, 4), p(43, 4)], 1); face([p(-42, 13), p(36, 13), p(33, 23), p(-42, 23)], CREAM, { w: 1.2 }); face([p(-36, 23), p(20, 23), p(16, 31), p(-36, 31)], CREAM, { w: 1.2 }); windowsAt(p, -38, 16.5, 12, 6, 3, 3.5); windowsAt(p, -32, 26, 8, 6, 3, 3); face([p(-22, 31), p(-12, 31), p(-11, 44), p(-21, 44)], RED, { w: 1.2 }); smoke(...p(-16, 44), 0.5 * s.size, f); },
  sailboat: (s) => { const p = frameOf(s); ripple(s.x, s.y + 1, 26 * s.size); face([p(-11, 4), p(-8, 0), p(8, 0), p(13, 5)], RED, { w: 1.2 }); line([p(0, 4), p(0, 32)], 1.3); face([p(1, 6), p(12, 7), p(1, 31)], SHADES[s.paint ?? 'cream'][0], { w: 1.1 }); face([p(-1, 7), p(-10, 7), p(-1, 27)], OCHRE, { w: 1.1 }); line([p(4, 12), p(9, 12)], 0.6); },
  gull: (s) => { const p = frameOf(s, 1.1); line(curve([p(-8, 2), p(-4, 5), p(0, 0), p(4, 5), p(9, 3)], 4), 1.5); },
  ducks: (s) => { for (let i = 0; i < 3; i++) { const x = s.x - 11 + i * 10, y = s.y + (i % 2) * 3, k = i ? 0.75 : 1.1; face(curve([[x - 5 * k, y - 1], [x, y + 2], [x + 5 * k, y - 1], [x + 1, y - 3 * k], [x - 5 * k, y - 3]], 3), i ? CREAM : OCHRE2, { w: 0.9 }); face(ring(x + 5 * k, y - 5 * k, 2.3 * k, 1, 8), GREEN2, { w: 0.8 }); line([[x + 7 * k, y - 5 * k], [x + 9.5 * k, y - 4.6 * k]], 1.5, OCHRE); } },
  buoy: (s) => { const p = frameOf(s); face([p(-5, 0), p(5, 0), p(2, 12), p(-2, 12)], RED, { w: 1.1 }); tint([p(-4, 4), p(4, 4), p(3, 8), p(-3, 8)], CREAM); dot(p(0, 15), 2.2); ripple(s.x, s.y + 1, 16); },
  swimmer: (s) => { const p = frameOf(s); ripple(s.x, s.y + 2, 22); face(ring(...p(0, 4), 3.2, 1, 10), '#e9a79a', { w: 1 }); tint([p(-3, 5), p(3, 5), p(2, 8), p(-2, 8)], RED); line([p(4, 1), p(10, 7), p(13, 3)], 1.6); },
  /** Wears the scarf of the harbour. */
  serpent: (s) => {
    const p = frameOf(s), hump = (u: number, r: number): void => { const a = range<P>(13, (i) => p(u + r * Math.cos(Math.PI + (i / 12) * Math.PI), -r * 1.05 * Math.sin(Math.PI + (i / 12) * Math.PI))), b = range<P>(13, (i) => p(u + r * 0.48 * Math.cos((-i / 12) * Math.PI), -r * 0.5 * Math.sin((-i / 12) * Math.PI))); face([...a, ...b], GREEN, { w: 1.7 }); hatch([...a.slice(6), ...b.slice(0, 7)], 0.8, 3, 0.7); ripple(p(u, 0)[0], s.y + 3, r * 2.6); };
    hump(70, 22); hump(118, 15); hump(150, 9);
    face(curve([p(-14, 0), p(-12, 30), p(-20, 58), p(-40, 62), p(-62, 54), p(-60, 44), p(-38, 42), p(-30, 30), p(-34, 0)], 6), GREEN, { w: 1.8 }); hatch([p(-20, 2), p(-13, 2), p(-12, 30), p(-19, 52), p(-24, 40)], 0.8, 3, 0.7); ripple(p(-20, 0)[0], s.y + 3, 50);
    dot(p(-42, 54), 2.2); line([p(-60, 48), p(-46, 47)], 1.2); face([p(-36, 30), p(-11, 34), p(-11, 24), p(-35, 20)], RED, { w: 1.4 });
    for (let i = 0; i < 3; i++) { const u = -31 + i * 8; tint([p(u, 31 + i), p(u + 4, 31.5 + i), p(u + 4, 21 + i), p(u, 20.5 + i)], CREAM); }
    face([p(-20, 24), p(-11, 25), p(-6, 4), p(-15, 3)], RED, { w: 1.3 }); for (let i = 0; i < 4; i++) line([p(-14 + i * 2.4, 3), p(-14 + i * 2.6, -2)], 0.9);
  },
  /** The offended pike of inland waters. He wears a cap. */
  pike: (s) => {
    const p = frameOf(s, 0.95); ripple(s.x, s.y + 3, 120);
    const body = curve([p(-62, 2), p(-56, 22), p(-30, 34), p(4, 32), p(34, 18), p(56, 2)], 6); face(body, GREEN, { w: 1.8 }); hatch([p(-20, 2), p(50, 2), p(34, 17), p(4, 28), p(-10, 14)], 0.7, 3.2, 0.7);
    for (let i = 0; i < 7; i++) dot(p(-26 + i * 9, 25 - Math.abs(i - 2) * 2.4), 2.1, OCHRE);
    face([p(4, 32), p(20, 42), p(28, 21)], GREEN2, { w: 1.3 }); line([p(-60, 9), p(-40, 8), p(-34, 12)], 1.5); dot(p(-44, 23), 4, CREAM); dot(p(-45, 23), 2.1); line([p(-50, 29), p(-39, 26)], 1.8);
    face([p(-52, 27), p(-28, 35), p(-31, 46), p(-46, 42)], RED, { w: 1.4 }); face([p(-52, 27), p(-64, 27), p(-50, 32)], RED2, { w: 1.2 });
    face([p(74, 0), p(70, 20), p(84, 26), p(81, 12), p(94, 4), p(84, 0)], GREEN, { w: 1.5 }); ripple(p(82, 0)[0], s.y + 3, 34);
  },
  lighthouse: (s) => {
    const p = frameOf(s), k = s.size; drum(s.x, s.y, 15 * k, 8 * k, 'stone');
    for (let i = 0; i < 5; i++) { const a = 11 - i * 1.05, b = a - 1.05, z = 8 + i * 15, d = [p(a * 0.35, z), p(a, z), p(b, z + 15), p(b * 0.35, z + 15)]; face([p(-a, z), p(a, z), p(b, z + 15), p(-b, z + 15)], i % 2 ? CREAM : RED, { w: 1.3 }); tint(d, i % 2 ? '#d9c292' : RED2); hatch(d, 1.57, 2.6, 0.6); }
    face([p(-10, 83), p(10, 83), p(10, 86), p(-10, 86)], INK); face([p(-5.5, 86), p(5.5, 86), p(5.5, 97), p(-5.5, 97)], OCHRE, { w: 1.3 }); line([p(0, 86), p(0, 97)], 0.9); face([p(-8, 97), p(8, 97), p(0, 106)], RED, { w: 1.3 }); line([p(0, 106), p(0, 112)], 1.4);
    for (const a of [-0.34, -0.17, 0, 0.17]) for (const f of [-1, 1]) { const q = p(12 * f, 91); line([q, [q[0] + f * Math.cos(a) * 42 * k, q[1] - Math.sin(a) * 42 * k]], 1, OCHRE2, undefined); }
  },
  /** A warehouse of the walled island. */
  store: (s) => { const f = rect(s.x, s.y - 15, 54, 30); gable([f[1], f[2], f[3], f[0]], 36, 16, pick(['brick', 'red']), 'slate', { every: 8, floor: 9 }); stepped([f[2][0], f[2][1] + 1], [f[3][0], f[3][1] + 1], 38, 22, 'brick'); },
  /** Hull on the slip, ribs open in front. */
  slip: (s) => {
    const p = frameOf(s, 0.62); face([p(-112, -14), p(120, -14), p(104, 10), p(-96, 10)], SHADES.stone[1], { w: 1.4 });
    for (let i = -90; i < 110; i += 22) { line([p(i, -14), p(i, 30)], 1.4); line([p(i - 5, -14), p(i, 6), p(i + 5, -14)], 0.8); }
    face([...curve([p(-96, 62), p(-88, 22), p(-70, 4), p(0, 0), p(60, 4), p(98, 30), p(116, 72)], 6), p(40, 54), p(-50, 54)], RED, { w: 1.8 }); tint(curve([p(26, 54), p(40, 30), p(60, 5), p(98, 30), p(116, 72)], 5), CREAM);
    for (let i = 0; i < 8; i++) line(curve([p(34 + i * 10, 2 + i * i * 0.55), p(32 + i * 10.6, 30 + i * 2), p(36 + i * 11, 55 + i * 2)], 4), 1.3); for (const v of [20, 38]) line(curve([p(24, v), p(70, v + 2), p(106, v + 12)], 5), 1);
    hatch(curve([p(-90, 30), p(-70, 4), p(0, 0), p(40, 4), p(30, 26), p(-60, 26)], 4), 0.12, 3.2, 0.6); line([p(-96, 62), p(-50, 54), p(40, 54), p(116, 72)], 1.8); face([p(-60, 54), p(-26, 54), p(-26, 74), p(-60, 74)], CREAM, { w: 1.2 }); windowsAt(p, -56, 62, 4, 8, 4, 6);
    for (const u of [-110, -30, 60, 128]) { line([p(u, -12), p(u, 92)], 1.5); for (let v = 0; v < 90; v += 15) line([p(u - 4, v), p(u + 4, v + 15)], 0.6); line([p(u - 4, -12), p(u - 4, 92)], 0.8); } line([p(-112, 92), p(130, 92)], 1.4); line([p(-112, 84), p(130, 84)], 0.8);
    man(...p(10, 54), OCHRE); man(...p(-10, -18), SLATE2); man(...p(88, -20), RED, 1);
  },
  jetty: (s) => { const a = s.turn ?? 0, l = s.more ?? 50, q = rect(s.x + (Math.cos(a) * l) / 2, s.y + (Math.sin(a) * l) / 2, l, 9, a); face(q, '#d8b98a', { w: 1.1 }); for (let i = 1; i < l / 6; i++) line([mix(q[0], q[1], (i * 6) / l), mix(q[3], q[2], (i * 6) / l)], 0.6); for (const t of [0.3, 0.9]) for (const [u, v] of [[0, 1], [3, 2]] as const) { const m = mix(q[u], q[v], t); line([m, [m[0], m[1] + 5]], 1.6); } if (chance(0.5)) man(...mix(mix(q[0], q[1], 0.8), mix(q[3], q[2], 0.8), 0.5), pick([RED, OCHRE]), 0); },
};
