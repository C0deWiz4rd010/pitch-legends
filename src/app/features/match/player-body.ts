import * as THREE from 'three';
import { KitDesign, PlayerVisualIdentity } from '../../models/visual.model';
import { mixHex } from '../../core/visual-identity';
import { createLimbSurface } from './limb-surface';
import { PlayerStyle, showsThighTape } from '../../core/player-style';
import { Surface } from './player-material';
import { buildKitPanels, ringPoint, ShortsLegProfile, StackRing } from './player-garments';

const TAU = Math.PI * 2;

/**
 * A closed skin through a stack of cross-sections. `power` shapes them: 2 is an ellipse, higher values square the
 * section off (a chest, a boot). The surface is one piece, so nothing can gape open between the rings.
 */
export function stackSurface(rings: readonly StackRing[], radial: number, power = 2, capStart = false, capEnd = false): THREE.BufferGeometry {
  const positions: number[] = [], indices: number[] = [], bones: number[] = [], weights: number[] = [];
  for (const ring of rings) {
    for (let segment = 0; segment < radial; segment++) {
      positions.push(...ringPoint(ring, segment / radial * TAU, power));
      bones.push(ring.a, ring.b ?? ring.a, 0, 0);
      weights.push(1 - (ring.w ?? 0), ring.w ?? 0, 0, 0);
    }
  }
  // The rings may run up or down: the winding follows, so the surface always faces outwards.
  const rising = rings[rings.length - 1].y > rings[0].y;
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let segment = 0; segment < radial; segment++) {
      const a = ring * radial + segment, b = ring * radial + (segment + 1) % radial;
      if (rising) indices.push(a, a + radial, b, b, a + radial, b + radial);
      else indices.push(a, b, a + radial, b, b + radial, a + radial);
    }
  }
  const cap = (ringIndex: number, outward: boolean) => {
    const ring = rings[ringIndex], centre = positions.length / 3;
    positions.push(ring.x ?? 0, ring.y, (ring.z ?? 0) + (ring.front - ring.back) / 2);
    bones.push(ring.a, ring.b ?? ring.a, 0, 0); weights.push(1 - (ring.w ?? 0), ring.w ?? 0, 0, 0);
    for (let segment = 0; segment < radial; segment++) {
      const a = ringIndex * radial + segment, b = ringIndex * radial + (segment + 1) % radial;
      if (outward) indices.push(centre, b, a); else indices.push(centre, a, b);
    }
  };
  if (capStart) cap(0, rising);
  if (capEnd) cap(rings.length - 1, !rising);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bones, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Rings between control rings, so a few numbers describe a smooth outline. */
function refine(control: readonly StackRing[], steps: number): StackRing[] {
  const out: StackRing[] = [];
  for (let index = 0; index < control.length - 1; index++) {
    const from = control[index], to = control[index + 1];
    for (let step = 0; step < steps; step++) {
      const t = step / steps, ease = t * t * (3 - 2 * t);
      const mix = (a: number, b: number) => a + (b - a) * ease;
      out.push({ x: mix(from.x ?? 0, to.x ?? 0), y: from.y + (to.y - from.y) * t, z: mix(from.z ?? 0, to.z ?? 0), hw: mix(from.hw, to.hw), front: mix(from.front, to.front), back: mix(from.back, to.back), a: from.a, b: from.b, w: from.w });
    }
  }
  out.push({ ...control[control.length - 1] });
  return out;
}

type JointName = 'hips' | 'spine' | 'chest' | 'head' | 'leftThigh' | 'leftShin' | 'leftFoot' | 'rightThigh' | 'rightShin' | 'rightFoot' |
  'leftArm' | 'leftForearm' | 'leftHand' | 'rightArm' | 'rightForearm' | 'rightHand';

