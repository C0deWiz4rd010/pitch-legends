import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { KitDesign, PlayerLook, PlayerVisualIdentity, PLAYER_HAIR_STYLES } from '../../models/visual.model';
import { mixHex } from '../../core/visual-identity';
import { PlayerStyle } from '../../core/player-style';
import { EYE_COLORS, HAIR_CATALOG } from '../../data/player-look-catalog';

const TAU = Math.PI * 2;

export const HAIR_STYLES = PLAYER_HAIR_STYLES;
export const HAIR_STYLE_COUNT = HAIR_STYLES.length;
export const BEARD_STYLES = ['none', 'stubble', 'moustache', 'goatee', 'short-beard', 'full-beard'] as const;

export interface HeadContext {
  /** Adds a part in head space: the origin is the head joint, +Y up, +Z the face. */
  add(geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number, scale?: THREE.Vector3, rotation?: THREE.Euler): void;
  identity: PlayerVisualIdentity;
  face: PlayerLook['face'];
  distant?: boolean;
  /** What he wears on his face and ears; absent for plain figures. */
  style?: PlayerStyle;
  kit: KitDesign;
  skin: string;
  hair: string;
  headWidth: number;
  headDepth: number;
  /** Fewer segments and no small details for figures seen from far away. */
  compact: boolean;
}

const FACES = [
  { jaw: .22, cheek: .91, temple: .96, height: 1.04, eyeY: .11 },
  { jaw: .52, cheek: 1.08, temple: 1.02, height: .96, eyeY: .13 },
  { jaw: .96, cheek: 1.03, temple: 1.02, height: 1.00, eyeY: .08 },
  { jaw: .38, cheek: 1.12, temple: .95, height: 1.00, eyeY: .16 },
  { jaw: .37, cheek: .98, temple: 1.08, height: 1.04, eyeY: .04 },
  { jaw: .81, cheek: .99, temple: .94, height: 1.02, eyeY: .10 },
  { jaw: .10, cheek: 1.03, temple: 1.00, height: 1.01, eyeY: .14 },
  { jaw: .65, cheek: 1.00, temple: 1.05, height: .95, eyeY: .07 },
] as const;

const EYE_FORMS = [
  { spacing: .329, width: .126, opening: .048, tilt: .012 },
  { spacing: .355, width: .135, opening: .065, tilt: .008 },
  { spacing: .395, width: .143, opening: .052, tilt: .029 },
  { spacing: .382, width: .144, opening: .036, tilt: .021 },
] as const;

const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));

function sculpt(x: number, y: number, z: number, jaw: number, face?: PlayerLook['face']): [number, number, number] {
  const shape = face ? FACES[face.shape] : undefined;
  const lower = Math.max(0, -y - 0.05);
  const width = 1 + (shape ? (shape.cheek - 1) * bell(y + .22, .47) + (shape.temple - 1) * bell(y - .48, .37) : 0);
  const px = x * width * (1 - lower * lower * (.58 - jaw * .3));
  let pz = z > 0 ? z * (.93 + .07 * Math.abs(y)) + lower * .12 : z * (1.05 + Math.max(0, y) * .05);
  if (face && shape && z > 0) {
    const eye = EYE_FORMS[face.eyes].spacing;
    const socket = bell(Math.abs(x) - eye, .23) * bell(y - shape.eyeY, .16);
    pz -= socket * .075;
    pz += bell(Math.abs(x) - eye, .30) * bell(y - shape.eyeY - .22, .115) * (.035 + face.brows * .016);
    pz += bell(Math.abs(x) - .51, .29) * bell(y + .23, .2) * .055;
    const noseWidth = .11 + face.nose * .027;
    pz += bell(x, noseWidth) * (bell(y + .04, .30) * .12 + bell(y + .23, .137) * (.23 + face.nose * .024));
    pz += bell(Math.abs(x) - noseWidth, .095) * bell(y + .30, .07) * .092;
    pz += bell(x, .35) * bell(y + .51, .14) * .15;
    pz += bell(x, .42) * bell(y + .74, .14) * (.10 + jaw * .12);
    pz -= bell(x, .31) * bell(y + .49, .035) * .024;
  }
  const py = y > .6 ? .6 + (y - .6) * .86 : y;
  return [px, py * (shape?.height ?? 1), pz];
}

