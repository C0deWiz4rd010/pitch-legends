/**
 * How he is drawn: from his head, years and gifts to build, features and posture. A pure function, so the same player is the same man
 * on every screen and nothing new has to be saved. What a save holds (skin, hair, hair colour, beard, height, frame, gear) is taken
 * as it is; only what was never stored is drawn from his visual seed.
 */
import { AS_MEN, calmStyle, chance, clamp, headOf, headwear, HAIRS, lerp, MoodId, pick, PlayerFacts, restingMood, SKINS, step, STYLES, Weights, whiskersOf } from '../../../core/player-casting';
import { resolvePlayerLook } from '../../../core/player-appearance';
import { createPlayerStyle } from '../../../core/player-style';
import type { BodyFrame, PlayerLook, PlayerVisualIdentity } from '../../../models/visual.model';
import type { Bend } from './head-fit';
import { LOOKS } from './looks';
import type { Build, ComicMan, Mouth, StanceId } from './men';

// ---------------------------------------------------------------- body
type Shape = Omit<Build, 'hand' | 'leg'> & { leg: number };
/** How far a body may go: the widest and narrowest values that were built, photographed in motion and measured. Beyond them cloth tears or arms go into the trunk. */
export const BODY_LIMITS: Record<keyof Shape | 'neck' | 'nape' | 'head', readonly [low: number, high: number]> = {
  shoulder: [0.88, 1.17], depth: [0.80, 1.16], chest: [-0.12, 0.16], belly: [-0.10, 0.46], waist: [-0.22, 0.30], hip: [-0.14, 0.20],
  arm: [-0.34, 0.44], fore: [-0.22, 0.34], thigh: [-0.30, 0.30], calf: [-0.22, 0.22], leg: [0.95, 1.05], neck: [-0.020, 0.030], nape: [0.86, 1.10], head: [0.98, 1.08],
};
type Body = Shape & { neck: number; nape: number; head: number };
/** The four frames a save knows. Shoulder, depth, leg, nape and head are factors, the rest shares on top of the plain man, neck in metres. */
export const FRAMES: Record<BodyFrame, Body> = {
  lean:     { shoulder: 0.94, depth: 0.87, chest: -0.06, belly: -0.08, waist: -0.15, hip: -0.10, arm: -0.20, fore: -0.10, thigh: -0.18, calf: -0.10, leg: 1.018, neck: 0.012, nape: 0.97, head: 1.02 },
  balanced: { shoulder: 1.02, depth: 0.97, chest: 0.02, belly: -0.03, waist: -0.07, hip: -0.05, arm: 0.06, fore: 0.06, thigh: 0.00, calf: 0.02, leg: 1.000, neck: 0.004, nape: 1.00, head: 1.03 },
  powerful: { shoulder: 1.11, depth: 1.05, chest: 0.12, belly: -0.03, waist: -0.02, hip: 0.02, arm: 0.32, fore: 0.25, thigh: 0.17, calf: 0.12, leg: 0.998, neck: -0.010, nape: 1.04, head: 1.03 },
  compact:  { shoulder: 1.01, depth: 1.08, chest: 0.06, belly: 0.14, waist: 0.14, hip: 0.11, arm: 0.20, fore: 0.17, thigh: 0.22, calf: 0.16, leg: 0.982, neck: -0.010, nape: 1.03, head: 1.06 },
};
/** The far ends of the table: a beanpole, a wedge, a wardrobe and a barrel. Chance pulls everybody some way from his frame to one of them. */
const CORNERS: Record<'pole' | 'wedge' | 'block' | 'barrel', Body> = {
  pole:   { shoulder: 0.88, depth: 0.80, chest: -0.12, belly: -0.10, waist: -0.20, hip: -0.14, arm: -0.34, fore: -0.22, thigh: -0.30, calf: -0.22, leg: 1.045, neck: 0.030, nape: 0.92, head: 0.98 },
  wedge:  { shoulder: 1.17, depth: 0.96, chest: 0.16, belly: -0.10, waist: -0.22, hip: -0.14, arm: 0.28, fore: 0.14, thigh: 0.02, calf: 0.08, leg: 1.030, neck: 0.006, nape: 1.00, head: 1.01 },
  block:  { shoulder: 1.15, depth: 1.14, chest: 0.13, belly: 0.05, waist: 0.24, hip: 0.16, arm: 0.44, fore: 0.34, thigh: 0.28, calf: 0.22, leg: 0.975, neck: -0.020, nape: 1.08, head: 1.03 },
  barrel: { shoulder: 0.98, depth: 1.15, chest: 0.05, belly: 0.44, waist: 0.28, hip: 0.18, arm: 0.20, fore: 0.18, thigh: 0.28, calf: 0.18, leg: 0.955, neck: -0.006, nape: 1.05, head: 1.08 },
};
const PULL: Record<BodyFrame, Weights<keyof typeof CORNERS>> = { lean: [['pole', 3], ['wedge', 1]], balanced: [['wedge', 3], ['pole', 2], ['barrel', 1.2], ['block', 1.5]], powerful: [['block', 3], ['wedge', 3]], compact: [['barrel', 3], ['block', 2]] };
/** What the years add to a frame; between the rows the values run evenly. */
export const AGES: readonly (readonly [age: number, add: Partial<Body>])[] = [
  [16, { shoulder: -0.080, depth: -0.100, chest: -0.07, belly: -0.05, waist: -0.08, hip: -0.06, arm: -0.24, fore: -0.16, thigh: -0.16, calf: -0.12, leg: 0.012, neck: 0.012, nape: -0.085, head: 0.022 }],
  [19, { shoulder: -0.045, depth: -0.060, chest: -0.04, belly: -0.03, waist: -0.05, hip: -0.04, arm: -0.14, fore: -0.09, thigh: -0.09, calf: -0.07, leg: 0.007, neck: 0.007, nape: -0.050, head: 0.010 }],
  [24, {}],
  [30, { depth: 0.015, chest: 0.01, belly: 0.02, waist: 0.02, arm: 0.03, fore: 0.03, neck: -0.002, nape: 0.015 }],
  [35, { depth: 0.045, chest: 0.01, belly: 0.10, waist: 0.08, hip: 0.03, arm: 0.03, fore: 0.05, neck: -0.005, nape: 0.040 }],
  [40, { depth: 0.070, chest: 0.00, belly: 0.19, waist: 0.15, hip: 0.06, arm: -0.02, fore: 0.05, calf: 0.02, neck: -0.008, nape: 0.060 }],
];

