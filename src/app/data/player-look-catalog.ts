import { BodyFrame, PLAYER_HAIR_STYLES, PLAYER_HEADS, PLAYER_MOODS, RunStyle } from '../models/visual.model';

export type LookLabel = readonly [de: string, en: string];

export const HAIR_FAMILIES = {
  short: ['Kurz und rasiert', 'Short and shaved'],
  styled: ['Scheitel und Volumen', 'Parts and volume'],
  curls: ['Locken und Afro', 'Curls and afros'],
  braids: ['Zöpfe, Twists und Locs', 'Braids, twists and locs'],
  long: ['Lang und gebunden', 'Long and tied'],
} as const;

export type HairFamily = keyof typeof HAIR_FAMILIES;
type HairSilhouette = 'bare' | 'close' | 'crop' | 'tall' | 'curl' | 'sweep' | 'long' | 'bun' | 'tail' | 'locs' | 'braids' | 'double';
type Haircut = readonly [label: LookLabel, family: HairFamily, silhouette: HairSilhouette];

const haircuts = {
  bald: [['Glatze', 'Bald'], 'short', 'bare'],
  buzz: [['Buzzcut', 'Buzz cut'], 'short', 'close'],
  crop: [['Kurzer Pony', 'Crop'], 'short', 'crop'],
  afro: [['Afro', 'Afro'], 'curls', 'curl'],
  quiff: [['Tolle', 'Quiff'], 'styled', 'tall'],
  bun: [['Hoher Dutt', 'High bun'], 'long', 'bun'],
  mohawk: [['Irokesenschnitt', 'Mohawk'], 'styled', 'tall'],
  curls: [['Locken', 'Curls'], 'curls', 'curl'],
  'side-part': [['Seitenscheitel', 'Side part'], 'styled', 'sweep'],
  ponytail: [['Pferdeschwanz', 'Ponytail'], 'long', 'tail'],
  'flat-top': [['Flattop', 'Flat top'], 'short', 'tall'],
  dreads: [['Lange Locs', 'Long locs'], 'braids', 'locs'],
  spikes: [['Spitzen', 'Spikes'], 'styled', 'tall'],
  long: [['Glatt und lang', 'Long and straight'], 'long', 'long'],
  'slick-back': [['Nach hinten gekämmt', 'Slick back'], 'styled', 'sweep'],
  cornrows: [['Cornrows', 'Cornrows'], 'braids', 'close'],
  curtains: [['Mittelscheitel', 'Curtains'], 'styled', 'sweep'],
  band: [['Lang mit Haarband', 'Long with band'], 'long', 'long'],
  'curl-fade': [['Hoher Locken-Fade', 'High curly fade'], 'curls', 'curl'],
  undercut: [['Asymmetrischer Undercut', 'Asymmetric undercut'], 'short', 'sweep'],
  'short-locs': [['Kurze Locs', 'Short locs'], 'braids', 'locs'],
  'twin-braids': [['Zwei tiefe Zöpfe', 'Twin low braids'], 'braids', 'braids'],
  'low-bun': [['Tiefer Dutt', 'Low bun'], 'long', 'bun'],
  waves: [['Schulterlange Wellen', 'Shoulder-length waves'], 'long', 'long'],
  'textured-crop': [['Kurzer Texturschnitt', 'Textured crop'], 'curls', 'crop'],
  'rope-twists': [['Seiltwists', 'Rope twists'], 'braids', 'locs'],
  'swept-fringe': [['Diagonaler Pony', 'Swept fringe'], 'styled', 'sweep'],
  'double-buns': [['Zwei kleine Dutts', 'Double buns'], 'long', 'double'],
  'braided-ponytail': [['Geflochtener Pferdeschwanz', 'Braided ponytail'], 'braids', 'tail'],
  mane: [['Mähne', 'Mane'], 'long', 'long'],
} as const satisfies Record<(typeof PLAYER_HAIR_STYLES)[number], Haircut>;

export const HAIR_CATALOG = PLAYER_HAIR_STYLES.map((style, id) => {
  const [label, family, silhouette]: Haircut = haircuts[style];
  return { id, style, label, family, silhouette };
});

export const HEAD_LABELS: Record<(typeof PLAYER_HEADS)[number], LookLabel> = {
  captain: ['Kantig, breiter Kiefer', 'Square, broad jaw'], joker: ['Rund, breites Grinsen', 'Round, broad grin'], keeper: ['Lang mit Kinn', 'Long with a chin'],
  veteran: ['Hager und gegerbt', 'Lean and weathered'], newcomer: ['Große Ohren', 'Big ears'], striker: ['Keil, spitzes Kinn', 'Wedge, pointed chin'],
  boy: ['Jungenhaft', 'Boyish'], nose: ['Große Nase', 'Big nose'], hawk: ['Adlernase', 'Hawk nose'], bull: ['Stiernacken', 'Bull neck'],
  moon: ['Mondgesicht', 'Moon face'], horse: ['Sehr lang', 'Very long'], model: ['Ebenmäßig', 'Even features'],
};

export const MOOD_LABELS: Record<(typeof PLAYER_MOODS)[number], LookLabel> = {
  grin: ['Grinst', 'Grins'], cheeky: ['Frech', 'Cheeky'], proud: ['Stolz', 'Proud'], grumpy: ['Grummelig', 'Grumpy'], dreamy: ['Verträumt', 'Dreamy'],
};

export const EYE_COLORS = ['#4a2f1c', '#3a2416', '#5b3a21', '#2b1d14', '#5d6f3a', '#3d6d94', '#6a5a3c', '#4a2f1c'] as const;

export const FRAME_LABELS: Record<BodyFrame, LookLabel> = {
  lean: ['Schlank', 'Lean'], balanced: ['Athletisch', 'Athletic'], powerful: ['Kräftig', 'Powerful'], compact: ['Kompakt', 'Compact'],
};

export const RUN_LABELS: Record<RunStyle, LookLabel> = {
  tight: ['Enge Armführung', 'Tight arms'], balanced: ['Ausgewogen', 'Balanced'], wide: ['Weite Armführung', 'Wide arms'],
};