/** Shape the forehead, eyes, nose, cheeks and lower face on one surface. */
export function headGeometry(jaw: number, compact: boolean, face?: PlayerLook['face'], distant = false): THREE.BufferGeometry {
  const radial = distant ? 8 : compact ? 14 : face ? 32 : 16;
  const vertical = distant ? 6 : compact ? 10 : face ? 24 : 12;
  // Start on a seam facing away from the forehead, with a vertex on the nose bridge.
  const base = new THREE.SphereGeometry(1, radial, vertical, Math.PI / 2);
  base.deleteAttribute('uv');
  const geometry = mergeVertices(base, 1e-4);
  base.dispose();
  const position = geometry.getAttribute('position');
  for (let index = 0; index < position.count; index++) {
    position.setXYZ(index, ...sculpt(position.getX(index), position.getY(index), position.getZ(index), jaw, face));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Everything above the collar rides on the head joint. */
export function buildHead(c: HeadContext): void {
  const { identity, skin, hair, compact, face, distant } = c;
  const W = c.headWidth * .52, D = c.headDepth * .5;
  const shape = FACES[face.shape];
  const eyes = EYE_FORMS[face.eyes];
  const seed = face.detailSeed;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const ball = (color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, detail = 8) =>
    c.add(new THREE.SphereGeometry(1, compact ? 6 : detail, compact ? 4 : Math.max(5, detail - 2)), color, x, y, z, v(sx, sy, sz));
  const slab = (color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0) =>
    c.add(new THREE.BoxGeometry(sx, sy, sz), color, x, y, z, undefined, new THREE.Euler(rx, ry, rz));
  const tube = (color: string, x: number, y: number, z: number, top: number, bottom: number, height: number, depth = 1, rx = 0, rz = 0) =>
    c.add(new THREE.CylinderGeometry(top, bottom, height, compact ? 6 : 10), color, x, y, z, v(1, 1, depth), new THREE.Euler(rx, 0, rz));
  const cap: Cap = (color, down, grow = 1, y = .009, lift = .148) => {
    const geometry = new THREE.SphereGeometry(1, compact ? 8 : 14, compact ? 4 : 6, 0, TAU, 0, down);
    const points = geometry.getAttribute('position');
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i), z = points.getZ(i), h = points.getY(i);
      // The hairline is higher at the temples and lower around the nape.
      const line = (1 - Math.max(0, h)) * (-.13 + .39 * THREE.MathUtils.smoothstep(z, -.45, .8) + Math.abs(x) * .045);
      points.setY(i, h + line);
      points.setZ(i, z * (z < 0 ? 1.035 : 1));
    }
    geometry.computeVertexNormals();
    c.add(geometry, color, 0, y, -.006, v(W * 1.1 * grow, lift * shape.height * grow, D * 1.12 * grow));
  };
  const point = (x: number, y: number, depth = 0) => {
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const [px, py, pz] = sculpt(x, y, z, shape.jaw, face);
    return v(px * W, py * .156 - .004, pz * D + depth);
  };
  const crownPoint: CrownPoint = (angle, polar, thickness) => {
    const radius = Math.sin(polar);
    const x = Math.cos(angle) * radius, y = Math.cos(polar), z = Math.sin(angle) * radius;
    const [px, py, pz] = sculpt(x, y, z, shape.jaw, face);
    return v(px * W + x * thickness, py * .156 - .004 + y * thickness, pz * D + z * thickness);
  };
  const fittedCrown: FittedCrown = (color, front, nape, volume, grain = 0, sweep = 0) => {
    const geometry = new THREE.SphereGeometry(1, compact ? 12 : 26, compact ? 6 : 12, 0, TAU, 0, Math.PI / 2);
    const vertices = geometry.getAttribute('position');
    for (let i = 0; i < vertices.count; i++) {
      const angle = Math.atan2(vertices.getZ(i), vertices.getX(i));
      const fraction = Math.acos(THREE.MathUtils.clamp(vertices.getY(i), 0, 1)) / (Math.PI / 2);
      const edge = THREE.MathUtils.lerp(nape, front, THREE.MathUtils.smoothstep(Math.sin(angle), -.72, .55))
        + sweep * Math.cos(angle);
      const texture = grain * Math.sin(angle * 7 + fraction * 10) * Math.sin(fraction * Math.PI);
      const p = crownPoint(angle, fraction * edge, .004 + volume * (1 - fraction ** 3) + texture);
      vertices.setXYZ(i, p.x, p.y, p.z);
    }
    geometry.computeVertexNormals();
    c.add(geometry, color, 0, 0, 0);
  };
  /** An almond or oval on the face surface, tapered towards its ends. */
  const patch = (color: string, x: number, y: number, width: number, height: number, depth: number, curve = 0, almond = false) => {
    const center = point(x, y, depth);
    const positions: number[] = center.toArray();
    const order: number[] = [];
    const segments = compact ? 8 : 12;
    for (let step = 0; step < segments; step++) {
      const phase = step / segments * TAU;
      const u = Math.cos(phase), v = Math.sin(phase);
      positions.push(...point(x + width * u, y + height * v * (almond ? Math.abs(v) : 1) + curve * u, depth).toArray());
      order.push(0, step + 1, (step + 1) % segments + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(order);
    geometry.computeVertexNormals();
    c.add(geometry, color, 0, 0, 0);
  };

  const shade = mixHex(skin, '#3a1f18', .19);
  const lip = mixHex(skin, '#803b42', .29);
  const hairLight = mixHex(hair, '#b9a897', .13);
  const hairDark = mixHex(hair, '#08090d', .28);
  const scalp = mixHex(skin, hair, .64);
  c.add(headGeometry(shape.jaw, compact, face, distant), skin, 0, -.004, 0, v(W, .156, D));
  if (!distant) {
    for (const sign of [-1, 1]) {
      ball(skin, sign * W * .94, -.019, -.019, .020, .032, .019);
      if (!compact) ball(shade, sign * (W * .94 + .009), -.020, -.008, .010, .016, .009, 6);
      const x = sign * eyes.spacing;
      const y = shape.eyeY + (sign === 1 ? ((seed >>> 10) % 5 - 2) * .012 : 0);
      const slant = sign * eyes.tilt;
      const open = eyes.opening;
      const irisX = x + (((seed >>> 6) % 5) - 2) * .004;
      patch(mixHex(skin, '#312323', .44), x, y + .009, eyes.width * 1.09, open * 1.17, .006, slant, true);
      patch('#c9bbb0', x, y, eyes.width, open, .007, slant, true);
      patch(EYE_COLORS[seed % EYE_COLORS.length], irisX, y + .002, .057, open * .95, .009);
      patch('#19161a', irisX, y + .005, .032, open * .66, .010);
      if (!compact) patch('#e6d9c9', irisX - .014, y + open * .32, .012, .010, .011);
      const browAngle = slant + sign * (face.brows - 1.5) * .020;
      patch(hairDark, x + sign * .009, y + .147, eyes.width * 1.23, .020 + face.brows * .005, .007, browAngle, true);
    }
    if (!compact) {
      const noseWidth = .107 + face.nose * .022;
      const nostril = mixHex(skin, '#432a24', .38);
      for (const sign of [-1, 1]) {
        patch(nostril, sign * noseWidth, -.319, .028, .011, .007, sign * -.009, true);
      }
    }

    const mouth = .235 + ((seed >>> 18) % 4) * .025;
    const curve = ((seed >>> 21) % 5 - 2) * .008;
    patch(lip, 0, -.49, mouth, .049, .005, curve, true);
    patch(mixHex(skin, '#42232b', .52), 0, -.493, mouth * .91, .012, .007, curve, true);

    const beard = BEARD_STYLES[identity.facialHair];
    const beardColor = mixHex(hair, '#241a18', .29);
    if (beard !== 'none') {
      if (beard !== 'stubble') {
        patch(beardColor, 0, -.417, mouth * .89, .035, .009, 0, true);
      }
      if (beard === 'goatee') {
        patch(beardColor, 0, -.677, .155, .143, .010);
      } else if (beard !== 'moustache') {
        const full = beard === 'full-beard';
        const color = beard === 'stubble' ? mixHex(skin, beardColor, .43) : beardColor;
        patch(color, 0, -.730, full ? .470 : .398, full ? .208 : .166, full ? .022 : .010);
        for (const sign of [-1, 1]) {
          patch(color, sign * .43, full ? -.50 : -.565, full ? .162 : .129,
            full ? .268 : .193, full ? .020 : .010, sign * .14, true);
        }
      }
    }
    const eye = point(eyes.spacing, shape.eyeY, .009);
    buildFaceGear(c, { ball, slab }, W, D, eye.x, eye.y, eye.z);
    if (!compact && seed % 7 === 0) {
      for (let i = 0; i < 5; i++) {
        patch(shade, .28 + i * .057, -.22 + Math.sin(i * 2) * .05, .014, .012, .006);
      }
    }
  } else if (identity.facialHair >= 4) {
    ball(mixHex(skin, hair, .79), 0, -.101, D * .38, W * .68, .054, D * .63);
  }

  if (identity.headAccessory === 'protective-cap') {
    cap('#233344', 1.58, 1.10, .010, .153);
  } else {
    buildHair(c, { ball, slab, tube, cap, fittedCrown, crownPoint }, W, D, { hairLight, hairDark, scalp });
    if (identity.headAccessory === 'headband' && identity.hairStyle !== 17) {
      c.add(new THREE.TorusGeometry(1, .065, 4, compact ? 10 : 20), c.kit.trim, 0, .062, -.003,
        v(W * 1.10, D * 1.13, .012 / .065), new THREE.Euler(Math.PI / 2 - .12, 0, 0));
    }
  }
}

type Ball = (color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, detail?: number) => void;
type Slab = (color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx?: number, ry?: number, rz?: number) => void;
type Tube = (color: string, x: number, y: number, z: number, top: number, bottom: number, height: number, depth?: number, rx?: number, rz?: number) => void;
type Cap = (color: string, down: number, grow?: number, y?: number, lift?: number) => void;
type CrownPoint = (angle: number, polar: number, thickness: number) => THREE.Vector3;
type FittedCrown = (color: string, front: number, nape: number, volume: number, grain?: number, sweep?: number) => void;

function buildHair(
  c: HeadContext, t: { ball: Ball; slab: Slab; tube: Tube; cap: Cap; fittedCrown: FittedCrown; crownPoint: CrownPoint },
  W: number, D: number, tone: { hairLight: string; hairDark: string; scalp: string },
): void {
  const { ball, slab, tube, cap, fittedCrown, crownPoint } = t;
  const { hair, compact } = c;
  const { hairLight, hairDark, scalp } = tone;
  const { style, silhouette } = HAIR_CATALOG[c.identity.hairStyle % HAIR_STYLE_COUNT];
  const top = 0.15;
  if (c.distant) {
    if (style === 'bald') return;
    const tall = silhouette === 'tall' || silhouette === 'curl';
    cap(style === 'buzz' ? scalp : hair, tall ? 1.36 : 1.54, tall ? 1.15 : 1.022, .005, tall ? .170 : .151);
    if (silhouette === 'bun' || silhouette === 'tail') ball(hair, 0, style === 'bun' ? .105 : -.018, -D * 1.14, .044, .052, .038, 6);
    if (silhouette === 'long' || silhouette === 'locs' || silhouette === 'braids') ball(hair, 0, -.07, -D * .84, W * .91, .111, D * .50, 6);
    if (silhouette === 'double') {
      for (const sign of [-1, 1]) ball(hair, sign * W * .68, .115, -D * .95, .036, .032, .033, 6);
    }
    return;
  }
  /** Short sides: the scalp shows through. */
  const fade = () => cap(scalp, 1.3, 1.005);
  /** Sideburns tie the hair to the face. */
  const sideburns = (color = hair) => { for (const sign of [-1, 1]) ball(color, sign * W * 0.93, 0.0, D * 0.3, 0.012, 0.04, 0.026, 5); };
  switch (style) {
    case 'bald':
      return;
    case 'buzz':
      cap(scalp, 1.36, 1.012);
      return;
    case 'crop':
      cap(hair, 1.46, 1.03);
      // A straight fringe across the forehead.
      slab(hair, 0, 0.082, D * 0.9, W * 1.5, 0.034, 0.05, -0.25);
      sideburns();
      return;
    case 'afro': {
      const geometry = new THREE.SphereGeometry(1, compact ? 10 : 18, compact ? 7 : 13, 0, TAU, 0, Math.PI * .78);
      const points = geometry.getAttribute('position');
      for (let i = 0; i < points.count; i++) {
        const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
        const r = 1 + .044 * Math.sin(x * 15 + z * 8) * Math.cos(y * 16 - z * 5);
        points.setXYZ(i, x * r, y * r, z * r);
      }
      geometry.computeVertexNormals();
      c.add(geometry, hair, 0, .063, -.012, new THREE.Vector3(W * 1.32, .170, D * 1.38));
      return;
    }
    case 'quiff':
      cap(hair, 1.5, 1.03);
      ball(hair, 0, top - 0.012, 0.03, W * 0.92, 0.062, 0.1, 10);
      ball(hairLight, 0, top + 0.012, 0.075, W * 0.74, 0.05, 0.06, 8);
      sideburns();
      return;
    case 'bun':
      cap(hair, 1.52, 1.025);
      ball(hair, 0, 0.07, -D * 0.98, W * 0.7, 0.08, 0.05, 8);
      ball(hairLight, 0, 0.118, -D * 1.3, 0.052, 0.052, 0.052, 8);
      return;
    case 'mohawk': {
      fade();
      const ridge = compact ? 4 : 7;
      for (let i = 0; i < ridge; i++) {
        const along = i / (ridge - 1), z = 0.085 - along * 0.2;
        ball(i % 2 ? hair : hairLight, 0, top + 0.022 + Math.sin(along * Math.PI) * 0.018, z, 0.03, 0.058, 0.04, 6);
      }
      return;
    }
    case 'curls': {
      cap(hair, 1.46, 1.03);
      const curls = compact ? 8 : 18;
      for (let i = 0; i < curls; i++) {
        const angle = i * 2.399963, ring = Math.sqrt((i + 0.5) / curls);
        const x = Math.cos(angle) * ring * W * 0.95, z = Math.sin(angle) * ring * D * 1.0 - 0.012;
        ball(i % 4 === 0 ? hairLight : hair, x, top + 0.012 - ring * ring * 0.075, z, 0.04, 0.036, 0.04, 6);
      }
      sideburns();
      return;
    }
    case 'side-part':
      cap(hair, 1.5, 1.03);
      ball(hair, W * 0.26, top - 0.004, 0.012, W * 0.86, 0.048, D * 1.02, 10);
      ball(hairLight, W * 0.36, top + 0.008, 0.05, W * 0.56, 0.036, 0.06, 8);
      // The parting.
      slab(scalp, -W * 0.42, top + 0.004, 0.0, 0.006, 0.012, D * 1.5, 0, 0, 0.5);
      sideburns();
      return;
    case 'ponytail': {
      cap(hair, 1.52, 1.025);
      ball(c.kit.trim, 0, 0.075, -D * 1.18, 0.022, 0.022, 0.022, 6);
      const links = compact ? 3 : 5;
      for (let i = 0; i < links; i++) ball(i === links - 1 ? hairLight : hair, 0, 0.055 - i * 0.045, -D * 1.24 - Math.sin(i / links * Math.PI) * 0.03, 0.036 - i * 0.004, 0.04, 0.034 - i * 0.003, 6);
      return;
    }
    case 'flat-top':
      fade();
      // A low, level block on top of faded sides.
      cap(hair, 0.95, 1.035);
      tube(hair, 0, top + 0.01, -0.01, W * 0.8, W * 0.9, 0.046, (D * 1.02) / (W * 0.85));
      tube(hairLight, 0, top + 0.035, -0.01, W * 0.78, W * 0.8, 0.006, (D * 1.02) / (W * 0.85));
      return;
    case 'dreads': {
      cap(hairDark, 1.5, 1.035);
      const locks = compact ? 9 : 16;
      for (let i = 0; i < locks; i++) {
        // Round the back and the sides, leaving the face free.
        const angle = Math.PI * 0.36 + i / (locks - 1) * Math.PI * 1.28;
        const length = 0.17 + (i % 3) * 0.035;
        tube(i % 4 === 0 ? hairLight : hair, Math.sin(angle) * W * 1.06, 0.07 - length / 2, Math.cos(angle) * D * 1.12 - 0.012, 0.017, 0.013, length, 1, Math.cos(angle) * 0.12, -Math.sin(angle) * 0.12);
      }
      // Tied up on top.
      for (let i = 0; i < 5; i++) ball(hair, Math.cos(i * 1.26) * 0.05, top + 0.012, Math.sin(i * 1.26) * 0.05 - 0.012, 0.036, 0.03, 0.036, 6);
      return;
    }
    case 'spikes': {
      cap(hair, 1.42, 1.025);
      const spikes = compact ? 6 : 13;
      for (let i = 0; i < spikes; i++) {
        const angle = i * 2.399963, ring = Math.sqrt((i + 0.5) / spikes) * 0.82;
        const x = Math.cos(angle) * ring * W, z = Math.sin(angle) * ring * D - 0.012;
        c.add(new THREE.ConeGeometry(0.026, 0.085, compact ? 4 : 6), i % 3 === 0 ? hairLight : hair, x, top + 0.035 - ring * ring * 0.06, z, undefined, new THREE.Euler(z * 3.2, 0, -x * 3.2));
      }
      sideburns();
      return;
    }
    case 'long':
      cap(hair, 1.56, 1.035);
      ball(hair, 0, -0.045, -D * 0.74, W * 1.06, 0.17, 0.072, 10);
      for (const sign of [-1, 1]) ball(hair, sign * W * 0.99, -0.055, -0.025, 0.034, 0.13, 0.062, 8);
      ball(hairLight, 0, top + 0.004, 0.01, W * 0.7, 0.03, D * 0.8, 8);
      return;
    case 'slick-back':
      fade();
      ball(hair, 0, top - 0.02, -0.022, W * 0.8, 0.056, D * 1.16, 10);
      ball(hairLight, 0, top - 0.004, 0.03, W * 0.6, 0.034, 0.07, 8);
      ball(hair, 0, 0.085, -D * 1.1, W * 0.6, 0.05, 0.045, 8);
      return;
    case 'cornrows': {
      cap(hairDark, 1.46, 1.02);
      const rows = compact ? 5 : 9;
      for (let i = 0; i < rows; i++) {
        const across = (i / (rows - 1) - 0.5) * 2;
        // Each braid is an arc from the nape over the crown to the hairline.
        const radius = Math.sqrt(Math.max(0.05, 1 - across * across * 0.85));
        c.add(new THREE.TorusGeometry(1, 0.085, compact ? 4 : 5, compact ? 8 : 14, Math.PI * 0.86), hair, across * W * 0.9, 0.022, -0.012,
          new THREE.Vector3(D * 1.14 * radius, 0.158 * radius, 0.011 / 0.085), new THREE.Euler(0, Math.PI / 2, -Math.PI * 0.14));
      }
      return;
    }
    case 'curtains':
      cap(hair, 1.5, 1.03);
      for (const sign of [-1, 1]) {
        ball(hair, sign * W * 0.5, top - 0.012, 0.03, W * 0.6, 0.05, D * 0.92, 8);
        ball(hairLight, sign * W * 0.66, 0.07, D * 0.78, 0.03, 0.05, 0.03, 6);
      }
      sideburns();
      return;
    case 'band':
      cap(hair, 1.54, 1.035);
      ball(hair, 0, -0.01, -D * 0.82, W * 0.98, 0.115, 0.07, 10);
      ball(hairLight, 0, top + 0.006, -0.02, W * 0.78, 0.034, D * 0.9, 8);
      // A thin band holds it off the forehead.
      c.add(new THREE.TorusGeometry(1, 0.07, compact ? 4 : 6, compact ? 10 : 20), c.kit.trim, 0, 0.082, -0.012, new THREE.Vector3(W * 1.1, D * 1.16, 0.014 / 0.07), new THREE.Euler(Math.PI / 2 - 0.22, 0, 0));
      return;
    case 'curl-fade':
      fade();
      cap(hair, 1.08, 1.05, .020, .158);
      for (let i = 0; i < (compact ? 6 : 11); i++) {
        const phase = i * 2.4, radius = Math.sqrt((i + .5) / 11);
        ball(i % 4 ? hair : hairLight, Math.cos(phase) * W * radius * .83, .179 - radius * .036,
          Math.sin(phase) * D * radius * .80, .035, .031, .033, 7);
      }
      return;
    case 'undercut':
      fade();
      cap(hair, 1.14, 1.045);
      c.add(new THREE.SphereGeometry(1, compact ? 7 : 12, compact ? 4 : 8), hair,
        W * .28, .135, .020, new THREE.Vector3(W * .79, .048, D * .92), new THREE.Euler(-.14, .35, -.44));
      return;
    case 'short-locs':
      cap(hairDark, 1.40, 1.035);
      for (let i = 0; i < (compact ? 7 : 12); i++) {
        const angle = i * 2.39996, spread = .44 + (i % 4) * .17;
        tube(i % 4 ? hair : hairLight, Math.cos(angle) * W * spread, .144 - spread * .052, Math.sin(angle) * D * spread,
          .016, .013, .066 + (i % 3) * .013, 1, .28 * Math.sin(angle), -.34 * Math.cos(angle));
      }
      return;
    case 'twin-braids':
      cap(hair, 1.52, 1.035);
      for (const sign of [-1, 1]) {
        const path = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sign * W * .65, .012, -D * .78),
          new THREE.Vector3(sign * W * .78, -.075, -D * 1.13),
          new THREE.Vector3(sign * W * .56, -.158, -D * 1.29),
          new THREE.Vector3(sign * W * .47, -.232, -D * 1.15),
        ]);
        c.add(new THREE.TubeGeometry(path, compact ? 5 : 11, .016, compact ? 4 : 7, false), hair, 0, 0, 0);
        ball(c.kit.trim, sign * W * .47, -.228, -D * 1.15, .017, .011, .018, 5);
      }
      return;
    case 'low-bun':
      cap(hair, 1.58, 1.031);
      ball(hair, 0, .006, -D * 1.13, W * .54, .040, .048, 9);
      ball(hairLight, 0, -.019, -D * 1.39, .049, .035, .037, 7);
      return;
    case 'mane':
    case 'waves':
      cap(hair, 1.57, 1.043);
      for (const sign of [-1, 1]) {
        const path = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sign * W * .39, .123, D * .63),
          new THREE.Vector3(sign * W * .91, .029, D * .40),
          new THREE.Vector3(sign * W * 1.04, -.077, -D * .12),
          new THREE.Vector3(sign * W * .91, -.180, -D * .58),
        ]);
        c.add(new THREE.TubeGeometry(path, compact ? 6 : 12, .035, compact ? 5 : 7, false), hair, 0, 0, 0);
      }
      ball(hair, 0, -.047, -D * .74, W * .96, .142, D * .55, 9);
      return;
    case 'textured-crop': {
      fittedCrown(hair, 1.07, 1.43, .018, .010);
      const count = compact ? 5 : 12;
      for (let i = 0; i < count; i++) {
        const angle = i * 2.39996;
        const p = crownPoint(angle, .16 + .70 * Math.sqrt((i + 1) / count), .014);
        ball(i % 4 === 0 ? mixHex(hair, hairLight, .55) : hair, p.x, p.y, p.z, .023, .016, .021, 6);
      }
      return;
    }
    case 'rope-twists': {
      fittedCrown(hairDark, 1.15, 1.54, .009, .003);
      const count = compact ? 6 : 10;
      for (let i = 0; i < count; i++) {
        const angle = (i + .5) / count * TAU;
        const tip = THREE.MathUtils.lerp(1.65, 1.20, (Math.sin(angle) + 1) * .5);
        const strand = new THREE.CatmullRomCurve3([
          crownPoint(angle - .16, .61, .012), crownPoint(angle + .06, .87, .026),
          crownPoint(angle - .08, tip - .15, .020), crownPoint(angle + .09, tip, .015),
        ]);
        c.add(new THREE.TubeGeometry(strand, compact ? 5 : 10, .015, compact ? 4 : 6, false),
          i % 3 ? hair : mixHex(hair, hairLight, .57), 0, 0, 0);
      }
      return;
    }
    case 'swept-fringe': {
      fittedCrown(hair, 1.12, 1.57, .017, .002, .11);
      for (let i = 0; i < (compact ? 3 : 5); i++) {
        const offset = i * .035;
        const strand = new THREE.CatmullRomCurve3([
          crownPoint(2.18 - offset, .55 + offset, .019),
          crownPoint(1.48 - offset, .82 + offset, .023),
          crownPoint(.67 - offset, 1.14 + offset, .016),
        ]);
        c.add(new THREE.TubeGeometry(strand, compact ? 5 : 9, .013 - i * .001, compact ? 4 : 6, false),
          i === 1 ? mixHex(hair, hairLight, .65) : hair, 0, 0, 0);
      }
      return;
    }
    case 'double-buns':
      fittedCrown(hair, 1.20, 1.68, .012, .002);
      for (const sign of [-1, 1]) {
        ball(hairDark, sign * W * .66, .103, -D, .037, .034, .039);
        ball(hair, sign * W * .79, .135, -D * 1.14, .043, .038, .043, 9);
        if (!compact) ball(hairLight, sign * W * .88, .142, -D * 1.31, .029, .022, .028, 7);
      }
      return;
    case 'braided-ponytail': {
      fittedCrown(hair, 1.18, 1.72, .013, .004);
      ball(hairDark, 0, .061, -D * 1.14, .039, .037, .042);
      const links = compact ? 5 : 9;
      for (let i = 0; i < links; i++) {
        const t = i / (links - 1), taper = 1 - t * .58;
        ball(i % 2 ? hair : hairLight, (i % 2 ? 1 : -1) * .010 * taper + t * .027,
          .033 - t * .262, -D * (1.48 + t * .55), .029 * taper, .031, .032 * taper, 7);
      }
      ball(c.kit.trim, .027, -.220, -D * 2.03, .015, .010, .015, 5);
      return;
    }
  }
}

