export type CrestShape = 'classic' | 'round' | 'diamond' | 'banner' | 'tower' | 'modern';
export type CrestPattern = 'solid' | 'halves' | 'quarters' | 'stripe' | 'hoops' | 'sash' | 'chevron';
export type CrestBorder = 'single' | 'double' | 'riveted';
export type CrestEmblem =
  | 'star'
  | 'crown'
  | 'tower'
  | 'phoenix'
  | 'wolf'
  | 'wings'
  | 'bolt'
  | 'wave'
  | 'mountain'
  | 'sun'
  | 'moon'
  | 'anchor'
  | 'football'
  | 'flame'
  | 'oak'
  | 'sword'
  | 'shield'
  | 'comet'
  | 'lion'
  | 'falcon'
  | 'fist'
  | 'rose'
  | 'gear'
  | 'initials';

export type KitPattern =
  | 'solid'
  | 'halves'
  | 'stripes'
  | 'hoops'
  | 'sash'
  | 'chest-band'
  | 'pinstripes'
  | 'chevron';

export interface CrestDesign {
  shape: CrestShape;
  pattern: CrestPattern;
  emblem: CrestEmblem;
  border: CrestBorder;
  primary: string;
  secondary: string;
  accent: string;
  initials: boolean;
}

export interface KitDesign {
  pattern: KitPattern;
  shirt: string;
  secondary: string;
  trim: string;
  shorts: string;
  socks: string;
  number: string;
  collar: 'crew' | 'v' | 'polo';
  sleeve: 'plain' | 'cuff' | 'raglan';
}

export interface StadiumVisualTheme {
  atmosphere: 'day' | 'sunset' | 'night';
  standStyle: 'compact' | 'bowl' | 'classic' | 'industrial';
  seatColor: string;
  bannerPattern: CrestPattern;
  sponsorSeed: number;
}

export interface ClubVisualIdentity {
  seed: number;
  crest: CrestDesign;
  kits: {
    home: KitDesign;
    away: KitDesign;
    goalkeeper: KitDesign;
  };
  stadium: StadiumVisualTheme;
}

export interface PlayerVisualIdentity {
  seed: number;
  skinTone: number;
  headShape: number;
  hairStyle: number;
  hairColor: number;
  facialHair: number;
  bodyBuild: 'slim' | 'average' | 'strong';
  bootStyle: number;
  bootColor: string;
  longSleeves: boolean;
  wristTape: 'none' | 'left' | 'right' | 'both';
  headAccessory: 'none' | 'headband' | 'protective-cap';
  goalkeeperGloves: number;
  portraitSeed: string;
}

export const PLAYER_HAIR_STYLES = [
  'bald', 'buzz', 'crop', 'afro', 'quiff', 'bun', 'mohawk', 'curls', 'side-part', 'ponytail',
  'flat-top', 'dreads', 'spikes', 'long', 'slick-back', 'cornrows', 'curtains', 'band',
  'curl-fade', 'undercut', 'short-locs', 'twin-braids', 'low-bun', 'waves',
  'textured-crop', 'rope-twists', 'swept-fringe', 'double-buns', 'braided-ponytail',
  // Stored by number: new ones go to the end.
  'mane',
] as const;

/** The heads of tools/blender/figure_faces.json, and the five ways a face rests. */
export const PLAYER_HEADS = ['captain', 'joker', 'keeper', 'veteran', 'newcomer', 'striker', 'boy', 'nose', 'hawk', 'bull', 'moon', 'horse', 'model'] as const;
export const PLAYER_MOODS = ['grin', 'cheeky', 'proud', 'grumpy', 'dreamy'] as const;
/** A stored head shape below this is one of the eight forms of before 4.0; from here on it names a head and a mood. */
export const HEAD_BASE = 8;
export const HEAD_SHAPES = HEAD_BASE + PLAYER_HEADS.length * PLAYER_MOODS.length;

export type BodyFrame = 'lean' | 'balanced' | 'powerful' | 'compact';
export type RunStyle = 'tight' | 'balanced' | 'wide';

export interface PlayerLook {
  version: 1;
  face: { shape: number; skin: number; nose: number; eyes: number; brows: number; detailSeed: number };
  hair: { style: number; color: number; beard: number };
  body: { frame: BodyFrame; heightCm: number };
  gear: {
    shirt: 'tucked' | 'loose';
    socks: 'high' | 'low' | 'over-knee';
    longSleeves: boolean;
    underShorts: boolean;
    headwear: PlayerVisualIdentity['headAccessory'];
    tape: PlayerVisualIdentity['wristTape'];
    boot: 'classic' | 'stripes' | 'two-tone' | 'neon-sole' | 'collar';
    bootColor: string;
    gloves: number;
    facewear: 'none' | 'goggles' | 'nose-strip' | 'eye-black';
  };
  motion: { run: RunStyle };
}

export interface ManagerVisualIdentity {
  seed: number;
  skinTone: number;
  headShape: number;
  hairStyle: number;
  hairColor: number;
  facialHair: number;
  glasses: 'none' | 'round' | 'square';
  outfit: 'suit' | 'tracksuit' | 'coat';
  outfitColor: string;
  accentColor: string;
}