/** Frame, years and what he can do: strength gives chest and arms, pace gives long light limbs. Small steps, so a player who trains does not jump. */
export function bodyOf(frame: BodyFrame, seed: number, facts: PlayerFacts): Body {
  const { age = 26, physical = 60, pace = 60, group } = facts, corner = CORNERS[pick(chance(seed, 'corner'), PULL[frame])], far = (frame === 'balanced' ? 0.55 : 0.90) * chance(seed, 'pull'), years = clamp(age, 16, 40);
  const base = Object.fromEntries((Object.keys(corner) as (keyof Body)[]).map((key) => [key, lerp(FRAMES[frame][key], corner[key], far)])) as unknown as Body;
  let i = 0; while (i < AGES.length - 2 && years > AGES[i + 1][0]) i++;
  const t = (years - AGES[i][0]) / (AGES[i + 1][0] - AGES[i][0]), strong = clamp((physical - 60) / 35, -1, 1), fast = clamp((pace - 62) / 33, -1, 1), keeper = group === 'GK' ? 1 : 0;
  const own: Partial<Body> = {
    shoulder: 0.030 * strong + 0.015 * keeper, depth: 0.025 * strong - 0.025 * fast, chest: 0.035 * strong, belly: -0.05 * fast - 0.02 * strong, waist: -0.04 * fast,
    arm: 0.10 * strong - 0.05 * fast, fore: 0.07 * strong, thigh: 0.05 * strong + 0.03 * fast, calf: 0.03 * strong,
  };
  const spread: Partial<Body> = { shoulder: 0.018, depth: 0.025, chest: 0.02, belly: 0.05, waist: 0.04, hip: 0.03, arm: 0.06, fore: 0.05, thigh: 0.05, calf: 0.06, leg: 0.010, neck: 0.006, nape: 0.02, head: 0.012 };
  return Object.fromEntries((Object.keys(base) as (keyof Body)[]).map((key) => {
    const value = base[key] + lerp(AGES[i][1][key] ?? 0, AGES[i + 1][1][key] ?? 0, t) + (own[key] ?? 0) + (spread[key] ?? 0) * (chance(seed, `body-${key}`) * 2 - 1);
    return [key, clamp(value, ...BODY_LIMITS[key])];
  })) as unknown as Body;
}