export interface BodyContext {
  /** A rigid part on one joint; the offset is from the joint in the bind pose. */
  part(geometry: THREE.BufferGeometry, color: string, joint: JointName, x: number, y: number, z: number, scale?: THREE.Vector3, rotation?: THREE.Euler, surface?: Surface): void;
  /** A surface built in bind-pose coordinates that carries its own skin weights. `shirt` puts it into the shirt's pattern frame. */
  skinned(geometry: THREE.BufferGeometry, color: string, surface: Surface, shirt?: boolean): void;
  bind: Record<JointName, THREE.Vector3>;
  index: Record<JointName, number>;
  identity: PlayerVisualIdentity;
  style: PlayerStyle;
  kit: KitDesign;
  skin: string;
  scale: number;
  shoulder: number;
  /** Half depth of the shirt at the chest: the print sits just behind it, the crest just in front. */
  shirtDepth: number;
  goalkeeper: boolean;
  captain: boolean;
  distant: boolean;
  software: boolean;
  /** Colour of long trousers that fall straight down to the boots instead of shorts and socks (the coach). */
  trousers?: string;
  /** Fewer segments. */
  coarse: boolean;
  /** The figure for the distance: no small parts. */
  simple: boolean;
}

const FRAMES: Record<PlayerStyle['frame'], { shoulders: number; chest: number; waist: number; thigh: number }> = {
  lean: { shoulders: 0.94, chest: 0.91, waist: 0.89, thigh: 0.90 },
  balanced: { shoulders: 1, chest: 1, waist: 1, thigh: 1 },
  powerful: { shoulders: 1.055, chest: 1.11, waist: 1.02, thigh: 1.10 },
  compact: { shoulders: 1.01, chest: 1.035, waist: 1.085, thigh: 1.13 },
};

