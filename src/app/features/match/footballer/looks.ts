import type { Expression, Mood } from './face-features';
import type { FaceId } from '../../../core/player-casting';
import { Brow, Build, ComicMan, Eyes, MEN, Mouth } from './men';

/** What belongs to a head when nothing else is said: eyes, brows and mouth that were drawn for it. */
export interface Look { eyes: Eyes; brows: Brow; mouth: Mouth; moods?: Partial<Record<Expression, Partial<Mood>>> }
const own = (id: string): Look => { const { eyes, brows, mouth, moods } = MEN.find((man) => man.id === id)!; return { eyes, brows, mouth, moods }; };

export const LOOKS: Record<FaceId, Look> = {
  captain: own('captain'), joker: own('joker'), keeper: own('keeper'), veteran: own('veteran'), newcomer: own('newcomer'), striker: own('striker'),
  // Seventeen and sure that somebody will notice any minute that he does not belong here.
  boy: {
    eyes: { iris: '#4d86a8', wide: 0.0226, top: 0.0120, low: 0.0126, slant: -0.0006, tilt: -0.0010, lid: 0.0028, lash: 0.0028, pupil: 1, size: 1.06, light: [0.30, 0.42, 0.30] },
    brows: { line: [[-0.0150, 0.0290], [0.0040, 0.0320], [0.0235, 0.0258]], thick: [0.0050, 0.0058, 0.0046], out: 0.0032, cock: 0.0026 },
    mouth: { curve: 0.0064, smirk: 0.0028, upper: 0.0022, lower: 0.0034, line: 0.0026 },
    moods: { joy: { browIn: 0.0080, browOut: 0.0070, top: 1.10, low: 0.60, arch: 0.0020, open: 0.0270, wide: 1.30, drop: 0.0170, cheek: 1.2, corner: 0.0080 } },
  },
  // Good-natured to the tip of it, and that is saying something.
  nose: {
    eyes: { iris: '#6d5a2c', wide: 0.0196, top: 0.0086, low: 0.0096, slant: -0.0016, tilt: -0.0016, lid: 0.0036, lash: 0.0030, size: 0.98, light: [0.28, 0.36, 0.24] },
    brows: { line: [[-0.0150, 0.0262], [0.0040, 0.0290], [0.0250, 0.0206]], thick: [0.0064, 0.0078, 0.0060], out: 0.0040, cock: 0.0030 },
    mouth: { curve: 0.0094, smirk: -0.0030, upper: 0.0022, lower: 0.0040, line: 0.0030 },
  },
  // Sees everything, forgives little of it.
  hawk: {
    eyes: { iris: '#7d8a3a', wide: 0.0188, top: 0.0056, low: 0.0080, slant: 0.0026, tilt: 0.0016, lid: 0.0038, lash: 0.0032, size: 0.92, light: [0.32, 0.30, 0.20] },
    brows: { line: [[-0.0195, 0.0150], [0.0060, 0.0222], [0.0285, 0.0212]], thick: [0.0060, 0.0072, 0.0050], out: 0.0040, cock: 0.0054 },
    mouth: { curve: -0.0026, smirk: 0.0052, upper: 0.0018, lower: 0.0034, line: 0.0030 },
    moods: { joy: { browIn: 0.0040, browOut: 0.0060, top: 0.90, low: 0.45, open: 0.0160, teeth: 'row', wide: 1.34, corner: 0.0100, cheek: 1, drop: 0.0070 } },
  },
  // Goes through the door and apologises to the frame.
  bull: {
    eyes: { iris: '#4f3a22', wide: 0.0172, top: 0.0068, low: 0.0084, slant: -0.0008, tilt: 0.0006, lid: 0.0040, lash: 0.0030, size: 0.94, light: [0.30, 0.32, 0.22] },
    brows: { line: [[-0.0205, 0.0160], [0.0030, 0.0200], [0.0245, 0.0162]], thick: [0.0080, 0.0088, 0.0064], out: 0.0044, cock: 0.0030 },
    mouth: { curve: 0.0052, smirk: -0.0050, upper: 0.0022, lower: 0.0046, line: 0.0034 },
  },
  // Has just eaten, or is about to.
  moon: {
    eyes: { iris: '#4a2d18', wide: 0.0214, top: 0.0096, low: 0.0094, slant: 0.0010, tilt: 0.0004, lid: 0.0034, lash: 0.0032, size: 1.02, light: [0.34, 0.36, 0.25] },
    brows: { line: [[-0.0140, 0.0290], [0.0040, 0.0338], [0.0245, 0.0280]], thick: [0.0058, 0.0074, 0.0056], out: 0.0036, cock: 0.0022 },
    mouth: { curve: 0.0098, smirk: 0.0012, upper: 0.0030, lower: 0.0040, line: 0.0028 },
  },
  // Long in everything, also in what he tells.
  horse: {
    eyes: { iris: '#5b7c8c', wide: 0.0190, top: 0.0070, low: 0.0094, slant: -0.0018, tilt: -0.0014, lid: 0.0042, lash: 0.0030, size: 0.96, light: [0.28, 0.34, 0.22] },
    brows: { line: [[-0.0165, 0.0262], [0.0040, 0.0300], [0.0255, 0.0210]], thick: [0.0062, 0.0074, 0.0054], out: 0.0038, cock: 0.0036 },
    mouth: { curve: 0.0068, smirk: 0.0046, grin: 0.0070, upper: 0.0020, lower: 0.0038, line: 0.0028 },
    moods: { joy: { browIn: 0.0080, browOut: 0.0040, top: 0.95, low: 0.40, open: 0.0260, teeth: 'upper', wide: 1.26, drop: 0.0160, corner: 0.0070, cheek: 1 } },
  },
  // Knows which side is the better one and turns it to you.
  model: {
    eyes: { iris: '#5f8a62', wide: 0.0212, top: 0.0084, low: 0.0096, slant: 0.0026, tilt: 0.0010, lid: 0.0034, lash: 0.0036, size: 0.98, light: [0.36, 0.38, 0.24] },
    brows: { line: [[-0.0185, 0.0196], [0.0050, 0.0228], [0.0280, 0.0214]], thick: [0.0074, 0.0086, 0.0064], out: 0.0038, cock: 0.0044 },
    mouth: { curve: 0.0048, smirk: 0.0052, upper: 0.0036, lower: 0.0052, line: 0.0026 },
  },
};

export const PLAIN_BUILD: Build = { shoulder: 1, depth: 1, chest: 0, belly: 0, waist: -0.04, hip: -0.04, arm: 0, fore: 0, thigh: 0, calf: 0 };
/** A man for the sheets: one head, everything else as it is said. */
export function sample(face: FaceId, more: Partial<ComicMan> = {}): ComicMan {
  const { skin = '#d9a27c', hair = '#3d2a1f' } = more;
  return {
    id: face, face, name: 'X Muster', age: 25, role: '', shape: 'Block', big: '', small: '', story: '', heightCm: 182, head: 1.03, skin, hair, brow: more.brow ?? hair, style: null,
    ...LOOKS[face], build: PLAIN_BUILD, number: 8, accent: '#ffd23f', gear: { shirt: 'loose', socks: 'high', boot: 'classic', bootColor: '#15191f' }, ...more,
  };
}
