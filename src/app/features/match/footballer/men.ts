/** The six men of the pilot. Face sculpts are in tools/blender/figure_faces.json (Blender reads the same file); here is what the game adds to them. */
import type { Expression, Mood } from './face-features';
import type { FaceId, Whiskers } from '../../../core/player-casting';
import type { Bend } from './head-fit';

export type Curve3 = readonly [inner: readonly [number, number], peak: readonly [number, number], outer: readonly [number, number]];

export interface Brow {
  /** Three points from the nose outwards, in metres of the unscaled head, seen from the middle of the eye. */
  line: Curve3;
  /** Half thickness at the three points and how far it stands out. */
  thick: readonly [number, number, number];
  out: number;
  /** Lifts only the left brow. */
  cock?: number;
}
/** Opening of the lids above and below the middle of the ball; `slant` lifts the outer corner, `tilt` the outer half of the upper lid alone; `lid` is its thickness, `ink` the share of brow colour in its dark edge. */
export interface Eyes { iris: string; wide: number; top: number; low: number; slant: number; tilt?: number; lid: number; lash: number; pupil?: number; ink?: number; /** Size of the iris; place and size of the light in it, in parts of the iris. */ size?: number; light?: readonly [x: number, y: number, size: number] }
/** `grin`: how far the lips are apart when he is calm; then his teeth show. */
export interface Mouth { curve: number; smirk?: number; upper: number; lower: number; grin?: number; lean?: number; line: number }
/** What he wears on his head besides hair; the padded cap hides the hair. */
export interface Worn { head?: 'headband' | 'protective-cap'; face?: 'goggles' | 'nose-strip' | 'eye-black' }
export interface Build {
  /** Across: shoulders (moves the arm joint with them), the whole trunk in depth. */
  shoulder: number; depth: number;
  chest: number; belly: number; waist: number; hip: number; arm: number; fore: number; thigh: number; calf: number;
  hand?: number;
  /** Length of his legs against the plain man; the trunk makes up for it, so his height stays. */
  leg?: number;
}
/** Postures for everybody who is not one of the six. */
export type StanceId = 'hands-on-hips' | 'arms-crossed' | 'one-hip' | 'thumbs' | 'chin' | 'leg-out' | 'fist' | 'open' | 'stride' | 'crossed-legs';
export interface ComicMan {
  id: string;
  /** Name of his head in figure_faces.json. */
  face: FaceId;
  name: string; age: number; role: string; shape: 'Kreis' | 'Block' | 'Keil'; big: string; small: string; story: string;
  heightCm: number; head: number;
  /** Metres his neck is longer than that of the plain man. */
  neck?: number;
  /** Thickness of his neck against the one that was carved for his head. */
  nape?: number;
  /** How he stands when nobody asks anything of him (see stance.ts). */
  stance?: StanceId;
  /** Every posture that suits him, the favourite first; `lineUp` in casting.ts chooses from them. */
  stances?: readonly StanceId[];
  /** How he carries his head: nod, turn, tilt in radians. */
  carry?: readonly [nod: number, turn: number, tilt: number];
  skin: string; hair: string; brow: string; style: string | null; fade?: number;
  /** His hair combed to the other side, how high it stands (1 as modelled), and the one strand that obeys nobody (Finley's alone). */
  flip?: boolean; tall?: number; hook?: boolean;
  /** Small differences to the head as it was carved. */
  bend?: Bend;
  /** How far the years have written into his face, 0 to 1; how grey he is at the temples, 0 to 1. */
  lines?: number; grey?: number;
  worn?: Worn;
  /** Colour of the clipped sides where the top is bleached. */
  sides?: string;
  /** Colour of the beard where it is not that of the hair. */
  beard?: string;
  eyes: Eyes; brows: Brow; mouth: Mouth; whiskers?: Whiskers; freckles?: boolean; teeth?: 'gap'; moods?: Partial<Record<Expression, Partial<Mood>>>;
  build: Build; number: number; accent: string; tattoo?: 'none' | 'compass' | 'branch' | 'peaks' | 'feather' | 'band';
  gear: { shirt: 'tucked' | 'loose'; socks: 'high' | 'low' | 'over-knee'; boot: 'classic' | 'stripes' | 'two-tone' | 'neon-sole' | 'collar'; bootColor: string; longSleeves?: boolean; headband?: boolean; keeper?: boolean; captain?: boolean; earring?: boolean; tape?: 'left' | 'right' | 'both' };
}