/** Torso, shorts, legs, boots, arms and hands. The skeleton is given; this only dresses it. */
export function buildBody(c: BodyContext): void {
  const { bind, index, kit, style, skin, scale: s, coarse, simple } = c;
  const frame = FRAMES[style.frame];
  // Section counts are a budget: every figure is built at kick-off, twenty-two of them.
  const radial = coarse ? 8 : 12;
  const limb = c.distant || c.software ? 5 : coarse ? 6 : 10;
  const steps = coarse ? 1 : 2;
  const sides = ['left', 'right'] as const;
  const H = bind.hips.y, spineY = bind.spine.y, chestY = bind.chest.y;
  const armX = bind.leftArm.x, armY = bind.leftArm.y;
  const D = c.shirtDepth;

  // --- Jersey: the armholes share their edges with the sleeves.
  const torsoBones = (y: number): Pick<StackRing, 'a' | 'b' | 'w'> => y < (spineY + chestY) / 2
    ? { a: index.hips, b: index.spine, w: THREE.MathUtils.smoothstep(y, spineY - 0.08, spineY + 0.08) }
    : { a: index.spine, b: index.chest, w: THREE.MathUtils.smoothstep(y, chestY - 0.08, chestY + 0.08) };
  const loose = style.shirt === 'loose';
  const waist = { hw: 0.147 * frame.waist, front: 0.109, back: 0.117 };
  const hip = { hw: 0.18 * frame.thigh, front: 0.12 * frame.thigh, back: 0.128 * frame.thigh };
  const hem = loose
    ? { y: H - 0.029 * s, hw: Math.max(0.17 * frame.waist, hip.hw + 0.009), front: hip.front + 0.012, back: hip.back + 0.011 }
    : { y: H + 0.081 * s, ...waist };
  const torso: Omit<StackRing, 'a'>[] = [
    hem,
    { y: H + 0.105 * s, hw: 0.13 * frame.waist, front: 0.1, back: 0.112 },
    { y: H + 0.2 * s, hw: armX * 0.76 * frame.chest, front: D - 0.026, back: D - 0.016 },
    { y: H + 0.3 * s, hw: armX * 0.88 * frame.chest, front: (D - 0.01) * frame.chest, back: D - 0.012 },
    { y: H + 0.339 * s, hw: armX * 0.94 * frame.shoulders, front: (D - 0.004) * frame.chest, back: D - 0.012 },
    { y: armY - 0.014, hw: armX * 0.98 * frame.shoulders, front: D - 0.023, back: D - 0.018 },
    { y: armY + 0.045, hw: armX * 0.6, front: 0.08, back: 0.092 },
    { y: armY + 0.088, hw: 0.094, front: 0.086, back: 0.080 },
  ];
  const control = torso.map(ring => ({ ...ring, ...torsoBones(ring.y) }));
  const belowArm = refine(control.slice(0, 5), steps).slice(0, -1);
  const torsoRings = [...belowArm, ...control.slice(4)]
    .map(ring => ({ ...ring, ...torsoBones(ring.y) }));
  const build = c.identity.bodyBuild === 'strong' ? 1.1 : c.identity.bodyBuild === 'slim' ? 0.91 : 1;
  const sleeveWidth = build * (0.55 + 0.45 * frame.shoulders);
  const sleeveRing = (side: typeof sides[number], drop: number, hw: number, yOffset = 0): StackRing => {
    const arm = `${side}Arm` as const, forearm = `${side}Forearm` as const;
    const lean = (bind[forearm].x - bind[arm].x) / (bind[arm].y - bind[forearm].y);
    return {
      x: bind[arm].x + lean * drop, y: bind[arm].y - drop + yOffset,
      hw: hw * sleeveWidth, front: hw * sleeveWidth * 1.02, back: hw * sleeveWidth * 1.02, a: index[arm],
    };
  };
  const sleeveProfile = (side: typeof sides[number]) => [
    sleeveRing(side, 0.108, 0.084), sleeveRing(side, 0.15, 0.081), sleeveRing(side, 0.172, 0.083),
    sleeveRing(side, 0.172, 0.043, 0.005),
  ];
  // A loose hem folds inside before the shorts continue down. A tucked shirt meets the exposed waistband directly.
  const pelvis = [
    loose
      ? { y: hem.y + 0.006 * s, hw: hem.hw - 0.015, front: hem.front - 0.014, back: hem.back - 0.014, a: index.hips }
      : { y: H + 0.059 * s, ...waist, a: index.hips },
    { y: H - (loose ? 0.063 : 0.025) * s, ...hip, a: index.hips },
  ];
  const shortsLeg = (side: typeof sides[number]): ShortsLegProfile & { sock: StackRing[] } => {
    const thigh = `${side}Thigh` as const;
    const shin = `${side}Shin` as const;
    const kneeY = bind[shin].y, ankleY = bind[`${side}Foot`].y, x = bind[thigh].x;
    const upper = H - kneeY, lower = kneeY - ankleY;
    const wide = c.trousers ? 0.86 : 1;
    const hem = { x: x * 1.045, y: H - upper * 0.52, hw: 0.109 * frame.thigh * wide, front: 0.117 * frame.thigh * wide, back: 0.112 * frame.thigh * wide, a: index[thigh] };
    // Trousers go on from the hem without a step and hide knee, calf and the top of the boot.
    const leg: Omit<StackRing, 'a'>[] = c.trousers ? [
      { y: H - upper * 0.54, hw: 0.092 * frame.thigh, front: 0.099 * frame.thigh, back: 0.095 * frame.thigh },
      { y: H - upper * 0.8, hw: 0.084, front: 0.09, back: 0.084 },
      { y: kneeY, hw: 0.078, front: 0.083, back: 0.079 },
      { y: kneeY - lower * 0.38, hw: 0.079, front: 0.071, back: 0.094 },
      { y: kneeY - lower * 0.72, hw: 0.07, front: 0.068, back: 0.075 },
      { y: ankleY + 0.01, hw: 0.063, front: 0.068, back: 0.066 },
    ] : [
      { y: H - upper * 0.54, hw: 0.102 * frame.thigh, front: 0.109 * frame.thigh, back: 0.102 * frame.thigh },
      { y: H - upper * 0.66, hw: 0.094 * frame.thigh, front: 0.101 * frame.thigh, back: 0.090 * frame.thigh },
      { y: H - upper * 0.8, hw: 0.08, front: 0.088, back: 0.074 },
      { y: kneeY, hw: 0.067, front: 0.075, back: 0.062 },
      { y: kneeY - lower * 0.16, hw: 0.068, front: 0.06, back: 0.076 },
      { y: kneeY - lower * 0.38, hw: 0.079 * (0.6 + 0.4 * frame.thigh), front: 0.056, back: 0.096 * (0.6 + 0.4 * frame.thigh) },
      { y: kneeY - lower * 0.72, hw: 0.05, front: 0.048, back: 0.056 },
      { y: ankleY + 0.02, hw: 0.041, front: 0.043, back: 0.045 },
    ];
    const sections = c.distant ? 1 : coarse ? 2 : 3;
    const rings = refine(leg.map(ring => ({ ...ring, x, a: index[thigh] })), sections).map(ring => ({
      ...ring, b: index[shin], w: THREE.MathUtils.smoothstep(kneeY - ring.y, -0.085, 0.085),
    }));
    const sockTop = style.socks === 'low' ? kneeY - lower * 0.55 : style.socks === 'over-knee' ? kneeY + upper * 0.12 : kneeY - lower * 0.1;
    const split = rings.findIndex(ring => ring.y <= sockTop);
    return {
      shorts: [{ ...hem, y: H - upper * 0.35, a: index.hips, b: index[thigh], w: 0.93 }, hem],
      leg: rings.slice(0, split + 1),
      compressionEnd: style.underShorts && !c.trousers ? sections : 0,
      sock: rings.slice(split).map(ring => ({ ...ring, hw: ring.hw + 0.004, front: ring.front + 0.004, back: ring.back + 0.004 })),
    };
  };
  const legs = [shortsLeg('left'), shortsLeg('right')] as const;
  const panels = buildKitPanels(torsoRings, [sleeveProfile('left'), sleeveProfile('right')], belowArm.length, radial, {
    shape: kit.collar, headY: bind.head.y, chest: index.chest, head: index.head, snood: style.snood && !simple,
  }, {
    pelvis, legs, crotchDepth: (loose ? 0.065 : 0.103) * s, waistband: !loose && !simple,
  });
  c.skinned(panels.shirt, kit.shirt, Surface.Fabric, true);
  c.skinned(panels.sleeves, kit.sleeve === 'raglan' ? kit.secondary : kit.shirt, Surface.Fabric);
  c.skinned(panels.collar, kit.trim, Surface.Fabric);
  c.skinned(panels.neck, mixHex(skin, '#3a1f18', 0.10), Surface.Skin);
  if (panels.snood) c.skinned(panels.snood, '#1b2028', Surface.Fabric);
  c.skinned(panels.shorts, kit.shorts, Surface.Fabric);
  c.skinned(panels.legs, c.trousers ?? skin, c.trousers ? Surface.Fabric : Surface.Skin);
  if (panels.compression) c.skinned(panels.compression, mixHex(kit.shorts, kit.trim, 0.17), Surface.Fabric);
  if (panels.waistband) c.skinned(panels.waistband, c.trousers ?? kit.trim, Surface.Fabric);

  for (const [sideIndex, side] of sides.entries()) {
    const sign = side === 'left' ? 1 : -1;
    const thigh = `${side}Thigh` as const, shin = `${side}Shin` as const, foot = `${side}Foot` as const;
    const arm = `${side}Arm` as const, forearm = `${side}Forearm` as const, hand = `${side}Hand` as const;
    const upper = H - bind[shin].y;
    const { sock } = legs[sideIndex];
    c.skinned(stackSurface(sock, limb), kit.socks, Surface.Fabric);
    if (!simple && !c.trousers) {
      // The top of the sock: a turned-over band, thicker when the sock is rolled down.
      const top = sock[0], roll = style.socks === 'low' ? 0.012 : 0.005;
      c.skinned(stackSurface([
        { ...top, y: top.y + 0.004, hw: top.hw + roll, front: top.front + roll, back: top.back + roll },
        { ...top, y: top.y - 0.03, hw: top.hw + roll, front: top.front + roll, back: top.back + roll },
      ], limb), kit.trim, Surface.Fabric);
      if (style.ankleTape) {
        const low = sock[sock.length - 1];
        c.skinned(stackSurface([
          { ...low, y: low.y + 0.075, hw: low.hw + 0.008, front: low.front + 0.008, back: low.back + 0.008 },
          { ...low, y: low.y + 0.005, hw: low.hw + 0.005, front: low.front + 0.005, back: low.back + 0.005 },
        ], limb), '#eef2ee', Surface.Fabric);
      }
      if (style.thighTape === side && showsThighTape(style)) c.part(new THREE.BoxGeometry(0.028, upper * 0.4, 0.006), style.accent, thigh, 0.02 * sign, -upper * 0.55, 0.092 * frame.thigh, undefined, new THREE.Euler(-0.06, 0, sign * 0.08), Surface.Fabric);
    }

    buildBoot(c, foot, sign, limb);

    // The cuff and captain's band follow the sewn sleeve.
    if (!simple) c.skinned(stackSurface([sleeveRing(side, 0.154, 0.086), sleeveRing(side, 0.172, 0.086)], 8), kit.sleeve === 'cuff' ? kit.trim : mixHex(kit.shirt, '#000000', 0.14), Surface.Fabric);
    if (c.captain && side === 'left') {
      const band = [sleeveRing(side, .118, .092), sleeveRing(side, .145, .092)];
      c.skinned(stackSurface(band, 8), kit.number, Surface.Fabric);
    }
    const base = style.baseLayer === 'black' ? '#15191f' : style.baseLayer === 'white' ? '#eef1ee' : style.baseLayer === 'trim' ? kit.trim : null;
    buildArm(c, side, arm, forearm, hand, sleeveWidth, base);
  }
}