const BROWS = ['#141116', '#201412', '#33201a', '#4a2d1c', '#623a1e', '#7d5527', '#8d713f', '#52201c'] as const;
/** The same eight eye colours as EYE_COLORS, bright enough to be seen in the white of these eyes. */
const IRISES = ['#6a4426', '#54341f', '#7d5230', '#43291a', '#73894a', '#4a86ae', '#8a7847', '#5f8d8a'] as const;

/** What a mood makes of mouth, brows and lids. The head keeps a third of its own, so five moods on thirteen heads are not five masks. */
const RESTS: Record<MoodId, { mouth: Pick<Mouth, 'curve' | 'grin' | 'lean'> & { smirk: number }; brow: number; inner: number; cock: number; lid: number }> = {
  grin:   { mouth: { curve: 0.0120, smirk: 0.0006, grin: 0.0120 }, brow: 0.0022, inner: 0.0006, cock: 0.0006, lid: -0.02 },
  cheeky: { mouth: { curve: 0.0070, smirk: 0.0092, grin: 0.0055, lean: 0.55 }, brow: 0.0004, inner: -0.0008, cock: 0.0074, lid: -0.06 },
  // Chin up, lids half down, the lips shut and only one corner that admits how good it was.
  proud:  { mouth: { curve: 0.0004, smirk: 0.0052 }, brow: -0.0004, inner: -0.0026, cock: 0.0058, lid: -0.24 },
  grumpy: { mouth: { curve: -0.0078, smirk: 0.0014 }, brow: -0.0020, inner: -0.0046, cock: 0.0020, lid: -0.07 },
  // Brows like two little roofs: he is somewhere else, and it is nice there.
  dreamy: { mouth: { curve: 0.0092, smirk: -0.0006 }, brow: 0.0062, inner: 0.0058, cock: 0, lid: -0.10 },
};
/** How he carries his head when nobody looks: nod (chin down), turn and tilt. Turn and tilt go to the side that is his. */
const CARRIES: Record<MoodId, readonly [nod: number, turn: number, tilt: number]> = { grin: [-0.03, 0.03, 0.07], cheeky: [0.03, 0.11, 0.13], proud: [-0.11, 0.07, -0.02], grumpy: [0.09, 0.02, 0.02], dreamy: [-0.06, 0.13, 0.11] };
/** How he stands, from his mood and his nature. The ten postures are in stance.ts. */
const STANDS: Record<MoodId, Weights<StanceId>> = {
  grin: [['hands-on-hips', 3], ['open', 3], ['thumbs', 2], ['one-hip', 2], ['stride', 3], ['crossed-legs', 1.5]], cheeky: [['one-hip', 3], ['thumbs', 2.5], ['leg-out', 2], ['chin', 1.2], ['crossed-legs', 4]], proud: [['arms-crossed', 3], ['hands-on-hips', 2], ['fist', 2.5], ['one-hip', 1], ['stride', 2.5]],
  grumpy: [['arms-crossed', 3.5], ['fist', 3], ['hands-on-hips', 2], ['stride', 1.5]], dreamy: [['chin', 2.5], ['leg-out', 3], ['thumbs', 2.5], ['open', 1], ['crossed-legs', 3]],
};
/** Arms that are too thick, a round belly or cloth on the forearms: crossed they would go through each other. */
export const mayCross = (body: { arm: number; fore: number; belly: number }, covered: boolean): boolean => !covered && body.arm <= 0.20 && body.fore <= 0.20 && body.belly <= 0.20;
/** All postures that suit him, the one he likes best first. */
function standsOf(seed: number, mood: MoodId, crossing: boolean): StanceId[] {
  const key = (id: StanceId, weight: number) => -Math.log(1e-6 + chance(seed, `stance-${id}`)) / weight;
  return STANDS[mood].filter(([id]) => crossing || id !== 'arms-crossed').map(([id, weight]) => [id, key(id, weight)] as const).sort((a, b) => a[1] - b[1]).map(([id]) => id);
}
/** At most so many of one posture in one picture. */
const MOST_STANDS: Partial<Record<StanceId, number>> = { chin: 2, 'arms-crossed': 2 };
/**
 * Puts a team in rows for a picture: nobody stands beside a man with his own head or his own posture. The order changes as little as
 * it can. `order` holds the places in `men`, `stances` the posture of each place in the row.
 */