export const MEN: ComicMan[] = [
  {
    id: 'captain', face: 'captain', name: 'Dragan Bruck', age: 32, role: 'Innenverteidiger, Kapitän', shape: 'Block', big: 'Kiefer', small: 'Augen',
    story: 'Hat sich dreimal die Nase gebrochen und behauptet bis heute, der Pfosten habe angefangen.',
    heightCm: 187, head: 1.03, neck: -0.020, skin: '#cf9a74', hair: '#4b382d', brow: '#1f1714', style: 'flat-top', fade: 0.80,
    eyes: { iris: '#6a4a26', wide: 0.0180, top: 0.0058, low: 0.0088, slant: 0, tilt: 0.0016, lid: 0.0038, lash: 0.0030, size: 0.94, light: [0.30, 0.34, 0.20] },
    brows: { line: [[-0.0220, 0.0140], [0.0030, 0.0198], [0.0260, 0.0165]], thick: [0.0082, 0.0094, 0.0070], out: 0.0044, cock: 0.0062 },
    mouth: { curve: -0.0040, smirk: 0.0062, upper: 0.0024, lower: 0.0044, line: 0.0036 }, whiskers: { stubble: 0.34 },
    moods: {
      // Teeth together, brows on the lids: a door that holds.
      effort: { browIn: -0.0080, browOut: 0.0010, squeeze: 0.0040, top: 0.55, low: 0.62, teeth: 'both', open: 0.0165, wide: 1.20, corner: -0.0030, cheek: 0.9, drop: 0.0060 },
      // When he laughs at last, he laughs like a drain: square, loud, brows up at his own surprise.
      joy: { browIn: 0.0090, browOut: 0.0050, cock: 0, shut: 1, corner: 0.0090, smirk: -0.0020, wide: 1.44, open: 0.0300, teeth: 'upper', tongue: true, drop: 0.0170, cheek: 1.0 },
      // He does not want to, but one corner gives way.
      sly: { browIn: -0.0010, browOut: 0.0010, cock: 0.0075, top: 0.85, low: 0.72, wink: 0, corner: 0.0060, smirk: 0.0065, wide: 1.10, cheek: 0.8 },
    },
    build: { shoulder: 1.15, depth: 1.14, chest: 0.12, belly: 0.04, waist: 0.27, hip: 0.17, arm: 0.44, fore: 0.34, thigh: 0.28, calf: 0.22 }, number: 4, accent: '#ffd23f',
    gear: { shirt: 'tucked', socks: 'high', boot: 'classic', bootColor: '#15191f', captain: true },
  },
  {
    id: 'joker', face: 'joker', name: 'Beto Lume', age: 27, role: 'Spielmacher, Spaßvogel', shape: 'Kreis', big: 'Grinsen und Backen', small: 'Nase',
    story: 'Tunnelt im Training den eigenen Trainer und bringt ihm am nächsten Tag Kuchen mit.',
    heightCm: 170, head: 1.08, neck: -0.006, skin: '#96623f', hair: '#1c1416', brow: '#1a1114', style: 'curls',
    eyes: { iris: '#5a3218', wide: 0.0222, top: 0.0114, low: 0.0114, slant: 0.0008, tilt: 0.0004, lid: 0.0032, lash: 0.0030, size: 1.04, light: [0.34, 0.40, 0.28] },
    brows: { line: [[-0.0160, 0.0250], [0.0030, 0.0312], [0.0245, 0.0245]], thick: [0.0058, 0.0072, 0.0056], out: 0.0036, cock: 0.0044 },
    mouth: { curve: 0.0125, smirk: 0.0015, upper: 0.0026, lower: 0.0038, grin: 0.0125, line: 0.0024 },
    moods: {
      // Concentration: one eye closes and the tongue looks out.
      effort: { browIn: -0.0060, browOut: 0.0020, cock: 0.0060, top: 0.90, low: 0.80, wink: 1, open: 0, teeth: 'none', tongue: true, wide: 0.80, corner: -0.0095, smirk: 0.0030, cheek: 0.7, drop: 0 },
      // Laughs until his eyes are gone.
      joy: { browIn: 0.0070, browOut: 0.0040, shut: 1, corner: 0.0085, wide: 1.36, open: 0.0350, drop: 0.0200, cheek: 1.25 },
    },
    build: { shoulder: 0.98, depth: 1.16, chest: 0.05, belly: 0.46, waist: 0.30, hip: 0.20, arm: 0.24, fore: 0.18, thigh: 0.30, calf: 0.20 }, number: 10, accent: '#1fd0b4',
    gear: { shirt: 'loose', socks: 'low', boot: 'two-tone', bootColor: '#f3c11b' },
  },
  {
    id: 'keeper', face: 'keeper', name: 'Aksel Thorne', age: 34, role: 'Torwart', shape: 'Block', big: 'Bart', small: 'Mund',
    story: 'Spricht elf Wörter pro Spiel, neun davon sind „Meiner“.',
    heightCm: 197, head: 1.0, skin: '#e6ae8a', hair: '#9a5424', brow: '#6f3817', style: 'bun',
    eyes: { iris: '#3f86a6', wide: 0.0188, top: 0.0048, low: 0.0086, slant: -0.0012, tilt: -0.0008, lid: 0.0046, lash: 0.0034, size: 0.98, light: [-0.30, 0.20, 0.21] },
    brows: { line: [[-0.0200, 0.0196], [0.0030, 0.0232], [0.0275, 0.0170]], thick: [0.0076, 0.0088, 0.0070], out: 0.0046, cock: 0.0030 },
    mouth: { curve: 0.0060, smirk: 0.0030, upper: 0.0018, lower: 0.0036, line: 0.0024 },
    moods: {
      // Only the brows come down. More is not necessary.
      effort: { browIn: -0.0075, browOut: 0.0015, squeeze: 0.0035, top: 0.70, low: 0.55, open: 0.0120, teeth: 'both', wide: 1.05, corner: -0.0010, cheek: 0.6, drop: 0.0070, tache: 0.0045 },
      // The curtain goes up: moustache and cheeks rise and there is a whole row of teeth nobody knew of.
      joy: { browIn: 0.0060, browOut: 0.0045, shut: 1, corner: 0.0070, wide: 1.18, open: 0.0210, drop: 0.0170, cheek: 1.2, teeth: 'upper', tongue: true, tache: 0.0110 },
    },
    whiskers: { beard: 'beard-full', tache: 'tache-full' },
    build: { shoulder: 1.06, depth: 1.00, chest: 0.08, belly: -0.02, waist: -0.02, hip: -0.02, arm: 0.34, fore: 0.30, thigh: 0.04, calf: 0.06 }, number: 1, accent: '#22303a',
    gear: { shirt: 'loose', socks: 'high', boot: 'stripes', bootColor: '#e9e5da', keeper: true },
  },
  {
    id: 'veteran', face: 'veteran', name: 'Idris Malou', age: 38, role: 'Sechser, Routinier', shape: 'Keil', big: 'Brauen und Mähne', small: 'Wangen',
    story: 'Ist schon zweimal zurückgetreten und war beide Male wieder da, bevor der Kuchen angeschnitten wurde.',
    heightCm: 178, head: 1.07, neck: 0.006, skin: '#6f4a36', hair: '#a6abb0', brow: '#bfc4c8', beard: '#878d94', style: 'mane',
    eyes: { iris: '#5c3a1e', wide: 0.0190, top: 0.0066, low: 0.0094, slant: -0.0014, tilt: -0.0016, lid: 0.0040, lash: 0.0030, ink: 0, size: 0.96, light: [0.26, 0.30, 0.19] },
    brows: { line: [[-0.0215, 0.0150], [0.0050, 0.0228], [0.0340, 0.0180]], thick: [0.0092, 0.0118, 0.0098], out: 0.0085, cock: 0.0056 },
    mouth: { curve: 0.0070, smirk: 0.0030, upper: 0.0020, lower: 0.0040, line: 0.0030 }, whiskers: { beard: 'beard-short', tache: 'tache-short' },
    moods: {
      // Blows out the air like a man who has run this way before.
      effort: { browIn: 0.0040, browOut: -0.0040, top: 0.75, low: 0.70, open: 0.0130, teeth: 'none', tongue: false, smirk: -0.0030, corner: -0.0070, wide: 0.60, drop: 0.0060, cheek: 0.9 },
      joy: { browIn: 0.0065, browOut: 0.0005, top: 0.85, low: 0.25, arch: 0.0030, open: 0.0215, wide: 1.16, drop: 0.0140, cheek: 1.1, corner: 0.0060, tache: 0.0050 },
    },
    build: { shoulder: 0.97, depth: 0.90, chest: -0.04, belly: 0.02, waist: -0.10, hip: -0.08, arm: -0.14, fore: 0.08, thigh: -0.12, calf: 0.04 }, number: 6, accent: '#f6f1df', tattoo: 'branch',
    gear: { shirt: 'tucked', socks: 'high', boot: 'classic', bootColor: '#4a3526' },
  },
  {
    id: 'newcomer', face: 'newcomer', name: 'Finley Quirk', age: 18, role: 'Flügelstürmer, Neuling', shape: 'Keil', big: 'Ohren', small: 'Kinn',
    story: 'Läuft schneller, als er bremsen kann, und entschuldigt sich danach bei der Eckfahne.',
    heightCm: 184, head: 0.98, neck: 0.030, skin: '#efb592', hair: '#6a4426', brow: '#4d2f19', style: 'spikes', hook: true,
    eyes: { iris: '#6b8f4a', wide: 0.0216, top: 0.0118, low: 0.0132, slant: -0.0010, tilt: -0.0020, lid: 0.0028, lash: 0.0028, pupil: 0.90, size: 1.0, light: [0.30, 0.42, 0.30] },
    brows: { line: [[-0.0150, 0.0340], [0.0040, 0.0348], [0.0245, 0.0255]], thick: [0.0052, 0.0060, 0.0050], out: 0.0034, cock: 0.0042 },
    mouth: { curve: 0.0080, smirk: 0.0062, grin: 0.0058, lean: 0.55, upper: 0.0022, lower: 0.0036, line: 0.0026 },
    moods: {
      // Bites his lip and hopes.
      effort: { browIn: 0.0020, browOut: -0.0050, squeeze: 0.0050, top: 0.72, low: 0.70, open: 0.0085, teeth: 'bite', wide: 0.84, corner: -0.0085, smirk: -0.0030, drop: 0.0010, cheek: 0.4 },
      // Cannot believe it himself: everything flies open.
      joy: { browIn: 0.0070, browOut: 0.0110, top: 1.18, low: 0.95, open: 0.0330, wide: 1.32, drop: 0.0210, corner: 0.0070, smirk: -0.0030, cheek: 0.8 },
      // Has an idea and is surprised by it: both brows up, the grin only half sure of itself.
      sly: { browIn: 0.0030, browOut: 0.0020, cock: 0.0060, top: 0.92, low: 0.85, smirk: 0.0062, corner: 0.0035, cheek: 0.6, wide: 1.08 },
    },
    build: { shoulder: 0.88, depth: 0.80, chest: -0.12, belly: -0.10, waist: -0.18, hip: -0.14, arm: -0.34, fore: -0.22, thigh: -0.30, calf: -0.22, hand: 1 }, number: 17, accent: '#c8ff3e',
    gear: { shirt: 'loose', socks: 'low', boot: 'neon-sole', bootColor: '#35c2e8' },
  },
  {
    id: 'striker', face: 'striker', name: 'Kofi Valente', age: 25, role: 'Mittelstürmer, Star', shape: 'Keil', big: 'Haarkrone und Kinn', small: 'Ohren',
    story: 'Hat für Autogramme eine eigene Unterschrift und für Tore eine zweite.',
    heightCm: 185, head: 1.02, neck: 0.006, skin: '#4f3125', hair: '#e8a24a', brow: '#6b3f17', style: 'undercut', fade: 0.80, sides: '#1c110d',
    eyes: { iris: '#a86f2c', wide: 0.0210, top: 0.0072, low: 0.0094, slant: 0.0034, tilt: 0.0014, lid: 0.0036, lash: 0.0036, ink: 0, size: 0.97, light: [0.40, 0.34, 0.22] },
    brows: { line: [[-0.0190, 0.0170], [0.0070, 0.0240], [0.0290, 0.0215]], thick: [0.0062, 0.0074, 0.0064], out: 0.0036, cock: 0.0100 },
    mouth: { curve: 0.0062, smirk: 0.0098, upper: 0.0040, lower: 0.0056, line: 0.0030 },
    moods: {
      // Lips shut, chin out, a look that has already scored.
      effort: { browIn: -0.0085, browOut: 0.0030, squeeze: 0.0030, cock: -0.0095, top: 0.66, low: 0.62, open: 0, teeth: 'none', corner: -0.0100, smirk: -0.0056, wide: 0.92, cheek: 0.5, drop: 0 },
      // The smile from the poster: every tooth, one eye shut for the cameras.
      joy: { browIn: 0.0030, browOut: 0.0020, cock: 0.0020, top: 0.95, low: 0.60, arch: 0.0016, wink: 1, corner: 0.0095, smirk: -0.0030, open: 0.0175, teeth: 'row', tongue: false, wide: 1.38, drop: 0.0070, cheek: 1.0 },
    },
    build: { shoulder: 1.17, depth: 0.98, chest: 0.16, belly: -0.10, waist: -0.22, hip: -0.14, arm: 0.26, fore: 0.14, thigh: 0.04, calf: 0.08 }, number: 9, accent: '#101820',
    gear: { shirt: 'tucked', socks: 'over-knee', boot: 'stripes', bootColor: '#e0303f', earring: true },
  },
];