function buildBoot(c: BodyContext, foot: JointName, sign: number, radial: number): void {
  const { style, simple } = c;
  const upper = c.identity.bootColor;
  const dark = '#12161d';
  const sole = style.boots === 'neon-sole' ? (style.accent === '#101820' ? '#c8ff3e' : style.accent) : dark;
  /** Sections of the boot from the heel to the tip: position along the foot, half width, top and bottom. */
  const sections: [number, number, number, number][] = [
    [-0.078, 0.026, 0.0, -0.056], [-0.05, 0.04, 0.034, -0.066], [0.015, 0.047, 0.04, -0.068], [0.075, 0.05, 0.012, -0.068],
    [0.135, 0.05, -0.016, -0.068], [0.185, 0.04, -0.032, -0.066], [0.214, 0.02, -0.046, -0.062],
  ];
  /** The stack runs along the foot: it is built upright and laid down, so "front" of a ring is its underside. */
  const lay = (parts: [number, number, number, number][], grow = 0): THREE.BufferGeometry => {
    const rings: StackRing[] = parts.map(([along, hw, top, bottom]) => ({ y: along, hw: hw + grow, front: (top - bottom) / 2 + grow, back: (top - bottom) / 2 + grow, z: -(top + bottom) / 2, a: c.index[foot] }));
    const geometry = stackSurface(rings, c.coarse ? 6 : Math.min(radial, 12), 2.6, true, true);
    geometry.rotateX(Math.PI / 2);
    return geometry;
  };
  const place = (geometry: THREE.BufferGeometry, color: string) => {
    geometry.translate(c.bind[foot].x, c.bind[foot].y, c.bind[foot].z);
    c.skinned(geometry, color, Surface.Other);
  };
  place(lay(sections), upper);
  // The soleplate: a little wider than the upper and flat on the grass.
  place(lay(sections.map(([along, hw]) => [along, hw + 0.003, -0.064, -0.08] as [number, number, number, number])), sole);
  if (simple) return;
  const part = (geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number, rotation?: THREE.Euler) => c.part(geometry, color, foot, x, y, z, undefined, rotation, Surface.Other);
  // Laces.
  part(new THREE.BoxGeometry(0.04, 0.008, 0.085), '#f4f5ee', 0, 0.022, 0.07, new THREE.Euler(0.42, 0, 0));
  if (style.boots === 'stripes') {
    for (const side of [-1, 1]) for (let stripe = 0; stripe < 3; stripe++) {
      part(new THREE.BoxGeometry(0.005, 0.05, 0.012), style.accent === upper ? '#f4f5ee' : style.accent, side * 0.05, -0.022, 0.035 + stripe * 0.028, new THREE.Euler(-0.5, 0, 0));
    }
  } else if (style.boots === 'two-tone') {
    place(lay(sections.slice(4), 0.003), style.accent === upper ? '#f4f5ee' : style.accent);
  } else if (style.boots === 'collar') {
    // A knitted collar that runs up over the ankle.
    part(new THREE.CylinderGeometry(0.046, 0.05, 0.085, 10), mixHex(upper, '#000000', 0.25), 0, 0.06, -0.006);
  } else if (style.boots === 'classic') {
    part(new THREE.BoxGeometry(0.044, 0.006, 0.05), '#f4f5ee', 0, 0.03, 0.03, new THREE.Euler(0.2, 0, 0));
  }
  // Heel tab in the accent colour: the one detail that reads from behind.
  part(new THREE.BoxGeometry(0.022, 0.03, 0.006), style.accent, 0, -0.012, -0.078, new THREE.Euler(-0.25, 0, 0));
  void sign;
}