export function lineUp(men: readonly Pick<ComicMan, 'face' | 'stances'>[], perRow: number): { order: number[]; stances: StanceId[] } {
  const order = men.map((_, i) => i), stances: StanceId[] = [], all: StanceId[] = ['one-hip', 'leg-out', 'stride', 'hands-on-hips', 'thumbs', 'fist', 'open', 'crossed-legs'];
  const clash = (at: number) => at % perRow > 0 && at < order.length && men[order[at]].face === men[order[at - 1]].face;
  const sum = () => order.reduce((n, _, at) => n + +clash(at), 0);
  for (let round = 0; round < 4 && sum(); round++) for (let at = 1; at < order.length; at++) for (let far = 1; clash(at) && far < order.length; far++) for (const other of [at + far, at - far]) {
    if (other < 0 || other >= order.length || !clash(at)) continue;
    const before = sum(); [order[at], order[other]] = [order[other], order[at]];
    if (sum() >= before) [order[at], order[other]] = [order[other], order[at]];
  }
  order.forEach((who, at) => {
    const free = (id: StanceId) => (at % perRow === 0 || stances[at - 1] !== id) && stances.filter((one) => one === id).length < (MOST_STANDS[id] ?? Math.max(3, Math.ceil(men.length / 6)));
    const wish = men[who].stances ?? []; stances.push(wish.find(free) ?? all.find(free) ?? 'one-hip');
  });
  return { order, stances };
}
/** Eight eye colours of today by skin: light ones in a dark face are a rare surprise. Order of IRISES. */
const irisWeights = (skin: number): Weights<number> => skin < 2 ? [[0, 2], [1, 1], [2, 2], [3, 0.6], [4, 2], [5, 3], [6, 2], [7, 2.4]] : skin < 4 ? [[0, 4], [1, 3], [2, 4], [3, 2], [4, 1], [5, 0.7], [6, 1.6], [7, 0.5]] : [[0, 5], [1, 5], [2, 4], [3, 5], [4, 0.16], [5, 0.12], [6, 0.7], [7, 0.12]];