function buildFaceGear(c: HeadContext, t: { ball: Ball; slab: Slab }, W: number, D: number, eyeX: number, eyeY: number, eyeZ: number): void {
  const style = c.style;
  if (!style || c.compact) return;
  const { ball, slab } = t;
  if (style.earring) ball('#f2c14e', (c.identity.seed % 2 ? 1 : -1) * (W * 0.99 + 0.012), -0.042, -0.01, 0.007, 0.007, 0.007, 6);
  if (style.face === 'nose-strip') slab('#f1f3ee', 0, -0.012, D * 0.99 + 0.012, 0.05, 0.012, 0.006, -0.32);
  if (style.face === 'eye-black') for (const sign of [-1, 1]) slab('#14171c', sign * eyeX, eyeY - 0.03, eyeZ + 0.004, 0.036, 0.009, 0.006, 0, sign * -0.3, sign * -0.08);
  if (style.face === 'goggles') {
    // Wrap-around sports goggles: two tinted lenses, a bridge and a strap round the head.
    for (const sign of [-1, 1]) {
      slab('#1c2733', sign * eyeX, eyeY + 0.002, eyeZ + 0.016, 0.054, 0.034, 0.012, 0, sign * -0.28, 0);
      slab(style.accent, sign * eyeX, eyeY + 0.022, eyeZ + 0.017, 0.056, 0.006, 0.014, 0, sign * -0.28, 0);
    }
    slab('#1c2733', 0, eyeY + 0.004, eyeZ + 0.022, 0.03, 0.012, 0.01);
    c.add(new THREE.TorusGeometry(1, 0.06, 5, 18), '#1c2733', 0, eyeY + 0.004, -0.012, new THREE.Vector3(W * 1.06, D * 1.12, 0.016 / 0.06), new THREE.Euler(Math.PI / 2, 0, 0));
  }
}