function buildArm(
  c: BodyContext, side: 'left' | 'right', arm: JointName, forearm: JointName, hand: JointName, width: number, base: string | null,
): void {
  const { bind, index, identity, coarse, simple, style, kit } = c;
  const keeper = c.goalkeeper;
  const covered = identity.longSleeves || keeper || base !== null;
  const sleeve = identity.longSleeves || keeper ? kit.shirt : base ?? c.skin;
  const color = keeper ? ['#f5f1d7', '#e1ff70', '#4ccbd4', '#4ccbd4', '#f5f1d7', '#e1ff70'][identity.goalkeeperGloves] : style.gloves ? '#171b22' : c.skin;
  const surface = keeper || style.gloves ? Surface.Other : Surface.Skin;
  const glove = identity.goalkeeperGloves % 3;
  const grow = keeper ? [1.21, 1.38, 1.48][glove] : 1;
  const taped = !simple && (identity.wristTape === side || identity.wristTape === 'both');
  const sweatband = !simple && (style.wrist === 'double-sweatband'
    || (style.wrist === 'sweatband' && (identity.seed % 2 === 0) === (side === 'left')));
  const band = keeper ? 'glove' : taped || sweatband ? 'tape' : 'none';
  // Begin inside the upper sleeve, beyond the shoulder's deformation field.
  const start = bind[arm].clone().lerp(bind[forearm], 0.149 / (bind[arm].y - bind[forearm].y));
  const mesh = createLimbSurface(start, bind[forearm], bind[hand], { arm: index[arm], forearm: index[forearm], hand: index[hand] }, {
    width, compact: coarse, longSleeve: covered, band, bandLength: keeper ? [0.031, 0.041, 0.051][glove] : 0.035, handScale: grow,
  });
  c.skinned(mesh.arm, sleeve, covered ? Surface.Fabric : Surface.Skin);
  if (mesh.cuff) c.skinned(mesh.cuff, kit.sleeve === 'cuff' ? kit.trim : mixHex(sleeve, '#101820', 0.19), Surface.Fabric);
  if (mesh.band) c.skinned(mesh.band, taped ? '#eef2ee' : sweatband ? style.accent : mixHex(color, '#111d28', 0.54), Surface.Fabric);
  c.skinned(mesh.palm, color, surface);
  if (simple) return;

  const sign = side === 'left' ? 1 : -1;
  const ball = (x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
    c.part(new THREE.SphereGeometry(1, 8, 6), color, hand, x * grow, y * grow, z * grow, new THREE.Vector3(sx * grow, sy * grow, sz * grow), undefined, surface);
  ball(0, -0.073, 0.012, 0.030, 0.025, 0.018);
  ball(-sign * 0.029, -0.04, 0.02, 0.015, 0.025, 0.014);
  if (keeper) ball(0, -0.050, -0.020, 0.030, 0.033, 0.010);
}
