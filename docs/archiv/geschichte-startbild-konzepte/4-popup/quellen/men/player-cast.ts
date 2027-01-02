/** Who stands where in the tunnel and what he does there. Stances are written for a man of 1.82 m, see snap/stance.ts. */
import type { Stance } from '../../../../b1/title/men-2251/stance';

export type Format = 'wide' | 'phone' | 'upright' | 'locker' | 'bust' | 'full';
type V3 = [number, number, number];
export interface Part {
  stance: Stance; at: Partial<Record<Format, [x: number, z: number, yaw: number]>>; ball?: 'boot' | 'sole' | 'arm';
  /** Places in the hall he looks at in turn; 'you' is the viewer, a name another man. */
  eyes: (string | V3)[]; mood?: 'calm' | 'joy'; slow?: number;
  /** Rises on his toes now and then. */
  tiptoe?: boolean;
  /** How he is lit: share of the light that reaches his front, strength of the cool edge from the gate, how much the wall lamps shape him, width of the edge. */
  light?: [front: number, edge: number, warm: number, width: number];
}
const pair = (x: number, y: number, z: number, elbow: V3, fingers: V3, palm: V3, grip: number) => ({
  leftHand: { at: [x, y, z] as V3, elbow, fingers, palm, grip }, rightHand: { at: [-x, y, z] as V3, elbow: [-elbow[0], elbow[1], elbow[2]] as V3, fingers: [-fingers[0], fingers[1], fingers[2]] as V3, palm: [-palm[0], palm[1], palm[2]] as V3, grip },
});

export const PARTS: Record<string, Part> = {
  // Arms folded, one boot on the ball. He has seen this door two hundred times.
  captain: { ball: 'sole', eyes: ['you', 'joker', [0.3, 1.6, -20], 'you', 'newcomer'], light: [1.0, .62, .85, .62], at: { wide: [.74, 2.60, -.22], phone: [.74, 2.60, -.22], upright: [.50, 1.70, -.26] },
    stance: { hips: [0.040, -0.026, 0], hipTurn: [0, 0, 0.05], spine: [-0.02, 0, -0.03], chest: [-0.08, 0, -0.03], head: [0.03, 0, 0.03],
      left: { at: [0.170, -0.02], yaw: 0.25 }, right: { at: [-0.150, 0.290], yaw: -0.22, lift: 0.205, pitch: 0.12 },
      leftHand: { at: [-0.095, 1.225, 0.245], elbow: [1, -0.9, 0.2], fingers: [-1, 0.22, -0.35], palm: [0.15, 0, -1], grip: 0.5 }, rightHand: { at: [0.120, 1.195, 0.200], elbow: [-1, -0.9, 0.2], fingers: [1, 0.25, -0.55], palm: [-0.2, 0, -1], grip: 0.5 } } },
  // The ball sleeps on his boot and he tells everybody to look.
  joker: { ball: 'boot', mood: 'calm', slow: .8, eyes: ['you', 'captain', 'you', 'newcomer'], light: [1.05, .70, .85, .62], at: { wide: [-1.50, 3.60, .34], phone: [-1.50, 2.90, .34], upright: [-.86, 2.05, .30] },
    stance: { hips: [0.060, -0.045, -0.015], hipTurn: [-0.04, 0, -0.05], spine: [0.02, 0, 0.05], chest: [-0.03, -0.06, 0.05], head: [0.04, 0, 0.12],
      left: { at: [0.060, -0.02], yaw: 0.30 }, right: { at: [-0.170, 0.400], yaw: -0.18, lift: 0.330, pitch: -0.10, knee: [-0.30, 0.3, 1] },
      leftHand: { at: [0.420, 1.215, 0.240], elbow: [0.3, -1, -0.3], fingers: [0.85, 0.35, 0.25], palm: [0, 1, 0.3], grip: 0.15 }, rightHand: { at: [-0.385, 1.075, 0.210], elbow: [-0.5, -0.8, -0.6], fingers: [-0.7, -0.25, 0.60], palm: [0, -1, 0.3], grip: 0.2 } } },
  // All knees and elbows; looks at the others instead of at the pitch and holds on to his own shirt.
  newcomer: { eyes: ['joker', [-2, 1.3, -14], 'veteran', [-2, 1.5, -14], 'you'], slow: 1.35, light: [.66, .95, .55, .74], at: { wide: [.98, -1.15, -1.62], phone: [.98, -1.15, -1.62], upright: [.08, -1.20, -1.75] },
    stance: { hips: [0.018, -0.030, -0.010], hipTurn: [0.02, 0, 0.05], spine: [0.06, 0, -0.03], chest: [0.12, 0, -0.03], head: [-0.12, 0, 0.10], left: { at: [0.135, 0.130], yaw: -0.10, knee: [-0.3, 0, 1] }, right: { at: [-0.125, -0.13], yaw: 0.10, knee: [0.3, 0, 1] },
      leftHand: { at: [0.060, 1.020, 0.215], elbow: [1, -0.3, -0.4], fingers: [-0.8, -0.45, 0.1], palm: [0, 0, -1], grip: 0.8 }, rightHand: { at: [-0.050, 1.000, 0.235], elbow: [-1, -0.3, -0.4], fingers: [0.8, -0.45, 0.1], palm: [0, 0, -1], grip: 0.8 } } },
  // First at the gate for nineteen years. Hands on his hips, looking out; now and then he rises on his toes.
  veteran: { eyes: [[1.2, 1.5, -16], [-3, 1.5, -16], 'newcomer', [1.2, 1.4, -16]], slow: .7, tiptoe: true, light: [.60, .95, .45, .74], at: { wide: [.03, -.70, 2.92], phone: [.03, -.70, 2.92], upright: [-.35, -.40, 2.9] },
    stance: { hips: [-0.045, -0.016, -0.015], hipTurn: [0.04, 0, -0.075], spine: [0.04, 0, 0.06], chest: [0.02, 0, 0.05], head: [-0.05, 0, -0.06], left: { at: [0.175, 0.060], yaw: 0.40 }, right: { at: [-0.095, -0.01], yaw: -0.15 },
      ...pair(0.262, 1.045, 0.010, [1, 0, -0.35], [-0.50, -0.50, -0.70], [-0.80, 0, 0.55], 0.55) } },
  // On the bench, forearms on his knees, gloves together. The only thing that moves is the beard.
  keeper: { eyes: ['you', 'joker', [0.5, 1.0, 5], 'captain'], slow: .6, light: [.62, .16, .9, .45], at: { wide: [2.28, 1.52, -.44], phone: [2.28, 1.52, -.44] },
    stance: { hips: [0, -0.430, -0.02], hipTurn: [0.22, 0, 0], spine: [0.16, 0, 0], chest: [0.10, 0, 0], head: [-0.34, 0, 0.05], left: { at: [0.210, 0.400], yaw: 0.34, knee: [0.35, 0.2, 1] }, right: { at: [-0.210, 0.400], yaw: -0.34, knee: [-0.35, 0.2, 1] },
      ...pair(0.052, 0.700, 0.500, [1, -0.1, -0.2], [-0.25, -0.35, 1], [-1, 0, 0], 0.35) } },
  // Always on a poster.
  striker: { eyes: ['you', 'you', [-2, 1.7, 5], 'captain'], at: { wide: [-1.42, 1.75, .30], upright: [.86, 1.95, -.26], locker: [-1.02, 1.30, .22] },
    stance: { hips: [0.045, -0.016, 0.010], hipTurn: [0, 0.06, 0.085], spine: [-0.05, -0.04, -0.07], chest: [-0.14, -0.06, -0.06], head: [-0.02, 0.06, 0.05], left: { at: [0.095, -0.01], yaw: 0.15 }, right: { at: [-0.190, 0.100], yaw: -0.50 },
      leftHand: { at: [0.268, 1.050, 0.020], elbow: [1, 0, -0.30], fingers: [-0.50, -0.50, -0.70], palm: [-0.80, 0, 0.55], grip: 0.8 }, rightHand: { at: [-0.290, 1.080, 0.110], elbow: [-0.8, 0, -1], fingers: [-0.1, -1, 0.15], palm: [1, 0, 0], grip: 0.6 } } },
};

