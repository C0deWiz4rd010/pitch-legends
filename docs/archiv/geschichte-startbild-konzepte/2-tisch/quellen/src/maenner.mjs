// Wer am Tisch sitzt und wer in der Zeitung steht. Achsen wie im Spiel: x rechts, y hoch, z zum Betrachter; 1 = 10 cm.
const tilt = 20 * Math.PI / 180, far = 22.6;
export const KAMERA = { at: [0, far * Math.cos(tilt), far * Math.sin(tilt)], to: [0, 0, 0], up: [0, 0, -1], half: 6.5 / far };
/** Dieselbe Kamera wie in tisch.py: Punkt auf dem Tisch, Abstand, Neigung. */
const auge = (x, y, far, deg, half) => { const t = deg * Math.PI / 180; return { at: [x, far * Math.cos(t), -(y - far * Math.sin(t))], to: [x, 0, -y], up: [0, 0, -1], half }; };
const SUN = [-.80, .62, -.42], lay = (o) => ({ size: [1920, 1080], camera: KAMERA, sun: SUN, sunPower: 7.0, sky: .62, table: true, farbe: true, edge: 6.05, ...o });
const portrait = (o) => ({ size: [700, 840], camera: { at: [-.35, 1.62, 2.4], to: [0, 1.53, 0], up: [0, 1, 0], half: .165 }, sun: [-.7, .7, .6], sunPower: 4, sky: 1.0, at: [0, 0, 0], turn: 0, scale: 1, ...o });
const S = 5.0, TABLE = .93;
const L1 = { at: [.10, TABLE + .085, .52], elbow: [1, 1, .1], fingers: [-.35, -.10, 1], palm: [0, -1, 0], grip: .2 }, ZEIGT = { ...L1, point: true };
const LANG = { at: [.07, TABLE + .085, .60], elbow: [1, .6, .1], fingers: [-.18, -.10, 1], palm: [0, -1, 0], grip: .22 };
const C3 = { at: [-.30, TABLE + .085, .20], elbow: [-1, .2, -.3], fingers: [1, -.1, .3], palm: [0, -1, 0], grip: .4 };
const beto = ({ left, right, headTurn = [-.75, .1, .06], mood, lean = 1 } = {}) => ({ man: 'joker', mood, at: [6.5, -TABLE * S, .15], turn: -Math.PI / 2, scale: S, stance: {
  hips: [0, -.03, -.05], hipTurn: [.35 * lean, 0, 0], spine: [.35 * lean, 0, 0], chest: [.22 * lean, 0, 0], head: headTurn, lookShare: 1, left: { at: [.12, 0] }, right: { at: [-.12, 0] },
  leftHand: left ?? { at: [.17, TABLE + .09, .37], elbow: [1, 1, .3], fingers: [-.2, -.08, 1], palm: [0, -1, 0], grip: .25 },
  rightHand: right ?? { at: [-.33, TABLE + .08, .36], elbow: [-1, .8, -.2], fingers: [.35, -.10, 1], palm: [0, -1, 0], grip: .35 } } });
export const MAENNER = {
  rechts: lay({ ...beto({ left: LANG, right: { ...C3, at: [-.34, TABLE + .085, .02] }, lean: .55 }), at: [8.05, -TABLE * S, .66], edge: 9 }),
  nah: lay({ ...beto({ left: ZEIGT, right: C3 }), at: [7.35, -TABLE * S, -.55], edge: 9, camera: auge(-.15, .95, 13.4, 40, 6.5 / far) }),
  handy: lay({ ...beto({ left: L1, right: C3 }), at: [5.35, -TABLE * S, 1.62], edge: 9, size: [780, 1688], camera: auge(-.1, -.55, far, 14, 2.72 / far) }),
  juri: portrait({ man: 'veteran', change: { name: 'Juri Falk', skin: '#e0b594', hair: '#201c1c', brow: '#1a1717', beard: '#262020', style: 'crest', number: 1, tattoo: 'none' }, gloves: true, band: true, kit: { shirt: '#8b2f3a', shorts: '#222', trim: '#f1b43c', secondary: '#f1b43c', pattern: 'solid' }, stance: { hips: [0, 0, 0], chest: [-.1, 0, 0], head: [.05, .1, 0], look: [-.4, 1.72, 2.4], left: { at: [.14, 0] }, right: { at: [-.14, 0] },
    leftHand: { at: [-.10, 1.20, .25], elbow: [1, -.4, 0], fingers: [-1, .1, 0], palm: [0, 0, -1], grip: .6 }, rightHand: { at: [.12, 1.15, .30], elbow: [-1, -.4, 0], fingers: [1, .1, 0], palm: [0, 0, -1], grip: .6 } } }),
};