/** How high these styles may stand against the way they were modelled. The full wave is Kofi's and the full fire Finley's: everybody else has less of it. */
const TALL: Record<string, readonly [number, number]> = { undercut: [0.66, 0.90], spikes: [0.70, 0.92], 'flat-top': [0.66, 1.06], quiff: [0.78, 1.10], mohawk: [0.80, 1.05], crop: [0.98, 1.04], band: [0.98, 1.04], cornrows: [1, 1] };
/** The man behind a stored player. `override` is the look somebody made by hand; it always wins. */
export function castPlayer(identity: PlayerVisualIdentity, facts: PlayerFacts = {}, override?: PlayerLook, equipmentLook?: string): ComicMan {
  const look = resolvePlayerLook(identity, override, equipmentLook), seed = identity.seed, { age = 26 } = facts, style = createPlayerStyle(identity);
  // Head and hair are read where they are stored: resolvePlayerLook of today knows only eight heads and no mane.
  const shape = override ? override.face.shape : identity.headShape, face = headOf(shape, seed, !!override), own = LOOKS[face], body = bodyOf(look.body.frame, seed, facts), mood = restingMood(shape, seed), rest = RESTS[mood];
  // 1 at sixteen, gone at twenty-five; begins at twenty-seven, full at forty.
  const young = 1 - step(age, 15, 25), old = step(age, 26, 41), sway = (trait: string) => chance(seed, trait) * 2 - 1, { nose, eyes: eye, brows: brow } = look.face;
  // The boy grows up: who was dealt his head at seventeen has a man's jaw at thirty.
  const grown = face === 'boy' || face === 'newcomer' ? step(age, 22, 30) : 0, wide = face === 'newcomer' || face === 'horse' ? 0.25 : 1;
  const bend: Bend = {
    long: 0.60 * sway('long') + 0.45 * grown, jaw: 0.60 * sway('jaw') + 0.60 * grown, cheek: 0.55 * sway('cheek') - 0.45 * grown, nose: [-0.45, 0, 0.35, 0.60][nose] + 0.30 * sway('nose') + 0.25 * grown, tip: [-0.40, 0, 0.10, 0.45][nose] + 0.35 * sway('tip'),
    ears: 0.65 * sway('ears') * wide, crown: 0.70 * sway('crown'), lean: sway('lean'), age: old - young,
  };
  for (const key of Object.keys(bend) as (keyof Bend)[]) bend[key] = clamp(bend[key], -1, 1);
  const open = [-0.05, 0.06, 0, -0.11][eye] + rest.lid + 0.20 * young - 0.13 * old + 0.03 * sway('lid'), fat = [0.84, 0.97, 1.09, 1.22][brow] * (1 - 0.34 * young + 0.18 * old) * (1 + 0.06 * sway('brow')), lift = rest.brow + 0.0012 * sway('lift') + 0.0010 * young - 0.0012 * old;
  const [inner, peak, outer] = own.brows.line, hair = HAIRS[look.hair.color], cap = look.gear.headwear, mix = (from: number, to: number) => lerp(from, to, mood === 'proud' || mood === 'dreamy' ? 0.84 : 0.68), side = sway('side') < 0 ? -1 : 1;
  const greying = age >= 31 && chance(seed, 'grey') < 0.78 ? clamp((age - 30.5 - 2.5 * chance(seed, 'grey-when')) / 13, 0, 1) : 0, styleId = override ? override.hair.style : identity.hairStyle;
  const worn = headwear(look, !!override, styleId), name = styleId === 0 ? null : STYLES[styleId] ?? null, calm = calmStyle(style, look, !!override), stances = standsOf(seed, mood, mayCross(body, look.gear.longSleeves || facts.group === 'GK' || calm.baseLayer !== 'none' || calm.gloves));
  // Who bleaches his hair on a dark head leaves brows and beard as they grew.
  const dyed = look.face.skin > 3 && look.hair.color > 3, drawn = name && (AS_MEN[name] ?? name), [low, high] = TALL[drawn ?? ''] ?? [0.94, 1.08], [nod, turn, tilt] = CARRIES[mood], share = 0.7 + 0.6 * chance(seed, 'carry');
  // Two kinds of eyes for the round head, or all round men would be brothers.
  const almond = face === 'moon' && chance(seed, 'almond') < 0.5;
  return {
    id: `cast-${seed}`, face, name: '', age, role: '', shape: 'Block', big: '', small: '', story: '', stance: stances[0], stances, carry: [nod * share, turn * share * side, tilt * share * side],
    heightCm: look.body.heightCm, head: body.head, neck: body.neck, nape: body.nape, skin: SKINS[look.face.skin], hair, brow: BROWS[dyed ? 1 : look.hair.color], beard: dyed ? '#241712' : undefined, style: name, flip: chance(seed, 'flip') < 0.5 || undefined, tall: lerp(low, high, chance(seed, 'tall')),
    bend, lines: old > 0.03 ? old : undefined, grey: greying || undefined,
    worn: cap === 'none' && worn === 'none' ? undefined : { head: cap === 'none' ? undefined : cap, face: worn === 'none' ? undefined : worn },
    eyes: { ...own.eyes, iris: IRISES[pick(chance(seed, 'iris'), irisWeights(look.face.skin))], wide: own.eyes.wide * (1 + 0.11 * young - 0.04 * old), top: Math.max(0.0046, own.eyes.top * (1 + open) * (almond ? 0.80 : 1)), low: own.eyes.low * (1 + open * 0.4) * (almond ? 0.84 : 1), slant: own.eyes.slant + (eye === 2 ? 0.0014 : 0) + (almond ? 0.0024 : 0) + 0.0008 * sway('slant') - 0.0010 * old, size: (own.eyes.size ?? 1) * (1 + 0.08 * young - 0.04 * old) },
    brows: { ...own.brows, line: [[inner[0], inner[1] + lift + rest.inner], [peak[0], peak[1] + lift], [outer[0], outer[1] + lift * 0.6 - 0.0012 * old]], thick: [own.brows.thick[0] * fat, own.brows.thick[1] * fat, own.brows.thick[2] * fat], cock: side * mix(own.brows.cock ?? 0, rest.cock) + 0.0010 * sway('cock') },
    mouth: { ...own.mouth, curve: mix(own.mouth.curve, rest.mouth.curve) + 0.0008 * sway('curve'), smirk: side * mix(Math.abs(own.mouth.smirk ?? 0) * 0.6, rest.mouth.smirk), grin: rest.mouth.grin && mix(own.mouth.grin ?? rest.mouth.grin, rest.mouth.grin) * (1 + 0.15 * sway('grin')), lean: rest.mouth.lean, upper: own.mouth.upper * (1 + 0.18 * sway('upper')), lower: own.mouth.lower * (1 + 0.18 * sway('lower')) },
    whiskers: whiskersOf(look.hair.beard, seed, face, age), moods: own.moods, build: body, number: 0, accent: style.accent, tattoo: style.tattoo,
    gear: { shirt: look.gear.shirt, socks: look.gear.socks, boot: look.gear.boot, bootColor: look.gear.bootColor, longSleeves: look.gear.longSleeves, earring: calm.earring, tape: look.gear.tape === 'none' ? undefined : look.gear.tape },
  };
}
