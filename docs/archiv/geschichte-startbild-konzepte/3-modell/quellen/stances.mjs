// Who stands at the table. Hands are given in the man's own space (x to his left, y up, z ahead, for 1.82 m).
export const ALL = [
  // The keeper leans over the cliff and sets the flag with two gloved fingers; the other hand holds on to the table.
  { man: 'keeper', kit: 'keeper', mood: 'calm', spot: [1.95, 1.02], cams: { handy: [.93, .80] }, poses: { nah: { rightHand: { at: [-.10, 1.18, .82], elbow: [-1, .15, -.1], fingers: [.10, -.55, .85], palm: [.9, -.3, .1], grip: .62 } }, handy: { head: [-.22, .50, .06], look: [.25, 1.25, 1.0], rightHand: { at: [-.08, 1.06, .36], elbow: [-1, .10, -.3], fingers: [.10, -.55, .85], palm: [.9, -.3, .1], grip: .62 }, leftHand: { at: [.46, .785, .25], elbow: [1, .5, -.3], fingers: [-.15, -.45, .9], palm: [0, -1, -.3], grip: .45 } } }, turn: -Math.PI / 2 + .12,
    stance: { hips: [0, -.10, -.02], hipTurn: [.42, 0, 0], spine: [.20, 0, .03], chest: [.16, .06, .02], head: [-.10, .34, .06], look: [-.05, 1.10, 1.0], lookShare: .85,
      left: { at: [.20, .02], yaw: .3 }, right: { at: [-.20, -.16], yaw: -.25 },
      leftHand: { at: [.47, .785, .315], elbow: [1, .5, -.3], fingers: [-.15, -.45, .9], palm: [0, -1, -.3], grip: .45 },
      rightHand: { at: [-.10, 1.25, .82], elbow: [-1, .15, -.1], fingers: [.10, -.55, .85], palm: [.9, -.3, .1], grip: .62 } } },
  // The joker kneels behind the table, chin over the edge, and looks at the cup from the height of the people.
  { man: 'joker', kit: 'home', mood: 'joy', spot: [-1.22, 2.80], skip: ['handy'], turn: .10,
    stance: { hips: [0, -.47, -.02], hipTurn: [.10, 0, 0], spine: [.10, 0, 0], chest: [.05, 0, 0], head: [-.05, 0, .12], look: [.15, .95, 1.2], lookShare: .7,
      left: { at: [.17, .22], yaw: .25 }, right: { at: [-.14, -.36], yaw: -.1, pitch: 1.1, lift: .03, knee: [-.15, -.9, 1] },
      leftHand: { at: [.06, .90, .44], elbow: [1, .1, -.2], fingers: [-1, -.05, .25], palm: [0, -1, 0], grip: .2 }, rightHand: { at: [-.30, .90, .42], elbow: [-1, .1, -.2], fingers: [.3, -.1, 1], palm: [0, -1, 0], grip: .2 } } },
];
const ROW = { size: [700, 1400], eye: [0, 1.15, 9], to: [0, .98, 0], fov: 13.4 };
const falk = { gear: { keeper: true, captain: true }, style: 'crest', hair: '#17161a', sides: '#17161a', brow: '#141317', fade: .8, skin: '#e0b48e', whiskers: { stubble: .5 }, number: 1, name: 'Juri Falk' };
export const CARDS = {
  juriA: { man: 'captain', kit: 'rival', mood: 'sly', patch: falk, ...ROW, stance: { hips: [0, -.022, 0], spine: [-.02, 0, 0], chest: [-.09, 0, 0], head: [.06, 0, .03], left: { at: [.215, .01], yaw: .32 }, right: { at: [-.215, 0], yaw: -.32 }, leftHand: { at: [.262, 1.03, .02], elbow: [1, 0, -.42], fingers: [-.34, -.4, .84], palm: [-1, 0, -.3], grip: .5, touch: true }, rightHand: { at: [-.43, 1.56, .12], elbow: [-1, -.7, -.2], fingers: [-.15, 1, .1], palm: [.2, 0, 1], grip: .9 } } },
  kofi: { man: 'striker', kit: 'home', mood: 'sly', ...ROW }, dragan: { man: 'captain', kit: 'home', ...ROW }, finley: { man: 'newcomer', kit: 'home', mood: 'joy', ...ROW },
};