/** What somebody does when his entry is chosen. Only what differs from his posture is written down. */
export interface Answer {
  stance?: Partial<Stance>; at?: [x: number, z: number, yaw: number]; look?: string | V3; joy?: false;
  /** Seconds until he starts, and how long he takes. */
  wait?: number; quick?: number;
  /** A movement that repeats while he holds the answer: seconds, what the hands do (outwards, up) and how far he leaves the ground. */
  beat?: number; swing?: [number, number]; hop?: number; ball?: 'up' | 'gate';
}
const arm = (x: number, y: number, z: number, elbow: V3, fingers: V3, palm: V3, grip: number) => ({ at: [x, y, z] as V3, elbow, fingers, palm, grip });
/** One arm straight at the grass behind him, the other on his hip: that way. */
const thisWay: Answer = { joy: false, beat: .9, swing: [0, .035], stance: { chest: [-0.05, -0.16, 0.05], hipTurn: [0, -0.10, 0.03], rightHand: arm(-0.640, 1.560, -0.060, [-.2, -1, .2], [-1, .12, -.22], [0, .25, 1], .12), leftHand: arm(0.262, 1.045, 0.010, [1, 0, -0.35], [-0.50, -0.50, -0.70], [-0.80, 0, 0.55], 0.55) } };
const folded: Partial<Stance> = { chest: [-0.08, 0, 0], leftHand: PARTS['captain'].stance.leftHand, rightHand: PARTS['captain'].stance.rightHand };
const cheer = (x: number, y: number): Partial<Stance> => ({ chest: [-0.14, 0, 0], head: [-0.10, 0, 0.04], leftHand: arm(x, y, 0.060, [1, -.2, .1], [.15, 1, .1], [0, 0, 1], .9), rightHand: arm(-x, y, 0.060, [-1, -.2, .1], [-.15, 1, .1], [0, 0, 1], .9) });
export const ANSWERS: Record<string, Partial<Record<string, Answer>>> = {
  // Play: the captain shows where the grass is, the joker sends the ball ahead.
  continue: { captain: thisWay, joker: { ball: 'up' } },
  play: { captain: thisWay, joker: { ball: 'gate', stance: { head: [0.02, -.3, 0.06] }, look: [-.9, 1.0, -15] } },
  // Custom match: five fingers, and once more for eleven.
  quick: { veteran: { at: [-.14, -.55, .30], quick: .55, beat: .8, swing: [0, .05], stance: { ...PARTS['veteran'].stance, chest: [-0.02, 0, 0], head: [0.02, 0, 0.06], leftHand: arm(0.330, 1.600, 0.200, [1, -.6, 0], [.12, 1, .05], [0, 0, 1], 0) } } },
  // A club of one's own: he shows the badge on his chest and believes it himself.
  create: { newcomer: { at: [.84, -1.05, -.45], quick: .5, beat: .7, swing: [.02, .02], stance: { chest: [-0.16, 0, 0], head: [-0.08, 0, 0.08], left: { at: [0.150, 0.02], yaw: 0.25 }, right: { at: [-0.150, 0.02], yaw: -0.25 }, leftHand: arm(0.075, 1.290, 0.215, [1, -.5, .1], [-.9, .3, .1], [0, 0, -1], .25), rightHand: arm(-0.360, 1.700, 0.120, [-1, -.5, .1], [-.05, 1, .1], [0, 0, 1], .95) } } },
  // Legends Team: everybody at once the way they stand on a trading card.
  legends: { captain: { joy: false, stance: { chest: [-0.16, 0, -0.03], head: [-0.10, 0, 0.03] } }, joker: { stance: folded, joy: false }, newcomer: { at: [.84, -1.05, -.35], quick: .5, joy: false, stance: { ...folded, left: { at: [0.150, 0.02], yaw: 0.25 }, right: { at: [-0.150, 0.02], yaw: -0.25 }, head: [-0.06, 0, 0.03] } }, veteran: { at: [-.14, -.55, .25], quick: .55, joy: false, stance: folded } },
  // Challenges: gloves up, come on then.
  challenges: { keeper: { beat: .55, swing: [.05, .05], stance: { hips: [0, -0.400, 0.03], spine: [0.10, 0, 0], chest: [0.02, 0, 0], head: [-0.20, 0, 0], leftHand: arm(0.300, 1.120, 0.430, [1, -.7, -.1], [.18, 1, .05], [0, 0, 1], .1), rightHand: arm(-0.300, 1.120, 0.430, [-1, -.7, -.1], [-.18, 1, .05], [0, 0, 1], .1) } }, joker: { ball: 'up', joy: false, look: 'keeper' } },
  // The studio builds men: he shows what there is so far.
  studio: { newcomer: { at: [.84, -1.05, -.30], quick: .5, beat: .9, swing: [-.02, .02], stance: { chest: [-0.12, 0, 0], head: [0.02, .5, 0.06], left: { at: [0.165, 0.02], yaw: 0.25 }, right: { at: [-0.165, 0.02], yaw: -0.25 }, leftHand: arm(0.350, 1.690, 0.080, [1, .1, -.1], [-.6, .7, 0], [-.7, -.6, 0], .95), rightHand: arm(-0.350, 1.690, 0.080, [-1, .1, -.1], [.6, .7, 0], [.7, -.6, 0], .95) } }, captain: { joy: false, look: 'newcomer', stance: { head: [0.10, 0, 0.10] } } },
  honours: { joker: { ball: 'up', stance: cheer(.40, 1.74) }, newcomer: { at: [.84, -1.05, -.35], quick: .45, beat: .5, hop: .09, stance: { ...cheer(.34, 1.84), left: { at: [0.140, 0.02], yaw: 0.25 }, right: { at: [-0.140, 0.02], yaw: -0.25 } } }, captain: { stance: { rightHand: arm(-0.300, 1.800, 0.080, [-1, -.3, .1], [-.05, 1, .05], [0, 0, 1], .95) } }, keeper: { beat: .5, swing: [0, .06], stance: { head: [-0.30, 0, 0], chest: [-.06, 0, 0], leftHand: arm(0.330, 1.330, 0.260, [1, -.3, 0], [.1, 1, 0], [0, 0, 1], .9), rightHand: arm(-0.330, 1.330, 0.260, [-1, -.3, 0], [-.1, 1, 0], [0, 0, 1], .9) } } },
  // Through the gate: the two in the way step aside and wave him through.
  go: { veteran: { at: [-1.16, -.95, .75], quick: .45, look: [0, 1.5, 3], stance: { leftHand: arm(0.560, 1.300, 0.160, [.3, -1, 0], [1, .1, -.3], [0, 1, .2], .1) } }, newcomer: { at: [1.22, -1.15, -.75], quick: .45, look: [0, 1.5, 3], stance: cheer(.32, 1.82) }, captain: thisWay },
};
